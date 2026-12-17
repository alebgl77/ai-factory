# Decision: Three public modes in one shared bar

Status: proposed
Date: 2026-12-17
Approver:
Scope: every public page of the static demo (`dashboard/index.html` entry, `docs/agent-approval.html`, `docs/validation-agent.html`, `docs/flow-lab.html`, `companion/index.html`, `exercise/index.html`).
Decision: each page shows the same `.factory-bar` with the wordmark and a mode navigation rendered by `assets/demo-modes.js`: Explore (3D floor), Operate (portfolio and tasks, Decision desk, UC-04 release workshop), Replay (ERP replay, Observatory, AI Flow Lab). The current mode carries `aria-current="page"`. Page-local navigation (sections of a page) stays inside the page, under the bar.
Rationale: the five demos were reached by product names ("Decision Companion", "AI Flow Lab", "UC-04 workshop") that do not tell a first-time visitor what they will do there. A verb per mode states the job and shows that the pages belong to one product.
Evidence: renders of `c78ba90` at 1280×720 (review packet 2026-12-17): five different bars, two accent palettes.
Exceptions: the 3D floor keeps its own top bar once the visitor is inside the app; the mode bar sits on its entry banner.
Bad example: a bar with "Guide · Français · GitHub" on one page and "Topology · Injection · History" on another.
Good example: "AI Factory | Explore · Operate · Replay | FR | GitHub" on every page, the current mode underlined.
Assumptions: visitors scan verbs faster than product names `[assumption]`; to verify with a five-second test.
Open decisions: whether the floor's violet accent should move to the shared lime accent (product owner).
