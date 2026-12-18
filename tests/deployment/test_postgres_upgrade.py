# SPDX-License-Identifier: MIT
"""Keep the PostgreSQL upgrade target separate from the existing data volume."""

import json
import os
import re
import shutil
import subprocess
from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).resolve().parents[2]


def test_postgres_major_updates_require_a_separate_migration():
    policy = yaml.safe_load((ROOT / ".github/dependabot.yml").read_text(encoding="utf-8"))
    compose = next(entry for entry in policy["updates"] if entry["package-ecosystem"] == "docker-compose")
    postgres = [rule for rule in compose["ignore"] if rule["dependency-name"] == "postgres"]
    assert postgres == [{"dependency-name": "postgres", "update-types": ["version-update:semver-major"]}]


def test_rehearsal_waits_for_the_final_server_over_loopback():
    # A default socket probe also succeeds against the temporary initdb server.
    script = (ROOT / "scripts/rehearse_postgres_upgrade.sh").read_text(encoding="utf-8")
    probes = [line.split() for line in script.splitlines() if "pg_isready" in line.split()]
    assert len(probes) == 1
    probe = probes[0]
    assert "-h" in probe and probe[probe.index("-h") + 1] == "127.0.0.1"
    assert "-p" in probe and probe[probe.index("-p") + 1] == "5432"


def render(*overlays):
    command = ["docker", "compose", "--env-file", ".env.example", "-f", "docker-compose.yml"]
    for overlay in overlays:
        command.extend(["-f", overlay])
    return json.loads(subprocess.check_output([*command, "config", "--format", "json"], cwd=ROOT, timeout=60))


@pytest.mark.skipif(shutil.which("docker") is None, reason="Docker Compose is required for config rendering")
def test_postgres18_target_does_not_mount_or_replace_the_postgres17_volume():
    baseline = render()["services"]["postgres"]
    target = render("docker-compose.postgres18.yml")["services"]["postgres"]
    assert baseline["image"] == "postgres:17.11-alpine"
    assert re.fullmatch(r"postgres:18\.\d+-alpine@sha256:[a-f0-9]{64}", target["image"])
    assert target["environment"]["PGDATA"] == "/var/lib/postgresql/18/docker"
    base_volumes = [volume for volume in baseline["volumes"] if volume["type"] == "volume"]
    target_volumes = [volume for volume in target["volumes"] if volume["type"] == "volume"]
    assert [(item["source"], item["target"]) for item in base_volumes] == [
        ("postgres-data", "/var/lib/postgresql/data")
    ]
    assert [(item["source"], item["target"]) for item in target_volumes] == [
        ("postgres18-data", "/var/lib/postgresql")
    ]
    baseline.pop("image")
    target.pop("image")
    baseline.pop("volumes")
    target.pop("volumes")
    target["environment"].pop("PGDATA")
    assert baseline == target


@pytest.mark.skipif(os.name == "nt" or shutil.which("bash") is None, reason="Linux Bash is required")
@pytest.mark.parametrize("arguments", [[], ["production"], ["factory-ci-postgres18-short", "extra"]])
def test_rehearsal_refuses_an_invalid_project_before_accessing_docker(arguments):
    result = subprocess.run(
        ["bash", "scripts/rehearse_postgres_upgrade.sh", *arguments], cwd=ROOT,
        capture_output=True, text=True, timeout=10,
    )
    assert result.returncode == 2
    assert "Use one unique factory-ci-postgres18-* project name." in result.stderr
