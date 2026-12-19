// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.window = {};
await import('../../dashboard/assets/factory-demo-decision.js');
await import('../../dashboard/assets/factory-portfolio.js');
const portfolio = window.FactoryPortfolio;
const id = n => n.toString(16).padStart(32, '0');
const person = { kind: 'employee', id: 'camille' };
const fixture = lang => {
  const data = portfolio.demo(lang, Date.UTC(2026, 11, 1));
  assert.equal(portfolio.parse(data), data);
  const task = n => data.tasks.find(row => row.id === id(n));
  const command = (row, action, fields = {}) => portfolio.applyDemo(data, {
    collection: 'tasks', key: row.id, action, body: { action, revision: row.revision, ...fields },
  });
  const render = (row, action) => portfolio.render({
    data, filters: {}, source: 'demo', status: 'demo', expanded: new Set(), selected: row?.id,
    editor: action ? { collection: 'tasks', key: row.id, revision: row.revision, action, values: {} } : null,
  }, lang, text => String(text).replaceAll('<', '&lt;'));
  return { data, task, command, render };
};

test('a human keeps the parent while an eligible agent prepares a child task', () => {
  const { data, command, task } = fixture('fr');
  const parent = task(22);
  assert.equal(data.projects[0].usecase_id, 'uc-03');
  assert.equal(command(parent, 'start'), true);
  data.agents[0].usecase_id = 'uc-04';
  assert.deepEqual(portfolio.delegationOptions(data, parent, false).peers.map(p => p.id), ['retrieval-agent']);
  const request = { mode: 'manual', agent_id: 'quality-agent', id: id(30), title: 'Triage', description: '' };
  assert.equal(command(parent, 'delegate', request), false);
  assert.equal(command(parent, 'delegate', { ...request, agent_id: 'retrieval-agent' }), true);
  assert.deepEqual(parent.assignee, person);
  const child = task(30);
  assert.equal(child.execution, 'prepare');
  assert.equal(child.required_usecase_id, 'uc-03');
  assert.equal(command(parent, 'submit'), false);
  assert.equal(command(child, 'start'), true);
  assert.equal(command(child, 'pause', { reason: 'evidence_gap' }), true);
  assert.equal(command(child, 'takeover', { assignee: person }), true);
  assert.equal(command(child, 'start'), true);
  assert.equal(command(parent, 'block'), true);
  assert.equal(child.status, 'blocked');
  assert.equal(command(child, 'unblock'), true);
  assert.equal(command(child, 'start'), false);
  assert.equal(command(parent, 'unblock'), true);
  assert.equal(command(parent, 'start'), true);
  assert.equal(command(child, 'start'), true);
  assert.equal(command(child, 'submit', { evidence: [{ kind: 'work', label: 'Trace', ref: 'R3' }] }), true);
  assert.equal(command(parent, 'submit'), true);
  assert.equal(portfolio.parse(data), data);
});

test('blocking a parent interrupts active work but leaves queued tasks and local runs alone', () => {
  const { data, command, task } = fixture('fr');
  const parent = task(21), child = task(27), revision = child.revision;
  for (const n of [30, 31]) {
    assert.equal(command(parent, 'delegate', { mode: 'automatic', id: id(n), title: 'Triage', description: '' }), true);
  }
  const local = task(31);
  assert.equal(command(local, 'start'), true);
  Object.assign(local, { runner_managed: true, runner_started_at: '2026-12-01T12:00:00Z' });
  assert.equal(command(parent, 'block'), true);
  assert.equal(child.status, 'blocked');
  assert.equal(child.supervisor_pause, undefined);
  assert.equal(child.revision, revision + 1);
  assert.equal(task(30).status, 'ready');
  assert.equal(local.status, 'in_progress');
  assert.equal(command(child, 'unblock'), true);
  assert.equal(command(child, 'start'), false);
  assert.equal(command(parent, 'unblock'), true);
  assert.equal(command(parent, 'start'), true);
  assert.equal(command(child, 'start'), true);
  assert.equal(command(child, 'submit', { revision }), false);
  assert.equal(portfolio.parse(data), data);
});

test('a manager can stop a run, reject a late result and return it to the queue', () => {
  const { data, command, task } = fixture('en');
  const parent = task(21), child = task(27), revision = child.revision;
  assert.equal(command(parent, 'pause', { reason: 'other' }), false);
  assert.equal(command(parent, 'pause', { reason: 'unresponsive' }), true);
  assert.equal(child.supervisor_pause, 'unresponsive');
  assert.deepEqual(child.last_pause, { reason: 'unresponsive', revision: revision + 1 });
  assert.equal(task(28).status, 'done');
  assert.equal(command(child, 'takeover', { assignee: person }), false);
  assert.equal(command(child, 'resume'), false);
  assert.equal(command(parent, 'unblock'), false);
  assert.equal(command(parent, 'resume'), true);
  assert.equal(parent.status, 'ready');
  assert.equal(command(parent, 'start'), true);
  assert.equal(command(child, 'resume'), true);
  assert.equal(child.supervisor_pause, undefined);
  assert.equal(child.last_pause.reason, 'unresponsive');
  assert.equal(command(child, 'start'), true);
  assert.equal(command(child, 'submit', { revision }), false);
  assert.equal(command(child, 'submit'), true);
  assert.equal(portfolio.parse(data), data);
});

