# SPDX-License-Identifier: MIT
"""Reproduce the five synthetic ERP paths and publish only their public readbacks."""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from datetime import timedelta
from pathlib import Path
from tempfile import TemporaryDirectory

from benchmark_erp import Workbench, demo, expect_error, order, readback, require, run
from ai_factory_workbench.crm import CRMOpportunity, sync_opportunities

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "dashboard/assets/erp-replay-data.js"
ADMIN = demo.Actor("demo-auditor", frozenset({"admin"}))
HOLD = "reconciliation_required"
ORIGINAL, CORRECTED = 128_900, 129_900


class PriceFeed:
    """Two versions of one opportunity, a second apart in the synthetic feed."""

    source = "example/atelier"

    def opportunities(self, start, end):
        for offset, cents in enumerate((ORIGINAL, CORRECTED)):
            when = demo.NOW + timedelta(seconds=offset)
            if start <= when < end:
                yield CRMOpportunity("example-opportunity", when, True, "Example Atelier order",
                                     "CRM-EXAMPLE", "Example Atelier", f"{cents // 100}.{cents % 100:02}", "EUR")


def late_update(path: Path, *, sync: bool) -> dict:
    """Inject a correction between the ERP commit and the lost response."""
    customer = dict(demo.CUSTOMERS[0])
    if sync:
        customer["reference"] = f"{PriceFeed.source}/CRM-EXAMPLE"
    profile = demo.get_profile("governance").snapshot()

    def connect(erp: demo.ExampleERP) -> Workbench:
        return Workbench(path / "work.sqlite", mode="protected_demo", clock=lambda: demo.NOW,
                         workspace=demo.WORKSPACE, customers=[customer], connector=erp,
                         crm_source="crm-example", crm_sources=[PriceFeed.source], defer_execution=True)

    def update(revision: int):
        if sync:
            return sync_opportunities(engine, PriceFeed(), demo.PROPOSER, since=demo.NOW,
                                      until=demo.NOW + timedelta(seconds=revision), profile=profile)
        amount = ORIGINAL if revision == 1 else CORRECTED
        return engine.submit(order(revision, amount), demo.PROPOSER, profile=profile)

    class InterruptedERP(demo.ExampleERP):
        def ensure_draft(self, external_ref: str, fields: dict) -> None:
            super().ensure_draft(external_ref, fields)
            self.ref = external_ref
            require(self.draft_count() == 1, "draft_not_committed")
            if sync:
                require(update(2).reconciliation_required == 1, "missing_sync_hold")
            else:
                expect_error(lambda: update(2), HOLD, 409)
            raise TimeoutError("Response lost after CRM correction")

    erp = InterruptedERP(path / "erp.sqlite")
    engine = connect(erp)
    update(1)
    case, = engine.cases(demo.REVIEWER)
    case_id = case["id"]
    fields = case["action"]["fields"]
    require(fields["amount_minor"] == ORIGINAL and fields["currency"] == "EUR", "wrong_initial_amount")
    demo.approve_in_host(engine, case)
    timeout = expect_error(lambda: engine.reconcile_pending(case_id),
                           "outcome_unknown_retry_same_approval", 503)
    after_timeout = erp.draft_count()
    require(after_timeout == 1, "wrong_count_after_timeout")

    reader = demo.ExampleERP(erp.path)
    engine = connect(reader)
    entry, = engine.recovery_queue(ADMIN)["cases"]
    require(entry["recovery"] == (HOLD if sync else "pending_execution")
            and entry["case_id"] == case_id and entry["revision"] == case["revision"], "unexpected_queue")
    require(engine.pending_execution_ids() == ([] if sync else [case_id]), "unexpected_pending")
    if sync:
        recovery = expect_error(lambda: engine.reconcile_pending(case_id), HOLD, 409)
        receipt = None
    else:
        recovered = engine.reconcile_pending(case_id)
        recovery = recovered["status"]
        receipt = recovered["receipt"]
        require(recovery == "executed" and recovered["case_id"] == case_id
                and receipt["external_ref"] == erp.ref, "wrong_recovery")
        expect_error(lambda: update(2), HOLD, 409)

    history = engine.history(case_id, demo.REVIEWER)
    remaining = [row["recovery"] for row in engine.recovery_queue(ADMIN)["cases"]]
    require(remaining == ([HOLD] if sync else []), "unexpected_final_queue")
    decision, = history["decisions"]
    require(decision["revision"] == case["revision"] == 1 and decision["decision"] == "approve"
            and decision["proposal_hash"] == case["proposal_hash"]
            and decision["actor"] == demo.REVIEWER.actor, "wrong_late_approval")
    require(history["receipt"] == receipt, "unexpected_receipt")
    require(history["status"] == ("applying" if sync else "executed"), "unexpected_status")
    require(history.get(HOLD, False) is sync, "unexpected_hold")
    checked = readback(reader, [erp.ref], fields, history["receipt"])
    return {
        "draft_count": checked["draft_count"], "amounts_minor": checked["amounts_minor"],
        "duplicates": checked["duplicates"],
        "approved_revisions": [decision["revision"]], "receipt_stable": None,
        "correction": "sync_hold" if sync else "409 reconciliation_required",
        "timeout_error": timeout, "drafts_after_timeout": after_timeout,
        "drafts_after_recovery": reader.draft_count(),
        "queue_after_restart": entry["recovery"], "recovery_result": recovery,
        "queue_after_recovery_attempt": remaining,
        "status_after_recovery_attempt": history["status"], "hold_recorded": history.get(HOLD, False),
    }


