# SPDX-License-Identifier: MIT
"""Decision reports are bounded reads, including when a draft is pending."""

import datetime as dt
import json

import httpx
import pytest

from ai_factory_workbench import Actor, Workbench, WorkbenchError
from ai_factory_workbench._hashing import digest
from ai_factory_workbench.observatory import observe
from ai_factory_workbench.profiles import get_profile
from app.routers.workbench import configure_workbench_surfaces
from tests.test_bu_access import OPS, client
from tests.test_security import who
from tests.test_workbench import ROOT, approval, identity, opportunity, protected
from tests.test_workbench_activity_producers import CHAT, _chat, _local_api, _prepare

REPORT = ROOT + "/observatory"
VIEWER = identity("observer", "view")
EDITOR = Actor("person-editing", frozenset({"editor"}))
REVIEWER = Actor("person-reviewing", frozenset({"approver"}))
PROFILE = get_profile()


def test_observatory_obeys_scope_and_never_seeds(make_client, tmp_path, monkeypatch):
    assert make_client().get(REPORT).status_code == 404
    assert make_client(workbench_mode="protected_demo").get(REPORT).status_code == 401
    api = client(tmp_path, workbench_mode="protected_demo")
    monkeypatch.setattr(api.app.state.activity, "list", lambda *args: pytest.fail("unnecessary activity read"))
    assert api.get(REPORT).status_code == 401
    assert api.get(REPORT, headers=OPS).status_code == 403
    reader = who("reader", "global-read")
    assert api.get(REPORT, headers={**reader, "sec-fetch-site": "cross-site"}).status_code == 403
    for query in ("limit=0", "limit=101", "limit=1&limit=2", "view=all", "actor=private"):
        response = api.get(f"{REPORT}?{query}", headers=reader)
        assert response.status_code == 422 and response.json() == {"detail": "invalid_request"}
    response = api.get(REPORT + "?limit=1&lang=fr", headers=reader)
    assert response.status_code == 200 and response.headers["cache-control"] == "no-store"
    result = response.json()
    assert result["cases"] == [] and result["activity"] is None
    assert not api.app.state.workbench.store.path.exists()
    assert not api.app.state.activity.path.exists()


def test_history_has_only_decision_and_evidence_metadata(tmp_path, monkeypatch):
    api = protected(tmp_path)
    engine = api.app.state.workbench
    first = engine.submit(opportunity(), EDITOR, profile=PROFILE.snapshot())
    engine.decide(first["id"], REVIEWER, **approval(first, decision="request_changes"))
    second = engine.submit(opportunity("new", version=2, amount=129900), EDITOR, profile=PROFILE.snapshot())
    result = engine.decide(first["id"], REVIEWER, **approval(second))
    path = engine.store.path
    before = path.read_bytes()
    monkeypatch.setattr(engine, "seed", lambda: pytest.fail("seed called"))
    monkeypatch.setattr(engine.store, "transaction", lambda **kw: pytest.fail("write-capable transaction"))
    response = api.get(REPORT, headers=VIEWER)
    assert response.status_code == 200
    [case] = response.json()["cases"]
    assert case["status"] == "executed" and case["decision"] == "approve"
    assert case["receipt_hash"] == digest(result["receipt"])
    assert case["evidence_hashes"] == [digest(line) for line in result["evidence"]]
    assert case["amount_minor"] == 129900 and case["currency"] == "EUR" and case["usage"] is None
    assert case["exceptions"] == [] and not case["history_truncated"]
    assert [(d["revision"], d["proposal_hash"], d["decision"]) for d in case["decisions"]] == [
        (2, second["proposal_hash"], "approve"), (1, first["proposal_hash"], "request_changes"),
    ]
    assert all(set(d) == {"revision", "proposal_hash", "decision", "created_at"} for d in case["decisions"])
    for secret in (EDITOR.actor, REVIEWER.actor, approval(second)["rationale"], result["title"],
                   result["receipt"]["id"], result["receipt"]["external_ref"], "CRM-ACME", "opp-real-test"):
        assert secret not in response.text
    assert path.read_bytes() == before
    configure_workbench_surfaces(api.app, engine=Workbench(path, "protected_demo", workspace="other"))
    assert api.get(REPORT, headers=VIEWER).status_code == 409


