# SPDX-License-Identifier: MIT
"""Read a bounded decision timeline without opening an execution path."""

from __future__ import annotations

import datetime as dt
import json
from typing import Any

from ._hashing import digest
from .identity import WorkActor
from .policy_replay import replay_case
from .profiles import WorkProfile
from .service import Workbench
from .store import WorkbenchError

_HISTORY_LIMIT = 100


def _project(engine: Workbench, profile: WorkProfile, now: dt.datetime, record: dict, decisions: list) -> dict:
    expired = engine._expired(record, now)
    replay = replay_case(record, profile, expired=expired,
                         draft_source_allowed=engine._allows_draft_source(record["source"]))
    # All levels share the same source, policy binding and evidence checks.
    current = replay["variants"][0]["levels"][0]
    status = record["status"]
    evidence = record["evidence"]
    receipt = record["receipt"]
    action = record["action"]
    fields = action.get("fields") if isinstance(action, dict) else None
    if not isinstance(fields, dict) or current["reason"] == "unsupported_action":
        fields = {}
    exceptions = []
    if current["reason"] in {"profile_mismatch", "unsupported_action"}:
        exceptions.append(current["reason"])
    if not evidence or current["missing_evidence"]:
        exceptions.append("missing_evidence")
    if record["kind"] == "undocumented":
        exceptions.append("undocumented")
    if expired:
        exceptions.append("approval_expired")
    if record.get("crm_reconciliation_required"):
        exceptions.append("reconciliation_required")
    if record.get("crm_unconfirmed"):
        exceptions.append("crm_unconfirmed")
    if status == "applying":
        exceptions.append("pending_execution")
    elif status == "executed" and not receipt:
        exceptions.append("missing_receipt")
    elif status in {"rejected", "changes_requested", "withdrawn"}:
        exceptions.append(status)

    # Never copy a case or its action, rationale, provenance or raw evidence into an export.
    return {
        "case_id": record["id"], "kind": record["kind"], "status": status,
        "revision": record["revision"], "created_at": record["created_at"],
        "proposal_hash": record["proposal_hash"], "decision": record["decision"],
        "exceptions": exceptions, "evidence_count": len(evidence),
        "evidence_hashes": [digest(item) for item in evidence],
        "receipt_hash": digest(receipt) if receipt else None,
        "amount_minor": fields.get("amount_minor"), "currency": fields.get("currency"),
        "decisions": decisions[:_HISTORY_LIMIT], "history_truncated": len(decisions) > _HISTORY_LIMIT,
        "usage": None, "replay": replay,
    }


def observe(engine: Workbench, actor: WorkActor, profile: WorkProfile, *, limit: int = 100) -> dict[str, Any]:
    """Newest visible proposals or decisions first, including completed cases.

    The Workbench store has no token ledger. HTTP may add the caller's own
    usage from the separate activity journal, which has case-level links only.
    """
    engine.check_access(actor)
    if type(limit) is not int or not 1 <= limit <= 100:
        raise WorkbenchError("invalid_request", 422)
    now = engine.clock()
    with engine.store.read_existing() as db:
        # The primary key (case_id, revision) supports bounded reverse reads.
        # Page the cases before expanding their histories, in one snapshot.
        rows = [] if db is None else db.execute(f"""
            SELECT page.record, (
                SELECT json_group_array(json_object(
                    'revision', revision, 'proposal_hash', proposal_hash,
                    'decision', decision, 'created_at', created_at
                )) FROM (
                    SELECT revision, proposal_hash, decision, created_at FROM decisions
                    WHERE case_id = page.id ORDER BY revision DESC LIMIT ?
                )
            ) AS history FROM (
                SELECT id, record FROM cases WHERE {engine._visible_cases()}
                ORDER BY max(json_extract(record, '$.created_at'), coalesce((
                    SELECT created_at FROM decisions WHERE case_id = cases.id
                    ORDER BY revision DESC LIMIT 1
                ), '')) DESC, id LIMIT ?
            ) AS page
        """, (_HISTORY_LIMIT + 1, actor.authenticated, limit + 1)).fetchall()
    cases = [_project(engine, profile, now, json.loads(row["record"]), json.loads(row["history"]))
             for row in rows[:limit]]
    return {"schema_version": 1, "mode": engine.mode, "truncated": len(rows) > limit,
            "activity": None, "cases": cases}
