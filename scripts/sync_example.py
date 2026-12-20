#!/usr/bin/env python3
"""Write custom_components/lightstage/example.py from the files in examples/.

The example house is written by hand in examples/, where people read it. The
integration ships a copy so that it can load the example with no file to
find. Run this after changing anything in examples/; a test fails when the
two differ.
"""

from pathlib import Path
from pprint import pformat

import yaml

ROOT = Path(__file__).resolve().parent.parent
EXAMPLES = ROOT / "examples"
TARGET = ROOT / "custom_components" / "lightstage" / "example.py"


def build() -> str:
    """The text example.py should hold."""
    layout = yaml.safe_load((EXAMPLES / "house.layout.yaml").read_text())
    lights = yaml.safe_load((EXAMPLES / "simulated-lights.yaml").read_text())
    scenes = {
        path.stem: yaml.safe_load(path.read_text())
        for path in sorted((EXAMPLES / "scenes").glob("*.yaml"))
    }

    def literal(value: object) -> str:
        return pformat(value, width=84, sort_dicts=False)

    return (
        '"""The example house: a made-up home to try Lightstage on.\n\n'
        "Written by scripts/sync_example.py from the files in examples/. Do not\n"
        'edit: change those files and run the script.\n"""\n\n'
        "# ruff: noqa\n# fmt: off\n\n"
        f"EXAMPLE_LAYOUT = {literal(layout)}\n\n"
        f"EXAMPLE_LIGHTS = {literal(lights)}\n\n"
        f"EXAMPLE_SCENES = {literal(scenes)}\n"
    )


if __name__ == "__main__":
    TARGET.write_text(build())
    print(TARGET.relative_to(ROOT))
