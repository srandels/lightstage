#!/usr/bin/env python3
"""Supply chain checks for this repository. Standard library only.

Run from the repository root:  python3 tools/check_repo.py

The rules and the reasons for them are in docs/design.md, "Supply chain and
untrusted input". These checks are a tripwire that makes a risky change
obvious in review. They are not proof that code is safe.
"""

from __future__ import annotations

import ast
import json
import re
import sys
from pathlib import Path

# Modules the integration may not import: anything that opens a network
# connection, starts another program, or turns data into code.
BANNED_MODULES = (
    "aiohttp",
    "asyncssh",
    "homeassistant.helpers.aiohttp_client",
    "homeassistant.helpers.httpx_client",
    "ctypes",
    "ftplib",
    "http.client",
    "http.server",
    "httpx",
    "imaplib",
    "importlib",
    "marshal",
    "multiprocessing",
    "paramiko",
    "pickle",
    "poplib",
    "requests",
    "shelve",
    "smtplib",
    "socket",
    "socketserver",
    "ssl",
    "subprocess",
    "telnetlib",
    "urllib.request",
    "urllib3",
    "websockets",
    "xmlrpc",
)
# Serving the integration's own pages to a signed-in administrator is not a
# call out of the home, and Home Assistant's views are written with this.
ALLOWED_MODULES = ("aiohttp.web",)
BANNED_CALLS = ("eval", "exec", "compile", "__import__")
# (object, attribute) calls that do the same things as the above.
BANNED_ATTR_CALLS = (
    ("os", "system"),
    ("os", "popen"),
    ("yaml", "load"),
    ("yaml", "unsafe_load"),
    ("yaml", "full_load"),
)

USES = re.compile(r"^\s*(?:-\s*)?uses:\s*['\"]?([^'\"\s#]+)")
PINNED = re.compile(r"^[\w.-]+/[\w./-]+@[0-9a-f]{40}$")
PINNED_IMAGE = re.compile(r"^docker://.+@sha256:[0-9a-f]{64}$")
BANNED_TRIGGERS = ("pull_request_target", "workflow_run")


def _is_banned(module: str) -> bool:
    return any(module == b or module.startswith(b + ".") for b in BANNED_MODULES)


def _is_allowed(module: str) -> bool:
    return any(module == a or module.startswith(a + ".") for a in ALLOWED_MODULES)


def check_workflow(text: str, name: str) -> list[str]:
    """Problems in one GitHub Actions workflow file."""
    problems = []
    lines = [line.split(" #")[0].rstrip() for line in text.splitlines()]
    for number, line in enumerate(lines, 1):
        match = USES.match(line)
        if match:
            target = match.group(1)
            if target.startswith("./"):
                continue
            if not (PINNED.match(target) or PINNED_IMAGE.match(target)):
                problems.append(
                    f"{name}:{number}: '{target}' is not pinned to a full commit hash"
                )
        for trigger in BANNED_TRIGGERS:
            if re.search(rf"\b{trigger}\b", line):
                problems.append(
                    f"{name}:{number}: '{trigger}' runs with write access on "
                    "other people's code and is not allowed"
                )
    if not any(re.match(r"^permissions:", line) for line in lines):
        problems.append(f"{name}: no top-level 'permissions:' block")
    if any(re.match(r"^permissions:\s*write-all", line) for line in lines):
        problems.append(f"{name}: 'permissions: write-all' is not allowed")
    return problems


def check_manifest(text: str, name: str) -> list[str]:
    """An integration manifest may not ask Home Assistant to install packages."""
    try:
        manifest = json.loads(text)
    except ValueError as err:
        return [f"{name}: not valid JSON ({err})"]
    if manifest.get("requirements"):
        return [
            f"{name}: 'requirements' must be empty; these would be installed "
            f"on every user's machine: {manifest['requirements']}"
        ]
    return []


def check_python(text: str, name: str) -> list[str]:
    """Problems in one Python file of the integration."""
    try:
        tree = ast.parse(text)
    except SyntaxError as err:
        return [f"{name}: cannot be parsed ({err.msg}, line {err.lineno})"]
    problems = []
    for node in ast.walk(tree):
        modules: list[str] = []
        if isinstance(node, ast.Import):
            modules = [alias.name for alias in node.names]
        elif isinstance(node, ast.ImportFrom) and node.module and node.level == 0:
            # "from a import b" is judged as a.b: the name says what is used.
            modules = [f"{node.module}.{alias.name}" for alias in node.names]
        for module in modules:
            if _is_banned(module) and not _is_allowed(module):
                problems.append(f"{name}:{node.lineno}: import of '{module}'")
                break
        if isinstance(node, ast.Call):
            func = node.func
            if isinstance(func, ast.Name) and func.id in BANNED_CALLS:
                problems.append(f"{name}:{node.lineno}: call to '{func.id}'")
            elif (
                isinstance(func, ast.Attribute)
                and isinstance(func.value, ast.Name)
                and (func.value.id, func.attr) in BANNED_ATTR_CALLS
            ):
                problems.append(
                    f"{name}:{node.lineno}: call to '{func.value.id}.{func.attr}'"
                )
    return problems


def check_node_package(folder: Path, root: Path) -> list[str]:
    """A JavaScript package must be locked and must not run install scripts."""
    name = str(folder.relative_to(root)) or "."
    problems = []
    if not (folder / "package-lock.json").is_file():
        problems.append(f"{name}: package.json without a committed package-lock.json")
    npmrc = folder / ".npmrc"
    settings = npmrc.read_text().replace(" ", "") if npmrc.is_file() else ""
    if "ignore-scripts=true" not in settings.splitlines():
        problems.append(f"{name}: .npmrc must contain 'ignore-scripts=true'")
    return problems


def check_repo(root: Path) -> list[str]:
    problems = []
    workflows = root / ".github" / "workflows"
    if workflows.is_dir():
        for path in sorted(workflows.iterdir()):
            if path.suffix in (".yml", ".yaml"):
                problems += check_workflow(
                    path.read_text(), str(path.relative_to(root))
                )
    components = root / "custom_components"
    if components.is_dir():
        for path in sorted(components.rglob("manifest.json")):
            problems += check_manifest(path.read_text(), str(path.relative_to(root)))
        for path in sorted(components.rglob("*.py")):
            problems += check_python(path.read_text(), str(path.relative_to(root)))
    for path in sorted(root.rglob("package.json")):
        parts = path.relative_to(root).parts
        # Hidden folders hold tools' own files, not this project's code.
        if "node_modules" in parts or any(part.startswith(".") for part in parts):
            continue
        problems += check_node_package(path.parent, root)
    return problems


def main() -> int:
    problems = check_repo(Path.cwd())
    for problem in problems:
        print(problem)
    if problems:
        print(f"\n{len(problems)} supply chain problem(s). See docs/design.md.")
        return 1
    print("supply chain checks passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
