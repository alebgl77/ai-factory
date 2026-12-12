// SPDX-License-Identifier: MIT
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const model = require('../../dashboard/companion/observatory-model.js');
const rates = { input: 2.5, output: 10 };

// Use the checked-in Python-generated policy fixtures and the real offline inbox.
const context = vm.createContext({ window: {} });
for (const file of ['assets/factory-demo-decision.js', 'companion/demo-policies.js', 'companion/demo.js',
  'companion/observatory-model.js']) {
  vm.runInContext(readFileSync(join(__dirname, '../../dashboard', file), 'utf8'), context);
}
const sample = () => structuredClone(context.window.createCompanionDemo().observatory());

function connected(id = 'DEMO-104') {
  const data = sample();
  data.mode = 'protected_demo';
  data.cases = data.cases.filter(row => row.case_id === id);
  data.cases[0].case_id = 'e'.repeat(32);
  delete data.cases[0].sample;
  return data;
}

test('filter on the latest event, case identifier, status and exception without changing the source', () => {
  const data = connected();
  const row = data.cases[0];
  row.created_at = '2026-09-11T08:03:00+00:00';
  const older = { ...row, case_id: 'a'.repeat(32), created_at: '2026-09-11T08:03:00.000001Z' };
  data.cases.unshift(older);
  row.status = 'changes_requested';
  row.replay = context.window.FactoryDemoPolicies['DEMO-104'].changes_requested;
  row.decision = 'request_changes';
  row.exceptions = ['changes_requested', 'advice_failed'];
  row.usage = { ...row.usage, failed: 1 };
  row.decisions = [{ revision: 1, proposal_hash: row.proposal_hash, decision: row.decision,
    created_at: '2026-09-11T08:03:00.000002+00:00' }];
  const clean = model.validate(data);
  assert.equal(model.filter(clean)[0].case_id, row.case_id);
  assert.equal(model.lastEvent(model.filter(clean)[0]), row.decisions[0].created_at);
  assert.equal(clean.cases[0].case_id, older.case_id);
  assert.equal(model.filter(clean, { exception: '*', status: row.status, query: ' EE ' }).length, 1);
  assert.equal(model.filter(clean, { exception: 'advice_failed', query: 'aa' }).length, 0);
  assert.equal(model.summary(clean.cases).exceptions, 1);
});

test('only observed token pairs with explicit numeric rates can be priced', () => {
  const row = connected().cases[0];
  assert.deepEqual(model.parseRates({ input: ' 2,50 ', output: '10' }), rates);
  for (const invalid of ['', ' ', '1e8', '0x10', '1,2.3', -1, null, false, NaN, Infinity, [], {}]) {
    assert.equal(model.parseRates({ input: invalid, output: '1' }), null);
  }
  assert.equal(model.cost(row, null), null);
  assert.equal(model.cost(row, { input: 0, output: 0 }), 0);
  const usage = { ...row.usage, input_tokens: 3000, output_tokens: 500, total_tokens: 3500 };
  const complete = { ...row, usage, amount_minor: 99999999 };
  const missing = { ...row, usage: { ...usage, input_tokens: null }, history_truncated: true };
  assert.equal(model.cost(complete, rates), 0.0125);
  assert.equal(model.cost(missing, rates), null);
  assert.equal(model.summary([missing], rates).estimated_eur, null);
  const zero = { ...row, usage: { ...usage, input_tokens: 0, output_tokens: 0, total_tokens: 0 } };
  assert.equal(model.cost(zero, rates), 0);
  const units = [100000, 200000].map(input_tokens => ({ ...zero, usage: { input_tokens, output_tokens: 0 } }));
  assert.equal(model.summary(units, { input: 1, output: 1 }).estimated_eur, 0.3);
  assert.deepEqual(model.summary([complete, missing, zero, { ...row, usage: null }], rates), {
    cases: 4, decisions: 0, exceptions: 0, priced: 2, estimated_eur: 0.0125,
    measured: 2, input_tokens: 3000, output_tokens: 500, history_truncated: true
  });
});

test('reject invalid identifiers, ambiguous histories, malformed replays and inconsistent measurements', () => {
  for (const corrupt of [
    (_, data) => data.cases.push(data.cases[0]), (_, data) => { data.mode = 'static'; },
    (_, data) => { data.activity.view = 'all'; }, row => { row.created_at = '2026-02-31T02:03:00Z'; },
    row => { row.case_id = '=SUM(1,1)'; }, row => { row.currency = '+1'; },
    row => { row.exceptions = ['@SUM(1)']; }, row => { row.proposal_hash = 'e'.repeat(63); },
    row => { row.evidence_count++; }, row => { row.usage.input_tokens = -1; },
    row => { row.usage.total_tokens++; }, row => { row.usage.failed = row.usage.calls + 1; },
    row => { row.replay = null; }, row => { row.replay.simulation = false; },
    row => { row.replay.variants[1].id = 'current'; }, row => row.replay.variants[0].levels.pop(),
    row => { row.replay.variants[0].levels[0].reason = 'private text'; },
    row => { row.decision = 'approve'; },
    row => { row.exceptions.push('rejected'); }
  ]) {
    const data = connected();
    corrupt(data.cases[0], data);
    assert.throws(() => model.validate(data), /invalid_observatory/);
  }
});

