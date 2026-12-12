# SPDX-License-Identifier: MIT
"""Create a local Compose sim environment once, including Codespaces port URLs."""

import os
import re
import secrets
import stat
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PREFIXES = {
    "LITELLM_MASTER_KEY": "sk-",
    "LITELLM_SALT_KEY": "sk-",
    "LANGFUSE_INIT_PROJECT_PUBLIC_KEY": "pk-lf-",
    "LANGFUSE_INIT_PROJECT_SECRET_KEY": "sk-lf-",
}


def forwarded_hosts():
    name = os.environ.get("CODESPACE_NAME")
    if not name:
        return {}
    domain = os.environ.get("GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN") or "app.github.dev"
    # These strings become unquoted Compose values. Accept DNS labels only.
    for label in [name, *domain.split(".")]:
        if not re.fullmatch(r"[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?", label):
            raise ValueError("Invalid Codespaces host")
    return {
        "FACTORY_HOST": f"{name}-80.{domain}",
        "GRAFANA_PUBLIC_URL": f"https://{name}-3001.{domain}",
        "LANGFUSE_PUBLIC_URL": f"https://{name}-3002.{domain}",
        "GRAFANA_CSRF_TRUSTED_ORIGINS": f"{name}-3001.{domain}",
    }


def render(template):
    hosts = forwarded_hosts()
    lines = []
    for line in template.splitlines():
        key, sep, value = line.partition("=")
        if sep and re.fullmatch(r"[A-Z][A-Z0-9_]*", key):
            if key in hosts:
                line = f"{key}={hosts[key]}"
            elif key == "LANGFUSE_ENCRYPTION_KEY":
                line = f"{key}={secrets.token_hex(32)}"
            elif "change-me" in value:
                size = 16 if key == "SSO_COOKIE_SECRET" else 24
                line = f"{key}={PREFIXES.get(key, '')}{secrets.token_hex(size)}"
        lines.append(line)
    return "\n".join(lines) + "\n"


def initialize(root):
    destination = root / ".env"
    content = render((root / ".env.example").read_text(encoding="utf-8"))
    # Publish the complete file without following or overwriting any destination.
    # Windows rename refuses existing targets. POSIX rename would overwrite them.
    publish = os.rename if os.name == "nt" else os.link
    with tempfile.TemporaryDirectory(dir=root) as directory:
        staged = Path(directory) / ".env"
        staged.write_bytes(content.encode("utf-8"))
        staged.chmod(0o600)
        try:
            publish(staged, destination)
        except FileExistsError:
            if not stat.S_ISREG(destination.lstat().st_mode):
                raise ValueError("Expected a regular .env file") from None
            return False
    return True


if __name__ == "__main__":
    try:
        created = initialize(ROOT)
    except (OSError, ValueError):
        sys.exit("Cannot initialize .env. Check the template, Codespaces host, permissions and file type.")
    print("Created .env for the sim profile." if created else "Existing .env left unchanged.")
