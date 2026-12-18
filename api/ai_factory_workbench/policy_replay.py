# SPDX-License-Identifier: MIT
"""Compare approval paths on one stored revision, without claiming or authorizing it."""

from __future__ import annotations

import re
from typing import Any

from ._hashing import digest
from .profiles import DRAFT_ACTION, REVIEW_KINDS, WorkProfile

_LEVELS = ("advisory", "human_review", "delegated_draft")


def _hold(record: dict, snapshot: dict, draft_source_allowed: bool) -> str | None:
    if record.get("crm_reconciliation_required"):
        return "reconciliation_required"
    if record.get("crm_unconfirmed"):
        return "crm_sync_incomplete"
    if record["status"] == "applying":
        return "execution_pending"
    if (record["status"] != "waiting_review" or record.get("receipt") is not None
            or record.get("decision") is not None):
        return "case_closed"
    if record.get("profile") is not None and record["profile"] != snapshot:
        return "profile_mismatch"
    action = record.get("action")
    if record["kind"] == "action":
        if (not draft_source_allowed or record.get("source") == "portfolio-review" or not isinstance(action, dict)
                or action.get("type") != DRAFT_ACTION or not isinstance(action.get("fields"), dict)):
            return "unsupported_action"
    elif action is not None or record["kind"] not in REVIEW_KINDS:
        return "unsupported_action"
    return None


def missing_evidence(record: dict, profile: WorkProfile) -> list[str]:
    """Keep evidence gaps visible after a decision without reopening the case."""
    # WorkProfile.prepare writes named evidence for SDK reviews. CRM submissions
    # instead carry the verified opportunity, customer match and proposed effect.
    evidence = record.get("evidence")
    if not isinstance(evidence, list) or not all(isinstance(item, str) for item in evidence):
        return ["evidence"]
    action = record.get("action")
    if (record["kind"] == "action" and isinstance(action, dict)
            and action.get("type") == DRAFT_ACTION and isinstance(action.get("fields"), dict)):
        fields = action["fields"]
        missing = []
        if (not record.get("source") or not record.get("subject")
                or fields.get("crm_opportunity") != record["subject"]):
            missing.append("record_ref")
        if not isinstance(fields.get("customer_id"), str) or not fields["customer_id"].strip():
            missing.append("observed_state")
        if (type(fields.get("amount_minor")) is not int or not 1 <= fields["amount_minor"] <= 100_000_000_000
                or not isinstance(fields.get("currency"), str) or not re.fullmatch("[A-Z]{3}", fields["currency"])):
            missing.append("expected_effect")
        if len(evidence) != 3 or not all(item.strip() for item in evidence):
            missing.append("evidence")
        return missing
    if record.get("source") == "sdk-review" and record.get("profile") == profile.snapshot():
        named = {}
        for item in evidence:
            name, _, value = item.partition(":")
            if value.strip():
                named[name] = value
        return list(profile.missing_evidence(named))
    return [] if any(item.strip() for item in evidence) else ["evidence"]


def _path(level: str, record: dict, profile: WorkProfile) -> tuple[str, str]:
    if level == "advisory":
        return "suggestion", "advisory_only"
    if level == "human_review":
        return "human_required", "independent_review"
    if record.get("profile") is None:
        return "human_required", "profile_unbound"
    disposition = profile.channel_disposition(
        channel="service", kind=record["kind"], service_identity=True,
        action_type=(record.get("action") or {}).get("type"),
    )
    if disposition != "review_ready":
        return "human_required", "profile_restricts_service"
    return "service_eligible", "service_draft"


def replay_case(record: dict, profile: WorkProfile, *, expired: bool,
                draft_source_allowed: bool = True) -> dict[str, Any]:
    """Project a trusted store record. The caller must enforce workspace and case access.

    Service eligibility assumes an independent, authorized identity and a verified relay.
    This function has no access to either and produces no approval or execution token.
    """
    snapshot = profile.snapshot()
    hold = _hold(record, snapshot, draft_source_allowed)
    missing = missing_evidence(record, profile)
    variants = []
    for variant in ("current", "missing_evidence", "expired"):
        reason = hold
        gaps = missing
        if not reason:
            if expired or variant == "expired":
                reason = "proposal_expired"
            elif missing or variant == "missing_evidence":
                reason = "missing_evidence"
                gaps = missing or ["evidence"]
        fingerprint = digest({
            "version": 1, "proposal_hash": record["proposal_hash"], "revision": record["revision"],
            "profile": snapshot, "bound_profile": record.get("profile"),
            "status": record["status"], "variant": variant,
            "hold": reason, "missing_evidence": gaps,
        })
        levels = []
        for level in _LEVELS:
            outcome, explanation = ("blocked", reason) if reason else _path(level, record, profile)
            levels.append({"level": level, "outcome": outcome, "reason": explanation,
                           "missing_evidence": list(gaps)})
        variants.append({"id": variant, "scenario_hash": fingerprint, "levels": levels})
    return {"simulation": True, "profile": snapshot, "variants": variants}
