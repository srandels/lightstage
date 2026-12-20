#!/usr/bin/env python3
"""Write services.yaml, icons.json and the action texts in translations/en.json
from the one list of operations in custom_components/lightstage/operations.py.

Run this after changing an operation; a test fails when they differ.
"""

import json
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
PACKAGE = ROOT / "custom_components" / "lightstage"
sys.path.insert(0, str(ROOT))

EXCEPTIONS = {
    "not_set_up": {"message": "Lightstage is not set up yet."},
    "refused": {"message": "{reason}"},
}


class _Plain(yaml.SafeDumper):
    """Write repeated values out each time, with no YAML anchors."""

    def ignore_aliases(self, data: object) -> bool:
        return True


def build() -> dict[str, str]:
    """File name -> the text it should hold."""
    from custom_components.lightstage.operations import OPERATIONS

    services: dict = {}
    texts: dict = {}
    icons: dict = {}
    for op in OPERATIONS:
        fields: dict = {}
        field_texts: dict = {}
        for f in op.fields:
            entry: dict = {}
            if f.required:
                entry["required"] = True
            if f.example is not None:
                entry["example"] = (
                    f.example
                    if isinstance(f.example, (str, int, float))
                    else json.dumps(f.example)
                )
            entry["selector"] = f.selector
            fields[f.name] = entry
            field_texts[f.name] = {
                "name": f.name.replace("_", " ").capitalize(),
                "description": f.description,
            }
        services[op.name] = {"fields": fields} if fields else {}
        texts[op.name] = {"name": op.title, "description": op.description}
        if field_texts:
            texts[op.name]["fields"] = field_texts
        icons[op.name] = {"service": op.icon}

    translations = json.loads((PACKAGE / "translations" / "en.json").read_text())
    translations["services"] = texts
    translations["exceptions"] = EXCEPTIONS
    header = "# Written by scripts/sync_services.py from operations.py. Do not edit.\n"
    return {
        "services.yaml": header
        + yaml.dump(
            services, Dumper=_Plain, sort_keys=False, width=88, allow_unicode=True
        ),
        "icons.json": json.dumps({"services": icons}, indent=2) + "\n",
        "translations/en.json": json.dumps(translations, indent=2, ensure_ascii=False)
        + "\n",
    }


if __name__ == "__main__":
    for name, text in build().items():
        (PACKAGE / name).write_text(text)
        print(name)