def replay() -> dict:
    """Project the benchmark explicitly. No actor, receipt ID or rationale leaves the test."""
    traces = {}
    benchmark = run()
    for name in ("workbench", "same_key_control", "fresh_key_control"):
        row = benchmark[name]
        require(row["currency"] == "EUR" and row["amounts_minor"] == [CORRECTED] * row["draft_count"],
                "inconsistent_control_amount")
        traces[name] = {key: row[key] for key in ("draft_count", "amounts_minor", "duplicates",
                                                   "drafts_after_timeout", "drafts_after_recovery")}
        traces[name].update(approved_revisions=None, receipt_stable=None)
    governed = benchmark["workbench"]
    traces["workbench"].update(
        approved_revisions=[d["revision"] for d in governed["decisions"]],
        receipt_stable=governed["receipt_stable"], stale_approval_error=governed["stale_approval_error"],
        drafts_before_reapproval=governed["drafts_before_reapproval"], timeout_error=governed["timeout_error"],
    )
    for channel in ("submit", "sync"):
        with TemporaryDirectory(prefix="ai-factory-replay-") as directory:
            traces[f"after_commit_{channel}"] = late_update(Path(directory), sync=channel == "sync")

    data = {"schema_version": 1, "synthetic": True, "currency": "EUR",
            "original_minor": ORIGINAL, "corrected_minor": CORRECTED, "traces": traces}
    canonical = json.dumps(data, sort_keys=True, separators=(",", ":"), allow_nan=False)
    data["sha256"] = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
    return data


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="Fail if the browser data is missing or stale.")
    mode.add_argument("--json", action="store_true", help="Print all five traces without changing any files.")
    args = parser.parse_args(argv)
    payload = json.dumps(replay(), sort_keys=True, indent=2, allow_nan=False)
    if args.json:
        print(payload)
        return 0
    generated = ("/* SPDX-License-Identifier: MIT */\n// Generated by scripts/build_erp_replay.py.\n"
                 f"window.FactoryERPReplay = {payload};\n")
    if args.check:
        if not OUTPUT.is_file() or OUTPUT.read_text(encoding="utf-8") != generated:
            print("Run python scripts/build_erp_replay.py to refresh the ERP replay.", file=sys.stderr)
            return 1
    else:
        OUTPUT.write_text(generated, encoding="utf-8", newline="\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
