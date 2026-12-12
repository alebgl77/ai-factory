/* SPDX-License-Identifier: MIT */
(() => {
  'use strict';

  const decisionByStatus = new Map([
    ['waiting_review', null], ['withdrawn', null], ['rejected', 'reject'],
    ['changes_requested', 'request_changes'], ['applying', 'approve'],
    ['executed', 'approve'], ['decided', 'approve']
  ]);
  const decisions = ['approve', 'reject', 'request_changes'];
  const exceptions = ['missing_evidence', 'undocumented', 'approval_expired', 'pending_execution',
    'reconciliation_required', 'crm_unconfirmed', 'missing_receipt', 'rejected', 'changes_requested',
    'withdrawn', 'advice_failed', 'profile_mismatch', 'unsupported_action'];
  const variants = ['current', 'missing_evidence', 'expired'];
  const levels = ['advisory', 'human_review', 'delegated_draft'];
  const paths = {
    advisory: { suggestion: ['advisory_only'] },
    human_review: { human_required: ['independent_review'] },
    delegated_draft: { human_required: ['profile_restricts_service', 'profile_unbound'], service_eligible: ['service_draft'] }
  };
  const holds = ['profile_mismatch', 'unsupported_action', 'missing_evidence', 'proposal_expired',
    'reconciliation_required', 'crm_sync_incomplete', 'execution_pending', 'case_closed'];

  function check(condition) {
    if (!condition) throw new TypeError('invalid_observatory');
  }

  // Only copy explicitly named fields, including inside the decision and policy traces.
  function pick(value, names) {
    check(value && typeof value === 'object' && !Array.isArray(value));
    const result = {};
    for (const name of names) {
      check(Object.hasOwn(value, name));
      result[name] = value[name];
    }
    return result;
  }

  function list(value, limit, project) {
    check(Array.isArray(value) && value.length <= limit);
    return Array.from(value, project);
  }

  const unique = values => new Set(values).size === values.length;
  const matches = (value, pattern) => typeof value === 'string' && pattern.test(value);
  const hash = value => matches(value, /^[a-f0-9]{64}$/);
  const count = (value, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value) && value >= 0 && value <= max;
  const timestamp = value => matches(value, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|\+00:00)$/)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 19) === value.slice(0, 19);
  // The journals can resolve two events inside one millisecond. Date.parse would tie them.
  const timeKey = value => value.replace(/(?:Z|\+00:00)$/, '').padEnd(20, '.').padEnd(26, '0');

  function projectReplay(record) {
    const replay = pick(record.replay, ['simulation', 'profile', 'variants']);
    const profile = pick(replay.profile, ['id', 'version', 'fingerprint']);
    check(replay.simulation === true && matches(profile.id, /^[a-z][a-z0-9-]{0,47}$/)
      && matches(profile.version, /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/) && hash(profile.fingerprint));
    replay.profile = profile;
    // Validate the shared scenario. The SDK alone evaluates which policy applies.
    const held = record.status !== 'waiting_review' || record.receipt_hash !== null ||
      record.decision !== null || !record.evidence_count ||
      record.exceptions.some(code => code !== 'undocumented' && code !== 'advice_failed');
    replay.variants = list(replay.variants, variants.length, (item, i) => {
      const variant = pick(item, ['id', 'scenario_hash', 'levels']);
      check(variant.id === variants[i] && hash(variant.scenario_hash));
      const blocked = held || variant.id !== 'current' || variant.levels?.[0]?.outcome === 'blocked';
      variant.levels = list(variant.levels, levels.length, (entry, j) => {
        const row = pick(entry, ['level', 'outcome', 'reason', 'missing_evidence']);
        check(row.level === levels[j]);
        row.missing_evidence = list(row.missing_evidence, 8, key => {
          check(matches(key, /^[a-z][a-z0-9_]{0,47}$/));
          return key;
        });
        check(unique(row.missing_evidence));
        if (blocked) {
          check(row.outcome === 'blocked' && holds.includes(row.reason) && row.reason === variant.levels[0].reason);
        } else {
          const path = paths[row.level];
          check(typeof row.outcome === 'string' && Object.hasOwn(path, row.outcome)
            && path[row.outcome].includes(row.reason) && !row.missing_evidence.length);
          if (row.outcome === 'service_eligible') check(record.kind === 'action' && record.amount_minor !== null);
        }
        return row;
      });
      check(variant.levels.length === levels.length);
      return variant;
    });
    check(replay.variants.length === variants.length && unique(replay.variants.map(item => item.scenario_hash)));
    return replay;
  }

  function projectUsage(value) {
    if (value === null) return null;
    const usage = pick(value, ['calls', 'failed', 'input_tokens', 'output_tokens', 'total_tokens']);
    const { calls, failed, input_tokens: input, output_tokens: output, total_tokens: total } = usage;
    check(count(calls, 300) && calls > 0 && count(failed, calls));
    check([input, output].every(tokens => tokens === null || count(tokens, calls * 1e9)));
    check(total === null || (count(total, calls * 1e9) && total >= Math.max(input ?? 0, output ?? 0)));
    if (input !== null && output !== null) check(total === input + output);
    return usage;
  }

  function projectCase(value, demo) {
    const row = pick(value, ['case_id', 'kind', 'status', 'revision', 'created_at', 'proposal_hash',
      'decision', 'exceptions', 'evidence_count', 'evidence_hashes', 'receipt_hash', 'amount_minor',
      'currency', 'decisions', 'history_truncated', 'usage', 'replay']);
    check(matches(row.case_id, demo ? /^DEMO-[1-9]\d{2,15}$/ : /^[a-f0-9]{32}$/));
    if (demo && value.sample === true) row.sample = true;
    const chat = demo && row.replay === null;
    const validHash = entry => chat
      ? entry.proposal_hash === `demo-${row.case_id}-${entry.revision}` : hash(entry.proposal_hash);
    check(['action', 'strategic', 'undocumented'].includes(row.kind)
      && decisionByStatus.has(row.status) && decisionByStatus.get(row.status) === row.decision
      && count(row.revision) && row.revision > 0 && timestamp(row.created_at) && validHash(row)
      && typeof row.history_truncated === 'boolean');
    // An approved strategic or undocumented review never enters the execution queue.
    if (row.decision === 'approve') check((row.kind === 'action') === (row.status !== 'decided'));
    check((row.amount_minor === null && row.currency === null) ||
      (count(row.amount_minor, 1e11) && row.amount_minor > 0 && matches(row.currency, /^[A-Z]{3}$/)));
    check(row.receipt_hash === null || (row.status === 'executed' && hash(row.receipt_hash)));
    row.evidence_hashes = list(row.evidence_hashes, 12, digest => {
      check(hash(digest));
      return digest;
    });
    // Chat text stays in the local demo. Never derive an exportable digest of that text.
    check(chat ? row.evidence_count === 1 && row.evidence_hashes.length === 0 :
      row.evidence_count === row.evidence_hashes.length);
    row.exceptions = list(row.exceptions, exceptions.length, code => {
      check(exceptions.includes(code));
      return code;
    });
    check(unique(row.exceptions));
    row.decisions = list(row.decisions, 100, item => {
      const entry = pick(item, ['revision', 'proposal_hash', 'decision', 'created_at']);
      check(count(entry.revision, row.revision) && entry.revision > 0 && validHash(entry)
        && decisions.includes(entry.decision) && timestamp(entry.created_at));
      return entry;
    });
    check(unique(row.decisions.map(entry => entry.revision)));
    row.decisions.sort((a, b) => b.revision - a.revision);
    const latest = row.decisions[0];
    if (latest?.revision === row.revision) {
      check(latest.proposal_hash === row.proposal_hash && latest.decision === row.decision);
    } else {
      check(row.decision === null);
    }
    row.usage = projectUsage(row.usage);
    // Keep incidents visible, but never attest a state whose required exception was dropped.
    for (const status of ['rejected', 'changes_requested', 'withdrawn']) {
      check(row.exceptions.includes(status) === (row.status === status));
    }
    check(row.exceptions.includes('undocumented') === (row.kind === 'undocumented'));
    if (!row.evidence_count) check(row.exceptions.includes('missing_evidence'));
    check(row.exceptions.includes('pending_execution') === (row.status === 'applying'));
    check(row.exceptions.includes('missing_receipt') === (row.status === 'executed' && row.receipt_hash === null));
    check(row.exceptions.includes('advice_failed') === Boolean(row.usage?.failed));
    if (!chat) row.replay = projectReplay(row);
    return row;
  }

  function validate(value) {
    const data = pick(value, ['schema_version', 'mode', 'truncated', 'activity', 'cases']);
    check(data.schema_version === 1 && ['static', 'demo', 'protected_demo', 'portfolio'].includes(data.mode)
      && typeof data.truncated === 'boolean');
    if (data.activity !== null) {
      const activity = pick(data.activity, ['view', 'since', 'until', 'truncated']);
      check(activity.view === 'own' && typeof activity.truncated === 'boolean' &&
        timestamp(activity.since) && timestamp(activity.until) && timeKey(activity.since) <= timeKey(activity.until));
      data.activity = activity;
    }
    data.cases = list(data.cases, 100, row => projectCase(row, data.mode === 'static'));
    check(unique(data.cases.map(row => row.case_id)));
    check(data.activity !== null || data.cases.every(row => row.usage === null));
    return data;
  }

  function lastEvent(row) {
    return row.decisions.reduce((last, entry) =>
      timeKey(entry.created_at) > timeKey(last) ? entry.created_at : last, row.created_at);
  }

  function filter(data, { status = '', exception = '', query = '' } = {}) {
    const needle = query.trim().toLowerCase();
    const rows = data.cases.filter(row => (!status || row.status === status) &&
      (!exception || (exception === '*' ? row.exceptions.length > 0 : row.exceptions.includes(exception))) &&
      row.case_id.toLowerCase().includes(needle));
    const keys = new Map(rows.map(row => [row, timeKey(lastEvent(row))]));
    return rows.sort((a, b) => keys.get(b).localeCompare(keys.get(a)) || a.case_id.localeCompare(b.case_id));
  }

  function parseRates(rates) {
    function parse(value) {
      if (typeof value === 'number') return value;
      if (typeof value !== 'string' || !/^(?:\d+|\d*[.,]\d+)$/.test(value.trim())) return NaN;
      return Number(value.trim().replace(',', '.'));
    }
    const input = parse(rates?.input), output = parse(rates?.output);
    return [input, output].every(n => Number.isFinite(n) && n >= 0) ? { input, output } : null;
  }

  const measured = usage => usage != null && count(usage.input_tokens) && count(usage.output_tokens);
  const perMillion = 1_000_000;

  function estimate(usage, rates) {
    const price = parseRates(rates);
    if (!price || !measured(usage)) return null;
    const euros = (usage.input_tokens * price.input + usage.output_tokens * price.output) / perMillion;
    return Number.isFinite(euros) ? euros : null;
  }

  const cost = (row, rates) => estimate(row.usage, rates);

  function summary(rows, rates) {
    const result = { cases: rows.length, decisions: 0, exceptions: 0, priced: 0, estimated_eur: null,
      measured: 0, input_tokens: null, output_tokens: null, history_truncated: false };
    for (const row of rows) {
      result.decisions += row.decisions.length;
      if (row.exceptions.length) result.exceptions++;
      result.history_truncated ||= row.history_truncated;
      if (!measured(row.usage)) continue;
      result.measured++;
      result.input_tokens = (result.input_tokens ?? 0) + row.usage.input_tokens;
      result.output_tokens = (result.output_tokens ?? 0) + row.usage.output_tokens;
    }
    // Apply the shared rate once to integer totals, avoiding per-case rounding.
    result.estimated_eur = estimate(result, rates);
    if (result.estimated_eur !== null) result.priced = result.measured;
    return result;
  }

  // Re-project the current snapshot at download time. A selection carries IDs only.
  function evidence(snapshot, rows, rates) {
    const data = validate(snapshot);
    const ids = new Set(rows.map(row => row.case_id));
    const selected = filter(data).filter(row => ids.has(row.case_id));
    check(selected.length === rows.length);
    const price = parseRates(rates);
    return { ...data, cases: selected.map(row => ({ ...row, estimated_eur: cost(row, price) })),
      cost_model: { currency: 'EUR', tokens_per_unit: perMillion, rates: price },
      summary: summary(selected, price) };
  }

  async function json(snapshot, rows, rates) {
    const payload = evidence(snapshot, rows, rates);
    let sha256 = null;
    if (globalThis.crypto?.subtle) {
      const bytes = new TextEncoder().encode(JSON.stringify(payload));
      const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    }
    return JSON.stringify({ sha256, payload }, null, 2);
  }

  function csv(snapshot, rows, rates) {
    const data = evidence(snapshot, rows, rates);
    const { activity, cost_model: model } = data;
    const lines = [['mode', 'sample', 'case_id', 'kind', 'status', 'revision', 'created_at', 'last_event_at',
      'decision', 'decisions', 'history_truncated', 'exceptions', 'proposal_hash', 'evidence_count',
      'evidence_hashes', 'receipt_hash', 'amount_minor', 'currency', 'calls', 'failed', 'input_tokens',
      'output_tokens', 'total_tokens', 'input_eur_per_million', 'output_eur_per_million', 'estimated_eur',
      'usage_scope', 'usage_since', 'usage_until', 'usage_truncated', 'cases_truncated']];
    for (const row of data.cases) {
      const usage = row.usage;
      lines.push([data.mode, row.sample === true, row.case_id, row.kind, row.status, row.revision,
        row.created_at, lastEvent(row), row.decision, row.decisions.length, row.history_truncated,
        row.exceptions.join('|'), row.proposal_hash, row.evidence_count, row.evidence_hashes.join('|'),
        row.receipt_hash, row.amount_minor, row.currency, usage?.calls, usage?.failed, usage?.input_tokens,
        usage?.output_tokens, usage?.total_tokens, model.rates?.input, model.rates?.output, row.estimated_eur,
        activity?.view, activity?.since, activity?.until, activity?.truncated, data.truncated]);
    }
    // Cells are restricted to validated identifiers, dates, codes, digests and nonnegative numbers.
    return lines.map(line => line.map(cell => `"${cell ?? ''}"`).join(',')).join('\r\n') + '\r\n';
  }

  const api = Object.freeze({ validate, filter, lastEvent, parseRates, cost, summary, json, csv });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.FactoryObservatoryModel = api;
})();
