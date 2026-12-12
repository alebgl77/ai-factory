# SPDX-License-Identifier: MIT
"""Exercise the demo bootstrap CLI in an isolated checkout with no real credentials."""

import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def assignments(path):
    return dict(re.findall(r"^([A-Z][A-Z0-9_]*)=(.*)$", path.read_text(encoding="utf-8"), re.MULTILINE))


class DemoEnvironmentTests(unittest.TestCase):
    def setUp(self):
        checkout = tempfile.TemporaryDirectory()
        self.addCleanup(checkout.cleanup)
        self.root = Path(checkout.name)
        self.env = self.root / ".env"
        self.template = self.root / ".env.example"
        self.script = self.root / "scripts" / "init_demo_env.py"
        self.script.parent.mkdir()
        shutil.copyfile(ROOT / ".env.example", self.template)
        shutil.copyfile(ROOT / "scripts" / self.script.name, self.script)

    def bootstrap(self, success=True, **extra):
        env = os.environ.copy()
        env.pop("CODESPACE_NAME", None)
        env.pop("GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN", None)
        result = subprocess.run([sys.executable, str(self.script)], cwd=self.root, env={**env, **extra},
                                capture_output=True, text=True, timeout=15)
        self.assertEqual(result.returncode == 0, success)
        return result.stdout + result.stderr

    def test_secret_formats_and_unchanged_demo_defaults(self):
        original = assignments(self.template)
        output = self.bootstrap()
        actual = assignments(self.env)
        self.assertEqual(actual.keys(), original.keys())
        self.assertEqual(actual["LITELLM_IMAGE"], "", "The demo must use the image pinned in Compose")
        changed = {key for key, value in original.items() if "change-me" in value} | {"LANGFUSE_ENCRYPTION_KEY"}
        self.assertEqual({key for key in original if original[key] != actual[key]}, changed)
        self.assertEqual(len({actual[key] for key in changed}), len(changed))
        for key in changed:
            self.assertNotIn("change-me", actual[key])
            self.assertNotIn(actual[key], output)
        for key in ("S3_ACCESS_KEY", "S3_SECRET_KEY"):
            self.assertRegex(actual[key], r"^[a-f0-9]{48}$")
        for key in ("LITELLM_MASTER_KEY", "LITELLM_SALT_KEY"):
            self.assertRegex(actual[key], r"^sk-[a-f0-9]{48}$")
        self.assertRegex(actual["LANGFUSE_INIT_PROJECT_PUBLIC_KEY"], r"^pk-lf-[a-f0-9]{48}$")
        self.assertRegex(actual["LANGFUSE_INIT_PROJECT_SECRET_KEY"], r"^sk-lf-[a-f0-9]{48}$")
        self.assertRegex(actual["LANGFUSE_ENCRYPTION_KEY"], r"^[a-f0-9]{64}$")
        self.assertRegex(actual["SSO_COOKIE_SECRET"], r"^[a-f0-9]{32}$")
        if os.name == "posix":
            self.assertEqual(stat.S_IMODE(self.env.stat().st_mode), 0o600)

    def test_preserve_existing_environment_even_in_codespaces(self):
        existing = b"POSTGRES_PASSWORD=change-me-keep-this\r\n"
        self.env.write_bytes(existing)
        output = self.bootstrap(CODESPACE_NAME="unit-test")
        self.assertEqual(self.env.read_bytes(), existing)
        self.assertNotIn("change-me-keep-this", output)

    def test_codespaces_hosts_and_repeat_run(self):
        self.bootstrap(CODESPACE_NAME="unit-test", GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN="ports.example")
        first = self.env.read_bytes()
        values = assignments(self.env)
        self.assertEqual(values["FACTORY_HOST"], "unit-test-80.ports.example")
        self.assertEqual(values["GRAFANA_PUBLIC_URL"], "https://unit-test-3001.ports.example")
        self.assertEqual(values["LANGFUSE_PUBLIC_URL"], "https://unit-test-3002.ports.example")
        self.assertEqual(values["GRAFANA_CSRF_TRUSTED_ORIGINS"], "unit-test-3001.ports.example")
        self.bootstrap()
        self.assertEqual(self.env.read_bytes(), first)

    def test_default_codespaces_domain(self):
        self.bootstrap(CODESPACE_NAME="unit-test")
        self.assertEqual(assignments(self.env)["FACTORY_HOST"], "unit-test-80.app.github.dev")

    def test_reject_directory_instead_of_file(self):
        self.env.mkdir()
        self.bootstrap(success=False)
        self.assertEqual(list(self.env.iterdir()), [])

    def test_reject_invalid_forwarding_domain_without_partial_file(self):
        self.bootstrap(success=False, CODESPACE_NAME="unit-test",
                       GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN="example.org\nEDGE_BIND=0.0.0.0")
        self.assertFalse(self.env.exists())

    def test_reject_symlinks_including_dangling_links(self):
        target = self.root / "untouched"
        try:
            self.env.symlink_to(target)
        except OSError:
            if os.name == "nt":
                self.skipTest("Windows requires permission to create symbolic links")
            raise
        self.bootstrap(success=False)
        self.assertFalse(target.exists())
        target.write_bytes(b"untouched")
        self.bootstrap(success=False)
        self.assertTrue(self.env.is_symlink())
        self.assertEqual(target.read_bytes(), b"untouched")
