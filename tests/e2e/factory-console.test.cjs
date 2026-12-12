/* SPDX-License-Identifier: MIT */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { render } = require('../../dashboard/assets/factory-console.js');

const html = fs.readFileSync(path.join(__dirname, '../../dashboard/index.html'), 'utf8');
const esc = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

function fixture(language = 'en') {
  const marker = `id="demo-snapshot-${language}">`;
  const snapshot = JSON.parse(html.split(marker)[1].split('</script>')[0]);
  const index = rows => Object.fromEntries(rows.map(row => [row.id, row]));
  const view = {
    snapshot, language, useCases: index(snapshot.registry), roles: index(snapshot.profiles.roles),
    sensitiveClasses: new Set(['C3', 'C4']), catalogFilter: 'models',
    shadowView: { status: 'demo', filters: {} },
  };
  const ui = (en, fr) => language === 'en' ? en : fr;
  const tools = {
    ui, esc, locale: () => language, num: value => value == null ? '—' : String(value), eur: String, pctS: String,
    clamp: (v, min, max) => Math.min(max, Math.max(min, v)), todayISO: () => '2026-01-01',
    parseISO: value => new Date(value), shortDate: String, personName: String, icon: String, consoleTitle: String,
    gpuName: device => device.name, localizedLabel: (_, key) => key, stageLabels: {}, targetLabels: {},
  };
  return (key, changes) => render(key, { ...view, ...changes }, tools);
}

for (const language of ['en', 'fr']) {
  test(`all console sections render from the embedded ${language} snapshot without a DOM`, () => {
    const show = fixture(language);
    for (const section of ['registry', 'shadow', 'finops', 'pipeline', 'dataloop', 'placement', 'agentops', 'skills', 'grafana']) {
      assert.match(show(section), /<section\b/, section);
    }
    for (const catalogFilter of ['models', 'agents', 'tools', 'repos']) {
      assert.ok(show('catalog', { catalogFilter }).includes(`data-f="${catalogFilter}" aria-pressed="true"`));
    }
    assert.match(show('placement'), language === 'en' ? /Execution targets/ : /Cibles d’exécution/);
    assert.equal(show('constructor'), '');
  });
}

test('a fresh render uses the current approval revision, access mode and snapshot', () => {
  const show = fixture();
  const snapshot = { registry: [{ id: 'uc-01', name: '<example>', review_revision: 'v"2', risk: { reevaluation_required: true } }] };
  const offline = show('registry', { snapshot, apiConnected: false });
  assert.match(offline, /&lt;example&gt;/);
  assert.match(offline, /data-review-revision="v&quot;2" disabled/);
  assert.doesNotMatch(show('registry', { snapshot, apiConnected: true }), / disabled/);
  assert.doesNotMatch(show('registry', { snapshot: {} }), /&lt;example&gt;|data-review-revision/);
  const grafana = { available: true, dashboards: [{ title: 'Board', uid: 'board', url: '/d/board' }] };
  assert.match(show('grafana', { snapshot: { grafana } }), /href="\/d\/board"/);
  assert.doesNotMatch(show('grafana', { snapshot: { grafana }, privateView: true }), /href=/);
});

test('restricted Observatory states cannot reuse demo rows or privileged controls', () => {
  const show = fixture();
  const data = {
    privacy_threshold: 5, team_usage: [], adoption: [], policies: [{ tool: '<team>', status: 'approved' }],
    capabilities: { propose: true }, proposals: [],
  };
  const shadowView = { status: 'ready', data, filters: {}, draft: {} };
  const ready = show('shadow', { shadowView });
  assert.match(ready, /id="shadowProposal"/);
  assert.match(ready, /&lt;team&gt;/);
  assert.doesNotMatch(ready, /<team>|demo-writing-assistant/);
  assert.doesNotMatch(show('shadow', { shadowView: { ...shadowView, status: 'blocked' } }),
    /shadowProposal|&lt;team&gt;|demo-writing-assistant/);
});

test('missing GPU utilisation is distinct from a measured zero', () => {
  const show = fixture();
  const devices = [{ id: 'gpu0', util_pct: null }, { id: 'gpu1', util_pct: 0 }];
  const placement = show('placement', { snapshot: { gpu: { devices } } });
  assert.match(placement, /GPU utilization · —/);
  assert.match(placement, /GPU utilization · 0 %/);
});
