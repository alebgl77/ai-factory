"""Transactional portfolio state. HTTP authorization is kept at the boundary."""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import os
import sqlite3
from collections.abc import Callable, Iterator, Mapping
from contextlib import closing, contextmanager
from dataclasses import dataclass
from pathlib import Path
from typing import Any


_DB_NAME = "portfolio.sqlite3"
_GOAL_LIMIT = 100
_PROJECT_LIMIT = 200
TASK_PAGE_LIMIT = 200
_TASK_LIMIT = TASK_PAGE_LIMIT
_HISTORY_LIMIT = 20
_CHILD_LIMIT = 4
_CLOSED_PROJECTS = frozenset({"done", "archived"})
_ASSIGNABLE = frozenset({"planned", "ready", "blocked"})
_TERMINAL_TASKS = frozenset({"done", "cancelled"})

_SCHEMA = (
    "CREATE TABLE IF NOT EXISTS goals (id TEXT PRIMARY KEY, payload TEXT NOT NULL)",
    """CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY, goal_id TEXT NOT NULL REFERENCES goals(id), payload TEXT NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id), unit TEXT NOT NULL,
        parent_task_id TEXT REFERENCES tasks(id),
        assignee_kind TEXT, assignee_id TEXT, status TEXT NOT NULL, updated_at TEXT NOT NULL, start_policy TEXT,
        payload TEXT NOT NULL
    )""",
    "CREATE INDEX IF NOT EXISTS tasks_unit_order ON tasks(unit, updated_at DESC, id)",
    """CREATE INDEX IF NOT EXISTS tasks_assignee_order
        ON tasks(unit, assignee_kind, assignee_id, updated_at DESC, id)""",
    "CREATE INDEX IF NOT EXISTS tasks_project ON tasks(project_id, unit, status)",
    "CREATE INDEX IF NOT EXISTS tasks_parent ON tasks(parent_task_id, status)",
    """CREATE TABLE IF NOT EXISTS workbench_authors (
        task_id TEXT PRIMARY KEY REFERENCES tasks(id), aliases TEXT NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS workbench_reviews (
        seq INTEGER PRIMARY KEY, task_id TEXT NOT NULL REFERENCES tasks(id), task_revision INTEGER NOT NULL,
        unit TEXT NOT NULL, proposal TEXT, case_id TEXT UNIQUE, case_revision INTEGER, proposal_hash TEXT,
        applied_at TEXT, UNIQUE (task_id, task_revision)
    )""",
    """CREATE INDEX IF NOT EXISTS workbench_pending ON workbench_reviews(seq)
        WHERE applied_at IS NULL""",
    """CREATE TABLE IF NOT EXISTS task_dependencies (
        task_id TEXT NOT NULL REFERENCES tasks(id), depends_on TEXT NOT NULL REFERENCES tasks(id),
        PRIMARY KEY (task_id, depends_on)
    )""",
    """CREATE TABLE IF NOT EXISTS task_history (
        task_id TEXT NOT NULL REFERENCES tasks(id), revision INTEGER NOT NULL,
        action TEXT NOT NULL, status TEXT NOT NULL, actor_ref TEXT NOT NULL,
        actor TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (task_id, revision)
    )""",
    """CREATE TABLE IF NOT EXISTS task_evidence_refs (
        task_id TEXT NOT NULL REFERENCES tasks(id), ref_digest BLOB NOT NULL,
        PRIMARY KEY (task_id, ref_digest)
    ) WITHOUT ROWID""",
    """CREATE TABLE IF NOT EXISTS portfolio_runner_claims (
        task_id TEXT PRIMARY KEY REFERENCES tasks(id), attempt TEXT NOT NULL,
        revision INTEGER NOT NULL, lease_until TEXT NOT NULL,
        parent_start_revision INTEGER NOT NULL, parent_agent_id TEXT NOT NULL, project_revision INTEGER NOT NULL
    )""",
    "CREATE INDEX IF NOT EXISTS portfolio_runner_leases ON portfolio_runner_claims(lease_until)",
    """CREATE INDEX IF NOT EXISTS portfolio_parent_starts ON task_history(task_id, revision DESC)
        WHERE action = 'start'""",
    """CREATE INDEX IF NOT EXISTS portfolio_runner_queue ON tasks(assignee_id, status, unit, updated_at, id)
        WHERE assignee_kind = 'agent' AND parent_task_id IS NOT NULL""",
)

_BLOCKERS = """NOT EXISTS (
    SELECT 1 FROM task_dependencies AS dependency
    JOIN tasks AS predecessor ON predecessor.id = dependency.depends_on
    WHERE dependency.task_id = task.id AND predecessor.status != 'done'
)"""
_DELEGATIONS = """
    (SELECT COUNT(*) FROM tasks AS child WHERE child.parent_task_id = task.id) AS delegated_count,
    (SELECT COUNT(*) FROM tasks AS child WHERE child.parent_task_id = task.id
        AND child.status NOT IN ('done', 'cancelled')) AS open_delegations
"""
_WORKBENCH_REQUIRED = """(
    json_extract(task.payload, '$.execution') = 'sensitive' OR EXISTS (
        SELECT 1 FROM tasks AS parent WHERE parent.id = task.parent_task_id
          AND json_extract(parent.payload, '$.execution') = 'sensitive'
    )
)"""
_OWN_TASKS = """
    SELECT task.id, task.rowid AS position, task.updated_at, task.unit, task.project_id
    FROM json_each(?) AS assignment
    JOIN tasks AS task ON task.unit = json_extract(assignment.value, '$[0]')
        AND task.assignee_kind = json_extract(assignment.value, '$[1]')
        AND task.assignee_id = json_extract(assignment.value, '$[2]')
"""


