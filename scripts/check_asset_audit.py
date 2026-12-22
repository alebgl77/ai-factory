# SPDX-License-Identifier: MIT
"""Temporary exception for the optional image builder, which does not use ImageMath."""

import json
import sys
from datetime import UTC, datetime

EXPIRES = datetime(2027, 1, 15, tzinfo=UTC)
CVE = "CVE-2026-137940"


def _unique_fields(pairs):
    fields = dict(pairs)
    if len(fields) != len(pairs):
        raise ValueError("duplicate report field")
    return fields


def allowed(lock, raw, now):
    if lock != "scripts/requirements-assets.txt" or now >= EXPIRES:
        return False
    try:
        report = json.loads(raw, object_pairs_hook=_unique_fields)
        description = report["dependencies"][0]["vulns"][0]["description"]
    except (ValueError, KeyError, IndexError, TypeError):
        return False
    if not isinstance(description, str) or not description.strip():
        return False
    # Match the entire pip-audit report. A fix, skip, extra finding or schema change blocks.
    finding = {"id": CVE, "aliases": ["GHSA-rr9w-vmjp-9cg9"], "fix_versions": [], "description": description}
    dependency = {"name": "pillow", "version": "13.0.0", "vulns": [finding]}
    return report == {"dependencies": [dependency], "fixes": []}


if __name__ == "__main__":
    if not allowed(sys.argv[1], sys.stdin.read(), datetime.now(UTC)):
        sys.exit(1)
    print(f"{CVE} in Pillow 13.0.0 remains open. Exception ends on a reported fix or {EXPIRES:%Y-%m-%d %H:%M} UTC, whichever comes first.")
