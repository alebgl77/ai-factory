/* SPDX-License-Identifier: MIT */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// The portfolio engine is a browser script: run it with the fictional decision it reads at load time.
const context = vm.createContext({ window: {}, crypto: globalThis.crypto, Intl, Date });
for (const file of ['factory-demo-decision.js', 'factory-portfolio.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../dashboard/assets', file), 'utf8'), context, { filename: file });
}
const portfolio = context.window.FactoryPortfolio;
const id = n => n.toString(16).padStart(32, '0');
const NOW = Date.parse('2026-12-17T09:00:00Z');
const fixture = (language = 'en') => portfolio.demo(language, NOW);
const task = (data, n) => data.tasks.find(row => row.id === id(n));
const kinds = result => result.issues.map(issue => issue.kind);
// Values built inside the script context have that context's prototypes: compare their plain form.
const same = (actual, expected, message) => assert.deepEqual(JSON.parse(JSON.stringify(actual)), expected, message);

test('every fictional mission carries a complete record in both languages', () => {
  for (const language of ['en', 'fr']) {
    const data = fixture(language);
    const missions = data.tasks.filter(row => data.tasks.some(child => child.parent_task_id === row.id));
    same(missions.map(row => row.id).sort(), [id(21), id(23), id(32)]);
    for (const mission of missions) {
      const result = portfolio.replay(data, mission);
      assert.equal(result.verdict, 'complete', `${mission.title}: ${kinds(result)}`);
      assert.equal(result.steps.length, result.tasks.reduce((sum, row) => sum + row.revision, 0));
    }
    assert.ok(portfolio.parse(structuredClone(data)), 'the fixture still passes the API contract');
  }
});

test('the hybrid mission replays in order, with each subtask created just before its delegation', () => {
  const data = fixture();
  const result = portfolio.replay(data, task(data, 32));
  same(result.steps.map(step => `${step.task.id.slice(-2)}:${step.action}:r${step.revision}`), [
    '20:create:r1', '20:assign:r2', '20:start:r3', '1e:create:r1', '20:delegate_task:r4', '1f:create:r1', '20:delegate_task:r5',
    '1e:start:r2', '1f:runner_start:r2', '1f:runner_block:r3', '1e:report_usage:r3',
  ]);
  same(result.stateAt(0).map(row => row.status), ['planned', null, null]);
  same(result.stateAt(0).map(row => row.earlier), [false, false, false]);
  same(result.stateAt(result.steps.length - 1).map(row => [row.status, row.revision]),
    [['in_progress', 5], ['in_progress', 3], ['blocked', 3]]);
});

test('a missing, stale or contradicting change breaks the record', () => {
  let data = fixture();
  task(data, 30).history = task(data, 30).history.filter(event => event.revision !== 2);
  let result = portfolio.replay(data, task(data, 32));
  assert.equal(result.verdict, 'gap');
  same(result.issues.map(({ kind, revision }) => [kind, revision]), [['missing', 2]]);

  data = fixture();
  task(data, 31).revision = 4;
  result = portfolio.replay(data, task(data, 32));
  same(result.issues.map(({ kind, revision }) => [kind, revision]), [['stale', 3]]);

  data = fixture();
  task(data, 31).status = 'in_progress';
  same(kinds(portfolio.replay(data, task(data, 32))), ['status']);

  data = fixture();
  task(data, 31).history = [];
  same(kinds(portfolio.replay(data, task(data, 32))), ['none']);

  data = fixture();
  task(data, 30).history[0].at = 'not a time';
  same(kinds(portfolio.replay(data, task(data, 32))), ['time']);
});