def test_portfolio_has_no_erp_effect_or_local_advice(tmp_path):
    api = client(tmp_path, demo_mode="never", workbench_mode="portfolio", workbench_cyber_audit="on")
    engine = api.app.state.workbench
    case_id, _, _ = engine._ensure_portfolio_review(
        subject=f"portfolio/{'c' * 32}/1", title="Review task", reason="Confidential task",
        evidence=["ATTACHMENT-ID"], exclusions=("author",),
    )
    assert api.get(REPORT, headers=OPS).status_code == 403
    response = api.get(REPORT, headers=who("reader", "global-read"))
    assert response.status_code == 200 and "ATTACHMENT-ID" not in response.text
    report = response.json()
    [case] = report["cases"]
    assert report["mode"] == "portfolio" and report["activity"] is None
    assert case["case_id"] == case_id and case["amount_minor"] is None and case["usage"] is None
    assert all(level["outcome"] != "service_eligible"
               for variant in case["replay"]["variants"] for level in variant["levels"])


def test_no_execution_or_reconciliation_during_replay(tmp_path, monkeypatch):
    now = dt.datetime(2026, 12, 1, tzinfo=dt.UTC)
    engine = Workbench(tmp_path / "decisions.db", mode="protected_demo", clock=lambda: now, defer_execution=True)
    first = engine.submit(opportunity(), EDITOR)
    engine.decide(first["id"], REVIEWER, **approval(first))
    engine.submit(opportunity("waiting", subject="waiting"), EDITOR)
    now += dt.timedelta(days=8)
    report = observe(engine, REVIEWER, PROFILE)
    assert sorted(row["exceptions"] for row in report["cases"]) == [["approval_expired"], ["pending_execution"]]
    assert engine.store.draft_count() == 0

    def conflict(*args, **kwargs):
        raise WorkbenchError("draft_conflict", 409)

    monkeypatch.setattr(engine.store, "create_draft", conflict)
    with pytest.raises(WorkbenchError, match="draft_conflict"):
        engine.reconcile_pending(first["id"])
    held = next(row for row in observe(engine, REVIEWER, PROFILE)["cases"] if row["case_id"] == first["id"])
    assert "reconciliation_required" in held["exceptions"]
    assert all(level["outcome"] == "blocked" for case in held["replay"]["variants"] for level in case["levels"])
    assert engine.store.draft_count() == 0


def test_bounded_history_visibility_and_order(tmp_path):
    now = dt.datetime(2026, 12, 1, tzinfo=dt.UTC)
    engine = Workbench(tmp_path / "decisions.db", clock=lambda: now)
    for index in range(101):
        case = engine.propose_review(EDITOR, subject="example", title=f"Revision {index}",
                                     kind="strategic", reason="Private", evidence=[])
        engine.decide(case["id"], REVIEWER, **approval(case, decision="request_changes"))
    now += dt.timedelta(hours=1)
    engine.submit(opportunity(), EDITOR)
    latest = observe(engine, REVIEWER, PROFILE, limit=1)
    assert latest["truncated"] and latest["cases"][0]["kind"] == "action"
    row = observe(engine, REVIEWER, PROFILE)["cases"][1]
    assert row["exceptions"] == ["missing_evidence", "changes_requested"]
    assert row["history_truncated"] and [d["revision"] for d in row["decisions"]] == list(range(101, 1, -1))
    public = Actor("anonymous", frozenset({"viewer"}), authenticated=False)
    assert [r["kind"] for r in observe(engine, public, PROFILE)["cases"]] == ["action"]
    assert "Private" not in json.dumps(row)
    for limit in (False, 0, 101):
        with pytest.raises(WorkbenchError, match="invalid_request"):
            observe(engine, REVIEWER, PROFILE, limit=limit)


def test_policy_holds_and_incomplete_evidence_survive_projection(tmp_path, monkeypatch):
    engine = Workbench(tmp_path / "decisions.db", mode="protected_demo")
    operations = get_profile("operations")
    engine.submit(opportunity(), EDITOR, profile=operations.snapshot())
    [changed] = observe(engine, REVIEWER, PROFILE)["cases"]
    assert changed["exceptions"] == ["profile_mismatch"]
    with monkeypatch.context() as disabled:
        disabled.setattr(engine, "_allows_draft_source", lambda source: False)
        [unavailable] = observe(engine, REVIEWER, operations)["cases"]
        assert unavailable["exceptions"] == ["unsupported_action"]
    review = engine.propose_review(EDITOR, subject="policy", kind="strategic", title="Policy review",
                                   reason="Review", evidence=["artifact_ref: V2"], profile=PROFILE.snapshot())
    engine.decide(review["id"], REVIEWER, **approval(review))
    closed = next(r for r in observe(engine, REVIEWER, PROFILE)["cases"] if r["case_id"] == review["id"])
    assert closed["decision"] == "approve" and closed["exceptions"] == ["missing_evidence"]
    assert all(level["reason"] == "case_closed" for level in closed["replay"]["variants"][0]["levels"])


