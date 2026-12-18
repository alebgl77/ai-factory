# Changelog

## 1.3.0 (2026-12)

Security: upgrade from 1.2.1. The image gates reported the following HIGH vulnerabilities against
the 1.2.1 sources from 2026-12-03, and the signed 1.2.1 images predate their fixes.

- Rebuilds the API, Grafana bootstrap and three simulator images with OpenSSL 3.5.10
  (CVE-2026-107494, CVE-2026-124709) and glibc 2.41-12+deb13u6 (CVE-2026-136270), on a refreshed
  Python 3.12.16 slim digest.
- Rebuilds the dashboard image with BusyBox 1.37.0-r32 (CVE-2026-140044) on nginx 1.31.10 and
  a Node 26.14.0 vendor stage.
- CI only, never shipped: updates the filelock dependency of pip-audit for its 2026-12 advisories,
  and the CodeQL Action to v4.39.6 for GHSA-r4rr-x8p7-qv2x.

Changes:

- Adds an ERP approval and recovery exercise in English and French. It covers three reusable
  rehearsal scenarios and a guided simulation through a changed amount, a lost response and a
  verified recovery. It compares the SDK with two reference strategies on a disposable SQLite ERP.
- Adds a read-only decision observatory to the Decision Companion: bounded decision history,
  case-level metering, exceptions and evidence fingerprints, with JSON and CSV downloads. Its
  governance policy replay compares three autonomy levels without approvals or ERP effects.
- Keeps private cases, drafts and scoped scheduling bound to their authorized view. Aligns OAuth2
  Proxy settings and conversion rates across deployments, rejects contradictory decision evidence
  and keeps MCP reads free of side effects.
- Gives the portfolio the full work area and separates a failed C3 route from a fallback to
  another model. Defers optional 3D assets and limits visual work on small screens. With the
  browser's data saver on, 3D details load only on request.
- `scripts/init_demo_env.py` generates per-service demo credentials without overwriting existing
  settings. Flow Lab keeps its baselines and normalizes costs by delivered requests.
- Updates LiteLLM to v1.110.4, ClickHouse to 26.11.10.7, Valkey to 9.2.0, SeaweedFS to 4.56,
  Ollama to 0.40.22, Prometheus to v3.17.0, Loki to 3.7.11, Alloy to v1.22.1, vLLM to v0.35.0,
  DCGM exporter to 4.10.0, socket-proxy to 1.14.0, FastAPI to 0.167.0 and the mock LLM's Uvicorn
  to 0.56.0.
- CI lints every Python file, shell script and dashboard script with Ruff, ShellCheck and ESLint.
  Six smoke, SSO and Kubernetes checks no longer depend on a `grep -q` pipeline that SIGPIPE
  could fail, including the check that the edge does not expose API metrics.

Upgrade: a `.env` created from the former example pins `LITELLM_IMAGE` to v1.108.3. Leave it
empty to use the v1.110.4 pin of `docker-compose.yml`, or set your mirror explicitly. With Helm,
set `telemetry.costFX` to the `FACTORY_COST_FX` of your external LiteLLM gateway when it is not 1.0.
CI does not run the optional `local-gpu` profile: qualify vLLM v0.35.0 on your GPU host first.

## 1.2.1 (2026-11-27)

- Rejects trailing newlines in peer addresses recorded by the API security log, using a full
  match of the accepted address characters.
- Adds bounded, coverage-guided Atheris fuzzing of gateway JSON metadata and API peer
  addresses, with seed corpora, regression tests and a scheduled CI workflow.
- Updates the supported security release line to 1.2.x and the medium-severity fix target to
  60 days. Clarifies that scanner gates do not prove compliance with the public-patch deadline.
- Enables GitHub private vulnerability reporting, matching the documented reporting process.
- Documents the [OpenSSF Best Practices evidence](docs/OPENSSF_BEST_PRACTICES.md) in English
  and French, including the owner attestations and validation still required before applying.

## 1.2.0 (2026-11-27)

- Adds Helm deployment for the dashboard, API and edge, with private OIDC and business-unit
  policies, plus generation of a version-matched Compose deployment bundle and image inventory.
  Install from the signed assets once published. [Deployment guide](docs/DEPLOYMENT.en.md)
- Adds API readiness and recovery guidance, business-unit provenance and audit evidence, and
  local assistance under the requester's permissions. Flow Lab runs routing scenarios in the
  browser. External integrations still require target-specific configuration and qualification.
- Consolidates eight dependency updates, refreshes hash-pinned Python locks and the licence
  inventory, and updates container libraries including zstd, shadow, glibc and OpenSSL.
- Replaces the API's LiteLLM master credential with separate telemetry and optional local
  inference keys. Startup rejects the administrative key and reused credentials, including
  Portfolio runner bindings. Existing installations must configure the new keys and
  `LITELLM_ADMIN_KEY_SHA256` before upgrading. [Credential migration](docs/GATEWAY_SECURITY.md)
- Builds each release image once, scans its local image ID, pushes a quarantine tag, verifies
  and scans the registry digest, then signs and verifies that digest before promoting version
  tags. CI checks the image identity and promotion sequence.
