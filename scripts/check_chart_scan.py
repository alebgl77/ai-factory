# SPDX-License-Identifier: MIT
"""Enforce Trivy coverage and severity for each rendered Helm profile."""

import argparse
import json
from pathlib import Path
import re


def audit(report):
    """Require a real workload assessment, even when there are zero findings."""
    checks = 0
    blocked = set()
    advisory = set()
    for result in report["Results"]:
        if result.get("Class") != "config" or result.get("Type") != "kubernetes":
            continue
        target = result["Target"].split(" (", 1)[0]
        deployment = Path(target).parts[-2:] == ("templates", "deployment.yaml")
        for finding in result.get("Misconfigurations", []):
            status = finding["Status"]
            if deployment and status in {"PASS", "FAIL"}:
                checks += 1
            if status == "FAIL":
                rule = finding.get("ID", "")
                issues = blocked if finding["Severity"] in {"HIGH", "CRITICAL"} else advisory
                issues.add(rule if re.fullmatch(r"[a-zA-Z0-9_-]+", rule) else "unknown")
    if not checks:
        raise ValueError("No Kubernetes checks ran on templates/deployment.yaml")
    if blocked:
        raise ValueError("HIGH or CRITICAL Kubernetes checks failed: " + ", ".join(sorted(blocked)))
    return checks, sorted(advisory)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("report", type=Path)
    parser.add_argument("profile", choices=["demo", "private"])
    args = parser.parse_args()
    checks, advisory = audit(json.loads(args.report.read_text(encoding="utf-8")))
    print(f"- Trivy evaluated {checks} deployment checks for {args.profile}. No HIGH or CRITICAL Kubernetes findings.")
    if advisory:
        print("  Additional findings for this profile include " + ", ".join(advisory) + ".")


if __name__ == "__main__":
    main()
