# Product context

Tag anything inferred as `[assumption]` until someone confirms it.

## Product

AI Factory is an open-source workspace where people and AI agents share work: a person owns a mission, delegates parts of it to agents, can interrupt and take work back, and every step leaves evidence that someone else can check. It is shown as a 3D operations floor with a portfolio of goals, projects and tasks, a Decision Companion and several public demos.

It is not an agent framework, a model gateway or a ticketing tool. It sits on top of those.

## Users and jobs

| User | Job, in their words | Frequency | Notes |
| --- | --- | --- | --- |
| Visitor of the public demo (engineer, AI lead, CTO) | "Show me in two minutes what happens when an agent gets it wrong, and what I can do about it." | Once | Arrives from GitHub or LinkedIn. `[assumption]` mostly desktop, 1280–1440 px wide. |
| Mission owner (employee) | "Split my task between agents, watch them, and take a piece back when it drifts." | Daily | Holds the parent task. |
| Manager of a business unit | "Assign work, authorize agent starts, unblock or cancel what is stuck." | Daily | Role `manager` in `bu_policy`. |
| Architect / reviewer | "Check the evidence before the work is accepted." | Weekly | Role `architect`, separation of duties with the submitter. |
| Administrator | "Set goals and projects, keep the factory running." | Weekly | `global_admin`. |

## Surfaces

| Surface | Type | Where |
| --- | --- | --- |
| Operations floor (3D twin, console, portfolio) | app | `dashboard/index.html`, `dashboard/assets/` |
| Public demos (ERP replay, Flow Lab, UC-04 workshop) | prototype | `dashboard/docs/`, `dashboard/exercise/` |
| Decision Companion and Observatory | app | `dashboard/companion/` |

Details in `surfaces.md`.

## Stack

| Aspect | Answer |
| --- | --- |
| Framework or template language | Static HTML and vanilla JavaScript (IIFE modules on `window.Factory*`), Three.js 0.186.1 for the floor. FastAPI back end in `api/`. |
| Styling approach | Plain CSS per page, plus shared files in `dashboard/assets/` |
| Source of components | None published. Shared building blocks: `.factory-bar`, `.factory-name` and the mode bar in `assets/demo-identity.css` / `assets/demo-modes.js` |
| Where tokens live | `assets/demo-identity.css` (`--factory-night`, `--factory-lime`, `--factory-text`, `--factory-face`). The floor's own tokens are in `assets/factory-dashboard.css` and the `<style>` of `index.html`. |
| Platform and what it controls | GitHub Pages for the public demo (assembled by `.github/workflows/pages.yml`), nginx image for the stack (`dashboard/Dockerfile`, `dashboard/nginx.conf`). A new shared asset must be added to both. |
| Hosting and how to get a preview | Reproduce the Pages assembly into a folder and serve it with any static server. |

## Canonical sources

| Topic | Source (path or URL) | Notes |
| --- | --- | --- |
| Portfolio behaviour, permissions, states | `api/app/portfolio.py`, `api/app/portfolio_store.py`, `docs/PORTFOLIO.md` | The UI mirrors these rules; the API is the authority |
| Governance and autonomy levels | `docs/GOVERNANCE.md`, `config/` | |
| Shared demo identity | `dashboard/assets/demo-identity.css` | |
| Accessibility checklist | None in repo | Default bar below |

## Languages and markets

English and French on every public page. Strings are inline: `data-en` attributes (Flow Lab), `data-i18n` dictionaries (Companion), `ui(en, fr)` / `t(en, fr)` helpers (floor and portfolio), separate HTML files for the ERP replay (`agent-approval.html` EN, `validation-agent.html` FR).

## Accessibility bar

WCAG 2.2 AA. Touch targets of 44 px in the shared bar (already in `demo-identity.css`).

## Constraints

- The public demo works offline from `file://` and from GitHub Pages: no network calls, no storage that a visitor did not cause.
- Every simulated figure is marked as fictional on screen.
- Supported viewports to check: 1280×720 and 390×844.

## How to verify

- API: `python -m pytest` from `api/`.
- Floor e2e: `node tests/e2e/run.mjs`; demos: `node tests/e2e/agent-approval.mjs`, `companion.mjs`, `flow-lab.mjs`, `exercise.mjs` (see `.github/workflows/ci.yml`).
- Render: assemble like `pages.yml`, serve, open `index.html?lang=en`, `docs/agent-approval.html`, `companion/index.html?lang=en`, `docs/flow-lab.html?lang=en`, `exercise/`.