def test_usage_is_personal_and_ignores_reported_activity_and_other_cases(tmp_path, monkeypatch):
    replies = iter([
        httpx.Response(200, json={"choices": [{"message": {"content": "Private answer"}}],
                                  "usage": {"prompt_tokens": 0, "completion_tokens": 3}}),
        httpx.Response(503),
    ])
    api = _local_api(tmp_path, lambda _: next(replies))
    case = _prepare(api)
    prompt = _chat(case)
    assert api.post(CHAT, json=prompt, headers=VIEWER).status_code == 200
    reported = {"id": "a" * 32, "actor_type": "agent", "actor_id": "finance",
                "action": "Advice", "finished_at": dt.datetime.now(dt.UTC).isoformat(),
                "status": "completed", "tokens": {"total": 42},
                "supports": [{"kind": "work", "label": "Dossier", "ref": case["id"]}]}
    assert api.post("/api/v1/activity", headers=identity("observer", "submit"), json=reported).status_code == 200
    other = api.app.state.workbench.submit(opportunity("other", subject="other"), EDITOR)
    result = api.get(REPORT, headers=VIEWER)
    assert result.status_code == 200 and "Private answer" not in result.text
    assert result.json()["activity"]["view"] == "own" and not result.json()["activity"]["truncated"]
    rows = {r["case_id"]: r for r in result.json()["cases"]}
    assert rows[other["id"]]["usage"] is None
    assert rows[case["id"]]["usage"] == {
        "calls": 1, "failed": 0, "input_tokens": 0, "output_tokens": 3, "total_tokens": 3,
    }
    outsider = api.get(REPORT, headers=identity("someone-else", "both")).json()
    assert all(r["usage"] is None for r in outsider["cases"])
    assert api.post(CHAT, json=prompt, headers=VIEWER).status_code == 503
    rows = {r["case_id"]: r for r in api.get(REPORT, headers=VIEWER).json()["cases"]}
    assert rows[case["id"]]["usage"] == {
        "calls": 2, "failed": 1, "input_tokens": None, "output_tokens": None, "total_tokens": None,
    }
    assert "advice_failed" in rows[case["id"]]["exceptions"]
    monkeypatch.setattr("app.activity._LIMIT", 1)
    sample = api.get(REPORT, headers=VIEWER).json()
    assert sample["activity"]["truncated"]
    assert next(row for row in sample["cases"] if row["case_id"] == case["id"])["usage"]["calls"] == 1
    api.app.state.activity.clock = lambda: dt.datetime.now(dt.UTC) + dt.timedelta(days=91)
    assert all(r["usage"] is None for r in api.get(REPORT, headers=VIEWER).json()["cases"])


def test_no_activity_store_does_not_hide_the_decision(tmp_path, monkeypatch):
    api = protected(tmp_path)
    original = _prepare(api)

    def unavailable(*args):
        raise OSError("journal unavailable")

    monkeypatch.setattr(api.app.state.activity, "list", unavailable)
    report = api.get(REPORT, headers=VIEWER).json()
    [case] = report["cases"]
    assert case["case_id"] == original["id"] and report["activity"] is None and case["usage"] is None
    api.app.state.activity = None
    assert api.get(REPORT, headers=VIEWER).json() == report


def test_legacy_activity_never_implies_free_advice(tmp_path, monkeypatch):
    api = protected(tmp_path)
    case = _prepare(api)
    call = {"source": "workbench", "actor_type": "agent", "status": "completed"}
    link = {"kind": "work", "ref": case["id"]}
    events = [call, {"actor_type": "agent", "supports": [link]}, {**call, "supports": [link]}]
    monkeypatch.setattr(api.app.state.activity, "list", lambda *args: (events, False))
    [item] = api.get(REPORT, headers=VIEWER).json()["cases"]
    assert item["usage"] == {"calls": 1, "failed": 0, "input_tokens": None,
                             "output_tokens": None, "total_tokens": None}
