# Review packet: 2026-12-17

Prepared by: coding agent (product-design skill), from an external strategic audit written against commit `bc1ae81`
Period: commits `bc1ae81` to `c78ba90` (main, 2026-12-17)
Status: awaiting human review

The external audit was written one commit before `c78ba90` (#84). Each claim below was re-checked against `c78ba90`
by reading the source and rendering the static demo (Pages assembly reproduced locally, Chromium, 1280×720).

## Coverage

| Source | Collected | Not reached, and why |
| --- | --- | --- |
| `api/app/portfolio.py`, `portfolio_store.py`, `portfolio_runner.py` | Read in full | — |
| Static demo (`dashboard/`), assembled like `.github/workflows/pages.yml` | Rendered at 1280×720: floor, portfolio console, ERP replay, Decision desk, Observatory, Flow Lab, UC-04 | Live API mode not rendered (needs the Compose stack and SSO) |
| `dashboard/docs/agent-approval.js`, `companion/observatory-model.js`, `docs/flow-sim.js` | Read | — |
| GitHub repository metadata | `gh api` on 2026-12-17: 1 star, 1 fork, 148 views / 38 unique visitors over 14 days | — |
| Competitors named by the audit | GitHub search: `staffroom-ai/staffroom` has 2 stars; the Paperclip ecosystem has adapters above 2,000 stars | CRM-Agent-Bench README not readable from this session: the "555 tasks" figure is unverified |
| ERP late-correction claim (paths 4 and 5) | Re-run separately, see the ERP section below | — |

## Claims re-checked

| Audit claim | Status on `c78ba90` | Evidence |
| --- | --- | --- |
| Portfolio console has 50 px of usable height at 1280×720 | **Obsolete.** Fixed by #84 | Rendered: console body 424 px tall, scrollable (`#cBody` 424 px of 887 px content) |
| Flow Lab: 100 sensitive requests cause 200 attempts on the same failed GPU | **Obsolete.** Fixed by #84 | `docs/flow-sim.js:198-203` drops a fallback that targets the failed node and raises `fallback_unavailable` |
| README too long and unfocused | **Partly addressed** by #84 (setup paths shortened, 381 lines) | The opening still lists capabilities, not the differentiating job |
| Demos do not share one identity | **Confirmed.** #84 added `assets/demo-identity.css` (shared wordmark) but each page keeps its own bar and navigation, and the floor uses a violet accent while every other demo uses night green and lime | Rendered side by side |
| Delegation requires the parent task to be held by an agent | **Confirmed** | `portfolio.py` returns `portfolio_parent_agent_required`; `portfolio_store.delegate_task` refuses a non-agent parent; the runner queue joins only agent parents |
| No way for a human to take over an agent's subtask | **Confirmed** | `CommandIn.action` has no takeover; a manager can only `cancel` a subtask (work lost) or `assign` it again (evidence reset) |
| ERP challenge: the expected result is identical after a wrong decision | **Confirmed** | `agent-approval.js` scores each round against a fixed `data-correct` answer; round 3 never reflects the choices of rounds 1 and 2 |
| Decision Companion: the simulated decision stays in the Companion tab | **Confirmed, by design** | `companion.js` labels the static mode "this tab only"; nothing reaches the floor |
| Observatory: after approval, all three policy variants show as blocked | **Confirmed, intended but unexplained** | `observatory-model.js:59-66` holds every variant once a decision exists. The replay is withheld, not recomputed on the reviewed revision |
| UC-04 workshop isolated from the other demos | **Confirmed** | No shared state with the floor or the Companion |
| Staffroom as a competitor | **Overstated.** Two stars; the overlapping idea is the 3D office, not the governance | GitHub search |
| Adoption signal is weak | **Confirmed** | 1 star, 38 unique visitors in 14 days |

## Candidates

### One shared bar with three modes on every public demo

- Proposed change: every public page shows the same bar: wordmark, then Explore / Operate / Replay, then language and GitHub.
- Scope: `dashboard/index.html` entry, `docs/agent-approval.html`, `docs/flow-lab.html`, `companion/index.html`, `exercise/index.html`.
- Evidence (links): renders above; `assets/demo-identity.css` from #84.
- Verified, and how: rendered at 1280×720.
- Inferred, not verified: that a visitor understands the three modes faster than five demo names. Needs a first-visit test.
- Suggested destination: decision `decisions/demo-modes.md`, then rule.
- Priority, and why: P1. The visitor cannot see that the five pages belong to one product.
- Decision: pending

### The ERP replay shows the ERP state that follows from the visitor's choices

- Proposed change: round 3 computes the saved drafts from the answers to rounds 1 and 2, and the summary shows "what the ERP actually saved".
- Scope: `dashboard/docs/agent-approval.*`, `validation-agent.html` (FR).
- Evidence (links): `agent-approval.js` reads a fixed answer.
- Verified, and how: source read.
- Inferred, not verified: none.
- Suggested destination: decision `decisions/erp-replay-consequences.md`.
- Priority, and why: P1. The demo teaches consequences but hides them.
- Decision: pending

### A human can own a mission, delegate to agents and take a subtask back

- Proposed change: delegation from a task held by a person; a `take_over` command that hands an agent's subtask to its human owner with its evidence and history kept.
- Scope: portfolio API, store, runner, console.
- Evidence (links): `portfolio.py` delegation guard.
- Verified, and how: source read, covered by new tests.
- Suggested destination: decision `decisions/hybrid-missions.md`.
- Priority, and why: P0 for the positioning: without it the product supervises agents but does not share work with them.
- Decision: pending

## Rejected topics

| Topic | Why it was set aside |
| --- | --- |
| Rename the product "The operating system for human and AI teams" | An "operating system" claim is not backed by the code. The tagline should name the verifiable job: observe, interrupt, take over and verify shared work. |
| Cross-demo persistence of Companion decisions | Real value, but it needs a shared storage contract across five pages. Listed as a coverage gap until the Replay mode exists. |
| Observatory replay on a copy of the reviewed revision | Needs an SDK change in `policy_replay.py`; listed for later. The UI now needs to say why variants are held. |

## Follow-up requests

| Request | From whom | Needed to |
| --- | --- | --- |
| Accept or reject the three candidates | Product owner | Turn them into rules |
| Agree to add the product-design trigger block to an agent instruction file | Product owner | Make agents load this layer |

## Coverage gaps

- Cross-demo state (what a visitor did in one demo, visible in another).
- A first-visit usability check of the floor at 1280×720 and on a phone.
