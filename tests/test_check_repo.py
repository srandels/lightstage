import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

import check_repo  # noqa: E402

SHA = "a" * 40
GOOD_WORKFLOW = f"""name: CI
on:
  pull_request:
permissions:
  contents: read
jobs:
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@{SHA} # v4
      - uses: ./.github/actions/local
"""


class WorkflowTests(unittest.TestCase):
    def test_pinned_workflow_passes(self):
        self.assertEqual(check_repo.check_workflow(GOOD_WORKFLOW, "ci.yml"), [])

    def test_tag_is_rejected(self):
        text = GOOD_WORKFLOW.replace(f"@{SHA}", "@v4")
        problems = check_repo.check_workflow(text, "ci.yml")
        self.assertEqual(len(problems), 1)
        self.assertIn("not pinned", problems[0])

    def test_short_hash_and_branch_are_rejected(self):
        for ref in ("@main", "@" + "a" * 7, ""):
            text = GOOD_WORKFLOW.replace(f"@{SHA}", ref)
            self.assertTrue(check_repo.check_workflow(text, "ci.yml"), ref)

    def test_docker_image_needs_digest(self):
        text = GOOD_WORKFLOW.replace("./.github/actions/local", "docker://alpine:3")
        self.assertTrue(check_repo.check_workflow(text, "ci.yml"))
        text = GOOD_WORKFLOW.replace(
            "./.github/actions/local", "docker://alpine@sha256:" + "b" * 64
        )
        self.assertEqual(check_repo.check_workflow(text, "ci.yml"), [])

    def test_dangerous_triggers_are_rejected(self):
        for trigger in ("pull_request_target", "workflow_run"):
            text = GOOD_WORKFLOW.replace("pull_request:", f"{trigger}:")
            problems = check_repo.check_workflow(text, "ci.yml")
            self.assertTrue(any(trigger in p for p in problems), trigger)

    def test_permissions_block_is_required(self):
        text = GOOD_WORKFLOW.replace("permissions:\n  contents: read\n", "")
        self.assertTrue(check_repo.check_workflow(text, "ci.yml"))
        text = GOOD_WORKFLOW.replace(
            "permissions:\n  contents: read", "permissions: write-all"
        )
        self.assertTrue(check_repo.check_workflow(text, "ci.yml"))


class ManifestTests(unittest.TestCase):
    def test_empty_or_missing_requirements_pass(self):
        self.assertEqual(check_repo.check_manifest('{"requirements": []}', "m"), [])
        self.assertEqual(check_repo.check_manifest('{"domain": "x"}', "m"), [])

    def test_requirements_are_rejected(self):
        self.assertTrue(check_repo.check_manifest('{"requirements": ["x==1"]}', "m"))

    def test_broken_json_is_reported(self):
        self.assertTrue(check_repo.check_manifest("{", "m"))


class PythonTests(unittest.TestCase):
    def test_ordinary_code_passes(self):
        code = (
            "import math\nfrom urllib.parse import quote\n"
            "from http import HTTPStatus\nimport yaml\n"
            "from homeassistant.core import HomeAssistant\n"
            "from . import compiler\n"
            "from aiohttp import web\n"
            "import aiohttp.web\n"
            "from homeassistant.components.http import HomeAssistantView\n"
            "data = yaml.safe_load('a: 1')\n"
        )
        self.assertEqual(check_repo.check_python(code, "x.py"), [])

    def test_network_and_process_imports_are_rejected(self):
        for line in (
            "import socket",
            "import aiohttp",
            "from aiohttp import ClientSession",
            "from aiohttp import web, ClientSession",
            "from homeassistant.helpers.aiohttp_client import async_get_clientsession",
            "from homeassistant.helpers import httpx_client",
            "import urllib.request",
            "from urllib import request",
            "from http.client import HTTPConnection",
            "import subprocess as sp",
            "import pickle",
            "from importlib import import_module",
            "import requests.adapters",
        ):
            self.assertTrue(check_repo.check_python(line, "x.py"), line)

    def test_code_from_data_is_rejected(self):
        for line in (
            "eval('1')",
            "exec('pass')",
            "__import__('os')",
            "import os\nos.system('ls')",
            "import yaml\nyaml.load('a')",
        ):
            self.assertTrue(check_repo.check_python(line, "x.py"), line)

    def test_unparseable_file_is_reported(self):
        self.assertTrue(check_repo.check_python("def (", "x.py"))


class RepoTests(unittest.TestCase):
    def test_this_repository_passes(self):
        self.assertEqual(check_repo.check_repo(ROOT), [])

    def test_whole_tree_is_walked(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / ".github" / "workflows").mkdir(parents=True)
            (root / ".github" / "workflows" / "ci.yml").write_text(
                GOOD_WORKFLOW.replace(f"@{SHA}", "@v4")
            )
            component = root / "custom_components" / "lightstage"
            component.mkdir(parents=True)
            (component / "manifest.json").write_text('{"requirements": ["x"]}')
            (component / "player.py").write_text("import socket\n")
            panel = root / "panel"
            panel.mkdir()
            (panel / "package.json").write_text("{}")
            problems = check_repo.check_repo(root)
            self.assertEqual(len(problems), 5, problems)

            for skipped in (".claude/worktrees/x", "panel/node_modules/dep"):
                (root / skipped).mkdir(parents=True)
                (root / skipped / "package.json").write_text("{}")
            self.assertEqual(len(check_repo.check_repo(root)), 5)

            (panel / "package-lock.json").write_text("{}")
            (panel / ".npmrc").write_text("ignore-scripts=true\n")
            self.assertEqual(len(check_repo.check_repo(root)), 3)


if __name__ == "__main__":
    unittest.main()