class PortfolioError(Exception):
    """A safe business error. Authorization denials come from the caller."""

    def __init__(self, code: str, status: int = 409) -> None:
        super().__init__(code)
        self.code = code
        self.status = status


@dataclass(frozen=True)
class PortfolioActor:
    ref: str
    label: str


@dataclass(frozen=True)
class PortfolioReview:
    seq: int
    task_id: str
    task_revision: int
    unit: str
    proposal: str | None
    case_id: str | None
    case_revision: int | None
    proposal_hash: str | None

    @property
    def subject(self) -> str:
        return f"portfolio/{self.task_id}/{self.task_revision}"


def _encode(data: Any) -> str:
    return json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False)


def _check_revision(current: dict[str, Any], expected: int) -> None:
    if current["revision"] != expected:
        raise PortfolioError("revision_conflict")


def _managed_fields(data: dict[str, Any]) -> dict[str, Any]:
    return {"title": data["title"], "description": data.get("description", ""), "due_on": data.get("due_on")}


def _task_payload(row: sqlite3.Row, policy_fingerprint: str | None) -> dict[str, Any]:
    task = json.loads(row["payload"])
    task["start_authorized"] = task["start_authorized"] and row["start_policy"] == policy_fingerprint
    return task


class PortfolioStore:
    def __init__(self, state_dir: str | Path, clock: Callable[[], dt.datetime] | None = None) -> None:
        self.path = Path(state_dir) / _DB_NAME
        self.clock = clock or (lambda: dt.datetime.now(dt.UTC))

    def _now(self) -> str:
        return self.clock().astimezone(dt.UTC).isoformat(timespec="microseconds").replace("+00:00", "Z")

    @contextmanager
    def _transaction(self, *, write: bool) -> Iterator[sqlite3.Connection | None]:
        if write:
            self.path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
            try:
                os.close(os.open(self.path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600))
            except FileExistsError:
                pass
        elif not self.path.is_file():
            yield None
            return

        mode = "rw" if write else "ro"
        uri = self.path.resolve().as_uri() + f"?mode={mode}"
        with closing(sqlite3.connect(uri, uri=True, timeout=3)) as db, db:
            db.row_factory = sqlite3.Row
            db.execute("PRAGMA foreign_keys = ON")
            db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            if write:
                for statement in _SCHEMA:
                    db.execute(statement)
            elif db.execute("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'goals'").fetchone() is None:
                # A first writer can have created the file before committing the schema.
                yield None
                return
            yield db

    def snapshot(self, *, managed_units: frozenset[str],
                 own_assignments: tuple[tuple[str, str, str], ...],
                 policy_fingerprint: str | None = None, limit: int | None = None,
                 before: str | None = None, agent_view: bool = False) -> dict[str, Any]:
        """Read authorized tasks and the context needed to project the strategy."""
        page_size = _TASK_LIMIT if limit is None else limit
        # Task rows keep their creation order across ordinary updates. Preserve
        # the original recent-update order for callers that do not opt into pages.
        order = "page.updated_at DESC, page.id" if limit is None else "page.position DESC"
        own = _encode(own_assignments)
        with self._transaction(write=False) as db:
            if db is None:
                empty = {"goals": [], "projects": [], "tasks": [], "truncated": False}
                return empty if limit is None else {**empty, "next_position": None}
            goals = [json.loads(row[0]) for row in db.execute("SELECT payload FROM goals ORDER BY id")]
            projects = [json.loads(row[0]) for row in db.execute("SELECT payload FROM projects ORDER BY id")]
            if agent_view:
                # A supervised child always shares the parent's project. Only
                # the complete set of own assignments determines context.
                project_ids = {row[0] for row in db.execute(
                    f"SELECT DISTINCT project_id FROM ({_OWN_TASKS})", (own,))}
                projects = [project for project in projects if project["id"] in project_ids]
                goal_ids = {project["goal_id"] for project in projects}
                goals = [goal for goal in goals if goal["id"] in goal_ids]
            rows = db.execute(f"""
                WITH own AS ({_OWN_TASKS}), visible AS (
                    SELECT id, rowid AS position, updated_at FROM tasks
                    WHERE unit IN (SELECT value FROM json_each(?))
                    UNION SELECT id, position, updated_at FROM own
                    UNION SELECT child.id, child.rowid, child.updated_at FROM own
                          JOIN tasks AS child ON child.parent_task_id = own.id
                            AND child.unit = own.unit AND child.project_id = own.project_id
                ), page AS (
                    SELECT * FROM visible AS page
                    WHERE (? IS NULL OR position < (SELECT rowid FROM tasks WHERE id = ?))
                    ORDER BY {order} LIMIT ?
                ) SELECT page.*, payload, start_policy, {_DELEGATIONS}, {_BLOCKERS} AS dependencies_ready,
                         {_WORKBENCH_REQUIRED} AS workbench_required
                  FROM page JOIN tasks AS task ON task.id = page.id
                  ORDER BY {order}
            """, (own, _encode(sorted(managed_units)), before, before, page_size + 1)).fetchall()
            truncated = len(rows) > page_size
            page = rows[:page_size]
            histories = self._page_history(db, [row["id"] for row in page])
            tasks = [dict(_task_payload(row, policy_fingerprint), dependencies_ready=bool(row["dependencies_ready"]),
                          delegated_count=row["delegated_count"], open_delegations=row["open_delegations"],
                          workbench_required=bool(row["workbench_required"]),
                          history=histories.get(row["id"], [])) for row in page]
            data = {"goals": goals, "projects": projects, "tasks": tasks, "truncated": truncated}
            return data if limit is None else {**data, "next_position": page[-1]["id"] if truncated else None}

    def _created(self, object_id: str, data: dict[str, Any]) -> dict[str, Any]:
        now = self._now()
        return {**data, "id": object_id, "revision": 1, "created_at": now, "updated_at": now}

    def _revised(self, current: dict[str, Any], changes: dict[str, Any]) -> dict[str, Any]:
        return {**current, **changes, "revision": current["revision"] + 1, "updated_at": self._now()}

    @staticmethod
    def _capacity(db: sqlite3.Connection, table: str, object_id: str, limit: int) -> None:
        if table == "goals":
            exists = db.execute("SELECT 1 FROM goals WHERE id = ?", (object_id,)).fetchone()
            count = db.execute("SELECT COUNT(*) FROM goals").fetchone()[0]
        else:
            exists = db.execute("SELECT 1 FROM projects WHERE id = ?", (object_id,)).fetchone()
            count = db.execute("SELECT COUNT(*) FROM projects").fetchone()[0]
        if exists:
            raise PortfolioError("duplicate_id")
        if count >= limit:
            raise PortfolioError("portfolio_capacity")

    @staticmethod
    def _goal(db: sqlite3.Connection, goal_id: str) -> dict[str, Any]:
        row = db.execute("SELECT payload FROM goals WHERE id = ?", (goal_id,)).fetchone()
        if row is None:
            raise PortfolioError("goal_not_found", 404)
        return json.loads(row[0])

    @staticmethod
    def _project(db: sqlite3.Connection, project_id: str) -> dict[str, Any]:
        row = db.execute("SELECT payload FROM projects WHERE id = ?", (project_id,)).fetchone()
        if row is None:
            raise PortfolioError("project_not_found", 404)
        return json.loads(row[0])

    def create_goal(self, goal_id: str, data: dict[str, Any], actor: PortfolioActor) -> dict[str, Any]:
        with self._transaction(write=True) as db:
            assert db is not None
            self._capacity(db, "goals", goal_id, _GOAL_LIMIT)
            goal = self._created(goal_id, {**_managed_fields(data), "metric": data["metric"],
                                            "target": data["target"], "current": data.get("current"),
                                            "direction": data.get("direction", "at_least")})
            db.execute("INSERT INTO goals (id, payload) VALUES (?, ?)", (goal_id, _encode(goal)))
            return goal

    def update_goal(self, goal_id: str, revision: int, changes: dict[str, Any],
                    actor: PortfolioActor) -> dict[str, Any]:
        with self._transaction(write=True) as db:
            assert db is not None
            current = self._goal(db, goal_id)
            _check_revision(current, revision)
            fields = {"title", "description", "due_on", "metric", "target", "current", "direction"}
            goal = self._revised(current, {field: changes[field] for field in fields & changes.keys()})
            db.execute("UPDATE goals SET payload = ? WHERE id = ?", (_encode(goal), goal_id))
            return goal

    def create_project(self, project_id: str, data: dict[str, Any], actor: PortfolioActor) -> dict[str, Any]:
        with self._transaction(write=True) as db:
            assert db is not None
            self._capacity(db, "projects", project_id, _PROJECT_LIMIT)
            self._goal(db, data["goal_id"])
            units = data["unit_ids"]
            if data["owner_unit"] not in units or len(set(units)) != len(units):
                raise PortfolioError("invalid_project_units", 422)
            project = self._created(project_id, {
                **_managed_fields(data), "goal_id": data["goal_id"], "owner_unit": data["owner_unit"],
                "unit_ids": units, "usecase_id": data.get("usecase_id"), "state": data.get("state", "planned"),
            })
            db.execute("INSERT INTO projects (id, goal_id, payload) VALUES (?, ?, ?)",
                       (project_id, project["goal_id"], _encode(project)))
            return project

    def update_project(self, project_id: str, revision: int, changes: dict[str, Any],
                       actor: PortfolioActor) -> dict[str, Any]:
        with self._transaction(write=True) as db:
            assert db is not None
            current = self._project(db, project_id)
            _check_revision(current, revision)
            if changes.get("state") == "done" and db.execute(
                "SELECT 1 FROM tasks WHERE project_id = ? AND status NOT IN ('done', 'cancelled') LIMIT 1",
                (project_id,),
            ).fetchone():
                raise PortfolioError("project_has_open_tasks")
            fields = {"title", "description", "due_on", "state"}
            project = self._revised(current, {field: changes[field] for field in fields & changes.keys()})
            db.execute("UPDATE projects SET payload = ? WHERE id = ?", (_encode(project), project_id))
            return project

    @staticmethod
    def _task(db: sqlite3.Connection, task_id: str, policy_fingerprint: str | None) -> dict[str, Any]:
        row = db.execute("SELECT payload, start_policy FROM tasks WHERE id = ?", (task_id,)).fetchone()
        if row is None:
            raise PortfolioError("task_not_found", 404)
        return _task_payload(row, policy_fingerprint)

    @staticmethod
    def _task_dependencies(db: sqlite3.Connection, task: dict[str, Any]) -> None:
        dependencies = task["dependency_ids"]
        if task["id"] in dependencies:
            raise PortfolioError("dependency_cycle")
        local = db.execute("""
            SELECT COUNT(*) FROM tasks WHERE project_id = ? AND unit = ?
              AND id IN (SELECT value FROM json_each(?))
        """, (task["project_id"], task["unit"], _encode(dependencies))).fetchone()[0]
        if local != len(dependencies):
            raise PortfolioError("dependency_unavailable")
        if db.execute("""
            WITH RECURSIVE predecessors(id) AS (
                SELECT value FROM json_each(?)
                UNION
                SELECT depends_on FROM task_dependencies JOIN predecessors ON task_id = predecessors.id
                UNION
                SELECT child.id FROM tasks AS child JOIN predecessors ON child.parent_task_id = predecessors.id
            ) SELECT 1 FROM predecessors WHERE id = ? LIMIT 1
        """, (_encode(dependencies), task["id"])).fetchone():
            raise PortfolioError("dependency_cycle")
        db.execute("DELETE FROM task_dependencies WHERE task_id = ?", (task["id"],))
        db.executemany("INSERT INTO task_dependencies (task_id, depends_on) VALUES (?, ?)",
                       ((task["id"], dep_id) for dep_id in dependencies))

    @staticmethod
    def _dependencies_ready(db: sqlite3.Connection, task_id: str) -> bool:
        return bool(db.execute(f"SELECT {_BLOCKERS} FROM tasks AS task WHERE id = ?", (task_id,)).fetchone()[0])

    @staticmethod
    def _append_history(db: sqlite3.Connection, task: dict[str, Any], action: str, actor: PortfolioActor) -> None:
        db.execute("""
            INSERT INTO task_history (task_id, revision, action, status, actor_ref, actor, at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (task["id"], task["revision"], action, task["status"], actor.ref, actor.label, task["updated_at"]))

    @staticmethod
    def _history(db: sqlite3.Connection, task_id: str) -> list[dict[str, Any]]:
        # The composite history key allows each bounded read to stop at its limit.
        return [dict(event) for event in db.execute("""
            SELECT action, status, actor, revision, at FROM task_history
            WHERE task_id = ? ORDER BY revision DESC LIMIT ?
        """, (task_id, _HISTORY_LIMIT))]

    @staticmethod
    def _page_history(db: sqlite3.Connection, task_ids: list[str]) -> dict[str, list[dict[str, Any]]]:
        if not task_ids:
            return {}
        # One SQL statement, with a bounded composite-index scan for each
        # page entry even when a task has a large usage history.
        return {row["task_id"]: json.loads(row["events"]) for row in db.execute("""
            SELECT page.value AS task_id, (
                SELECT json_group_array(json_object(
                    'action', action, 'status', status, 'actor', actor, 'revision', revision, 'at', at
                )) FROM (
                    SELECT action, status, actor, revision, at FROM task_history
                    WHERE task_id = page.value ORDER BY revision DESC LIMIT ?
                )
            ) AS events FROM json_each(?) AS page
        """, (_HISTORY_LIMIT, _encode(task_ids)))}

    def _project_task(self, db: sqlite3.Connection, task: dict[str, Any]) -> dict[str, Any]:
        counts = db.execute(f"SELECT {_DELEGATIONS} FROM tasks AS task WHERE id = ?", (task["id"],)).fetchone()
        return {**task, **counts, "dependencies_ready": self._dependencies_ready(db, task["id"]),
                "workbench_required": self._requires_workbench(db, task["id"]),
                "history": self._history(db, task["id"])}

    @staticmethod
    def _write_task(db: sqlite3.Connection, task: dict[str, Any], start_policy: str | None = None) -> None:
        assignee = task["assignee"] or {}
        db.execute("""
            UPDATE tasks SET assignee_kind = ?, assignee_id = ?, status = ?, updated_at = ?, start_policy = ?,
                             payload = ? WHERE id = ?
        """, (assignee.get("kind"), assignee.get("id"), task["status"], task["updated_at"],
              start_policy, _encode(task), task["id"]))

    def create_task(self, task_id: str, data: dict[str, Any], actor: PortfolioActor) -> dict[str, Any]:
        with self._transaction(write=True) as db:
            assert db is not None
            project = self._project(db, data["project_id"])
            if data["unit"] not in project["unit_ids"]:
                raise PortfolioError("project_not_found", 404)
            if project["state"] in _CLOSED_PROJECTS:
                raise PortfolioError("project_closed")
            return self._insert_task(db, task_id, data, actor)

    def _insert_task(self, db: sqlite3.Connection, task_id: str, data: dict[str, Any], actor: PortfolioActor,
                     *, parent_task_id: str | None = None,
                     assignee: dict[str, str] | None = None) -> dict[str, Any]:
        if db.execute("SELECT 1 FROM tasks WHERE id = ?", (task_id,)).fetchone():
            raise PortfolioError("duplicate_id")
        task = self._created(task_id, {
            **_managed_fields(data), "project_id": data["project_id"], "unit": data["unit"],
            "priority": data.get("priority", "normal"), "execution": data["execution"],
            "technical": data.get("technical", False), "dependency_ids": data.get("dependency_ids", []),
            "status": "ready" if assignee else "planned", "assignee": assignee, "evidence": [],
            "start_authorized": False, "parent_task_id": parent_task_id,
            "delegation": data["delegation"] if parent_task_id else None, "tokens": None,
        })
        if parent_task_id and data.get("required_usecase_id"):
            task["required_usecase_id"] = data["required_usecase_id"]
        binding = assignee or {}
        db.execute("""
            INSERT INTO tasks (id, project_id, unit, parent_task_id, assignee_kind, assignee_id,
                               status, updated_at, payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (task_id, task["project_id"], task["unit"], parent_task_id, binding.get("kind"), binding.get("id"),
              task["status"], task["updated_at"], _encode(task)))
        if task["dependency_ids"]:
            self._task_dependencies(db, task)
        self._append_history(db, task, "create", actor)
        return self._project_task(db, task)

    def delegate_task(self, parent_id: str, revision: int, child_id: str, data: dict[str, Any],
                      actor: PortfolioActor,
                      authorize: Callable[[dict[str, Any], Mapping[str, int]], str], *,
                      workbench_available: bool = False) -> dict[str, Any]:
        with self._transaction(write=True) as db:
            assert db is not None
            parent = self._task(db, parent_id, None)
            child_load = dict(db.execute("""
                SELECT assignee_id, COUNT(*) FROM tasks WHERE parent_task_id = ? GROUP BY assignee_id
            """, (parent_id,)).fetchall())
            child_count = sum(child_load.values())
            usecase = self._project(db, parent["project_id"]).get("usecase_id")
            selected_agent = authorize({**parent, "project_usecase_id": usecase}, child_load)
            self._ensure_changeable(db, parent, revision)
            binding = parent["assignee"] or {}
            human = parent["execution"] == "human"
            if (parent["parent_task_id"] or parent["status"] != "in_progress"
                    or binding.get("kind") != ("employee" if human else "agent")):
                raise PortfolioError("invalid_transition")
            if parent["execution"] == "sensitive" and not workbench_available:
                raise PortfolioError("workbench_handoff_unavailable")
            if not selected_agent or (not human and selected_agent == binding["id"]):
                raise PortfolioError("assignee_incompatible", 422)
            if child_count >= _CHILD_LIMIT:
                raise PortfolioError("delegation_capacity")
            child = self._insert_task(db, child_id, {
                **_managed_fields(data), "priority": data.get("priority", parent["priority"]),
                "project_id": parent["project_id"], "unit": parent["unit"], "technical": parent["technical"],
                "execution": "read_only" if parent["execution"] == "read_only" else "prepare",
                "delegation": data["delegation"],
                "required_usecase_id": usecase if human else None,
            }, actor, parent_task_id=parent_id, assignee={"kind": "agent", "id": selected_agent})
            parent = self._revised(parent, {})
            self._write_task(db, parent)
            self._append_history(db, parent, "delegate_task", actor)
            return {"parent": self._project_task(db, parent), "task": child}

    def _task_for_change(self, db: sqlite3.Connection, task_id: str, revision: int,
                         authorize: Callable[[dict[str, Any]], None],
                         policy_fingerprint: str | None = None) -> dict[str, Any]:
        current = self._task(db, task_id, policy_fingerprint)
        # Resolve authority against the row inside the same write transaction. An
        # inaccessible task must not expose its current revision or parent status.
        authorize(current)
        self._ensure_changeable(db, current, revision)
        return current

    def _ensure_changeable(self, db: sqlite3.Connection, current: dict[str, Any], revision: int) -> None:
        _check_revision(current, revision)
        if self._project(db, current["project_id"])["state"] in _CLOSED_PROJECTS:
            raise PortfolioError("project_closed")

    def update_task(self, task_id: str, revision: int, changes: dict[str, Any], actor: PortfolioActor,
                    authorize: Callable[[dict[str, Any]], None]) -> dict[str, Any]:
        with self._transaction(write=True) as db:
            assert db is not None
            current = self._task_for_change(db, task_id, revision, authorize)
            if current["status"] not in {"planned", "ready"}:
                raise PortfolioError("invalid_transition")
            fields = {"title", "description", "due_on", "priority", "dependency_ids"}
            task = self._revised(current, {"start_authorized": False,
                                           **{field: changes[field] for field in fields & changes.keys()}})
            if "dependency_ids" in changes:
                self._task_dependencies(db, task)
            self._write_task(db, task)
            self._append_history(db, task, "update", actor)
            return self._project_task(db, task)

    def command_task(self, task_id: str, revision: int, command: dict[str, Any], actor: PortfolioActor,
                     authorize: Callable[[dict[str, Any]], None], *,
                     policy_fingerprint: str | None = None,
                     workbench_aliases: tuple[str, ...] | None = None) -> dict[str, Any]:
        with self._transaction(write=True) as db:
            assert db is not None
            current = self._task_for_change(db, task_id, revision, authorize, policy_fingerprint)
            action = command["action"]
            if current.get("supervisor_pause") and action not in {"resume", "takeover", "cancel"}:
                raise PortfolioError("supervisor_paused")
            if action in {"assign", "unblock", "submit", "report_usage"} and db.execute(
                "SELECT 1 FROM portfolio_runner_claims WHERE task_id = ?", (task_id,)
            ).fetchone():
                raise PortfolioError("portfolio_runner_claimed")
            changes = self._transition(db, current, action, command, actor)
            if workbench_aliases is None and self._needs_workbench(db, current, action):
                raise PortfolioError("workbench_handoff_unavailable")
            if not changes:
                return self._project_task(db, current)
            task = self._revised(current, changes)
            if action in {"pause", "takeover"}:
                # Retire in-flight claims and stop active children in the same
                # write transaction. A late provider reply cannot re-open them.
                db.execute("DELETE FROM portfolio_runner_claims WHERE task_id = ?", (task_id,))
                if current["parent_task_id"] is None:
                    self._pause_children(db, current, command.get("reason") or current.get("supervisor_pause")
                                         or "manual_review", actor)
            elif action == "block" and current["parent_task_id"] is None:
                self._block_active_children(db, current, actor)
            self._write_task(db, task, policy_fingerprint if action == "authorize_start" else None)
            self._append_history(db, task, action, actor)
            if task["execution"] == "sensitive" and (workbench_aliases is not None or action == "request_changes"):
                self._record_workbench_transition(db, task, action, workbench_aliases or ())
            return self._project_task(db, task)

    def _block_active_children(self, db: sqlite3.Connection, parent: dict[str, Any], actor: PortfolioActor) -> None:
        # An HTTP worker has only its child revision. Invalidate it before the
        # parent can restart. The local runner checks the parent's start epoch
        # against its claim and records the outcome of that attempt itself.
        rows = db.execute("""
            SELECT payload, start_policy FROM tasks AS child
            WHERE parent_task_id = ? AND unit = ? AND project_id = ? AND status = 'in_progress'
              AND NOT EXISTS (SELECT 1 FROM portfolio_runner_claims WHERE task_id = child.id)
        """, (parent["id"], parent["unit"], parent["project_id"])).fetchall()
        for row in rows:
            blocked = self._revised(_task_payload(row, None), {"status": "blocked", "start_authorized": False})
            self._write_task(db, blocked)
            self._append_history(db, blocked, "block", actor)

    def _pause_children(self, db: sqlite3.Connection, parent: dict[str, Any], reason: str,
                        actor: PortfolioActor) -> None:
        rows = db.execute("""
            SELECT payload, start_policy FROM tasks WHERE parent_task_id = ? AND unit = ? AND project_id = ?
              AND assignee_kind = 'agent' AND status IN ('ready', 'in_progress')
        """, (parent["id"], parent["unit"], parent["project_id"])).fetchall()
        for row in rows:
            child = _task_payload(row, None)
            db.execute("DELETE FROM portfolio_runner_claims WHERE task_id = ?", (child["id"],))
            paused = self._revised(child, self._pause(child, reason))
            self._write_task(db, paused)
            self._append_history(db, paused, "pause", actor)

    def _pause(self, task: dict[str, Any], reason: str) -> dict[str, Any]:
        changes: dict[str, Any] = {"status": "blocked", "supervisor_pause": reason, "start_authorized": False,
                                   "last_pause": {"revision": task["revision"] + 1, "reason": reason}}
        if task.get("runner_started_at") and not task.get("runner_finished_at"):
            changes["runner_finished_at"] = self._now()
        return changes

    @staticmethod
    def _requires_workbench(db: sqlite3.Connection, task_id: str) -> bool:
        return bool(db.execute(
            f"SELECT {_WORKBENCH_REQUIRED} FROM tasks AS task WHERE id = ?", (task_id,),
        ).fetchone()[0])

    def _needs_workbench(self, db: sqlite3.Connection, task: dict[str, Any], action: str) -> bool:
        if action not in {"start", "submit", "approve"}:
            return False
        if task["execution"] == "sensitive":
            return True
        return (action != "approve" and task["parent_task_id"] is not None
                and self._requires_workbench(db, task["id"]))

    def recover_workbench_task(self, task_id: str, revision: int, actor: PortfolioActor,
                               authorize: Callable[[dict[str, Any]], None],
                               has_workbench_case: Callable[[str], bool]) -> dict[str, Any]:
        """Reset an old root orphan only when both stores rule out a handoff."""
        with self._transaction(write=True) as db:
            assert db is not None
            current = self._task_for_change(db, task_id, revision, authorize)
            status = current["status"]
            if (current["execution"] != "sensitive" or current["parent_task_id"] is not None
                    or (current["assignee"] or {}).get("kind") != "agent"
                    or status not in {"review", "workbench"}
                    or (status == "review" and not current["technical"])
                    or current.get("workbench_decision") is not None):
                raise PortfolioError("workbench_recovery_unavailable")
            expected = "approve" if status == "workbench" and current["technical"] else "submit"
            event = db.execute(
                "SELECT action, status FROM task_history WHERE task_id = ? AND revision = ?",
                (task_id, revision),
            ).fetchone()
            if (event is None or (event["action"], event["status"]) != (expected, status)
                    or db.execute("""
                        SELECT 1 FROM workbench_authors WHERE task_id = ?
                        UNION ALL SELECT 1 FROM workbench_reviews WHERE task_id = ?
                        UNION ALL SELECT 1 FROM portfolio_runner_claims WHERE task_id = ?
                        UNION ALL SELECT 1 FROM task_history WHERE task_id = ? AND action GLOB 'workbench_*'
                        LIMIT 1
                    """, (task_id, task_id, task_id, task_id)).fetchone()
                    or has_workbench_case(task_id)):
                raise PortfolioError("workbench_recovery_unavailable")
            task = self._revised(current, {"status": "ready", "evidence": [], "start_authorized": False})
            self._write_task(db, task)
            self._append_history(db, task, "recover_workbench", actor)
            return self._project_task(db, task)

    @staticmethod
    def _record_workbench_transition(db: sqlite3.Connection, task: dict[str, Any], action: str,
                                     aliases: tuple[str, ...]) -> None:
        task_id = task["id"]
        if action == "submit" and task["status"] == "review":
            db.execute("""INSERT INTO workbench_authors (task_id, aliases) VALUES (?, ?)
                          ON CONFLICT (task_id) DO UPDATE SET aliases = excluded.aliases""",
                       (task_id, _encode(aliases)))
        elif action == "request_changes":
            db.execute("DELETE FROM workbench_authors WHERE task_id = ?", (task_id,))
        elif task["status"] == "workbench":
            if action == "approve":
                author = db.execute("SELECT aliases FROM workbench_authors WHERE task_id = ?", (task_id,)).fetchone()
                if author is None:
                    raise PortfolioError("workbench_submitter_required")
                aliases = tuple(sorted(set(aliases).union(json.loads(author["aliases"]))))
                db.execute("DELETE FROM workbench_authors WHERE task_id = ?", (task_id,))
            if not aliases:
                raise PortfolioError("workbench_submitter_required")
            proposal = {
                "title": task["title"],
                "reason": task["description"][:1000].strip() or "Review required for this sensitive portfolio task.",
                "evidence": [f"{item['kind']} · {item['label']} · {item['ref']}" for item in task["evidence"]],
                "exclusions": aliases,
            }
            db.execute("""INSERT INTO workbench_reviews (task_id, task_revision, unit, proposal)
                          VALUES (?, ?, ?, ?)""", (task_id, task["revision"], task["unit"], _encode(proposal)))

    def pending_workbench_reviews(self, *, linked: bool, after: int, limit: int) -> list[PortfolioReview]:
        with self._transaction(write=False) as db:
            if db is None or db.execute(
                "SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'workbench_reviews'",
            ).fetchone() is None:
                return []
            rows = db.execute("""
                SELECT seq, task_id, task_revision, unit, proposal, case_id, case_revision, proposal_hash
                FROM workbench_reviews
                WHERE applied_at IS NULL AND seq > ? AND (case_id IS NOT NULL) = ?
                ORDER BY seq LIMIT ?
            """, (after, linked, limit))
            return [PortfolioReview(**dict(row)) for row in rows]

    def bind_workbench_review(self, review: PortfolioReview, binding: tuple[str, int, str]) -> None:
        with self._transaction(write=True) as db:
            assert db is not None
            db.execute("""
                UPDATE workbench_reviews SET case_id = ?, case_revision = ?, proposal_hash = ?, proposal = NULL
                WHERE seq = ? AND task_id = ? AND task_revision = ? AND unit = ? AND case_id IS NULL
            """, (*binding, review.seq, review.task_id, review.task_revision, review.unit))

    def apply_workbench_receipt(self, review: PortfolioReview, decision: str, decided_at: str) -> bool:
        statuses = {"approve": "done", "reject": "cancelled", "request_changes": "ready"}
        if decision not in statuses or review.case_id is None:
            return False
        with self._transaction(write=True) as db:
            assert db is not None
            if not db.execute("""
                SELECT 1 FROM workbench_reviews
                WHERE seq = ? AND task_id = ? AND task_revision = ? AND unit = ? AND case_id = ?
                  AND case_revision = ? AND proposal_hash = ? AND applied_at IS NULL
            """, (review.seq, review.task_id, review.task_revision, review.unit,
                  review.case_id, review.case_revision, review.proposal_hash)).fetchone():
                return False
            current = self._task(db, review.task_id, None)
            if (current["revision"] != review.task_revision or current["unit"] != review.unit
                    or current["status"] != "workbench" or current["execution"] != "sensitive"):
                return False
            changes: dict[str, Any] = {
                "status": statuses[decision], "start_authorized": False,
                "workbench_decision": {"outcome": decision, "at": decided_at},
            }
            if decision == "request_changes":
                changes["evidence"] = []
            task = self._revised(current, changes)
            self._write_task(db, task)
            self._append_history(db, task, "workbench_" + decision, PortfolioActor("workbench", "Workbench"))
            db.execute("UPDATE workbench_reviews SET applied_at = ? WHERE seq = ?", (self._now(), review.seq))
            return True

    @staticmethod
    def _remember_evidence(db: sqlite3.Connection, task_id: str, evidence: list[dict[str, str]]) -> bool:
        # The task payload keeps only the current evidence. Compare opaque refs
        # across revisions without returning older submissions to a new owner.
        refs = ((task_id, hashlib.sha256(f"{task_id}\0{item['ref']}".encode()).digest()) for item in evidence)
        return db.executemany("""
            INSERT INTO task_evidence_refs (task_id, ref_digest) VALUES (?, ?)
            ON CONFLICT(task_id, ref_digest) DO NOTHING
        """, refs).rowcount > 0

    def _transition(self, db: sqlite3.Connection, task: dict[str, Any], action: str,
                    command: dict[str, Any], actor: PortfolioActor) -> dict[str, Any]:
        status = task["status"]
        assignee = task["assignee"] or {}
        if task["parent_task_id"] and action in {"start", "resume", "takeover", "submit", "report_usage"}:
            parent = self._task(db, task["parent_task_id"], None)
            if action == "takeover" and (parent["assignee"] or {}).get("kind") != "employee":
                raise PortfolioError("human_parent_required")
            if action != "takeover" and parent["status"] != "in_progress":
                raise PortfolioError("parent_not_running")
        if action == "pause" and status == "in_progress" and assignee.get("kind") == "agent":
            return self._pause(task, command["reason"])
        if action == "resume" and status == "blocked" and task.get("supervisor_pause"):
            return {"status": "ready", "supervisor_pause": None, "start_authorized": False, "runner_error": None}
        if action == "takeover" and status == "blocked" and assignee.get("kind") == "agent":
            if command["assignee"]["kind"] != "employee":
                raise PortfolioError("assignee_incompatible", 422)
            # Include evidence from tasks created before the reference index.
            self._remember_evidence(db, task["id"], task["evidence"])
            # Execution class stays unchanged, including the sensitive handoff.
            return {"status": "ready", "supervisor_pause": None, "start_authorized": False,
                    "assignee": command["assignee"], "tokens": None, "runner_error": None,
                    "takeover_from": {"agent_id": assignee["id"], "tokens": task["tokens"],
                                      "evidence": task["evidence"]}}
        if action == "assign" and status in _ASSIGNABLE:
            assignee = command.get("assignee")
            if assignee is None:
                raise PortfolioError("assignee_required", 422)
            expected_kind = "employee" if task["execution"] == "human" or task.get("takeover_from") else "agent"
            if assignee["kind"] != expected_kind:
                raise PortfolioError("assignee_incompatible", 422)
            if expected_kind == "agent" and db.execute("""
                SELECT 1 FROM tasks WHERE assignee_kind = 'agent' AND assignee_id = ?
                  AND (id = ? OR parent_task_id = ?) LIMIT 1
            """, (assignee["id"], task["parent_task_id"], task["id"])).fetchone():
                raise PortfolioError("assignee_incompatible", 422)
            tokens = task["tokens"] if assignee == task["assignee"] else None
            return {"status": "ready", "assignee": assignee, "start_authorized": False,
                    "evidence": task["evidence"] if task.get("takeover_from") else [],
                    "tokens": tokens, "runner_result": None, "runner_error": None,
                    "runner_started_at": None, "runner_finished_at": None}
        if action == "authorize_start" and status == "ready":
            if (task["assignee"] or {}).get("kind") != "agent" or task["start_authorized"]:
                raise PortfolioError("invalid_transition")
            return {"start_authorized": True}
        if action == "start" and status == "ready":
            if task["assignee"] is None or not self._dependencies_ready(db, task["id"]):
                raise PortfolioError("dependencies_incomplete")
            return {"status": "in_progress", "start_authorized": False}
        if action == "block" and status == "in_progress":
            return {"status": "blocked"}
        if action == "unblock" and status == "blocked":
            return {"status": "ready", "start_authorized": False, "runner_error": None}
        if action == "report_usage" and status == "in_progress":
            if command.get("tokens") is None:
                raise PortfolioError("token_usage_required", 422)
            tokens = self._token_usage(task, command["tokens"])
            return {"tokens": tokens} if tokens != task["tokens"] else {}
        if action == "submit" and status == "in_progress":
            if db.execute("""
                SELECT 1 FROM tasks WHERE parent_task_id = ? AND status NOT IN ('done', 'cancelled') LIMIT 1
            """, (task["id"],)).fetchone():
                raise PortfolioError("delegated_tasks_incomplete")
            evidence = command.get("evidence", [])
            if task["execution"] != "human":
                fresh = self._remember_evidence(db, task["id"], evidence)
                if task.get("takeover_from") and not fresh:
                    raise PortfolioError("takeover_evidence_required", 422)
            next_status = "done"
            if task["technical"]:
                next_status = "review"
            elif task["execution"] == "sensitive":
                next_status = "workbench"
            tokens = self._token_usage(task, command.get("tokens"))
            return {"status": next_status, "evidence": evidence, "tokens": tokens}
        if action in {"approve", "request_changes"} and status == "review":
            submitted = db.execute("""
                SELECT actor_ref FROM task_history WHERE task_id = ? AND action = 'submit'
                ORDER BY revision DESC LIMIT 1
            """, (task["id"],)).fetchone()
            if submitted is None or submitted["actor_ref"] == actor.ref:
                raise PortfolioError("separation_of_duties", 403)
            if action == "request_changes":
                if task["execution"] == "sensitive" and db.execute(
                    "SELECT 1 FROM workbench_authors WHERE task_id = ?", (task["id"],),
                ).fetchone() is None:
                    raise PortfolioError("workbench_recovery_required")
                return {"status": "ready", "start_authorized": False}
            return {"status": "workbench" if task["execution"] == "sensitive" else "done"}
        if action == "cancel" and task["parent_task_id"] and status not in _TERMINAL_TASKS:
            return {"status": "cancelled", "start_authorized": False, "supervisor_pause": None}
        raise PortfolioError("invalid_transition")

    @staticmethod
    def _token_usage(task: dict[str, Any], tokens: dict[str, int] | None) -> dict[str, int] | None:
        current = task["tokens"]
        if tokens is None:
            return current
        if (task["assignee"] or {}).get("kind") != "agent":
            raise PortfolioError("portfolio_agent_tokens_only", 403)
        if current is not None and any(tokens[key] < current[key] for key in ("input", "output")):
            raise PortfolioError("token_usage_regressed")
        if current is not None and current.get("source") in {"provider_reported", "mixed_reported"} and "source" not in tokens:
            if all(tokens[key] == current[key] for key in ("input", "output")):
                return current
            return {**tokens, "source": "mixed_reported"}
        return tokens
