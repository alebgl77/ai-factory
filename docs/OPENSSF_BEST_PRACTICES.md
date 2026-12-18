# OpenSSF Best Practices application evidence

**English** · [Français](fr/OPENSSF_BEST_PRACTICES.md)

Updated on 2026-12-18 against `main` commit `de6e2a4`. The latest release is v1.2.1 (2026-11-27, tag commit `92ef4fe`). The previous edition was prepared on 2026-11-27 against `49ae650`. The CI `lint` job and the 1.3.0 release notes were added after `de6e2a4`; the rows that depend on them say so. This is an evidence inventory, not a badge or a declaration that every criterion is met.

The [project lookup](https://www.bestpractices.dev/en/projects.json?url=https%3A%2F%2Fgithub.com%2Falebgl77%2Fai-factory) found no application on 2026-11-27. On 2026-12-18, bestpractices.dev could not be reached from the environment that prepared this update, so neither that lookup nor the criteria pages were checked again. Check both before applying.

Use the [official passing criteria](https://www.bestpractices.dev/en/criteria/0) and their [applicability details](https://www.bestpractices.dev/en/criteria/0?details=true), last read on 2026-11-27. **E** means repository evidence exists; **O** needs owner verification or attestation; **G** identifies an unresolved gap. These labels are not application answers. N/A requires the specific criterion to allow it and a factual justification.

## Evidence verified on `de6e2a4` (2026-12-18)

| Check | Result |
|---|---|
| [CI run 50251804421](https://github.com/alebgl77/ai-factory/actions/runs/50251804421) | 12 jobs passed: change detection, API and guardrail pytest, configuration, gitleaks, licences, actionlint and zizmor, Compose validation, browser e2e, release image identity, full-stack smoke and SSO e2e. The Kubernetes job was skipped because change detection found no Kubernetes change. |
| [Security run 50251804443](https://github.com/alebgl77/ai-factory/actions/runs/50251804443) | pip-audit, Trivy repository scan, Trivy scan and SBOM of the six images, source SBOM: all passed. |
| [CodeQL run 50251804501](https://github.com/alebgl77/ai-factory/actions/runs/50251804501) | Actions, JavaScript/TypeScript and Python analyses with `security-extended` passed. |
| [Fuzzing run 50251804495](https://github.com/alebgl77/ai-factory/actions/runs/50251804495) | Both Atheris targets ran 25,000 inputs each without a crash. |
| [Scorecard run 50251804473](https://github.com/alebgl77/ai-factory/actions/runs/50251804473) | Passed. Aggregate score 7.6. |
| Local gitleaks 8.30.1 | No leak in the working tree or in the 59 commits of history. |
| Local pip-audit | No known vulnerability in the 10 hash-locked requirement files. |
| Repository settings (GitHub API) | Private vulnerability reporting, secret scanning, push protection and Dependabot security updates are enabled. GitHub Discussions is disabled. |
| Repository records (GitHub API) | Dependabot alerts in any state: 0. Repository security advisories visible to this session: 0. Issues: 0 since creation on 2026-11-04, against 85 pull requests. |
| Code scanning on `main` (owner's view) | Only the four Scorecard posture alerts were open: Maintained, Code-Review, Branch-Protection and CII-Best-Practices. No CodeQL or Trivy alert was open. The code-scanning API is not readable from this session. |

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
| `discussion` | E | Public [issues](https://github.com/alebgl77/ai-factory/issues) are searchable, addressable by URL and usable in a browser. GitHub Discussions is disabled, yet the [issue chooser](../.github/ISSUE_TEMPLATE/config.yml) links to it. Enable Discussions or remove that link. |
| `maintained` | E | `main` received 24 commits after `49ae650`, the latest being `de6e2a4` on 2026-12-18. Reassess when applying. |
| `repo_public` | E | [Public source](https://github.com/alebgl77/ai-factory). |
| `repo_track` | E | Git commit history records authors, timestamps and diffs. |
| `repo_interim` | E | [Commit history](https://github.com/alebgl77/ai-factory/commits/main/) and pull requests retain changes between releases. |
| `version_unique` | E | [CHANGELOG](../CHANGELOG.md) and [release workflow](../.github/workflows/release.yml) use versioned tags. |
| `release_notes` | E | [CHANGELOG](../CHANGELOG.md) describes changes and upgrade requirements; the release workflow uses it. |
| `release_notes_vulns` | O | No project-code advisory has been published. `main` fixes vulnerabilities that no release ships yet: `ee533f8` (#73) names CVE-2026-136270 in libc. Scheduled scans of the v1.2.1 commit also reported HIGH image findings from 2026-12-03, such as busybox CVE-2026-140044 and OpenSSL CVE-2026-107494 (runs [47020554867](https://github.com/alebgl77/ai-factory/actions/runs/47020554867) and [47647339130](https://github.com/alebgl77/ai-factory/actions/runs/47647339130)). The [CHANGELOG 1.3.0 section](../CHANGELOG.md#130-2026-12) names CVE-2026-107494, CVE-2026-124709, CVE-2026-136270 and CVE-2026-140044 with the affected images. It becomes release-notes evidence once v1.3.0 is published. |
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
| `warnings` | E | The CI `lint` job, added after `de6e2a4`, runs Ruff (`E4`, `E7`, `E9`, `F`) on the tracked Python files, ShellCheck on every tracked shell script, and ESLint `recommended` on the dashboard and browser-test JavaScript, including scripts in HTML pages. Any finding fails the job; ESLint runs with `--max-warnings 0`. Vendored, generated and `integrations/` code is excluded. actionlint still checks workflow `run:` steps and CodeQL its security queries. Until the job has run on `main`, the evidence is its configuration and a local run with no finding: record its first successful `main` run here. |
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
| `delivery_unsigned` | E | Build-time downloads use HTTPS only and a SHA-256 digest committed in the repository ([Kubernetes tools](../.github/scripts/install_kubernetes_tools.sh), [Syft](../.github/scripts/install_syft.sh)). Base images are pinned by digest. Python installs use `--require-hashes`. The three.js tarball is checked against a pinned SRI hash ([dashboard Dockerfile](../dashboard/Dockerfile)). No checksum is fetched over the network. |
| `vulnerabilities_fixed_60_days` | O | `main` is clean on `de6e2a4`: see the security run, pip-audit, Dependabot and code scanning above. The fixes listed under `release_notes_vulns` are not in any release, and the signed v1.2.1 images predate them. v1.3.0 is prepared to ship them: a minor release, because `main` also carries features since v1.2.1. Check the official details on unreleased fixes, and publish it within 60 days of each first public disclosure. |
| `no_leaked_credentials` | E | gitleaks finds no leak in the tree or the full history, locally and in CI. GitHub secret scanning and push protection are enabled. Secret-scanning alerts are not readable from this session: check Security › Secret scanning once before applying. |
| `static_analysis` | E | CodeQL `security-extended` covers Actions, JavaScript/TypeScript and Python on every push, every pull request and weekly. It passed on `de6e2a4` and on the v1.2.1 tag commit `92ef4fe` ([run 46026363225](https://github.com/alebgl77/ai-factory/actions/runs/46026363225)). zizmor checks the workflows. |
| `static_analysis_fixed` | O | No CodeQL or Trivy alert is open on `main`. Review closed alerts in Security › Code scanning for confirmed medium+ exploitable findings and their fix dates. Scanner suppression or an upstream exception is not proof of a fix. |
| `dynamic_analysis_fixed` | O | Fuzzing passes on `de6e2a4` and `92ef4fe` with no open crash. State whether the 1.2.1 peer-address fix came from dynamic analysis, and give its severity and dates. |

## SHOULD and SUGGESTED answers

SHOULD answers need a justification if unmet; SUGGESTED items are optional for passing. Do not silently treat either as mandatory or N/A.

| Strength and exact IDs | Evidence or remaining action |
|---|---|
| SHOULD: `contribution_requirements`, `english`, `report_tracker`, `test_invocation` | Contribution rules, English docs, issues and `python -m pytest` are documented. |
| SHOULD: `enhancement_responses` | No enhancement request has been filed yet (0 issues on 2026-12-18). |
| SHOULD: `build_floss_tools` | Review the default build and any optional GPU tooling; distinguish tools from external services. |
| SHOULD: `crypto_call`, `crypto_weaknesses`, `crypto_pfs` | Project code calls standard libraries (`hashlib`, `hmac`, `secrets`, Web Crypto) and implements no primitive. The owner reviews TLS key agreement across services. No blanket N/A. |
| SHOULD: `vulnerabilities_critical_fixed` | No critical report has been received. The image gates block fixable CRITICAL findings. The owner confirms the timestamps when applying. |
| SUGGESTED: `floss_license_osi`, `repo_distributed`, `version_semver`, `version_tags` | MIT, Git and versioned tags provide evidence. |
| SUGGESTED: `build_common_tools`, `test_continuous_integration`, `tests_documented_added` | Docker/setuptools, CI and the contribution test policy provide evidence. |
| SUGGESTED: `test_most`, `warnings_strict` | No whole-project branch-coverage figure is established. `warnings_strict` is not claimed: CI fails on any finding, but Ruff runs a minimal rule set and ESLint its recommended rules. |
| SUGGESTED: `static_analysis_common_vulnerabilities`, `static_analysis_often` | CodeQL uses `security-extended` on pushes/PRs, plus a weekly schedule. |
| SUGGESTED: `dynamic_analysis` | Atheris fuzzing ([targets and commands](../tests/fuzz/README.md), [workflow](../.github/workflows/fuzzing.yml)) passed on `de6e2a4` and on the v1.2.1 tag commit ([run 46026363292](https://github.com/alebgl77/ai-factory/actions/runs/46026363292)). |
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

1. Publish v1.3.0, which ships the fixes listed under `release_notes_vulns` and whose release notes name each CVE. Record its commit and its successful CI, security, CodeQL and fuzzing run URLs, and link the signed release.
2. Add `Lint (Ruff, ShellCheck, ESLint)` to the required checks of the `main` ruleset, and record the job's first successful `main` run under `warnings`.
3. Enable GitHub Discussions or remove its link from the issue chooser.
4. Resolve or honestly mark every remaining O entry: response dates, closed code-scanning and secret-scanning alerts, crypto scope and personal security knowledge. Keep private report contents private.
5. Open [New project](https://www.bestpractices.dev/en/projects/new), sign in and explicitly authorize account creation if needed. Register `https://github.com/alebgl77/ai-factory`; enter only verified answers and public evidence URLs. The final public application URL will be assigned there; none is assigned in this dossier.
6. Review the public application, complete every required answer and obtain an actual passing badge before adding its ID/link to this repository. The next Scorecard run then re-scores `CII-Best-Practices`; only that run shows whether its alert closes.

The independent Scorecard `Maintained` repository-age gate remains time-bound: it lifts after 2027-02-02, 90 days after creation. `Branch-Protection` and `Code-Review` need real independent human participation for the remaining review requirements: required approvals, code-owner review and approval of the last push. Keeping one maintainer does not satisfy those review requirements. This dossier changes none of those facts.