test('execution, decision and incident flags must agree before display or export', async () => {
  for (const [id, corrupt] of [
    ['DEMO-102', row => { row.decision = row.decisions[0].decision = 'reject'; }],
    ['DEMO-102', row => { row.decision = null; row.decisions = []; }],
    ['DEMO-102', row => { row.kind = 'strategic'; }],
    ['DEMO-102', row => { row.evidence_count = 0; row.evidence_hashes = []; }],
    ['DEMO-102', row => { row.decisions[0].proposal_hash = 'b'.repeat(64); }],
    ['DEMO-102', row => row.decisions.push(row.decisions[0])],
    ['DEMO-102', row => { row.receipt_hash = null; }],
    ['DEMO-102', row => row.exceptions.push('missing_receipt')],
    ['DEMO-103', row => { row.receipt_hash = 'a'.repeat(64); }],
    ['DEMO-103', row => { row.exceptions = ['reconciliation_required', 'advice_failed']; }],
    ['DEMO-103', row => { row.usage.failed = 0; }],
    ['DEMO-106', row => { row.exceptions = []; }]
  ]) {
    const data = connected(id);
    corrupt(data.cases[0]);
    assert.throws(() => model.validate(data), /invalid_observatory/);
    assert.throws(() => model.csv(data, data.cases, rates), /invalid_observatory/);
    await assert.rejects(model.json(data, data.cases, rates), /invalid_observatory/);
  }
  const data = connected('DEMO-102');
  const row = data.cases[0];
  row.receipt_hash = null;
  row.exceptions = ['missing_receipt', 'reconciliation_required'];
  assert.deepEqual(model.validate(data), data);
  // A CRM withdrawal opens a new revision. Decisions on older revisions remain available.
  row.decisions[0].decision = 'reject';
  row.revision++;
  row.proposal_hash = 'c'.repeat(64);
  row.status = 'withdrawn';
  row.decision = null;
  row.exceptions = ['withdrawn'];
  assert.deepEqual(model.validate(data), data);
});

test('exports are limited to the selection, drop free text and carry the digest and coverage', async () => {
  const data = sample();
  data.truncated = data.activity.truncated = true;
  const item = data.cases.find(row => row.case_id === 'DEMO-102');
  item.history_truncated = true;
  for (const target of [data, data.activity, item, item.usage, item.decisions[0], item.replay,
    item.replay.profile, item.replay.variants[0], item.replay.variants[0].levels[0]]) {
    target.comment = '=PRIVATE()';
  }
  const selection = [{ case_id: item.case_id, decision: 'PRIVATE' }];
  const json = await model.json(data, selection, { ...rates, rationale: 'PRIVATE' });
  const csv = model.csv(data, selection, rates);
  for (const text of [json, csv]) assert.doesNotMatch(text, /PRIVATE|DEMO-104/);
  const { sha256, payload } = JSON.parse(json);
  const digest = () => createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  assert.equal(sha256, digest());
  assert.equal(payload.cases.length, 1);
  assert.equal(payload.cases[0].replay.variants.length, 3);
  assert.equal(payload.cases[0].sample, true);
  assert.deepEqual(payload.cost_model, { currency: 'EUR', tokens_per_unit: 1000000, rates });
  assert.ok(payload.truncated && payload.activity.truncated && payload.summary.history_truncated);
  payload.cases[0].decisions[0].decision = 'reject';
  assert.notEqual(sha256, digest());
  assert.equal(csv.trim().split('\r\n').length, 2);
  assert.match(csv, /"DEMO-102"/);
  assert.match(csv, /"input_eur_per_million","output_eur_per_million","estimated_eur"/);
  assert.throws(() => model.csv(data, [item, item], rates), /invalid_observatory/);
  await assert.rejects(model.json(data, [{ case_id: 'DEMO-999' }], rates), /invalid_observatory/);
});

test('a misplaced or contradictory service result cannot be displayed or exported', async () => {
  const eligible = connected().cases[0].replay.variants[0].levels[2];
  for (const [id, variant, level] of [
    ['DEMO-102', 0, 2], ['DEMO-103', 0, 2], ['DEMO-105', 0, 2],
    ['DEMO-104', 1, 2], ['DEMO-104', 2, 2], ['DEMO-104', 0, 0]
  ]) {
    const data = sample();
    const entry = data.cases.find(row => row.case_id === id).replay.variants[variant].levels[level];
    entry.outcome = eligible.outcome;
    entry.reason = eligible.reason;
    assert.throws(() => model.validate(data), /invalid_observatory/);
    await assert.rejects(model.json(data, data.cases, rates), /invalid_observatory/);
    assert.throws(() => model.csv(data, data.cases, rates), /invalid_observatory/);
  }
  for (const corrupt of [
    row => row.replay.variants.reverse(), row => row.replay.variants[0].levels.reverse(),
    row => row.exceptions.push('approval_expired'), row => row.exceptions.push('crm_unconfirmed'),
    row => { row.receipt_hash = 'e'.repeat(64); }, row => row.replay.variants[0].levels[2].missing_evidence.push('record_ref')
  ]) {
    const data = connected();
    corrupt(data.cases[0]);
    assert.throws(() => model.validate(data), /invalid_observatory/);
  }
});

test('offline replay follows inbox decisions, with no chat text and an explicit digest fallback', async () => {
  const demo = context.window.createCompanionDemo();
  demo.chat({ message: 'strategic PRIVATE', agent: 'operations' }, 'en');
  for (const row of demo.cases('en').cases) {
    demo.decide(row.id, { revision: row.revision, proposal_hash: row.proposal_hash,
      decision: 'approve', rationale: 'PRIVATE' }, 'en');
  }
  const data = model.validate(demo.observatory());
  const draft = data.cases.find(row => row.case_id === 'DEMO-104');
  assert.equal(draft.status, 'executed');
  assert.ok(draft.replay.variants.every(variant => variant.levels.every(level => level.reason === 'case_closed')));
  const json = await context.window.FactoryObservatoryModel.json(data, data.cases, null);
  assert.equal(JSON.parse(json).sha256, null);
  assert.doesNotMatch(json, /PRIVATE/);
});
