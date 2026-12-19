# SPDX-License-Identifier: MIT

import unittest

from scripts.check_main_rules import REQUIRED, assess


class MainRulesTest(unittest.TestCase):
    def setUp(self):
        self.review = {
            "required_approving_review_count": 0,
            "dismiss_stale_reviews_on_push": True,
            "required_review_thread_resolution": True,
            "require_code_owner_review": False,
            "require_last_push_approval": False,
        }
        self.checks = [{"context": name, "integration_id": source} for name, source in REQUIRED.items()]
        self.status = {"strict_required_status_checks_policy": True, "required_status_checks": self.checks}
        self.rules = [
            {"type": "deletion"}, {"type": "non_fast_forward"},
            {"type": "pull_request", "parameters": self.review},
            {"type": "required_status_checks", "parameters": self.status},
        ]

    def test_solo_policy_reports_three_gaps(self):
        errors, gaps = assess(self.rules)
        self.assertEqual(errors, [])
        self.assertEqual(len(gaps), 3)
        self.assertEqual(len(self.checks), 22)
        self.assertEqual(REQUIRED["CodeQL"], 57789)
        self.assertEqual(REQUIRED["Repository (Trivy)"], 15368)

    def test_additional_active_rules_can_strengthen_policy(self):
        self.rules.append({"type": "pull_request", "parameters": {
            **self.review, "required_approving_review_count": 2,
            "require_code_owner_review": True, "require_last_push_approval": True,
        }})
        self.rules.append({"type": "required_signatures"})
        self.checks.append({"context": "additional check"})
        self.assertEqual(assess(self.rules), ([], []))

    def test_each_baseline_rule_is_required(self):
        for i, rule in enumerate(self.rules):
            with self.subTest(rule=rule["type"]):
                self.assertTrue(assess(self.rules[:i] + self.rules[i + 1:])[0])

    def test_relaxed_protections_fail(self):
        for params, key, value in (
            (self.review, "dismiss_stale_reviews_on_push", False),
            (self.review, "required_review_thread_resolution", False),
            (self.status, "strict_required_status_checks_policy", False),
            (self.status, "do_not_enforce_on_create", True),
        ):
            with self.subTest(key=key):
                original = params.copy()
                params[key] = value
                self.assertTrue(assess(self.rules)[0])
                params.clear()
                params.update(original)

    def test_repeated_check_cannot_replace_missing_or_unbound_check(self):
        removed = self.checks.pop()
        self.checks.append(self.checks[0])
        self.assertTrue(assess(self.rules)[0])
        for source in (None, -1, 57789):
            with self.subTest(source=source):
                self.checks[-1] = {**removed, "integration_id": source}
                self.assertTrue(assess(self.rules)[0])

    def test_malformed_api_response_fails_closed(self):
        for value in (None, {}, [], [None], [*self.rules, {}], [{"type": "pull_request"}]):
            with self.assertRaises(ValueError):
                assess(value)
        self.review["required_approving_review_count"] = True
        with self.assertRaises(ValueError):
            assess(self.rules)
