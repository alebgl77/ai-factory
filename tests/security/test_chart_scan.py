# SPDX-License-Identifier: MIT
import unittest

from scripts.check_chart_scan import audit


def result(name="deployment", status="PASS", severity="HIGH"):
    return {
        "Class": "config", "Type": "kubernetes",
        "Target": f"ai-factory/templates/{name}.yaml",
        "Misconfigurations": [{"ID": "KSV001", "Severity": severity, "Status": status}],
    }


class ChartScanTests(unittest.TestCase):
    def test_require_executed_deployment_checks(self):
        for entries in ([], [result("service")], [result(status="EXCEPTION")],
                        [{**result(), "Type": "dockerfile"}], [{**result(), "Misconfigurations": []}]):
            with self.subTest(entries=entries), self.assertRaisesRegex(ValueError, "No Kubernetes checks"):
                audit({"Results": entries})

    def test_report_with_passed_checks(self):
        self.assertEqual(audit({"Results": [result(), result("service")]}), (1, []))

    def test_severity_gate_includes_other_resources(self):
        for severity in ("HIGH", "CRITICAL"):
            with self.subTest(severity=severity), self.assertRaisesRegex(ValueError, "KSV001"):
                audit({"Results": [result(), result("ingress", "FAIL", severity)]})
        self.assertEqual(audit({"Results": [result(status="FAIL", severity="LOW")]}), (1, ["KSV001"]))
