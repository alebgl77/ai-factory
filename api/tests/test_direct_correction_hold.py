"""A late correction refused by direct submission leaves the same durable hold as a CRM sync."""

import pytest

from ai_factory_workbench import Actor, Workbench, WorkbenchError

PROPOSER = Actor("proposer", frozenset({"editor"}))
REVIEWER = Actor("reviewer", frozenset({"approver"}))
ADMIN = Actor("admin", frozenset({"admin"}))
CUSTOMERS = ({"id": "erp-1", "tenant": "orders", "name": "Acme", "reference": "CRM-ACME"},)


def won(version: int, amount: int) -> dict:
    return {"specversion": "1.0", "source": "crm-orders", "id": f"delivery-{version}", "type": "crm.opportunity.won",
            "subject": "deal", "data": {"title": "Acme order", "customer_name": "Acme", "customer_ref": "CRM-ACME",
                                        "amount_minor": amount, "currency": "EUR", "record_version": version}}


def engine(tmp_path) -> Workbench:
    return Workbench(tmp_path / "wb.sqlite3", mode="protected_demo", workspace="orders", crm_source="crm-orders",
                     customers=CUSTOMERS, defer_execution=True)


@pytest.mark.parametrize("ack_lost", [False, True])
def test_direct_correction_after_erp_write_is_durably_held(tmp_path, monkeypatch, ack_lost):
    wb = engine(tmp_path)
    case = wb.submit(won(1, 128_900), PROPOSER)
    wb.decide(case["id"], REVIEWER, decision="approve", revision=1, proposal_hash=case["proposal_hash"],
              rationale="Reviewed")
    if ack_lost:
        original = wb.store.create_draft

        def lost(*args, **kwargs):
            original(*args, **kwargs)
            raise TimeoutError

        monkeypatch.setattr(wb.store, "create_draft", lost)
        with pytest.raises(WorkbenchError, match="outcome_unknown_retry_same_approval"):
            wb.reconcile_pending(case["id"])
        monkeypatch.undo()
    else:
        assert wb.reconcile_pending(case["id"])["status"] == "executed"

    for _ in range(2):  # Refusal stays a 409, and a replay is idempotent.
        with pytest.raises(WorkbenchError, match="^reconciliation_required$") as refused:
            wb.submit(won(2, 129_900), PROPOSER)
        assert refused.value.status == 409

    restarted = engine(tmp_path)
    assert restarted.get_case(case["id"], REVIEWER)["reconciliation_required"] is True
    assert restarted.history(case["id"], REVIEWER)["reconciliation_required"] is True
    assert restarted.pending_execution_ids() == []
    assert [row["recovery"] for row in restarted.recovery_queue(ADMIN)["cases"]] == ["reconciliation_required"]
    with pytest.raises(WorkbenchError, match="reconciliation_required"):
        restarted.reconcile_pending(case["id"])
    drafts = restarted.store.draft_count()
    assert drafts == 1  # the 1289 draft exists; the 1299 correction is tracked, not silently dropped
