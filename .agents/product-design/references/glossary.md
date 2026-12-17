# Glossary

| Concept | Term (per language) | Do not use | Definition |
| --- | --- | --- | --- |
| A task held by a person who delegates parts of it to agents | EN: mission owner · FR: responsable de la mission | "human in the loop" for this role | The employee assigned to a parent task |
| A task created by delegation | EN: subtask · FR: sous-tâche | child task (in UI copy) | Task with `parent_task_id` |
| A person taking an agent's subtask back | EN: take over · FR: reprendre | "override", "hijack" | `take_over` command. The agent's evidence and history stay with the subtask |
| Mode for discovering the factory | EN: Explore · FR: Explorer | | 3D floor |
| Mode for acting on work | EN: Operate · FR: Piloter | | Projects and tasks, Decision desk, Release review |
| Mode for understanding past or alternative decisions | EN: Replay · FR: Rejouer | "Simulate" for this mode | ERP retry, Decision observatory, AI Flow Lab, mission replay |
| Page names in the mode bar (`dashboard/assets/demo-modes.js`) | EN: 3D floor, Projects and tasks, Decision desk, Release review, Mission replay, ERP retry, Decision observatory, AI Flow Lab · FR: Usine 3D, Projets et tâches, Bureau de décision, Revue de mise en production, Rejeu de mission, Relance ERP, Observatoire des décisions, Laboratoire de flux | | The bar is the single source for these names. The floor's entry shortcuts still say "Decision Companion", the app's name (open decision) |
| Unit of the organisation | EN: business unit (BU) · FR: unité (BU) | department | `cost_centers` in config |
| One stored change of a task | EN: recorded change · FR: modification enregistrée | "event", "log entry" (in UI copy) | One `task_history` row: it raises the task's revision by one |
| Stepping through a mission's recorded changes | EN: replay the mission · FR: rejouer la mission | "audit trail", "timeline" (in UI copy) | `replay()` in `factory-portfolio.js` |
| Result of the replay's record check | EN: Record complete / Partial record / Record inconsistent · FR: Historique complet / Historique partiel / Historique incohérent | "verified", "certified", "tamper-proof" | Consistency with the stored history, not a signature |
