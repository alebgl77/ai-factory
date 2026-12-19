# OpenSSF Best Practices application evidence

**English** · [Français](fr/OPENSSF_BEST_PRACTICES.md)

The [v1.3.0 release](https://github.com/alebgl77/ai-factory/releases/tag/v1.3.0) was published on 2026-12-19 from [`7af7b7c`](https://github.com/alebgl77/ai-factory/commit/7af7b7c634e0e19dd76dc8b9fca4c5eec7caff53). This review covers the published files and that commit. No badge is claimed.

The [project lookup](https://www.bestpractices.dev/en/projects.json?url=https%3A%2F%2Fgithub.com%2Falebgl77%2Fai-factory) returned no application on 2026-12-19. Check for an existing record before registering. The Scorecard run on the release commit found no badge activity.

Reviewed the [official passing criteria](https://www.bestpractices.dev/en/criteria/0) and [applicability details](https://www.bestpractices.dev/en/criteria/0?details=true) on 2026-12-19. **E** identifies repository evidence. **O** requires owner verification or attestation. Of 43 mandatory criteria, 29 have evidence and 14 need owner review. When applying, justify N/A only where the criterion allows it.

## Evidence on `7af7b7c` (2026-12-19)

| Check | Result |
|---|---|
| [CI](https://github.com/alebgl77/ai-factory/actions/runs/50523050035) | All 14 jobs passed, including Kubernetes, full stack, SSO and lint. The API suite recorded 1,093 passes and two skips. All 275 dashboard checks passed. |
| [Security](https://github.com/alebgl77/ai-factory/actions/runs/50523050045) | All ten jobs passed. The [repository scan](https://github.com/alebgl77/ai-factory/actions/runs/50523050045/job/155892454375) ran 102 checks on the demo Deployment and 103 on the private test Deployment. Neither profile had a HIGH or CRITICAL finding. The registry advisory (KSV-0125) remains visible. |
| [CodeQL](https://github.com/alebgl77/ai-factory/actions/runs/50523050019) | Actions, JavaScript/TypeScript and Python analyses passed with `security-extended`. |
| [Fuzzing](https://github.com/alebgl77/ai-factory/actions/runs/50523050091) | The two Atheris targets each processed 25,000 inputs without a crash. |
| [OpenSSF Scorecard](https://github.com/alebgl77/ai-factory/actions/runs/50523050066/job/155892454666) | 7.6/10. The four open findings are listed below. |
| [Gitleaks](https://github.com/alebgl77/ai-factory/actions/runs/50523050035/job/155892455050) | No leaks detected in the working tree or across the 214 commits scanned. |
| [pip-audit](https://github.com/alebgl77/ai-factory/actions/runs/50523050045/job/155892454429) | No known vulnerability reported across 11 Python dependency locks. |
| GitHub settings | Private vulnerability reporting, secret scanning, push protection and Dependabot security updates are enabled. |
| [GitHub Security](https://github.com/alebgl77/ai-factory/security) (maintainer view) | Zero open Dependabot vulnerability alerts. Secret scanning reported no secrets. No CodeQL or Trivy alert was open on `main`. |
| [Public issue archive](https://github.com/alebgl77/ai-factory/issues?q=is%3Aissue) | No issues filed since creation on 2026-11-04. |
| [Release workflow](https://github.com/alebgl77/ai-factory/actions/runs/50523817721) | All six images passed signature, provenance and two SBOM checks each. The [publication job](https://github.com/alebgl77/ai-factory/actions/runs/50523817721/job/155895766326) verified the signed [checksum manifest](https://github.com/alebgl77/ai-factory/releases/download/v1.3.0/SHA256SUMS) and its 32 entries. The [deployment archive](https://github.com/alebgl77/ai-factory/releases/download/v1.3.0/ai-factory-deploy-v1.3.0.tar.gz) contains 27 pinned services and Helm chart 1.3.0. |

### Open Scorecard findings

GitHub restricts access to individual alerts. The public [scan log](https://github.com/alebgl77/ai-factory/actions/runs/50523050066/job/155892454666) records the same findings.

| Alert | Observation | Evidence needed for reassessment |
|---|---|---|
| [#1 Branch-Protection](https://github.com/alebgl77/ai-factory/security/code-scanning/1) | 4/10. The [main ruleset](https://api.github.com/repos/alebgl77/ai-factory/rulesets/26648663) requires a pull request but allows zero approvals. | Confirm an independent reviewer with write access is available before requiring approvals, code-owner review and approval of the last push. Verify the effective rules after changing them. |
| [#3 Code-Review](https://github.com/alebgl77/ai-factory/security/code-scanning/3) | Scorecard counted 0 of 19 changesets as approved. | Record independent reviews on GitHub before merging. Check the sample again in a later scan. |
| [#4 Maintained](https://github.com/alebgl77/ai-factory/security/code-scanning/4) | The repository is under 90 days old. | It reaches 90 days on 2027-02-02 at 10:27:26 UTC. Check a subsequent scan for its assessment of activity. |
| [#5 CII-Best-Practices](https://github.com/alebgl77/ai-factory/security/code-scanning/5) | Scorecard detected no badge activity. | Complete the owner checks below and verify the public application record and subsequent scan. |

### Checks in v1.3.0

- [CODEOWNERS](../.github/CODEOWNERS) routes outside contributions to the maintainer. An independent approval still requires another eligible reviewer.
- The [branch rules check](https://github.com/alebgl77/ai-factory/actions/runs/50523050045/job/155892454567) reads effective rules for `main` and checks 22 required contexts and their GitHub App IDs. This job reports drift. It cannot change settings, enforce new approvals or inspect bypasses.
- Trivy's source scan can skip the raw Helm chart. The required repository job also renders demo and private test manifests with Helm, then [checks the Kubernetes reports](../scripts/check_chart_scan.py). Missing deployment results and HIGH or CRITICAL failures block that job. Both test profiles run in a dedicated namespace with container UIDs and GIDs above 10000. The private fixture permits local test images. Check their replacements against the deployment's approved registries and pin their digests before rollout.

## Mandatory criteria: 43 IDs

| Criterion ID | Evidence state | Evidence or remaining action |
|---|---|---|
| `description_good` | E | [README](../README.md) describes the digital twin, demo and private-pilot scope. |
| `interact` | E | [README](../README.md), [contribution guide](../CONTRIBUTING.md), [issues](https://github.com/alebgl77/ai-factory/issues). |
| `contribution` | E | [CONTRIBUTING](../CONTRIBUTING.md) describes focused pull requests and design discussions. |
| `floss_license` | E | [MIT license](../LICENSE); third-party boundaries in [LICENSES](LICENSES.md). |
| `license_location` | E | Root [LICENSE](../LICENSE). |
| `documentation_basics` | E | [README](../README.md), [documentation index](README.md), [deployment guide](DEPLOYMENT.en.md). |
| `documentation_interface` | E | [API contract](CONTRACT.md), [API README](../api/README.md), generated `/api/v1/docs`. |
| `sites_https` | E | [Repository](https://github.com/alebgl77/ai-factory), [demo](https://alebgl77.github.io/ai-factory/), [releases](https://github.com/alebgl77/ai-factory/releases) use HTTPS. |
| `discussion` | E | Public [issues](https://github.com/alebgl77/ai-factory/issues) support searchable discussions with permanent links. The [issue chooser](../.github/ISSUE_TEMPLATE/config.yml) directs security reports to a private channel. |
| `maintained` | E | [Nine commits](https://github.com/alebgl77/ai-factory/compare/de6e2a4...7af7b7c) reached `main` between the two reviews. Check recent activity when applying. |
| `repo_public` | E | [Public source](https://github.com/alebgl77/ai-factory). |
| `repo_track` | E | Git commit history records authors, timestamps and diffs. |
| `repo_interim` | E | [Commit history](https://github.com/alebgl77/ai-factory/commits/main/) and pull requests retain changes between releases. |
| `version_unique` | E | [CHANGELOG](../CHANGELOG.md) and [release workflow](../.github/workflows/release.yml) use versioned tags. |
| `release_notes` | E | [CHANGELOG](../CHANGELOG.md) describes changes and upgrade requirements; the release workflow uses it. |
| `release_notes_vulns` | O | The [v1.3.0 notes](https://github.com/alebgl77/ai-factory/releases/tag/v1.3.0) identify OpenSSL (CVE-2026-107494, CVE-2026-124709), glibc (CVE-2026-136270) and BusyBox (CVE-2026-140044) fixes and list the affected images. This criterion excludes dependencies. Check whether a publicly known vulnerability in the project’s own code was fixed. If none applies, justify N/A. |
| `report_process` | E | [Contribution guide](../CONTRIBUTING.md) and [bug form](../.github/ISSUE_TEMPLATE/bug_report.yml). |
| `report_responses` | O | No issue has been filed since the repository was created, so the 2–12-month window holds no bug report. Answer as the form allows for zero reports and cite this count. |
| `report_archive` | E | [Issue archive](https://github.com/alebgl77/ai-factory/issues?q=is%3Aissue). |
| `vulnerability_report_process` | E | [Security policy](../SECURITY.md#reporting-a-vulnerability). |
| `vulnerability_report_private` | E | The policy links the [private reporting form](https://github.com/alebgl77/ai-factory/security/advisories/new). The API returned `enabled: true` on 2026-11-27 and again on 2026-12-18. |
| `vulnerability_report_response` | O | The advisories API returned no advisory to this session, which may not see reports still in triage. Confirm in Security › Advisories that no private report arrived, or check each first response against 14 days. The policy target is 72 hours. |
| `build` | E | [API Dockerfile](../api/Dockerfile), [dashboard Dockerfile](../dashboard/Dockerfile), [Compose](../docker-compose.yml), [CI](../.github/workflows/ci.yml). |
| `test` | E | Public pytest and browser suites; commands in [CONTRIBUTING](../CONTRIBUTING.md) and CI. |
| `test_policy` | E | The contribution guide explicitly requires automated tests for major new functionality. |
| `tests_are_added` | E | `4d7b9a6` (#79) adds API, deployment and browser tests with its workspace isolation and SSO changes. `92ef4fe` (1.2.1) adds fuzz targets and regression tests with the peer-address fix. |
| `warnings` | E | Lint passed on `main` [when introduced in `6a34410`](https://github.com/alebgl77/ai-factory/actions/runs/50317850469/job/155212555129) and [on `7af7b7c`](https://github.com/alebgl77/ai-factory/actions/runs/50523050035/job/155892454991). It runs Ruff (`E4`, `E7`, `E9`, `F`), ShellCheck and ESLint `recommended` with `--max-warnings 0`, including scripts in dashboard HTML. Vendored, generated and `integrations/` code is excluded. Actionlint checks workflow steps separately. |
| `warnings_fixed` | E | The first runs reported 6 Ruff style findings (E702, E731), 7 ShellCheck findings (6 × SC2337 `grep -q` pipelines, 1 × SC2034) and 2 ESLint findings (a useless assignment and a useless regular-expression escape). All are fixed in code. The ShellCheck bundled in the CI image also reported one SC2016 note on a `bash -c` script that is single-quoted on purpose: a directive on that line disables it and states why. The 26 remaining Ruff reports are shared pytest fixture imports flagged as unused or redefined; `ruff.toml` ignores F401 and F811 in those two test files and states why. |
| `know_secure_design` | O | A primary developer must personally assess the design knowledge listed in the official details; code and scanners cannot attest to it. |
| `know_common_errors` | O | A primary developer must attest to relevant vulnerability classes and mitigations from their own knowledge. |
| `crypto_published` | O | In project code, only published algorithms are used: SHA-256, HMAC-SHA-256 with constant-time comparison, bcrypt for [edge basic auth](../compose/caddy/Caddyfile), and keyless Sigstore signatures for releases. A search of `de6e2a4` found no MD5, SHA-1, DES or RC4. Decide the scope of bundled third-party services. |
| `crypto_floss` | O | Python `hashlib`, `hmac` and `secrets` on OpenSSL, Caddy bcrypt, cosign and browser Web Crypto. Confirm each one is FLOSS. [License inventory](../licenses/third_party.yaml) and [license check](../scripts/check_licenses.py). |
| `crypto_keylength` | O | Generated HMAC keys are 32 bytes from `secrets.token_bytes(32)` ([state](../api/app/state.py)). Approval signing keys are restricted to 32–128 bytes ([approvals](../api/ai_factory_workbench/approvals.py)). Check operator-supplied secrets and TLS settings against the official minimums. |
| `crypto_working` | O | No broken algorithm was found in project code. Review the defaults of bundled services and justify any protocol exception. |
| `crypto_password_storage` | O | The API stores no user password: in `proxy` mode it trusts the identity forwarded by the SSO proxy (OIDC). [Edge basic auth](../compose/caddy/Caddyfile) uses a bcrypt hash. Assess the password stores of bundled services. Outbound API credentials are a different case. |
| `crypto_random` | O | Project keys and nonces come from Python `secrets` or `uuid4`, and browser identifiers from `crypto.getRandomValues`. `Math.random` in [dashboard/index.html](../dashboard/index.html) only names local demo bookings and animation phases, never a secret. Confirm the scope of bundled services. |
| `delivery_mitm` | E | HTTPS source/releases and [signature verification](../SECURITY.md#verify-a-release). |
| `delivery_unsigned` | E | Build-time downloads use HTTPS only and a SHA-256 digest committed in the repository ([Kubernetes tools](../.github/scripts/install_kubernetes_tools.sh), [Syft](../.github/scripts/install_syft.sh)). Base images are pinned by digest. Python installs use `--require-hashes`. The three.js tarball is checked against a pinned SRI hash ([dashboard Dockerfile](../dashboard/Dockerfile)). The deployment guide verifies the Sigstore signature on the downloaded release manifest before using its checksums. |
| `vulnerabilities_fixed_60_days` | O | The four image fixes shipped on 2026-12-19. The [previous scan](https://github.com/alebgl77/ai-factory/actions/runs/47020554867) establishes the detection date. For each applicable medium or higher vulnerability, compare the earliest public disclosure with the first published fix. Check for any unpatched finding older than 60 days. |
| `no_leaked_credentials` | E | Gitleaks and GitHub secret scanning reported no secrets on 2026-12-19. Push protection is enabled. Recheck before applying. |
| `static_analysis` | E | CodeQL `security-extended` covers Actions, JavaScript/TypeScript and Python on pushes to `main`, pull requests targeting `main` and a weekly schedule. It passed on `7af7b7c` and on the v1.2.1 tag commit `92ef4fe` ([run 46026363225](https://github.com/alebgl77/ai-factory/actions/runs/46026363225)). zizmor checks the workflows. |
| `static_analysis_fixed` | O | No CodeQL or Trivy alert is open on `main`. Review closed alerts in Security › Code scanning for confirmed medium+ exploitable findings and their fix dates. Scanner suppression or an upstream exception is not proof of a fix. |
| `dynamic_analysis_fixed` | O | Fuzzing passes on `7af7b7c` and `92ef4fe` with no open crash. State whether the 1.2.1 peer-address fix came from dynamic analysis, and give its severity and dates. |

## SHOULD and SUGGESTED answers

SHOULD answers need a justification if unmet; SUGGESTED items are optional for passing. Do not silently treat either as mandatory or N/A.

| Strength and exact IDs | Evidence or remaining action |
|---|---|
| SHOULD: `contribution_requirements`, `english`, `report_tracker`, `test_invocation` | Contribution rules, English docs, issues and `python -m pytest` are documented. |
| SHOULD: `enhancement_responses` | No enhancement request has been filed yet (0 issues on 2026-12-19). |
| SHOULD: `build_floss_tools` | Review the default build and any optional GPU tooling; distinguish tools from external services. |
| SHOULD: `crypto_call`, `crypto_weaknesses`, `crypto_pfs` | Project code calls standard libraries (`hashlib`, `hmac`, `secrets`, Web Crypto) and implements no primitive. The owner reviews TLS key agreement across services. No blanket N/A. |
| SHOULD: `vulnerabilities_critical_fixed` | Check private reports with the owner before answering. The image gates block fixable CRITICAL findings. The owner confirms the timestamps when applying. |
| SUGGESTED: `floss_license_osi`, `repo_distributed`, `version_semver`, `version_tags` | MIT, Git and versioned tags provide evidence. |
| SUGGESTED: `build_common_tools`, `test_continuous_integration`, `tests_documented_added` | Docker/setuptools, CI and the contribution test policy provide evidence. |
| SUGGESTED: `test_most`, `warnings_strict` | No whole-project branch-coverage figure is established. `warnings_strict` is not claimed: CI fails on any finding, but Ruff runs a minimal rule set and ESLint its recommended rules. |
| SUGGESTED: `static_analysis_common_vulnerabilities`, `static_analysis_often` | CodeQL uses `security-extended` on pushes and pull requests targeting `main`, plus a weekly schedule. |
| SUGGESTED: `dynamic_analysis` | Atheris fuzzing ([targets and commands](../tests/fuzz/README.md), [workflow](../.github/workflows/fuzzing.yml)) passed on `7af7b7c` and on the v1.2.1 tag commit ([run 46026363292](https://github.com/alebgl77/ai-factory/actions/runs/46026363292)). |
| SUGGESTED: `dynamic_analysis_unsafe` | N/A candidate for project-owned Python/JavaScript/shell code; confirm no project-produced memory-unsafe code is in scope. |
| SUGGESTED: `dynamic_analysis_enable_assertions` | Pytest and browser tests contain assertions; the fuzz targets check invariants with assertions. |

## Refresh the evidence

Run from the repository root, in a full clone: the `--git` scan refuses a worktree. The API command changes its working directory. See CI for browser, image and integration prerequisites. These commands are reproducible instructions, not a claim that every check ran for this dossier.

```sh
git log -5 --format='%h %ad %s' --date=short
python -m pip install --require-hashes -r api/requirements-dev.txt -r api/requirements-mcp.txt
(cd api && python -m pytest -q)
python -m pytest -q tests/deployment/test_release_image.py tests/deployment/test_release_registry.py
python scripts/check_licenses.py
scripts/scan_secrets.sh .
scripts/scan_secrets.sh . --git
```

The licence check reads the installed Python distributions, so run it after the install line above, which includes the API runtime requirements.

For instrumented Linux/Python 3.12 fuzzing, use the exact install and invocation commands in [the fuzzing guide](../tests/fuzz/README.md): both targets run at most 25,000 inputs or 90 seconds, with assertions, a five-second input timeout and a 1 GiB process limit. Retain the `Fuzzing (security boundaries)` run URL for the reviewed commit.

## Owner steps before a public application

1. Check for releases and public advisories since [v1.3.0](https://github.com/alebgl77/ai-factory/releases/tag/v1.3.0). Reassess the applicable findings and the dates of the fixes.
2. For any later candidate, refresh the evidence above. On `7af7b7c`, both the [required configuration job](https://github.com/alebgl77/ai-factory/actions/runs/50523050035/job/155894109479) and [lint](https://github.com/alebgl77/ai-factory/actions/runs/50523050035/job/155892454991) passed.
3. Verify every remaining O entry, including response dates, closed scanner findings, cryptographic scope and personal security knowledge. Keep private reports confidential.
4. Check for an existing application. If necessary, register `https://github.com/alebgl77/ai-factory` through [New project](https://www.bestpractices.dev/en/projects/new) with the owner's approval. Enter only verified answers and public evidence URLs.
5. Review the public application and complete every required answer. Add a passing badge to this repository only after OpenSSF awards it.