- Adds an opt-in PostgreSQL 18 overlay and an isolated logical backup and restore rehearsal.
  The default stack remains on PostgreSQL 17. Rehearse and validate the data before migration.
  [Migration procedure](docs/DEPLOYMENT.en.md#rehearse-postgresql-18-migration)

## 1.1.1 (2026-11)

- Updates Debian `zlib1g` in the five Python images to address CVE-2026-76844 and CVE-2026-85091.
- Includes the [1.1.0 functionality](https://github.com/alebgl77/ai-factory/blob/main/CHANGELOG.md#110-2026-11)
  for portfolio tasks, local sub-agent execution, and Workbench decision reconciliation. Follow
  the [interactive operations guide](https://alebgl77.github.io/ai-factory/docs/#production)
  to install by verified image digest and qualify the private environment.

The `v1.1.0` source tag remains unchanged. Its image security gate stopped publication of
the signed release. Use `v1.1.1` for the signed images.

## 1.1.0 (2026-11)

- Portfolio and tasks connect company objectives to projects, team assignments, dependencies,
  work evidence and token usage. Business-unit policies and verified SSO groups govern planning,
  assignment, technical review and agent autonomy.
- Manual and automatic delegation create up to four child tasks per parent. The optional
  integrated runner executes configured reading and preparation tasks through scoped LiteLLM
  virtual keys and the local-only C3/C4 `chat-sensitive` route. It records model output and
  provider-reported usage, and blocks interrupted attempts for operator review.
- In the private `portfolio` Workbench mode, a separate approver reviews the exact handoff
  revision in the Decision Companion. Approval, rejection and requests for changes return to the
  portfolio. The rationale and approver identity remain in the Workbench.
- GitHub Pages serves the fictional demo and the [interactive operations guide](https://alebgl77.github.io/ai-factory/docs/#production).
  The guide covers [private activation](https://alebgl77.github.io/ai-factory/docs/#sous-agents),
  validation and [recovery](https://alebgl77.github.io/ai-factory/docs/#reprise). A Compose overlay
  installs the first-party release images by verified digest.
- The dashboard runtime pins Alpine zlib to `1.4-r0` to address CVE-2026-4738.

For private activation, use proxy SSO, a business-unit policy and one API process. If you
piloted an earlier portfolio build, review existing pending handoffs manually. Automatic
reconciliation applies to handoffs recorded by this release.

## 1.0.0 (2026-11)

First public release.

- 3D digital twin of an AI factory (open space, secure lab with local GPU rack, R&D Lab, Skills
  Lab, Agent Ops room, War Room, focus pods), live and replayable timeline, bookings.
- First-person **visit mode**: drop the character on the floor, walk, interact.
- Twelve articulated fictional 3D avatars with multi-view portraits, fitted necks and shoulders,
  and selectable close-up angles.
- Animated inter-unit exchanges in the demo and read-only tracking of authorized Workbench
  requests and decisions in the protected dashboard.
- Private work history by agent or user, with recorded duration, provider token counts where
  available, action outcomes and references to files and supporting work. Explicitly authorized
  global administrators can select a cross-user view.
- Factory console: AI risk register (EU AI Act incl. the 2026 Digital Omnibus, NIST AI RMF,
  ISO/IEC 42001 crosswalk), re-assessment on model version change, FinOps showback/chargeback with
  8 waste rules, LLMOps/RAG pipeline with evaluation gates and automatic rollback, data loop
  without retraining, hybrid cloud/VPS/local-GPU placement, Agent Ops, self-service catalogue,
  Skills and R&D labs.
- Aggregation API (FastAPI) and full Docker stack: LiteLLM gateway with an MIT cost callback,
  Langfuse (MIT core), Prometheus, Grafana and Loki (separate AGPL services), Alloy, Qdrant,
  SeaweedFS, Valkey; `sim` profile runs everything without any API key.
- English and French.
- Application security (API): identity from an SSO proxy accepted only from the fixed edge
  address (`FACTORY_AUTH_MODE=proxy`, deny by default), role-based access control with
  separation of duties (four-eyes approval of model versions), tamper-evident SHA-256 hash-chained
  audit log with a verify endpoint and an offline verifier, write rate limiting, security headers
  and request ids, security posture in `/api/v1/health` and `meta.security`.
- Stack hardening: every container non-root with a read-only root filesystem, no capability,
  no-new-privileges and PID and memory limits; Docker socket behind a GET-only allowlist proxy;
  optional OpenID Connect single sign-on (`--profile sso`, oauth2-proxy); edge security headers
  and RFC 9116 `security.txt`; identity headers only ever set by the edge (tested on every route
  in every authentication mode); the dashboard CSP is kept off `/api/*`, and the OpenAPI page
  works through the edge (pinned Swagger UI, Subresource Integrity, per-answer nonce); security
  alerts (broken audit chain, spike of refusals); Grafana session cookie `Secure` with HTTPS.
- LLM guardrails at the gateway: prompt-injection and jailbreak detection (English and French,
  flag or block), PII redaction before any target that may leave the local GPU, no prompt in logs.
- Supply chain: SHA-pinned least-privilege workflows, CodeQL, OpenSSF Scorecard, pip-audit, Trivy
  (repository and images), CycloneDX/SPDX SBOMs, signed releases (cosign keyless, SLSA provenance
  and SBOM attestations), Dependabot with cooldown; hash-pinned Python locks installed with
  `--require-hashes`, base images pinned by digest, dashboard image on nginx-unprivileged
  alpine-slim (no HIGH or CRITICAL finding).
- Security documentation: security policy with private reporting and release verification
  (SECURITY.md), threat model (STRIDE + OWASP LLM Top 10 2025), controls matrix (ASVS 5.0.0, NIST
  SSDF, CIS Docker, ISO/IEC 27001:2022, NIS2 and DORA pointers), production hardening and incident
  response guides, in English and French.
