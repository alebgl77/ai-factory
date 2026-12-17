# Decision: The ERP replay shows the state that follows from each choice

Status: proposed
Date: 2026-12-17
Approver:
Scope: `dashboard/docs/agent-approval.*` and its French twin `validation-agent.html`.
Decision: the summary shows what the ERP holds, computed from the visitor's answers: the first answer sets the amount written (re-approved €1,299 or the stale €1,289), the second sets the draft count (same reference 1, fresh reference 2, because the first save had reached the ERP), the third says whether the case was closed after an ERP check, kept open, or closed unchecked. The outcome comes before the score. The third step itself does not reveal the ERP state, since that would give away its answer.
Rationale: the demo claims to teach the consequence of a retry decision, but its last step expected the same answer whatever the visitor chose. A consequence the visitor cannot see is not taught.
Evidence: before this change `agent-approval.js` compared each answer to a fixed `data-correct` and the summary always read "0 drafts · 1 × €1,299", whatever the answers (`tests/e2e/agent-approval.mjs` asserted that constant).
Exceptions: none.
Bad example: "Expected: one draft for the correct amount" after the visitor chose to retry with a new reference.
Good example: "Two drafts for one order · 2 × €1,299 · Kept open. The first save had reached the ERP. The fresh reference created a second draft."
Assumptions: the outcomes mirror the SDK's behaviour on the synthetic ERP (see `docs/ERP_BENCHMARK.md`).
Open decisions: none.