test('a handover keeps approvals, evidence and known zero usage without allowing stale evidence', () => {
  const { data, command, task, render } = fixture('en');
  const parent = task(21);
  parent.evidence = [{ kind: 'work', label: '<old>', ref: 'PRIOR-1' }];
  assert.equal(command(parent, 'report_usage', { tokens: { input: 0, output: 0 } }), true);
  assert.equal(command(parent, 'pause', { reason: 'manual_review' }), true);
  assert.equal(command(parent, 'takeover', { assignee: { ...person, id: 'sarah' } }), false);
  assert.equal(command(parent, 'takeover', { assignee: person }), true);
  assert.equal(parent.takeover_from.tokens.total, 0);
  assert.match(render(parent), /Last supervisor pause · Review needed · r3/);
  assert.match(render(parent), /0 reported tokens/);
  assert.doesNotMatch(render(parent), /<old>/);
  assert.equal(command(parent, 'start'), true);
  assert.equal(command(task(27), 'cancel'), true);
  assert.deepEqual(portfolio.delegationOptions(data, parent, false).modes, []);
  assert.equal(command(parent, 'submit'), false);
  assert.equal(command(parent, 'submit', { evidence: parent.takeover_from.evidence }), false);
  assert.equal(command(parent, 'submit', { evidence: [{ kind: 'work', label: 'Reviewed', ref: 'NEW-1' }] }), true);
  assert.equal(parent.status, 'review');
  assert.equal(portfolio.parse(data), data);
  const erp = task(23);
  assert.equal(command(parent, 'approve'), true);
  assert.equal(command(erp, 'takeover', { assignee: person }), true);
  assert.equal(command(erp, 'start'), true);
  assert.equal(command(erp, 'submit', { evidence: [{ kind: 'work', label: 'Reviewed', ref: 'NEW-2' }] }), true);
  assert.equal(erp.status, 'workbench');
  assert.match(render(erp), /Its decision will not update this task/);
  assert.match(render(erp), /See a separate example in Companion/);
});

test('a handover rejects old agent and human references even after revisions and reassignment', () => {
  const { data, command, task } = fixture('fr');
  const parent = task(21);
  const submit = ref => command(parent, 'submit', { evidence: [{ kind: 'work', label: 'Revue', ref }] });
  assert.equal(command(task(27), 'cancel'), true);
  for (const ref of ['AGENT-1', 'AGENT-2']) {
    assert.equal(submit(ref), true);
    assert.equal(command(parent, 'request_changes'), true);
    assert.equal(command(parent, 'start'), true);
  }
  assert.equal(command(parent, 'pause', { reason: 'evidence_gap' }), true);
  assert.equal(command(parent, 'takeover', { assignee: person }), true);
  assert.equal(command(parent, 'start'), true);
  assert.equal(submit('AGENT-1'), false);
  assert.equal(submit('AGENT-2'), false);
  assert.equal(submit('NEW-1'), true);
  assert.equal(command(parent, 'request_changes'), true);
  assert.equal(command(parent, 'assign', { assignee: person }), true);
  assert.equal(parent.evidence[0].ref, 'NEW-1');
  assert.equal(command(parent, 'start'), true);
  assert.equal(submit('NEW-1'), false);
  assert.equal(submit('NEW-2'), true);
  assert.equal(command(parent, 'request_changes'), true);
  assert.equal(command(parent, 'start'), true);
  assert.equal(submit('NEW-1'), false);
  assert.equal(submit('NEW-3'), true);
  assert.equal(portfolio.parse(data), data);
});

test('protected views respect roles, eligibility, partial pages and older servers', () => {
  const { data, command, task } = fixture('en');
  const parent = task(22);
  command(parent, 'start');
  data.capabilities.roles_by_unit = {};
  assert.equal(portfolio.commands(data, task(21), false).includes('pause'), false);
  assert.deepEqual(portfolio.delegationOptions(data, parent, false).modes, []);
  data.capabilities.employee_id = 'camille';
  assert.deepEqual(portfolio.delegationOptions(data, parent, false).modes, ['automatic']);
  data.capabilities.autonomy_by_unit.delivery.prepare = 'human_review';
  assert.deepEqual(portfolio.delegationOptions(data, parent, false).modes, []);
  data.capabilities.roles_by_unit.delivery = ['manager'];
  Object.assign(parent, { delegated_count: 4, open_delegations: 1 });
  assert.deepEqual(portfolio.delegationOptions(data, parent, false).modes, []);
  assert.equal(portfolio.commands(data, parent, false).includes('submit'), false);
  assert.equal(portfolio.parse(data), data);
  delete data.capabilities.hybrid_tasks;
  assert.equal(portfolio.commands(data, task(21), false).includes('pause'), false);
  task(21).supervisor_pause = 'unexpected';
  assert.equal(portfolio.parse(data), null);
  delete task(21).supervisor_pause;
  task(21).last_pause = { reason: 'unexpected', revision: 1 };
  assert.equal(portfolio.parse(data), null);
});

for (const lang of ['en', 'fr']) {
  test(`supervision forms identify the task and require a reason and a person (${lang})`, () => {
    const { task, command, render } = fixture(lang);
    const parent = task(21);
    assert.match(render(), /data-portfolio-action="inspect:/);
    assert.match(render(task(22)), lang === 'fr' ? /avant de déléguer/ : /before delegating/);
    const pause = render(parent, 'pause');
    assert.equal(pause.match(/type="radio" data-portfolio-field="reason"/g).length, 3);
    assert.match(pause, /<fieldset/);
    assert.match(pause, lang === 'fr' ? /résultats tardifs/ : /Late results/);
    command(parent, 'pause', { reason: 'unresponsive' });
    const takeover = render(parent, 'takeover');
    assert.match(takeover, /value="employee:camille"/);
    assert.doesNotMatch(takeover.split('</form>')[0], /value="employee:sarah"/);
    assert.match(takeover, lang === 'fr' ? /nouvelle preuve/ : /fresh evidence/);
  });
}
