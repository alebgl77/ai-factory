# SPDX-License-Identifier: MIT
"""Check active main rules from GitHub's GET /rules/branches/main, read-only."""

import json
import sys


# Bind names to their GitHub App. A matching name from any source is weaker.
ACTIONS = 15368
CODE_SCANNING = 57789
REQUIRED = {
    "API (pytest)": ACTIONS,
    "3D dashboard (e2e)": ACTIONS,
    "Configuration, snapshot and visual pack": ACTIONS,
    "Secrets (gitleaks)": ACTIONS,
    "Python dependencies (pip-audit)": ACTIONS,
    "Repository (Trivy)": ACTIONS,
    "CodeQL": CODE_SCANNING,
    "LLM guardrails (pytest)": ACTIONS,
    "Licenses (MIT compatibility)": ACTIONS,
    "Workflows (actionlint, zizmor)": ACTIONS,
    "Stack (configuration validation)": ACTIONS,
    "Kubernetes (Helm and kind)": ACTIONS,
    "Single sign-on (end-to-end, sso profile)": ACTIONS,
    "Full stack (smoke test, sim profile)": ACTIONS,
    "Release image identity (local registry)": ACTIONS,
    "Fuzzing (security boundaries)": ACTIONS,
    **{f"Image {image} (Trivy, SBOM)": ACTIONS for image in (
        "api", "dashboard", "mock-llm", "traffic", "gpu-sim", "grafana-bootstrap",
    )},
}


def assess(rules):
    """Combine active rules. Return baseline regressions and advisory review gaps."""
    if not isinstance(rules, list) or not rules:
        raise ValueError("expected a nonempty array of active branch rules")
    kinds, flags, checks = set(), set(), set()
    approvals = 0
    for rule in rules:
        if not isinstance(rule, dict) or not isinstance(rule.get("type"), str) or not rule["type"]:
            raise ValueError("invalid branch rule")
        kind = rule["type"]
        kinds.add(kind)
        if kind not in {"pull_request", "required_status_checks"}:
            continue
        params = rule.get("parameters")
        if not isinstance(params, dict):
            raise ValueError(f"invalid {kind} parameters")
        if kind == "pull_request":
            count = params.get("required_approving_review_count")
            if type(count) is not int or count < 0:
                raise ValueError("invalid required approval count")
            approvals = max(approvals, count)
            for key in ("dismiss_stale_reviews_on_push", "required_review_thread_resolution",
                        "require_code_owner_review", "require_last_push_approval"):
                if not isinstance(params.get(key), bool):
                    raise ValueError(f"invalid {key}")
                if params[key]:
                    flags.add(key)
        else:
            strict = params.get("strict_required_status_checks_policy")
            exempt = params.get("do_not_enforce_on_create", False)
            entries = params.get("required_status_checks")
            if not isinstance(strict, bool) or not isinstance(exempt, bool) or not isinstance(entries, list):
                raise ValueError("invalid status check policy")
            for entry in entries:
                if not isinstance(entry, dict) or not isinstance(entry.get("context"), str) or not entry["context"]:
                    raise ValueError("invalid status check")
                source = entry.get("integration_id")
                if source is not None and type(source) is not int:
                    raise ValueError("invalid status check source")
                if strict and not exempt:
                    checks.add((entry["context"], source))

    errors = [f"missing rule: {key}" for key in ("deletion", "non_fast_forward", "pull_request") if key not in kinds]
    errors.extend(f"missing PR protection: {key}" for key in (
        "dismiss_stale_reviews_on_push", "required_review_thread_resolution"
    ) if key not in flags)
    errors.extend(f"missing strict check: {name} (app {source})" for name, source in REQUIRED.items()
                  if (name, source) not in checks)
    gaps = []
    if not approvals:
        gaps.append("No approving review required.")
    if "require_code_owner_review" not in flags:
        gaps.append("Code owner approval is optional.")
    if "require_last_push_approval" not in flags:
        gaps.append("Approval of the latest reviewable push is optional.")
    return errors, gaps


def main():
    try:
        errors, gaps = assess(json.load(sys.stdin))
    except ValueError as exc:
        print(f"::error::Cannot verify main rules: {exc}", file=sys.stderr)
        return 1
    for gap in gaps:
        print(f"::notice::Review policy: {gap}")
    for error in errors:
        print(f"::error::{error}", file=sys.stderr)
    if errors:
        return 1
    print(f"main retains the PR and branch protections and {len(REQUIRED)} source-bound checks.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