test('an incomplete view is reported as partial, not as a broken record', () => {
  let data = fixture();
  // The API returns the latest 20 changes of a task: older revisions can be out of the page.
  task(data, 32).history = task(data, 32).history.filter(event => event.revision > 2);
  let result = portfolio.replay(data, task(data, 32));
  assert.equal(result.verdict, 'partial');
  same(result.issues.map(({ kind, revision }) => [kind, revision]), [['older', 2]]);

  data = fixture();
  task(data, 30).history = task(data, 30).history.filter(event => event.revision > 1);
  result = portfolio.replay(data, task(data, 32));
  same(result.issues.map(({ kind, revision }) => [kind, revision]), [['older', 1]]);
  same(result.stateAt(0).map(row => [row.status, row.earlier]), [['planned', false], [null, true], [null, false]]);

  data = fixture();
  data.tasks = data.tasks.filter(row => row.id !== id(31));
  result = portfolio.replay(data, task(data, 32));
  assert.equal(result.verdict, 'partial');
  same(result.issues.map(({ kind, count }) => [kind, count]), [['outside', 1]]);
});

test('a subtask without a recorded delegation breaks a complete mission record', () => {
  const data = fixture();
  const stray = structuredClone(task(data, 30));
  stray.id = id(40);
  data.tasks.push(stray);
  const result = portfolio.replay(data, task(data, 32));
  assert.equal(result.verdict, 'gap');
  same(result.issues.map(({ kind, count }) => [kind, count]), [['unrecorded', 1]]);
});

test('changes with the same time keep creations first, then the mission before its subtasks', () => {
  const data = fixture();
  const at = '2026-12-16T08:00:00.000Z';
  for (const row of [task(data, 32), task(data, 30), task(data, 31)]) for (const event of row.history) event.at = at;
  const result = portfolio.replay(data, task(data, 32));
  assert.equal(result.verdict, 'complete');
  same(result.steps.slice(0, 3).map(step => `${step.task.id.slice(-2)}:${step.action}`), ['20:create', '1e:create', '1f:create']);
  for (const row of result.tasks) {
    const revisions = result.steps.filter(step => step.task === row).map(step => step.revision);
    same(revisions, [...revisions].sort((a, b) => a - b), 'a task never replays out of revision order');
  }
});

test('demo changes are recorded the way the API records them', () => {
  const data = fixture();
  const mission = task(data, 32);
  const actor = 'You (demo)';
  assert.ok(portfolio.applyDemo(data, { collection: 'tasks', key: mission.id, action: 'delegate', method: 'POST',
    body: { revision: mission.revision, mode: 'automatic', title: 'Extra check', description: '', id: id(41) } }, actor));
  assert.equal(mission.revision, 6);
  same([mission.history[0].action, mission.history[0].revision, mission.history[0].actor], ['delegate_task', 6, actor]);
  same(task(data, 41).history.map(event => [event.action, event.status, event.revision]), [['create', 'ready', 1]]);

  const blocked = task(data, 31);
  assert.ok(portfolio.applyDemo(data, { collection: 'tasks', key: blocked.id, action: 'take_over', method: 'POST',
    body: { revision: blocked.revision } }, actor));
  same([blocked.history[0].action, blocked.history[0].status, blocked.revision], ['take_over', 'in_progress', 4]);
  // As in the API, the takeover clears the interrupted run but keeps what the agent reported.
  same([blocked.runner_error, blocked.runner_started_at, blocked.runner_finished_at, blocked.assignee.id, blocked.taken_over_from.revision],
    [null, null, null, 'camille', 3]);

  // An unchanged usage report is not a change: no revision, no event.
  const running = task(data, 30);
  assert.ok(portfolio.applyDemo(data, { collection: 'tasks', key: running.id, action: 'report_usage', method: 'POST',
    body: { revision: running.revision, action: 'report_usage', tokens: { input: 410, output: 95 } } }, actor));
  assert.equal(running.revision, 3);

  const replanned = task(data, 22);
  assert.ok(portfolio.applyDemo(data, { collection: 'tasks', key: replanned.id, method: 'PUT',
    body: { revision: replanned.revision, title: replanned.title, description: '', due_on: null, priority: 'high', dependency_ids: [] } }, actor));
  same(replanned.history.map(event => [event.action, event.revision]), [['update', 2]]);

  const result = portfolio.replay(data, mission);
  assert.equal(result.verdict, 'complete');
  assert.equal(result.steps.length, 14);
  same(result.steps.slice(-3).map(step => step.action), ['create', 'delegate_task', 'take_over']);
});
