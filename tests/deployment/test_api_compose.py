# SPDX-License-Identifier: MIT
"""Keep local readiness independent of optional telemetry services."""

from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]


def test_image_and_compose_probe_the_same_local_endpoint():
    image = (ROOT / "api/Dockerfile").read_text(encoding="utf-8").split("HEALTHCHECK", 1)[1]
    api = yaml.safe_load((ROOT / "docker-compose.yml").read_text(encoding="utf-8"))["services"]["api"]
    for probe in (image, " ".join(api["healthcheck"]["test"])):
        assert "http://127.0.0.1:8000/api/v1/ready" in probe
        assert "/api/v1/health" not in probe
    for key, default in (("FACTORY_CONNECTOR_TIMEOUT_S", "2"), ("FACTORY_CACHE_TTL_S", "10")):
        assert api["environment"][key] == "${" + key + ":-" + default + "}"
