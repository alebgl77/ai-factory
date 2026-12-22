# SPDX-License-Identifier: MIT
import json
from datetime import UTC, datetime, timedelta

import pytest

from scripts.check_asset_audit import allowed

LOCK = "scripts/requirements-assets.txt"
DEADLINE = datetime(2027, 1, 15, tzinfo=UTC)
BEFORE = DEADLINE - timedelta(microseconds=1)
FINDING = {"id": "CVE-2026-137940", "aliases": ["GHSA-rr9w-vmjp-9cg9"],
           "description": "ImageMath", "fix_versions": []}
PACKAGE = {"name": "pillow", "version": "13.0.0", "vulns": [FINDING]}
REPORT = {"dependencies": [PACKAGE], "fixes": []}


def test_exception_ends_at_utc_midnight():
    raw = json.dumps(REPORT)
    assert allowed(LOCK, raw, BEFORE)
    assert not allowed(LOCK, raw, DEADLINE)
    assert not allowed(LOCK, raw, DEADLINE + timedelta(days=1))
    assert not allowed("api/requirements.txt", raw, BEFORE)


@pytest.mark.parametrize("package", [
    dict(PACKAGE, name="other"),
    dict(PACKAGE, version="13.0.1"),
    dict(PACKAGE, skip_reason="not audited"),
    dict(PACKAGE, vulns=[]),
    dict(PACKAGE, vulns=[FINDING, dict(FINDING, id="other")]),
    dict(PACKAGE, vulns=[dict(FINDING, id="other")]),
    dict(PACKAGE, vulns=[dict(FINDING, aliases=[])]),
    dict(PACKAGE, vulns=[dict(FINDING, fix_versions=["13.0.1"])]),
    dict(PACKAGE, vulns=[dict(FINDING, fix_versions=None)]),
])
def test_any_other_dependency_or_finding_blocks(package):
    assert not allowed(LOCK, json.dumps(dict(REPORT, dependencies=[package])), BEFORE)


@pytest.mark.parametrize("raw", [
    "", "not JSON", "null", "{}", json.dumps(REPORT)[:-1],
    json.dumps(dict(REPORT, dependencies=[PACKAGE, PACKAGE])),
    json.dumps(dict(REPORT, fixes=[{"new_version": "13.0.1"}])),
    json.dumps(dict(REPORT, error="incomplete")),
    json.dumps(REPORT).replace('"fix_versions": []', '"fix_versions": ["13.0.1"], "fix_versions": []'),
])
def test_missing_ambiguous_or_incomplete_audits_block(raw):
    assert not allowed(LOCK, raw, BEFORE)
