# SPDX-License-Identifier: MIT
"""Replay a lost ERP response with Workbench and two direct ERP retry controls.

Run from a source checkout with the API dependencies installed. All stores are
temporary SQLite files. No credentials, real ERP or network calls are involved.
"""

from __future__ import annotations

import json
import sys
from collections.abc import Callable
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "api"), str(ROOT / "examples")]
try:
    import adaptive_workbench as demo
    from ai_factory_workbench import Workbench, WorkbenchError
finally:
    del sys.path[:2]


class BenchmarkFailure(Exception):
    """A scenario invariant failed, including under python -O."""


def require(condition: bool, code: str) -> None:
    if not condition:
        raise BenchmarkFailure(code)


def expect_error(operation: Callable, code: str, status: int) -> str:
    try:
        operation()
    except WorkbenchError as error:
        require((str(error), error.status) == (code, status), f"unexpected_error_for_{code}")
        return str(error)
    raise BenchmarkFailure(f"expected_{code}")


def order(revision: int, amount_minor: int) -> dict:
    return {
        "specversion": "1.0", "source": "crm-example", "id": f"example-delivery-{revision}",
        "type": "crm.opportunity.won", "subject": "example-opportunity",
        "data": {"title": "Example Atelier order", "customer_name": "Example Atelier",
                 "customer_ref": "CRM-EXAMPLE", "amount_minor": amount_minor, "currency": "EUR",
                 "record_version": revision},
    }


def readback(erp: demo.ExampleERP, references: list[str], fields: dict, receipt: dict | None = None) -> dict:
    count = erp.draft_count()
    require(count == len(set(references)) == len(references), "unexpected_draft_count")
    amounts = []
    for ref in references:
        draft = erp.read_draft(ref)
        require(draft is not None and draft.external_ref == ref and draft.state == "draft"
                and draft.fields == fields, "draft_readback_mismatch")
        if receipt is not None:
            require(receipt["id"] == draft.id and receipt["state"] == draft.state
                    and receipt["system"] == erp.target, "receipt_readback_mismatch")
        amounts.append(draft.fields["amount_minor"])
    return {"draft_count": count, "duplicates": count - 1, "amounts_minor": amounts,
            "currency": fields["currency"]}


def retry_control(path: Path, first_ref: str, fields: dict, *, fresh_key: bool) -> dict:
    """Call the same adapter directly. Vary only the reference used after the timeout."""
    erp = demo.ExampleERP(path, lose_response=True)
    try:
        erp.ensure_draft(first_ref, fields)
    except TimeoutError:
        after_timeout = erp.draft_count()
        require(after_timeout == 1, "control_draft_count_after_timeout")
    else:
        raise BenchmarkFailure("missing_control_timeout")
    erp = demo.ExampleERP(path)
    retry_ref = first_ref + "-retry" if fresh_key else first_ref
    erp.ensure_draft(retry_ref, fields)
    after_recovery = erp.draft_count()
    references = [first_ref, retry_ref] if fresh_key else [first_ref]
    require(after_recovery == len(references),
            "fresh_key_did_not_duplicate" if fresh_key else "same_key_not_idempotent")
    erp.ensure_draft(retry_ref, fields)  # Replay the recovery reference unchanged.
    return {"drafts_after_timeout": after_timeout, "drafts_after_recovery": after_recovery,
            **readback(erp, references, fields)}


