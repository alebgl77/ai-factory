// SPDX-License-Identifier: MIT
// Read-only viewer for scripts/build_erp_replay.py. No API, model or ERP calls.
(() => {
  'use strict';
  const before = ['workbench', 'same_key_control', 'fresh_key_control'];
  const after = ['after_commit_submit', 'after_commit_sync'];
  const paths = [...before, ...after];

  function valid(data) {
    if (data?.schema_version !== 1 || data.synthetic !== true || data.currency !== 'EUR' ||
        data.original_minor !== 128900 || data.corrected_minor !== 129900 ||
        !/^[a-f0-9]{64}$/.test(data.sha256)) return false;
    return paths.every(key => {
      const row = data.traces?.[key];
      const count = key === 'fresh_key_control' ? 2 : 1;
      const price = after.includes(key) ? data.original_minor : data.corrected_minor;
      if (row?.draft_count !== count || !Array.isArray(row.amounts_minor) ||
          row.amounts_minor.length !== count || row.amounts_minor.some(amount => amount !== price) ||
          row.duplicates !== count - 1 || row.drafts_after_timeout !== 1 || row.drafts_after_recovery !== count) return false;
      if (key !== 'workbench' && before.includes(key)) return row.approved_revisions === null && row.receipt_stable === null;
      if (row.timeout_error !== 'outcome_unknown_retry_same_approval') return false;
      if (key === 'workbench') return row.stale_approval_error === 'stale_proposal' &&
        row.drafts_before_reapproval === 0 && row.receipt_stable === true &&
        JSON.stringify(row.approved_revisions) === '[1,2]';
      const held = key === 'after_commit_sync';
      return JSON.stringify(row.approved_revisions) === '[1]' && row.hold_recorded === held &&
        row.correction === (held ? 'sync_hold' : '409 reconciliation_required') &&
        row.queue_after_restart === (held ? 'reconciliation_required' : 'pending_execution') &&
        row.recovery_result === (held ? 'reconciliation_required' : 'executed') &&
        row.status_after_recovery_attempt === (held ? 'applying' : 'executed') &&
        JSON.stringify(row.queue_after_recovery_attempt) === (held ? '["reconciliation_required"]' : '[]');
    });
  }

  function mount({ launcher, language, locate, restore }) {
    const panel = document.createElement('dialog');
    panel.id = 'erpReplay';
    panel.setAttribute('aria-labelledby', 'replayTitle');
    document.body.append(panel);
    const add = (parent, tag, value, id) => {
      const element = document.createElement(tag);
      if (id) element.id = id;
      if (value != null) element.textContent = value;
      parent.append(element);
      return element;
    };
    const btn = (parent, label, action, id) => {
      const b = add(parent, 'button', label, id);
      b.type = 'button';
      b.addEventListener('click', action);
      return b;
    };
    const params = () => new URL(location.href);
    const replace = key => {
      const url = params();
      if (key) {
        url.searchParams.set('replay', 'erp');
        url.searchParams.set('trace', key);
        url.searchParams.set('lang', language());
      } else {
        url.searchParams.delete('replay');
        url.searchParams.delete('trace');
      }
      try { history.replaceState(history.state, '', url); } catch { /* Optional on file URLs. */ }
    };
    let active = '', generation = 0;
    const aim = () => {
      if (panel.open && active) locate(active === 'workbench' || active === 'after_commit_sync' ? 'R1' : 'O1');
    };
    panel.addEventListener('close', () => {
      generation++;
      replace('');
      active = '';
      restore();
      launcher.focus({ preventScroll: true });
    });

    function open() {
      if (panel.open) return;
      const token = ++generation;
      const data = window.FactoryERPReplay;
      const fr = language() === 'fr';
      const t = (en, french) => fr ? french : en;
      const currency = new Intl.NumberFormat(fr ? 'fr-FR' : 'en-IE', {
        style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 0,
      });
      const money = minor => currency.format(minor / 100);
      const labels = {
        workbench: 'Workbench',
        same_key_control: t('Same reference', 'Même référence'),
        fresh_key_control: t('New reference', 'Nouvelle référence'),
        after_commit_submit: t('Direct submission', 'Envoi direct'),
        after_commit_sync: t('CRM sync', 'Synchronisation CRM'),
      };
      panel.replaceChildren();
      const bar = add(panel, 'header');
      add(bar, 'span', t('ERP replay · Fictional data', 'Rejeu ERP · Données fictives'));
      btn(bar, t('Close', 'Fermer'), () => panel.close(), 'replayClose');
      const body = add(panel, 'div', null, 'replayBody');
      const title = add(body, 'h2', t('What did the ERP save?', 'Que contient l’ERP ?'), 'replayTitle');
      title.tabIndex = -1;
      const fail = () => {
        active = '';
        body.replaceChildren(title);
        const error = add(body, 'p', t('The replay data is missing or inconsistent. Reload the page to try again.',
          'Les données du rejeu sont absentes ou incohérentes. Rechargez la page pour réessayer.'));
        error.setAttribute('role', 'alert');
        title.focus();
      };
      panel.showModal();
      title.focus({ preventScroll: true });
      if (!valid(data)) { fail(); return; }
      const original = money(data.original_minor), corrected = money(data.corrected_minor);
      add(body, 'p', t('You approved ' + original + '. The CRM price rose to ' + corrected +
        '. The ERP saved a draft but its reply never arrived. Compare the recorded outcomes.',
        'Vous avez validé ' + original + '. Le CRM est passé à ' + corrected +
        '. L’ERP a enregistré un brouillon sans renvoyer de réponse. Comparez les résultats enregistrés.'));
      const timing = add(body, 'fieldset');
      add(timing, 'legend', t('When did the price change?', 'Quand le prix a-t-il changé ?'));
      const timeButtons = ['before', 'after'].map((time, i) => {
        const b = btn(timing, i ? t('After the write', 'Après l’écriture') : t('Before sending', 'Avant l’envoi'),
          () => chooseTime(i ? after[0] : before[0]));
        b.dataset.replayTime = time;
        return b;
      });
      const methods = add(body, 'fieldset');
      const result = add(body, 'section', null, 'replayResult');
      result.setAttribute('aria-live', 'polite');
      result.setAttribute('aria-atomic', 'true');
      function chooseTrace(key) {
        active = key;
        const trace = data.traces[key];
        for (const b of methods.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.replayTrace === key));
        result.replaceChildren();
        const stats = add(result, 'dl');
        for (const [label, value, id] of [
          [t('Drafts', 'Brouillons'), trace.draft_count, 'replayDrafts'],
          [t('Per draft', 'Par brouillon'), money(trace.amounts_minor[0]), 'replayAmount'],
          [t('Approved', 'Accord'), trace.approved_revisions ? (after.includes(key) ? original : corrected) : t('Not tested', 'Non testé')],
        ]) {
          const item = add(stats, 'div');
          add(item, 'dt', label);
          add(item, 'dd', value, id);
        }
        let heading, detail;
        if (key === 'workbench') {
          heading = t('New approval, same receipt', 'Nouvel accord, reçu inchangé');
          detail = t('The price change invalidated the first approval. Nothing was written until revision 2 was approved. Recovery and replay returned the same receipt.',
            'La hausse du prix a invalidé le premier accord. Aucune écriture avant validation de la révision 2. La reprise et le rejeu ont renvoyé le même reçu.');
        } else if (before.includes(key)) {
          heading = trace.duplicates ? t('A duplicate needs review', 'Un doublon à examiner') : t('One reference, one draft', 'Une référence, un brouillon');
          detail = trace.duplicates
            ? t('The test ERP treated the new reference as a second request. Stop and compare both drafts before proceeding. No money moved.',
              'L’ERP de test a interprété la nouvelle référence comme une seconde demande. Comparez les deux brouillons avant de poursuivre. Aucun paiement.')
            : t('The test ERP enforces one draft per reference. This direct call tested uniqueness at the corrected price, without checking approval.',
              'L’ERP de test impose un brouillon par référence. Cet appel direct teste l’unicité au prix corrigé, sans contrôler l’accord.');
        } else if (trace.hold_recorded) {
          heading = t('Human review is still pending', 'Le rapprochement reste à faire');
          detail = t('CRM sync kept the discrepancy in the recovery queue after restart. A reviewer must compare the original draft with the revised price.',
            'La synchronisation CRM conserve l’écart dans la file après redémarrage. Un responsable doit comparer le brouillon initial au prix corrigé.');
        } else {
          heading = t('The receipt is valid. The price still differs.', 'Reçu valide, prix à vérifier');
          detail = t('The corrected request returned 409. Recovery found the original receipt and cleared the queue. The calling app must track the rejected correction separately.',
            'Le SDK a refusé la correction (409). La reprise a retrouvé le reçu initial et vidé la file. L’application appelante doit conserver la correction refusée pour la faire examiner.');
        }
        result.dataset.state = trace.duplicates || after.includes(key) ? 'attention' : 'recorded';
        add(result, 'h3', heading);
        add(result, 'p', detail);
        add(result, 'small', key === 'workbench' || key === 'after_commit_sync'
          ? t('War Room · Review', 'War Room · Validation')
          : t('Agent Ops · Recovery', 'Agent Ops · Reprise'));
        replace(key);
        aim();
      }
      function chooseTime(key) {
        const late = after.includes(key);
        timeButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(Boolean(i) === late)));
        methods.replaceChildren();
        add(methods, 'legend', late ? t('Correction channel', 'Canal de correction') : t('Recovery path', 'Méthode de reprise'));
        for (const path of late ? after : before) {
          const b = btn(methods, labels[path], () => chooseTrace(path));
          b.dataset.replayTrace = path;
        }
        chooseTrace(key);
      }
      const proof = add(body, 'details');
      add(proof, 'summary', t('Inspect and reproduce the five traces', 'Vérifier et reproduire les cinq traces'));
      add(proof, 'p', t('The SDK and two direct controls used temporary SQLite stores. The browser reads the results offline. A checksum measures file consistency, not authorship.',
        'Le SDK et deux essais témoins utilisent des bases SQLite temporaires. Le navigateur lit les résultats hors ligne. L’empreinte vérifie la cohérence du fichier sans attester son origine.'));
      const verify = add(proof, 'p', t('SHA-256 · Recorded digest', 'SHA-256 · Empreinte enregistrée'));
      add(proof, 'code', data.sha256, 'replayDigest');
      add(proof, 'pre', 'python scripts/build_erp_replay.py --check');
      const guide = add(proof, 'a', t('Reproduction guide', 'Guide de reproduction'));
      guide.href = 'https://github.com/alebgl77/ai-factory/blob/main/docs/' + (fr ? 'fr/' : '') + 'ERP_BENCHMARK.md';
      const exportButton = btn(proof, t('Download trace data', 'Télécharger les traces'), () => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'ai-factory-erp-replay.json';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
      exportButton.className = 'btn ghost';
      const requested = params().searchParams.get('trace');
      chooseTime(paths.includes(requested) ? requested : after[0]);
      if (window.crypto?.subtle) {
        const { sha256, ...payload } = data;
        const bytes = new TextEncoder().encode(JSON.stringify(payload));
        window.crypto.subtle.digest('SHA-256', bytes).then(hash => {
          if (token !== generation) return;
          const hex = Array.from(new Uint8Array(hash), value => value.toString(16).padStart(2, '0')).join('');
          if (hex !== sha256) fail();
          else verify.textContent = t('SHA-256 · Matches recorded digest', 'SHA-256 · Empreinte conforme');
        }).catch(() => { verify.textContent = t('Local verification unavailable', 'Vérification locale indisponible'); });
      }
    }
    launcher.addEventListener('click', open);
    if (params().searchParams.get('replay') === 'erp') open();
    return { aim };
  }
  window.FactoryReplayPanel = Object.freeze({ mount, valid });
})();
