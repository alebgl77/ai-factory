# SPDX-License-Identifier: MIT
"""Reproduce the browser data and check what survives a lost ERP response."""

import hashlib
import io
import json
import sys
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
try:
    import build_erp_replay as replay
    from benchmark_erp import BenchmarkFailure
finally:
    sys.path.pop(0)


class ERPReplayTests(unittest.TestCase):
    def test_browser_payload_matches_offline_run_and_checksum(self):
        output = io.StringIO()
        with patch("socket.socket.connect", side_effect=AssertionError("network call")), redirect_stdout(output):
            self.assertEqual(replay.main(["--json"]), 0)
            self.assertEqual(replay.main(["--check"]), 0)
        data = json.loads(output.getvalue())
        source = replay.OUTPUT.read_text(encoding="utf-8")
        payload = source.split("window.FactoryERPReplay = ", 1)[1].removesuffix(";\n")
        self.assertEqual(json.loads(payload), data)
        self.assertTrue(data["synthetic"])
        self.assertEqual(data["schema_version"], 1)
        self.assertEqual((data["original_minor"], data["corrected_minor"], data["currency"]),
                         (128_900, 129_900, "EUR"))
        expected = data.pop("sha256")
        canonical = json.dumps(data, sort_keys=True, separators=(",", ":")).encode("utf-8")
        self.assertEqual(hashlib.sha256(canonical).hexdigest(), expected)
        for private in ("actor", "rationale", "case_id", "external_ref", "customer_id", "proposal_hash"):
            self.assertNotIn(f'"{private}"', payload)

        traces = data["traces"]
        self.assertEqual(len(traces), 5)
        for name, count, amount, approved in (
            ("workbench", 1, 129_900, [1, 2]),
            ("same_key_control", 1, 129_900, None),
            ("fresh_key_control", 2, 129_900, None),
            ("after_commit_submit", 1, 128_900, [1]),
            ("after_commit_sync", 1, 128_900, [1]),
        ):
            with self.subTest(path=name):
                row = traces[name]
                self.assertEqual(row["drafts_after_timeout"], 1)
                self.assertEqual(row["drafts_after_recovery"], count)
                self.assertEqual(row["draft_count"], count)
                self.assertEqual(row["duplicates"], count - 1)
                self.assertEqual(row["amounts_minor"], [amount] * count)
                self.assertEqual(row["approved_revisions"], approved)
                self.assertIs(row["receipt_stable"], True if name == "workbench" else None)

        self.assertEqual(traces["workbench"]["drafts_before_reapproval"], 0)
        self.assertEqual(traces["workbench"]["stale_approval_error"], "stale_proposal")
        direct = traces["after_commit_submit"]
        self.assertEqual(direct["correction"], "409 reconciliation_required")
        self.assertEqual(direct["queue_after_restart"], "pending_execution")
        self.assertEqual(direct["status_after_recovery_attempt"], "executed")
        self.assertEqual(direct["queue_after_recovery_attempt"], [])
        self.assertIs(direct["hold_recorded"], False)
        synced = traces["after_commit_sync"]
        self.assertEqual(synced["queue_after_restart"], "reconciliation_required")
        self.assertEqual(synced["recovery_result"], "reconciliation_required")
        self.assertEqual(synced["status_after_recovery_attempt"], "applying")
        self.assertEqual(synced["queue_after_recovery_attempt"], ["reconciliation_required"])
        self.assertIs(synced["hold_recorded"], True)

    def test_check_rejects_missing_or_modified_asset_without_repair(self):
        with TemporaryDirectory() as directory:
            dest = Path(directory) / "erp-replay-data.js"
            with patch.object(replay, "OUTPUT", dest), redirect_stderr(io.StringIO()):
                self.assertEqual(replay.main(["--check"]), 1)
                self.assertFalse(dest.exists())
                self.assertEqual(replay.main([]), 0)
                bad = dest.read_bytes().replace(b'"draft_count": 2', b'"draft_count": 1')
                dest.write_bytes(bad)
                self.assertEqual(replay.main(["--check"]), 1)
                self.assertEqual(dest.read_bytes(), bad)

    def test_lost_hold_breaks_the_replay(self):
        with TemporaryDirectory() as directory:
            with patch.object(replay.Workbench, "recovery_queue",
                              return_value={"cases": [{"recovery": "pending_execution"}]}):
                with self.assertRaisesRegex(BenchmarkFailure, "unexpected_queue"):
                    replay.late_update(Path(directory), sync=True)

    def test_wrong_approval_revision_breaks_the_replay(self):
        original = replay.Workbench.history

        def changed(engine, case_id, actor):
            history = original(engine, case_id, actor)
            history["decisions"][0]["revision"] = 2
            return history

        with TemporaryDirectory() as directory:
            with patch.object(replay.Workbench, "history", changed):
                with self.assertRaisesRegex(BenchmarkFailure, "wrong_late_approval"):
                    replay.late_update(Path(directory), sync=False)

    def test_receipt_must_match_the_recovered_case(self):
        original = replay.Workbench.history

        def changed(engine, case_id, actor):
            history = original(engine, case_id, actor)
            history["receipt"]["external_ref"] = "another-draft"
            return history

        with TemporaryDirectory() as directory:
            with patch.object(replay.Workbench, "history", changed):
                with self.assertRaisesRegex(BenchmarkFailure, "unexpected_receipt"):
                    replay.late_update(Path(directory), sync=False)


if __name__ == "__main__":
    unittest.main()