def run() -> dict:
    with TemporaryDirectory(prefix="ai-factory-erp-") as directory:
        root = Path(directory)

        def reopen(provider: demo.ExampleERP) -> Workbench:
            return Workbench(root / "workbench.sqlite3", mode="protected_demo", clock=lambda: demo.NOW,
                             workspace=demo.WORKSPACE, customers=demo.CUSTOMERS, crm_source="crm-example",
                             connector=provider, defer_execution=True)

        erp = demo.ExampleERP(root / "erp.sqlite3", lose_response=True)
        engine = reopen(erp)
        profile = demo.get_profile("governance").snapshot()
        first = engine.submit(order(1, 128_900), demo.PROPOSER, profile=profile)
        case_id = first["id"]
        queued = demo.approve_in_host(engine, first)
        require(first["action"]["fields"]["amount_minor"] == 128_900 and queued["status"] == "applying"
                and engine.pending_execution_ids() == [case_id]
                and erp.draft_count() == 0, "initial_approval_not_deferred")

        revised = engine.submit(order(2, 129_900), demo.PROPOSER, profile=profile)
        require(revised["id"] == case_id and (first["revision"], revised["revision"]) == (1, 2)
                and first["proposal_hash"] != revised["proposal_hash"] and revised["status"] == "waiting_review"
                and not engine.pending_execution_ids(), "revision_did_not_revoke_pending_execution")
        fields = revised["action"]["fields"]
        require(fields == {"customer_id": "erp-example", "crm_opportunity": "example-opportunity",
                           "amount_minor": 129_900, "currency": "EUR"}, "incorrect_revised_order")
        stale = expect_error(lambda: demo.approve_in_host(engine, first), "stale_proposal", 409)
        blocked = expect_error(lambda: engine.reconcile_pending(case_id), "no_pending_execution", 409)
        before_approval = erp.draft_count()
        waiting = engine.history(case_id, demo.REVIEWER)
        require(before_approval == 0 and waiting["status"] == "waiting_review" and waiting["receipt"] is None
                and [entry["revision"] for entry in waiting["decisions"]] == [1], "unapproved_revision_applied")

        queued = demo.approve_in_host(engine, revised)
        require(queued["status"] == "applying" and erp.draft_count() == 0, "revision_not_deferred")
        timeout = expect_error(lambda: engine.reconcile_pending(case_id), "outcome_unknown_retry_same_approval", 503)
        after_timeout = erp.draft_count()
        require(after_timeout == 1, "draft_count_after_timeout")

        erp = demo.ExampleERP(root / "erp.sqlite3")
        engine = reopen(erp)
        require(engine.pending_execution_ids() == [case_id], "lost_pending_execution")
        recovered = engine.reconcile_pending(case_id)
        after_recovery = erp.draft_count()
        require(recovered["case_id"] == case_id and recovered["status"] == "executed"
                and after_recovery == 1, "recovery_failed")
        replay = engine.reconcile_pending(case_id)
        history = engine.history(case_id, demo.REVIEWER)
        stable = replay == recovered and history["status"] == "executed" and history["receipt"] == recovered["receipt"]
        require(stable and not engine.pending_execution_ids(), "unstable_replay")
        decisions = []
        require(len(history["decisions"]) == 2, "decision_count")
        for case, decision in zip((first, revised), reversed(history["decisions"]), strict=True):
            matches = decision["proposal_hash"] == case["proposal_hash"]
            require(matches and decision["revision"] == case["revision"] and decision["decision"] == "approve"
                    and decision["actor"] == demo.REVIEWER.actor and bool(decision["rationale"]),
                    "decision_trace_mismatch")
            decisions.append({"revision": decision["revision"], "decision": decision["decision"],
                              "actor": decision["actor"], "proposal_hash_matches": matches})
        ref = recovered["receipt"]["external_ref"]
        workbench = {
            "stale_approval_error": stale, "unapproved_execution_error": blocked,
            "drafts_before_reapproval": before_approval, "timeout_error": timeout,
            "drafts_after_timeout": after_timeout, "drafts_after_recovery": after_recovery,
            "receipt_stable": stable, "decisions": decisions, **readback(erp, [ref], fields, recovered["receipt"]),
        }
        return {
            "workbench": workbench,
            "same_key_control": retry_control(root / "same-key.sqlite3", ref, fields, fresh_key=False),
            "fresh_key_control": retry_control(root / "fresh-key.sqlite3", ref, fields, fresh_key=True),
        }


def main() -> int:
    report = {"schema_version": 1, "scenario": "synthetic_erp_response_loss", "passed": False}
    try:
        report.update(run())
        report["passed"] = True
    except (BenchmarkFailure, WorkbenchError) as error:
        report["error"] = str(error)
    print(json.dumps(report, sort_keys=True, indent=2))
    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
