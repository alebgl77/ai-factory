# SPDX-License-Identifier: MIT
"""Replay real Workbench records and keep the offline projections reproducible."""

import json
import runpy
import unittest
from copy import deepcopy
from dataclasses import replace
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory

from ai_factory_workbench import Actor, Workbench
from ai_factory_workbench.policy_replay import missing_evidence, replay_case
from ai_factory_workbench.profiles import get_profile

EDITOR = Actor("sensitive-editor", frozenset({"editor"}))
OPERATIONS = get_profile("operations")
GOVERNANCE = get_profile("governance")
NOW = datetime(2026, 11, 6, 10, tzinfo=timezone.utc)


def current(report):
    return report["variants"][0]["levels"]


class ReplayTests(unittest.TestCase):
    def setUp(self):
        root = TemporaryDirectory()
        self.addCleanup(root.cleanup)
        self.engine = Workbench(Path(root.name) / "workbench.sqlite3", mode="protected_demo",
                                defer_execution=True, clock=lambda: NOW)
        case = self.engine.submit({
            "specversion": "1.0", "type": "crm.opportunity.won", "source": "crm-sim",
            "id": "delivery-1", "subject": "opportunity-42",
            "data": {"title": "Private sale", "customer_name": "Atelier Acme",
                     "customer_ref": "CRM-ACME", "amount_minor": 129900,
                     "currency": "EUR", "record_version": 1},
        }, EDITOR, profile=OPERATIONS.snapshot())
        self.draft = self.load(case["id"])

    def load(self, case_id):
        with self.engine.store.read_existing() as db:
            return self.engine._load_visible_case(db, case_id, EDITOR)

    def test_same_revision_replayed_three_ways_without_writes_or_private_fields(self):
        original = deepcopy(self.draft)
        report = replay_case(self.draft, OPERATIONS, expired=False)
        self.assertEqual(report, replay_case(self.draft, OPERATIONS, expired=False))
        self.assertIs(report["simulation"], True)
        self.assertEqual(report["profile"], OPERATIONS.snapshot())
        self.assertEqual([v["id"] for v in report["variants"]], ["current", "missing_evidence", "expired"])
        self.assertEqual(len({v["scenario_hash"] for v in report["variants"]}), 3)
        for variant in report["variants"]:
            self.assertRegex(variant["scenario_hash"], r"^[0-9a-f]{64}$")
            self.assertEqual([r["level"] for r in variant["levels"]],
                             ["advisory", "human_review", "delegated_draft"])
        self.assertEqual([r["outcome"] for r in current(report)], ["suggestion", "human_required", "service_eligible"])
        for variant, reason in zip(report["variants"][1:], ("missing_evidence", "proposal_expired"), strict=True):
            self.assertEqual({(r["outcome"], r["reason"]) for r in variant["levels"]}, {("blocked", reason)})
        for secret in ("Private sale", "sensitive-editor", "opportunity-42", "erp-acme", original["proposal_hash"]):
            self.assertNotIn(secret, json.dumps(report))
        self.assertEqual(original, self.draft)
        self.assertEqual(original, self.load(original["id"]))
        self.assertEqual(self.engine.pending_execution_ids(), [])
        self.assertEqual(self.engine.store.draft_count(), 0)

    def test_revision_and_binding_affect_the_replay_fingerprint(self):
        def fingerprint(**changes):
            return replay_case({**self.draft, **changes}, OPERATIONS, expired=False)["variants"][0]["scenario_hash"]

        self.assertEqual(len({fingerprint(), fingerprint(revision=2), fingerprint(profile=None),
                              fingerprint(proposal_hash="a" * 64)}), 4)

    def test_no_delegation_without_an_exact_permitted_profile(self):
        profiles = [GOVERNANCE, get_profile("platform"),
                    replace(OPERATIONS, allow_service_drafts=False, approval_channels=("companion",))]
        for profile in profiles:
            with self.subTest(profile=profile.id):
                draft = {**self.draft, "profile": profile.snapshot()}
                service = current(replay_case(draft, profile, expired=False))[-1]
                self.assertEqual((service["outcome"], service["reason"]),
                                 ("human_required", "profile_restricts_service"))
        legacy = {**self.draft, "profile": None}
        self.assertEqual(current(replay_case(legacy, OPERATIONS, expired=False))[-1]["reason"], "profile_unbound")

    def test_custom_bound_profile_uses_the_same_service_rules_as_the_relay(self):
        profile = replace(OPERATIONS, id="logistics")
        draft = {**self.draft, "profile": profile.snapshot()}
        service = current(replay_case(draft, profile, expired=False))[-1]
        self.assertEqual((service["outcome"], service["reason"]), ("service_eligible", "service_draft"))
        changed = replace(profile, allow_service_drafts=False)
        self.assertHeld(replay_case(draft, changed, expired=False), "profile_mismatch")

    def test_state_holds_cannot_be_weakened_by_a_simulated_variant(self):
        for reason, changes in (
            ("reconciliation_required", {"crm_reconciliation_required": True, "status": "executed"}),
            ("crm_sync_incomplete", {"crm_unconfirmed": True}),
            ("execution_pending", {"status": "applying"}),
            ("case_closed", {"receipt": {"id": "existing"}}),
            ("case_closed", {"status": "withdrawn"}),
            ("profile_mismatch", {"profile": {**OPERATIONS.snapshot(), "version": "2"}}),
            ("unsupported_action", {"action": {"type": "erp.confirm_order", "fields": {}}}),
            ("unsupported_action", {"source": "portfolio-review"}),
        ):
            with self.subTest(reason=reason):
                report = replay_case({**self.draft, **changes}, OPERATIONS, expired=False)
                self.assertHeld(report, reason)
        self.assertHeld(replay_case(self.draft, OPERATIONS, expired=True), "proposal_expired")
        self.assertHeld(replay_case(self.draft, OPERATIONS, expired=False, draft_source_allowed=False),
                        "unsupported_action")

    def assertHeld(self, report, reason):
        for variant in report["variants"]:
            self.assertEqual({(r["outcome"], r["reason"]) for r in variant["levels"]}, {("blocked", reason)})

    def test_incomplete_effect_or_mismatched_crm_record_blocks_service(self):
        for field, value, missing in (("currency", "usd", "expected_effect"), ("amount_minor", True, "expected_effect"),
                                      ("customer_id", "", "observed_state"), ("crm_opportunity", "other", "record_ref")):
            with self.subTest(field=field):
                draft = deepcopy(self.draft)
                draft["action"]["fields"][field] = value
                service = current(replay_case(draft, OPERATIONS, expired=False))[-1]
                self.assertEqual((service["outcome"], service["missing_evidence"]), ("blocked", [missing]))

    def test_sdk_review_uses_named_evidence_without_echoing_its_values(self):
        case = GOVERNANCE.prepare(self.engine, EDITOR, subject="budget", title="Extend pilot", reason="Risk review",
                                  evidence={name: "sensitive-value" for name in GOVERNANCE.required_evidence})
        review = self.load(case["id"])
        report = replay_case(review, GOVERNANCE, expired=False)
        self.assertEqual(current(report)[-1]["outcome"], "human_required")
        self.assertNotIn("sensitive-value", json.dumps(report))
        review["evidence"] = ["artifact_ref: ", "risk_summary: verified"]
        report = replay_case(review, GOVERNANCE, expired=False)
        self.assertEqual(current(report)[1]["missing_evidence"], ["artifact_ref", "evaluation_ref", "rollback_plan"])
        self.assertEqual({item["outcome"] for item in current(report)}, {"blocked"})

    def test_closed_review_keeps_the_gaps_of_its_exact_bound_profile(self):
        case = self.engine.propose_review(EDITOR, subject="policy", kind="strategic", title="Change",
                                          reason="Peer review", profile=GOVERNANCE.snapshot(),
                                          evidence=["artifact_ref: approved"])
        gaps = ["evaluation_ref", "risk_summary", "rollback_plan"]
        self.assertEqual(missing_evidence(self.load(case["id"]), GOVERNANCE), gaps)
        self.engine.decide(case["id"], Actor("reviewer", frozenset({"approver"})), decision="approve",
                           revision=case["revision"], proposal_hash=case["proposal_hash"], rationale="Checked")
        closed = self.load(case["id"])
        self.assertEqual(missing_evidence(closed, GOVERNANCE), gaps)
        self.assertEqual(missing_evidence(closed, OPERATIONS), [])
        report = replay_case(closed, GOVERNANCE, expired=False)
        self.assertHeld(report, "case_closed")
        for row in current(report):
            self.assertEqual(row["missing_evidence"], gaps)


class OfflineReplayTests(unittest.TestCase):
    def test_offline_policy_projections_match_the_sdk(self):
        generator = runpy.run_path(str(Path(__file__).resolve().parents[2] / "scripts/build_demo_policies.py"))
        self.assertEqual(generator["OUTPUT"].read_text(encoding="utf-8"), generator["build"]())
