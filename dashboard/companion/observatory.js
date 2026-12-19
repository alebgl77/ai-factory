/* SPDX-License-Identifier: MIT */
(() => {
  'use strict';

  // Data values are never interpreted as HTML. Only fixed labels come from this dictionary.
  const labels = {
    action: ['ERP draft', 'Brouillon ERP'],
    strategic: ['Strategic decision', 'Décision stratégique'],
    undocumented: ['Undocumented procedure', 'Procédure manquante'],
    waiting_review: ['Review required', 'À examiner'],
    applying: ['Execution pending', 'Exécution en cours'],
    executed: ['Executed', 'Exécuté'],
    decided: ['Decided', 'Décision prise'],
    rejected: ['Rejected', 'Refusé'],
    changes_requested: ['Changes requested', 'À modifier'],
    withdrawn: ['Withdrawn by CRM', 'Retiré par le CRM'],
    approve: ['Approved', 'Approuvé'],
    reject: ['Rejected', 'Refusé'],
    request_changes: ['Changes requested', 'Modifications demandées'],
    approval_expired: ['Approval window expired', 'Délai de validation dépassé'],
    missing_evidence: ['Missing evidence', 'Preuve manquante'],
    pending_execution: ['Execution to verify', 'Exécution à vérifier'],
    reconciliation_required: ['Reconciliation required', 'Rapprochement requis'],
    crm_unconfirmed: ['Unconfirmed CRM data', 'Données CRM à confirmer'],
    missing_receipt: ['No confirmed receipt', 'Reçu à vérifier'],
    advice_failed: ['Agent advice failed', 'Échec de la consultation'],
    profile_mismatch: ['Profile mismatch', 'Profil différent'],
    unsupported_action: ['Incompatible action', 'Action incompatible'],
    current: ['Recorded conditions', 'Conditions observées'],
    expired: ['Expired approval window', 'Délai de validation dépassé'],
    advisory: ['Advice only', 'Conseil seul'],
    human_review: ['Human approval', 'Validation humaine'],
    delegated_draft: ['Delegated draft', 'Brouillon délégué'],
    suggestion: ['Suggest', 'Suggérer'],
    human_required: ['Human review', 'Revue humaine'],
    service_eligible: ['Service eligible', 'Service éligible'],
    blocked: ['Blocked', 'Bloqué'],
  };

  const reasons = {
    advisory_only: ['The agent may propose an option. No action follows.', 'L’agent formule une proposition sans agir.'],
    independent_review: ['An independent reviewer must decide.', 'Une personne indépendante doit statuer.'],
    service_draft: ['A trusted service could approve this draft only.', 'Un service habilité pourrait approuver ce seul brouillon.'],
    profile_restricts_service: ['The profile requires a human decision.', 'Le profil impose une décision humaine.'],
    profile_unbound: ['The proposal has no bound service profile.', 'Aucun profil de service lié à la proposition.'],
    profile_mismatch: ['The recorded profile differs from the active one.', 'Le profil enregistré diffère du profil actif.'],
    unsupported_action: ['Only an ERP draft can qualify for delegation.', 'Seul un brouillon ERP peut être délégué.'],
    missing_evidence: ['Supply the required evidence before review.', 'Compléter les preuves avant la revue.'],
    proposal_expired: ['Renew the proposal before proceeding.', 'Renouveler la proposition avant de poursuivre.'],
    reconciliation_required: ['Check the existing operation with the ERP.', 'Vérifier l’opération existante dans l’ERP.'],
    crm_sync_incomplete: ['Confirm the source record first.', 'Confirmer d’abord les données du CRM.'],
    execution_pending: ['Verify the pending operation before retrying.', 'Contrôler l’opération en cours avant toute relance.'],
    case_closed: ['The decision stands. No new action is possible.', 'Le dossier est clos. Aucune nouvelle action possible.'],
  };

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function button(text, fn, cls) {
    const node = el('button', cls, text);
    node.type = 'button';
    node.addEventListener('click', fn);
    return node;
  }

  function select(id, name, entries) {
    const node = el('select');
    node.id = id;
    node.setAttribute('aria-label', name);
    for (const [value, label] of entries) node.add(new Option(label, value));
    return node;
  }

  function download(text, type) {
    const link = el('a');
    link.download = 'ai-factory-decisions.' + type;
    const mime = type === 'json' ? 'application/json' : 'text/csv';
    link.href = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  function mount(root, { data: source, initialDemo, lang, refresh }) {
    const model = window.FactoryObservatoryModel;
    const data = model.validate(source);
    const demo = data.mode === 'static';
    const originals = demo && initialDemo?.mode === 'static' ? model.validate(initialDemo).cases : [];
    const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
    const t = (en, fr) => lang === 'fr' ? fr : en;
    const name = key => t(...(labels[key] || [key, key]));
    // Reconciliation is the next action even if an ERP receipt exists.
    // Keep the recorded execution state intact for filters and exports.
    const statusLabel = item => name(item.exceptions.includes('reconciliation_required')
      ? 'reconciliation_required' : item.status);
    const integer = new Intl.NumberFormat(locale);
    const euros = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 6 });
    const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
    const money = n => n == null ? '—' : n > 0 && n < 0.000001 ? '< ' + euros.format(.000001) : euros.format(n);
    const muted = text => el('p', 'obs-muted', text);
    const notice = text => el('p', 'obs-warning', text);
    const short = id => id.length <= 16 ? id : id.slice(0, 8) + '…' + id.slice(-4);
    const revision = n => t('Revision ', 'Révision ') + n;
    const app = el('div', 'obs');
    let rates = demo ? { input: 2.5, output: 10 } : null;
    let selected = demo ? 'DEMO-104' : null;
    let panel = 'compare', rows = [], generation = 0;
    // Keep an active stress test visible when prices, filters or the detail view change.
    const variants = new Map();
    const metrics = el('div', 'obs-metrics');
    const scope = el('div', 'obs-scope');
    const inventory = el('div', 'obs-inventory');
    const report = el('article', 'obs-report');
    report.setAttribute('aria-labelledby', 'obs-case');
    const panes = el('div', 'obs-panes');
    panes.append(inventory, report);

    const tools = el('div', 'obs-tools');
    const query = el('input');
    query.type = 'search';
    query.id = 'obs-query';
    query.maxLength = 64;
    query.placeholder = t('Find a case ID', 'ID du dossier');
    query.setAttribute('aria-label', query.placeholder);
    const options = keys => [...new Set(keys)].sort().map(key => [key, name(key)]);
    const status = select('obs-status', t('Case status', 'État du dossier'), [
      ['', t('All statuses', 'Tous les états')], ...options(data.cases.map(item => item.status)),
    ]);
    const exception = select('obs-exception', t('Exception filter', 'Filtrer les exceptions'), [
      ['', t('All cases', 'Tous les dossiers')], ['*', t('Exceptions only', 'Exceptions seules')],
      ...options(data.cases.flatMap(item => item.exceptions)),
    ]);
    query.addEventListener('input', update);
    status.addEventListener('change', update);
    exception.addEventListener('change', update);
    const reset = button(t('Reset', 'Effacer'), () => {
      query.value = status.value = exception.value = '';
      update();
      query.focus();
    }, 'obs-link');
    const reload = button(t('Refresh', 'Actualiser'), () => refresh());
    reload.id = 'obs-refresh';
    tools.append(query, status, exception, reset, reload);
    const picker = select('obs-picker', t('Choose a case', 'Choisir un dossier'), []);
    picker.addEventListener('change', () => {
      selected = picker.value;
      update();
    });
    const filters = button(t('Filters', 'Filtres'), () => {
      tools.classList.toggle('obs-open');
      filters.setAttribute('aria-expanded', String(tools.classList.contains('obs-open')));
    });
    tools.id = 'obs-tools';
    filters.setAttribute('aria-controls', tools.id);
    filters.setAttribute('aria-expanded', 'false');
    const mobile = el('div', 'obs-mobile');
    mobile.append(picker, filters);

    const downloads = el('div', 'obs-exports');
    const caption = el('div');
    const exportTitle = el('h3');
    const message = muted('');
    message.setAttribute('role', 'status');
    caption.append(exportTitle, message);
    const json = button(t('Evidence JSON', 'Preuves JSON'), () => save('json'), 'primary');
    const csv = button(t('CSV summary', 'Synthèse CSV'), () => save('csv'));
    json.id = 'obs-json';
    csv.id = 'obs-csv';
    downloads.append(caption, json, csv);
    async function save(type) {
      const current = generation;
      json.disabled = csv.disabled = true;
      try {
        const text = await model[type](data, rows, rates);
        if (generation !== current || !app.isConnected) return;
        download(text, type);
        message.textContent = type === 'json' && !globalThis.crypto?.subtle
          ? t('No digest available in this browser context.', 'Empreinte indisponible dans ce contexte navigateur.')
          : t('Download requested for the filtered cases.', 'Téléchargement demandé pour les dossiers filtrés.');
      } catch {
        if (generation === current) message.textContent = t('Export unavailable.', 'Export indisponible.');
      } finally {
        if (generation === current) json.disabled = csv.disabled = rows.length === 0;
      }
    }

    function rateEditor() {
      const details = el('details', 'obs-rates');
      const toggle = el('summary', '', t('Token rates', 'Tarifs des jetons'));
      const form = el('form');
      const warning = notice('');
      warning.setAttribute('role', 'alert');
      warning.hidden = true;
      const fields = {};
      for (const [key, title] of [['input', t('Input', 'Entrée')], ['output', t('Output', 'Sortie')]]) {
        const label = el('label', '', title + ' · €/1M');
        const input = el('input');
        input.id = 'obs-' + key;
        input.inputMode = 'decimal';
        input.autocomplete = 'off';
        input.maxLength = 20;
        input.value = rates ? String(rates[key]).replace('.', t('.', ',')) : '';
        fields[key] = input;
        label.append(input);
        form.append(label);
      }
      const apply = el('button', 'primary', t('Apply rates', 'Appliquer les tarifs'));
      apply.type = 'submit';
      form.append(apply, button(t('Clear rates', 'Retirer les tarifs'), () => {
        rates = null;
        fields.input.value = fields.output.value = '';
        warning.hidden = true;
        update();
      }));
      form.addEventListener('submit', event => {
        event.preventDefault();
        const parsed = model.parseRates({ input: fields.input.value, output: fields.output.value });
        warning.hidden = !!parsed;
        if (!parsed) {
          warning.textContent = t('Enter two valid, non-negative prices.', 'Saisissez deux tarifs positifs ou nuls.');
          return;
        }
        rates = parsed;
        update();
      });
      details.append(toggle, muted(t('Estimate for visible agent advice only. Prices in euros per million tokens, cleared on refresh.',
        'Estimation des seules consultations visibles. Tarifs en euros par million de jetons, réinitialisés à l’actualisation.')), form, warning);
      return details;
    }

    function renderSummary() {
      const total = model.summary(rows, rates);
      metrics.replaceChildren();
      const metric = (label, number, unit) => {
        const item = el('div');
        item.append(el('span', '', label), el('strong', '', number), el('small', '', unit));
        metrics.append(item);
      };
      metric(t('Cases', 'Dossiers'), total.cases, t('Filtered selection', 'Sélection filtrée'));
      metric(t('Decisions', 'Décisions'), total.decisions, t('Recorded reviews', 'Avis enregistrés'));
      metric(t('Exceptions', 'Exceptions'), total.exceptions, t('Cases to check', 'Dossiers à vérifier'));
      metric(t('Estimated cost', 'Coût estimé'), money(total.estimated_eur),
        rates ? total.priced + ' / ' + total.cases + t(' cases priced', ' dossiers chiffrés') : t('Set token rates', 'Tarifs à définir'));
      scope.replaceChildren();
      if (demo) scope.append(muted(t('Fictional usage and cases. Two examples illustrate execution and recovery.',
        'Dossiers et consommations fictifs. Deux exemples illustrent l’exécution et la reprise.')));
      else if (data.activity) scope.append(muted(t('Your visible agent calls only', 'Vos consultations visibles uniquement') +
        ' · ' + dates.format(new Date(data.activity.since)) + ' – ' + dates.format(new Date(data.activity.until))));
      else scope.append(muted(t('Token usage unavailable for this workspace.', 'Consommation indisponible dans cet espace.')));
      if (rates) scope.append(muted(t('Applied input / output', 'Entrée / sortie appliquées') + ' · ' +
        money(rates.input) + ' / ' + money(rates.output) + t(' per million tokens', ' par million de jetons')));
      if (data.truncated || data.activity?.truncated || total.history_truncated) {
        scope.append(notice(t('Partial data. Totals and exports cover visible records only.',
          'Données partielles. Les totaux et les exports couvrent les éléments visibles uniquement.')));
      }
    }

    function compare(item, body) {
      let replay = item.replay;
      if (!replay) {
        body.append(muted(t('Replay is unavailable for this conversation.', 'Rejeu indisponible pour cette conversation.')));
        return;
      }
      const heading = el('div', 'obs-head');
      const title = el('div');
      title.append(el('h3', '', t('Compare policies', 'Comparer les politiques')),
        muted(t('Read-only simulation', 'Simulation en lecture seule') + ' · ' + replay.profile.id + ' v' + replay.profile.version));
      const selector = select('obs-variant', t('Replay conditions', 'Conditions du rejeu'),
        replay.variants.map(v => [v.id, name(v.id)]));
      selector.value = variants.get(item.case_id) || 'current';
      heading.append(title, selector);
      const grid = el('ol', 'obs-levels');
      const explanation = muted('');
      explanation.setAttribute('role', 'status');
      const identifier = el('details', 'obs-fingerprint');
      const hash = el('code');
      identifier.append(el('summary', '', t('Shared scenario fingerprint', 'Empreinte commune du scénario')), hash);
      const paint = () => {
        const scenario = replay.variants.find(v => v.id === selector.value);
        hash.textContent = scenario.scenario_hash;
        grid.replaceChildren();
        scenario.levels.forEach((result, index) => {
          const card = el('li');
          card.dataset.outcome = result.outcome;
          const title = el('div', 'obs-level');
          title.append(el('span', '', '0' + (index + 1)), el('strong', '', name(result.level)));
          const why = t(...(reasons[result.reason] || [result.reason, result.reason]));
          card.append(title, el('strong', 'obs-outcome', name(result.outcome)), muted(why));
          const gaps = result.missing_evidence.filter(field => field !== 'evidence');
          if (gaps.length) card.append(el('code', '', gaps.join(', ')));
          grid.append(card);
        });
        const same = scenario.levels.every(row => row.outcome === 'blocked');
        const eligible = scenario.levels.some(row => row.outcome === 'service_eligible');
        explanation.textContent = same
          ? t('All three paths stop. Changing autonomy cannot lift this hold.',
            'Les trois niveaux sont bloqués. Changer d’autonomie ne lève pas ce blocage.')
          : eligible
            ? t('Delegation assumes a verified relay and an independent service identity. No approval or write is sent.',
              'La délégation suppose un relais vérifié et une identité de service indépendante. Aucun accord ni ordre d’écriture n’est envoyé.')
            : t('This proposal cannot be delegated. The simulation changes no approval.',
              'Cette proposition ne peut pas être déléguée. La simulation ne modifie aucun accord.');
      };
      selector.addEventListener('change', () => {
        variants.set(item.case_id, selector.value);
        paint();
      });
      // Only a matching pre-decision snapshot can change the comparison grid.
      // Keep the case, history, receipt and exports bound to the recorded outcome.
      const original = item.decision && !item.sample && originals.find(row =>
        row.case_id === item.case_id && row.revision === item.revision &&
        row.proposal_hash === item.proposal_hash && row.status === 'waiting_review' &&
        row.replay?.profile.fingerprint === replay.profile.fingerprint);
      if (original) {
        const scope = el('div', 'obs-rewind');
        const label = t('Replay before my decision', 'Rejouer avant ma décision');
        const hint = muted(t('Read-only copy. The recorded decision and exports stay unchanged.',
          'Copie en lecture seule. La décision et les exports restent inchangés.'));
        hint.hidden = true;
        const toggle = button(label, () => {
          const preview = replay === item.replay;
          replay = preview ? original.replay : item.replay;
          toggle.textContent = preview ? t('Return to recorded decision', 'Revenir à la décision enregistrée') : label;
          hint.hidden = !preview;
          // Start with the actual evidence, even after trying a missing-proof scenario.
          selector.value = 'current';
          variants.delete(item.case_id);
          paint();
        });
        scope.append(toggle, hint);
        body.append(scope);
      }
      body.append(heading, grid, explanation, identifier);
      paint();
    }

    function history(item, body) {
      body.append(el('h3', '', t('Decision history', 'Historique des décisions')));
      if (item.history_truncated) body.append(notice(t('Only the latest decisions are shown.', 'Historique limité aux décisions récentes.')));
      const events = el('ol', 'obs-history');
      function event(when, label, version, digest) {
        const line = el('li');
        const date = el('time', 'obs-muted', dates.format(new Date(when)));
        date.dateTime = when;
        line.append(el('strong', '', label + ' · ' + revision(version)), date, el('code', '', digest));
        events.append(line);
      }
      const current = item.decisions.find(entry => entry.revision === item.revision);
      if (current) event(current.created_at, name(current.decision), current.revision, current.proposal_hash);
      event(item.created_at, t('Current proposal', 'Proposition actuelle'), item.revision, item.proposal_hash);
      for (const decision of item.decisions) {
        if (decision !== current) event(decision.created_at, name(decision.decision), decision.revision, decision.proposal_hash);
      }
      body.append(events);
      if (!item.decisions.length) body.append(muted(t('No decision recorded.', 'Aucune décision enregistrée.')));
    }

    function proof(item, body) {
      if (!item.replay) {
        body.append(el('h3', '', t('Local reference', 'Référence locale')), el('code', '', item.proposal_hash),
          muted(t('This simulated conversation has no evidence fingerprint. Its messages stay out of exports.',
            'Cette conversation simulée ne possède pas d’empreinte de preuve. Les messages sont exclus des exports.')));
        return;
      }
      body.append(el('h3', '', t('Evidence fingerprints', 'Empreintes des preuves')),
        muted(t('SHA-256 identifiers. JSON includes the filtered cases, replay results and rates. A digest does not identify the author.',
          'Identifiants SHA-256. Le JSON contient les dossiers filtrés, les simulations et les tarifs. Une empreinte ne certifie pas l’auteur.')));
      const list = el('dl', 'obs-proof');
      const add = (title, value) => {
        const cell = el('dd');
        cell.append(el('code', '', value));
        list.append(el('dt', '', title), cell);
      };
      add(t('Proposal', 'Proposition'), item.proposal_hash);
      add(t('Policy profile', 'Profil de gouvernance'), item.replay.profile.fingerprint);
      item.evidence_hashes.forEach((hash, i) => add(t('Evidence ', 'Preuve ') + (i + 1), hash));
      if (item.receipt_hash) add(t('Receipt', 'Reçu'), item.receipt_hash);
      body.append(list);
      if (!item.receipt_hash) body.append(muted(t('No execution receipt on file.', 'Aucun reçu d’exécution enregistré.')));
    }

    function detail(item) {
      report.replaceChildren();
      report.hidden = !item;
      if (!item) return;
      const head = el('header', 'obs-head');
      const heading = el('div');
      const title = el('h2', '', name(item.kind));
      title.id = 'obs-case';
      title.tabIndex = -1;
      heading.append(el('span', 'obs-id', item.case_id + ' · ' + revision(item.revision)), title);
      const state = el('span', 'pill', statusLabel(item));
      state.classList.add(item.exceptions.length ? 'obs-attention' : 'obs-ok');
      head.append(heading, state);
      const lines = el('div', 'obs-facts');
      const add = (label, text) => {
        const group = el('div');
        group.append(el('span', '', label), el('strong', '', text));
        lines.append(group);
      };
      if (item.amount_minor != null && item.currency) {
        // CRM amounts use the currency's minor unit, which varies (e.g. JPY, EUR, KWD).
        const format = new Intl.NumberFormat(locale, { style: 'currency', currency: item.currency });
        const amount = format.format(item.amount_minor / (10 ** format.resolvedOptions().maximumFractionDigits));
        add(t('Draft amount', 'Montant du brouillon'), amount);
      }
      add(t('Evidence', 'Preuves'), String(item.evidence_count));
      const usage = item.usage;
      const tokens = value => value == null ? '—' : integer.format(value);
      add(t('Tokens in / out', 'Jetons entrée / sortie'), tokens(usage?.input_tokens) + ' / ' + tokens(usage?.output_tokens));
      add(t('Estimated cost', 'Coût estimé'), money(model.cost(item, rates)));
      report.append(head, lines);
      if (item.exceptions.length) report.append(notice(item.exceptions.map(name).join(' · ')));
      const controls = el('div', 'obs-controls');
      const body = el('div', 'obs-body');
      const panels = { compare, history, proof };
      function show(key) {
        panel = key;
        for (const btn of controls.children) btn.setAttribute('aria-pressed', String(btn.dataset.panel === key));
        body.replaceChildren();
        panels[key](item, body);
      }
      for (const [key, label] of [['compare', t('Compare', 'Comparer')], ['history', t('History', 'Historique')], ['proof', t('Evidence', 'Preuves')]]) {
        const option = button(label, () => show(key));
        option.dataset.panel = key;
        controls.append(option);
      }
      report.append(controls, body);
      show(panel);
      if (usage) report.append(muted(t('Agent calls on this case', 'Consultations sur ce dossier') + ' · ' +
        usage.calls + t(' recorded, ', ' enregistrées, ') + usage.failed + t(' failed', ' en échec')));
    }

    function update() {
      generation++;
      rows = model.filter(data, { status: status.value, exception: exception.value, query: query.value });
      renderSummary();
      reset.disabled = !query.value && !status.value && !exception.value;
      json.disabled = csv.disabled = !rows.length;
      exportTitle.textContent = t('Export filtered cases', 'Exporter les dossiers filtrés') + ' · ' + rows.length;
      message.textContent = t('Includes fingerprints. No messages or reviewer names.', 'Empreintes incluses. Aucun message ni nom de relecteur.');
      const current = rows.find(row => row.case_id === selected) || rows[0];
      selected = current?.case_id;
      filters.textContent = t('Filters', 'Filtres') + (reset.disabled ? '' : ' · ' + rows.length);
      picker.replaceChildren();
      picker.disabled = !rows.length;
      if (!rows.length) picker.add(new Option(t('No case', 'Aucun dossier'), ''));
      const list = el('div', 'obs-list');
      inventory.replaceChildren(list);
      if (!rows.length) inventory.append(muted(data.cases.length
        ? t('No matching case. Clear the filters to start over.', 'Aucun résultat. Effacez les filtres pour retrouver vos dossiers.')
        : t('No visible cases yet.', 'Aucun dossier visible pour le moment.')));
      panes.classList.toggle('obs-empty', !rows.length);
      for (const item of rows) {
        picker.add(new Option(short(item.case_id) + ' · ' + statusLabel(item), item.case_id, false, item === current));
        const row = button('', () => {
          selected = item.case_id;
          picker.value = selected;
          for (const child of list.children) child.setAttribute('aria-pressed', String(child === row));
          detail(item);
        });
        row.dataset.caseId = item.case_id;
        row.setAttribute('aria-pressed', String(item === current));
        const first = el('span');
        first.append(el('span', 'obs-id', short(item.case_id)), el('span', 'obs-price', money(model.cost(item, rates))));
        const last = el('span', 'obs-muted');
        const state = el('span', item.exceptions.length ? 'obs-issue' : '', statusLabel(item));
        if (item.exceptions.length) state.prepend('! ');
        last.append(state, el('span', '', item.sample ? t('Example', 'Exemple') : 'R' + item.revision));
        row.append(first, el('strong', '', name(item.kind)), last);
        list.append(row);
      }
      detail(current);
    }

    const note = el('div', 'obs-context');
    note.append(scope, rateEditor());
    app.append(metrics, note, mobile, tools, panes, downloads);
    update();
    root.replaceChildren(app);
    return () => { generation++; app.remove(); };
  }

  window.FactoryObservatory = Object.freeze({ mount });
})();
