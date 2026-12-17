# Decision: A person can own a mission, delegate to agents and take a subtask back

Status: proposed
Date: 2026-12-17
Approver:
Scope: portfolio API (`api/app/portfolio.py`, `portfolio_store.py`, `portfolio_runner.py`) and the portfolio console (`dashboard/assets/factory-portfolio.js`).
Decision: (1) a task in progress held by an employee can be delegated to up to four agent subtasks, by its owner or by a manager of the unit. (2) A new command `take_over` lets the mission owner (or a manager who is a member of the unit) take an agent's open subtask: the subtask moves to that person, in progress, with its evidence, token usage and history kept, and any running engine claim is revoked so a late result is discarded. (3) The console shows, on the mission, which subtasks need the owner: blocked, waiting for an authorization, or taken over.
Rationale: delegation existed only from agent to agent, so a person could supervise agents but not share a mission with them. Cancelling or reassigning a subtask threw away the agent's partial work.
Evidence: `portfolio_parent_agent_required` in `portfolio.py` before this change.
Exceptions: sensitive work still goes through the Workbench handoff; a takeover does not bypass it.
Bad example: "Cancel subtask" as the only way to stop an agent, losing its evidence.
Good example: "Take over" on the subtask; its evidence and tokens stay, and the mission replay gains "Taken over by a person" with the person's name.
Assumptions: an employee owner may delegate under `human_review` autonomy because each subtask still waits for a manager's start authorization.
Open decisions: whether the owner should be able to hand a taken-over subtask back to an agent without a manager (today: block, then a manager assigns).
