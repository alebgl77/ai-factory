# SPDX-License-Identifier: MIT
"""Verify the offline ERP benchmark and prove that regressions fail its CLI."""

import io
import json
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
try:
    import benchmark_erp as benchmark
finally:
    sys.path.pop(0)


class ERPBenchmarkTests(unittest.TestCase):
    def invoke(self, expected_exit=0):
        output = io.StringIO()
        with patch("socket.socket.connect", side_effect=AssertionError("network call")), redirect_stdout(output):
            self.assertEqual(benchmark.main(), expected_exit)
        report = json.loads(output.getvalue())
        self.assertIs(report["passed"], expected_exit == 0)
        return report

    def test_repeatable_order_recovery_and_direct_erp_controls(self):
        result = self.invoke()
        self.assertEqual(result, self.invoke())
        self.assertEqual(result["schema_version"], 1)
        governed = result["workbench"]
        self.assertEqual(governed["stale_approval_error"], "stale_proposal")
        self.assertEqual(governed["unapproved_execution_error"], "no_pending_execution")
        self.assertEqual(governed["drafts_before_reapproval"], 0)
        self.assertEqual(governed["timeout_error"], "outcome_unknown_retry_same_approval")
        self.assertTrue(governed["receipt_stable"])
        self.assertEqual([d["revision"] for d in governed["decisions"]], [1, 2])
        for decision in governed["decisions"]:
            self.assertTrue(decision["proposal_hash_matches"])
            self.assertEqual(decision["actor"], benchmark.demo.REVIEWER.actor)
            self.assertEqual(decision["decision"], "approve")
        for branch, count in ((governed, 1), (result["same_key_control"], 1), (result["fresh_key_control"], 2)):
            self.assertEqual(branch["drafts_after_timeout"], 1)
            self.assertEqual(branch["drafts_after_recovery"], count)
            self.assertEqual(branch["draft_count"], count)
            self.assertEqual(branch["duplicates"], count - 1)
            self.assertEqual(branch["currency"], "EUR")
            self.assertEqual(branch["amounts_minor"], [129_900] * count)

    def test_execution_before_new_approval_fails(self):
        with patch.object(benchmark.Workbench, "reconcile_pending", return_value={"status": "executed"}):
            self.assertEqual(self.invoke(1)["error"], "expected_no_pending_execution")

    def test_timeout_without_a_committed_draft_fails(self):
        with patch.object(benchmark.demo.ExampleERP, "ensure_draft", side_effect=TimeoutError):
            self.assertEqual(self.invoke(1)["error"], "draft_count_after_timeout")

    def test_duplicate_after_the_original_commit_fails(self):
        ensure = benchmark.demo.ExampleERP.ensure_draft

        def duplicate(erp, ref, fields):
            try:
                ensure(erp, ref, fields)
            except TimeoutError:
                ensure(erp, ref + "-unexpected", fields)
                raise

        with patch.object(benchmark.demo.ExampleERP, "ensure_draft", duplicate):
            self.assertEqual(self.invoke(1)["error"], "draft_count_after_timeout")

    def test_same_key_control_detects_loss_of_erp_uniqueness(self):
        ensure = benchmark.demo.ExampleERP.ensure_draft

        def ignore_reference(erp, ref, fields):
            if erp.path.name == "same-key.sqlite3" and erp.read_draft(ref) is not None:
                ref += "-unexpected"
            ensure(erp, ref, fields)

        with patch.object(benchmark.demo.ExampleERP, "ensure_draft", ignore_reference):
            self.assertEqual(self.invoke(1)["error"], "same_key_not_idempotent")

    def test_wrong_approval_hash_fails(self):
        history = benchmark.Workbench.history

        def mismatched(engine, case_id, actor):
            result = history(engine, case_id, actor)
            result["decisions"][0]["proposal_hash"] = "0" * 64
            return result

        with patch.object(benchmark.Workbench, "history", mismatched):
            self.assertEqual(self.invoke(1)["error"], "decision_trace_mismatch")

    def test_receipt_changed_on_replay_fails(self):
        reconcile = benchmark.Workbench.reconcile_pending
        recovered = False

        def replay(engine, case_id):
            nonlocal recovered
            result = reconcile(engine, case_id)
            if recovered:
                result["receipt"]["id"] = "different-draft"
            recovered = True
            return result

        with patch.object(benchmark.Workbench, "reconcile_pending", replay):
            self.assertEqual(self.invoke(1)["error"], "unstable_replay")

    def test_changed_amount_on_recovery_fails(self):
        read = benchmark.demo.ExampleERP.read_draft

        def changed(erp, ref):
            draft = read(erp, ref)
            if draft:
                draft.fields["amount_minor"] += 1
            return draft

        with patch.object(benchmark.demo.ExampleERP, "read_draft", changed):
            self.assertEqual(self.invoke(1)["error"], "draft_readback_conflict")


if __name__ == "__main__":
    unittest.main()
