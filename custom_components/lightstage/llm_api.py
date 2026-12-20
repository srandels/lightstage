"""The Lightstage AI tool set.

Every operation is offered to AI agents as a tool, through Home Assistant's
LLM API registry. That one registration reaches Assist conversation agents
(which can be given the Lightstage tool set in their options) and Home
Assistant's built-in MCP server (which serves every registered tool set), so
there is no separate server to run.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

import voluptuous as vol
from homeassistant.core import HomeAssistant
from homeassistant.helpers import llm

from .const import DOMAIN
from .operations import OPERATIONS, LightstageError, Operation, async_run

if TYPE_CHECKING:
    from . import Runtime

API_ID = DOMAIN

API_PROMPT = """\
Lightstage keeps a map of where this home's lights are (in metres, with \
height, room, fixture and what each light is for) and designs and runs light \
scenes by place. A scene never names a bulb: it selects lights by room, \
fixture, role, position and nearness to anchors such as the sofa, orders \
them, and paints colours from the home's palette in layers.

How to work:
- Call formats before writing a scene or a layout: it has every field.
- Start with describe_room or get_layout to see the space, and get_palette \
for the colours this home has names for.
- Always check_scene before play_scene, and read scene_frames to see what \
every step sets. Checking never touches a light.
- play_scene and identify turn real lights on. Call them only when the \
person has asked for it now. stop puts the lights back as they were.
- Dim scenes are the ones people keep. Late at night, go dimmer still. Blues \
and violets read dimmer than reds at the same level.
- Save a scene only once the person has seen it in the room and likes it.
- A spot with no entity is waiting for its bulb to be matched: use identify \
on its fixture, ask the person to read the colours off in order, then \
match_bulbs.
"""

# Operations that throw something away.
_DESTRUCTIVE = {"set_layout", "remove", "delete_scene"}
_IDEMPOTENT = {"set_room", "set_anchor", "set_colour", "match_bulbs", "stop"}


class LightstageTool(llm.Tool):
    """One Lightstage operation, as a tool an agent can call."""

    integration = DOMAIN

    def __init__(self, operation: Operation, runtime: Runtime) -> None:
        self._operation = operation
        self._runtime = runtime
        self.name = f"{DOMAIN}__{operation.name}"
        self.title = operation.title
        self.description = operation.description
        self.parameters = operation.schema()
        self.annotations = llm.ToolAnnotations(
            read_only=operation.read_only,
            destructive=operation.name in _DESTRUCTIVE,
            idempotent=operation.read_only or operation.name in _IDEMPOTENT,
            open_world=False,
        )

    async def async_call(
        self,
        hass: HomeAssistant,
        tool_input: llm.ToolInput,
        llm_context: llm.LLMContext,
    ) -> llm.ToolResult:
        """Run the operation and answer in words an agent can act on."""
        try:
            data = self.parameters(tool_input.tool_args)
            result = await async_run(self._runtime, self._operation.name, data)
        except vol.Invalid as error:
            return llm.ToolResult(data={"error": f"bad arguments: {error}"}, error=True)
        except LightstageError as error:
            return llm.ToolResult(data={"error": str(error)}, error=True)
        return llm.ToolResult(data=result)


class LightstageAPI(llm.API):
    """The tool set. For administrators, like the actions."""

    def __init__(self, hass: HomeAssistant, runtime: Runtime) -> None:
        super().__init__(hass=hass, id=API_ID, name="Lightstage", requires_admin=True)
        self._runtime = runtime

    async def async_get_api_instance(
        self, llm_context: llm.LLMContext
    ) -> llm.APIInstance:
        """The tools, for one conversation."""
        return llm.APIInstance(
            api=self,
            api_prompt=API_PROMPT,
            llm_context=llm_context,
            tools=[LightstageTool(op, self._runtime) for op in OPERATIONS],
        )
