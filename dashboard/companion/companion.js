/* SPDX-License-Identifier: MIT */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const copy = {
    en: {
      eyebrow: 'HUMAN OVERSIGHT', title: 'Decision desk',
      intro: 'Review agent proposals, ask questions and record your decisions.',
      queue: 'Decision inbox', chat: 'Agent conversation', cases: 'Cases', refresh: 'Refresh',
      queueShort: 'Inbox', chatShort: 'Conversation',
      observatory: 'Observatory', observatoryTitle: 'Decision observatory',
      observatoryIntro: 'Review decisions, estimate costs and compare policies on the same case.',
      back: 'Back to cases', workspace: 'Workspace',
      proposal: 'Proposed action', evidence: 'Evidence', receipt: 'Execution receipt',
      decision: 'Human decision', rationale: 'Reason for the decision', approve: 'Approve',
      reject: 'Reject', request_changes: 'Request changes', feedback: 'Give feedback', comment: 'Comment (optional)',
      helpful: 'Helpful', needs_work: 'Needs work', advice: 'ADVISORY CHANNEL', talk: 'Talk to an agent',
      agent: 'Agent', operations: 'Operations', finance: 'Finance', governance: 'Governance',
      chatHelp: 'Ask for evidence or a human review. Changing case or revision clears this conversation and its draft.',
      chatEmpty: 'Start with a question about the proposal.',
      openReview: 'Open the human review', message: 'Your message', send: 'Send', factory: 'Factory',
      language: 'Language', static: 'Local simulation · fictitious cases · this tab only',
      demo: 'Connected simulation · shared cases · simulated ERP',
      protected_demo: 'Authenticated workspace · simulated ERP',
      portfolio: 'Protected portfolio reviews',
      loading: 'Connecting to the workspace…', unavailable: 'Workspace unavailable',
      noCases: 'No cases available.', noCase: 'No linked case', linkedCase: 'Linked case',
      action: 'Business action', strategic: 'Strategic choice', undocumented: 'Undocumented choice',
      revision: 'Revision', priority: 'Priority', waiting_review: 'Review required', applying: 'Applying',
      changes_requested: 'Changes requested', rejected: 'Rejected', executed: 'Executed', decided: 'Decided',
      withdrawn: 'Withdrawn by CRM', reconciliationRequired: 'ERP reconciliation required',
      reconciliationReadOnly: 'Check the existing ERP operation before taking another action.',
      readOnly: 'This decision is read-only for your current role or case state.',
      refreshRequired: 'The proposal changed. Refresh the case and review the new revision.',
      proposalUpdated: 'The proposal changed. Review the new revision before deciding.',
      blocked: 'Sign in with an authorized identity and reopen this workspace.',
      requestError: 'The workspace could not complete this request. Try again.',
      reasonRequired: 'Enter a reason for the decision.', messageRequired: 'Enter a message.',
      recorded: 'Decision recorded.', feedbackRecorded: 'Feedback recorded.',
      feedbackEdited: 'Feedback recorded. Your latest edits have not been sent.',
      ownMessage: 'You', local: 'Local model', simulation: 'Simulation', retry: 'Check or retry execution',
      expired: 'This proposal has expired. Request changes for a new review.',
      expires: 'Approval expires', decidedAt: 'Decision recorded',
      history: 'Decision history', openHistory: 'Show history', closeHistory: 'Hide history', approved: 'Approved',
      noDecisions: 'No decisions have been recorded.', myFeedback: 'Your feedback', historyLoading: 'Loading history…',
      privacy: 'Questions sent for human review are shared with workspace reviewers. Use only information appropriate for this workspace.'
    },
    fr: {
      eyebrow: 'SUPERVISION HUMAINE', title: 'Bureau de décision',
      intro: 'Examinez les propositions des agents, posez vos questions et consignez vos décisions.',
      queue: 'Dossiers à examiner', chat: 'Conversation avec un agent', cases: 'Dossiers', refresh: 'Actualiser',
      queueShort: 'Dossiers', chatShort: 'Conversation',
      observatory: 'Observatoire', observatoryTitle: 'Observatoire des décisions',
      observatoryIntro: 'Examinez les décisions, estimez les coûts et comparez les règles sur un même dossier.',
      back: 'Retour aux dossiers', workspace: 'Espace de travail',
      proposal: 'Action proposée', evidence: 'Éléments de preuve', receipt: 'Reçu d’exécution',
      decision: 'Décision humaine', rationale: 'Motif de la décision', approve: 'Approuver',
      reject: 'Refuser', request_changes: 'Demander une modification', feedback: 'Donner un avis', comment: 'Commentaire (facultatif)',
      helpful: 'Utile', needs_work: 'À améliorer', advice: 'CANAL DE CONSEIL', talk: 'Parler à un agent',
      agent: 'Agent', operations: 'Opérations', finance: 'Finance', governance: 'Gouvernance',
      chatHelp: 'Demandez des preuves ou une revue humaine. Changer de dossier ou de révision efface cette conversation et son brouillon.',
      chatEmpty: 'Commencez par une question sur la proposition.',
      openReview: 'Ouvrir la revue humaine', message: 'Votre message', send: 'Envoyer', factory: 'Usine',
      language: 'Langue', static: 'Simulation locale · dossiers fictifs · cet onglet uniquement',
      demo: 'Simulation connectée · dossiers partagés · ERP simulé',
      protected_demo: 'Espace authentifié · ERP simulé',
      portfolio: 'Revues du portefeuille · espace protégé',
      loading: 'Connexion à l’espace de travail…', unavailable: 'Espace de travail indisponible',
      noCases: 'Aucun dossier disponible.', noCase: 'Aucun dossier lié', linkedCase: 'Dossier lié',
      action: 'Action métier', strategic: 'Choix stratégique', undocumented: 'Choix non documenté',
      revision: 'Révision', priority: 'Priorité', waiting_review: 'Revue requise', applying: 'Exécution en cours',
      changes_requested: 'Modification demandée', rejected: 'Refusé', executed: 'Exécuté', decided: 'Décidé',
      withdrawn: 'Retiré par le CRM', reconciliationRequired: 'Rapprochement ERP requis',
      reconciliationReadOnly: 'Vérifiez l’opération existante dans l’ERP avant toute nouvelle action.',
      readOnly: 'Ce dossier est en lecture seule pour votre rôle ou son état actuel.',
      refreshRequired: 'La proposition a changé. Actualisez le dossier et examinez la nouvelle révision.',
      proposalUpdated: 'La proposition a changé. Examinez la nouvelle révision avant de décider.',
      blocked: 'Connectez-vous avec une identité autorisée et ouvrez de nouveau cet espace.',
      requestError: 'La demande n’a pas abouti. Réessayez.',
      reasonRequired: 'Saisissez le motif de votre décision.', messageRequired: 'Saisissez un message.',
      recorded: 'Décision enregistrée.', feedbackRecorded: 'Avis enregistré.',
      feedbackEdited: 'Avis enregistré. Vos dernières modifications n’ont pas été envoyées.',
      ownMessage: 'Vous', local: 'Modèle local', simulation: 'Simulation', retry: 'Vérifier ou relancer l’exécution',
      expired: 'Cette proposition a expiré. Demandez une modification pour ouvrir une nouvelle revue.',
      expires: 'Expiration de l’approbation', decidedAt: 'Décision consignée',
      history: 'Historique des décisions', openHistory: 'Afficher l’historique', closeHistory: 'Masquer l’historique', approved: 'Approuvé',
      noDecisions: 'Aucune décision n’a été consignée.', myFeedback: 'Votre avis', historyLoading: 'Chargement de l’historique…',
      privacy: 'Les questions transmises en revue humaine sont partagées avec les personnes chargées des décisions. Saisissez uniquement des informations adaptées à cet espace.'
    }
  };
  const query = new URLSearchParams(location.search);
  const narrow = matchMedia('(max-width: 43.999rem)');
  const staticMode = location.protocol === 'file:' || document.documentElement.dataset.staticDemo === '1';
  const demo = staticMode ? window.createCompanionDemo() : null;
  let lang = query.get('lang') === 'fr' || (!query.has('lang') && navigator.language.startsWith('fr')) ? 'fr' : 'en';
  let mode = staticMode ? 'static' : 'loading';
  let cases = [];
  let selectedId = null;
  let capabilities = {};
  let escalationId = null;
  let listRevision = 0;
  let workspaceEpoch = 0;
  let selectionEpoch = 0;
  let historyRevision = 0;
  const observatory = byId('observatory-view');
  let observatoryRevision = 0;
  let disposeObservatory;
  let pendingDecisionId = null;
  let busy = false;
  const t = key => copy[lang][key] || key;
  const show = (id, visible) => { byId(id).hidden = !visible; };
  const setText = (id, value) => { byId(id).textContent = String(value ?? ''); };
  const current = () => cases.find(item => item.id === selectedId);
  const caseStatus = item => t(item.reconciliation_required === true ? 'reconciliationRequired' : item.status);
  const canDecide = item => capabilities.can_decide === true && item.can_decide !== false &&
    item.reconciliation_required !== true && ['waiting_review', 'applying'].includes(item.status);

  function mergeCase(previous, incoming) {
    if (!previous || incoming.revision > previous.revision) return incoming;
    if (incoming.revision !== previous.revision || incoming.proposal_hash !== previous.proposal_hash) return previous;

    // A proposal can advance from review to execution or a terminal outcome only once per revision.
    const sameStatus = previous.status === incoming.status;
    const advances = previous.status === 'waiting_review' ||
      (previous.status === 'applying' && incoming.status !== 'waiting_review');
    const lostHold = previous.reconciliation_required === true && incoming.reconciliation_required !== true;
    const preferIncoming = sameStatus ? !lostHold : advances;
    const latest = preferIncoming ? incoming : previous;
    // Reconciliation can arrive in an older execution snapshot and remains required for this revision.
    if (latest.reconciliation_required !== true &&
        (previous.reconciliation_required === true || incoming.reconciliation_required === true)) {
      return { ...latest, reconciliation_required: true };
    }
    return latest;
  }

  function displayNotice(id, key = '', error = false, caseId = '') {
    const notice = byId(id);
    notice.dataset.key = key;
    notice.dataset.error = String(error);
    notice.dataset.caseId = caseId;
    renderNotice(notice);
  }

  function renderNotice(notice) {
    const { key, caseId } = notice.dataset;
    notice.textContent = key && caseId ? `${caseId} · ${t(key)}` : t(key);
  }

  function setRefreshing(refreshing) {
    for (const id of ['refresh', 'refresh-case']) byId(id).setAttribute('aria-disabled', String(refreshing));
  }

  function focusSelectedCase() {
    const selected = byId('cases').querySelector('[aria-current="true"]');
    (selected || byId('refresh')).focus();
  }

  function showInbox(moveFocus = false) {
    byId('queue-view').dataset.screen = 'inbox';
    if (moveFocus) focusSelectedCase();
  }

  function openCase(id, fromChat = false) {
    selectCase(id);
    byId('queue-view').dataset.screen = 'detail';
    if (fromChat) tab('queue');
    if (narrow.matches || fromChat) {
      const title = byId('case-title');
      title.focus({ preventScroll: true });
      const anchor = narrow.matches ? byId('back-to-cases') : title;
      anchor.scrollIntoView({ block: 'nearest' });
    } else focusSelectedCase();
  }

  function displayConnection() {
    byId('connection').dataset.mode = mode;
    setText('connection', t(mode));
    const chatAvailable = ['static', 'demo', 'protected_demo'].includes(mode);
    byId('chat-tab').disabled = !chatAvailable;
    byId('chat-tab').hidden = mode === 'portfolio';
    byId('observatory-tab').disabled = mode === 'loading' || mode === 'unavailable';
    if (!chatAvailable && !byId('chat-view').hidden) tab('queue');
  }

  function renderList() {
    const list = byId('cases');
    list.replaceChildren();
    for (const item of cases) {
      const entry = document.createElement('li');
      const button = document.createElement('button');
      const heading = document.createElement('span');
      const meta = document.createElement('small');
      const status = document.createElement('span');
      button.type = 'button';
      button.dataset.caseId = item.id;
      if (item.id === selectedId) button.setAttribute('aria-current', 'true');
      heading.className = 'case-list-title';
      heading.textContent = item.title;
      meta.textContent = `${item.id} · ${t(item.kind)}`;
      status.className = 'case-list-status';
      status.dataset.status = item.status;
      status.textContent = caseStatus(item);
      button.append(meta, heading, status);
      entry.append(button);
      list.append(entry);
    }
    setText('queue-count', cases.filter(item => ['waiting_review', 'applying'].includes(item.status)).length);
    show('empty', cases.length === 0);
    setText('empty', t(mode === 'loading' ? 'loading' : mode === 'unavailable' ? 'unavailable' : 'noCases'));
  }

  function formatted(value) {
    return typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value ?? '—');
  }

  function formatTime(value) {
    const timestamp = value && Date.parse(value);
    return Number.isFinite(timestamp)
      ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(timestamp) : '';
  }

  function displayCase() {
    const item = current();
    show('case-detail', Boolean(item));
    show('feedback-form', mode !== 'portfolio');
    if (!item) showInbox();
    setText('chat-context', item ? `${t('linkedCase')} · ${item.id} · ${t('revision')} ${item.revision}` : t('noCase'));
    if (!item) {
      for (const id of ['case-label', 'case-title', 'case-reason', 'case-revision', 'case-status',
        'case-decision-time', 'action-type', 'action-fields', 'evidence-items', 'receipt-id', 'receipt-time',
        'approval-expiry']) byId(id).replaceChildren();
      return;
    }
    setText('case-label', `${item.id} · ${t(item.kind)}`);
    setText('case-title', item.title);
    setText('case-status', caseStatus(item));
    byId('case-status').dataset.status = item.status;
    setText('case-revision', `${t('revision')} ${item.revision} · ${t('priority')} ${item.priority ?? '—'}`);
    setText('case-reason', item.reason);
    show('action', Boolean(item.action));
    setText('action-type', item.action?.type);
    const fields = byId('action-fields');
    fields.replaceChildren();
    for (const [key, value] of Object.entries(item.action?.fields ?? {})) {
      const label = document.createElement('dt');
      const field = document.createElement('dd');
      label.textContent = key;
      field.textContent = formatted(value);
      fields.append(label, field);
    }
    show('evidence', Boolean(item.evidence?.length));
    byId('evidence-items').replaceChildren(...(item.evidence ?? []).map(value => {
      const entry = document.createElement('li');
      entry.textContent = formatted(value);
      return entry;
    }));
    show('receipt', Boolean(item.receipt));
    setText('receipt-id', item.receipt?.id);
    setText('receipt-time', formatTime(item.receipt?.executed_at || item.receipt?.created_at));
    const decisionTime = formatTime(item.decided_at || item.decision_at);
    show('case-decision-time', Boolean(decisionTime));
    setText('case-decision-time', `${t('decidedAt')} · ${decisionTime}`);
    const allowed = canDecide(item);
    show('decision-form', allowed);
    show('decision-readonly', !allowed);
    setText('decision-readonly', t(item.reconciliation_required === true ? 'reconciliationReadOnly' : 'readOnly'));
    const applying = item.status === 'applying';
    const approve = byId('decision-form').querySelector('[value="approve"]');
    approve.textContent = t(applying ? 'retry' : 'approve');
    approve.disabled = !applying && item.approval_expired === true;
    byId('decision-form').querySelector('[value="reject"]').disabled = applying;
    byId('decision-form').querySelector('[value="request_changes"]').disabled = applying;
    const expires = formatTime(item.expires_at);
    show('approval-expiry', !applying && Boolean(expires || item.approval_expired));
    byId('approval-expiry').dataset.expired = String(item.approval_expired === true);
    setText('approval-expiry', item.approval_expired ? t('expired') : `${t('expires')} · ${expires}`);
    const rationale = byId('rationale');
    rationale.readOnly = applying;
    if (applying) rationale.value = item.decision_rationale ?? '';
    if (applying && !rationale.value) approve.disabled = true;
  }

  function selectCase(id, reset = false) {
    if (selectedId !== id || reset) {
      // Discard drafts and late replies even when switching from A to B and back to A.
      ++selectionEpoch;
      if (selectedId !== id) closeHistory();
      selectedId = id;
      for (const notice of ['case-notice', 'decision-notice', 'feedback-notice', 'chat-notice']) displayNotice(notice);
      byId('rationale').value = '';
      byId('feedback-comment').value = '';
      byId('messages').replaceChildren();
      show('chat-empty', true);
      byId('message').value = '';
      escalationId = null;
      show('escalation', false);
    }
    renderList();
    displayCase();
  }

  function closeHistory() {
    ++historyRevision;
    show('history-panel', false);
    byId('history-toggle').setAttribute('aria-expanded', 'false');
    setText('history-toggle', t('openHistory'));
    setText('history-status', '');
    byId('history-items').replaceChildren();
    setText('history-feedback', '');
  }

  async function loadHistory() {
    const id = selectedId;
    if (!id) return;
    const version = ++historyRevision;
    show('history-panel', true);
    byId('history-toggle').setAttribute('aria-expanded', 'true');
    setText('history-toggle', t('closeHistory'));
    setText('history-status', t('historyLoading'));
    byId('history-items').replaceChildren();
    setText('history-feedback', '');
    try {
      const data = demo ? demo.history(id) : await request(`/cases/${encodeURIComponent(id)}/history`);
      if (id !== selectedId || version !== historyRevision) return;
      if ((!demo && data.case_id !== id) || !Array.isArray(data.decisions)) {
        throw new Error('incompatible history');
      }
      const decisions = data.decisions;
      const labels = { approve: 'approved', reject: 'rejected', request_changes: 'changes_requested' };
      const items = document.createDocumentFragment();
      setText('history-status', decisions.length ? '' : t('noDecisions'));
      for (const entry of decisions) {
        if (!Object.hasOwn(labels, entry.decision) || !Number.isSafeInteger(entry.revision) || entry.revision < 1) {
          throw new Error('incompatible decision');
        }
        const item = document.createElement('li');
        const when = formatTime(entry.created_at);
        const title = document.createElement('strong');
        title.textContent = [t(labels[entry.decision]), `${t('revision')} ${entry.revision}`, when].filter(Boolean).join(' · ');
        item.append(title);
        if (entry.rationale) {
          const reason = document.createElement('p');
          reason.textContent = entry.rationale;
          item.append(reason);
        }
        items.append(item);
      }
      byId('history-items').append(items);
      const counts = data.feedback_counts ?? {};
      const own = data.my_feedback;
      const totals = `${t('helpful')} ${counts.helpful ?? 0} · ${t('needs_work')} ${counts.needs_work ?? 0}`;
      setText('history-feedback', own
        ? `${totals} · ${t('myFeedback')} ${t(own.rating)}${own.comment ? ` · ${own.comment}` : ''}`
        : totals);
    } catch (error) {
      if (id !== selectedId || version !== historyRevision) return;
      if ([401, 403].includes(error.status)) return clearWorkspace(error);
      setText('history-status', t('requestError'));
    }
  }

  function clearObservatory() {
    ++observatoryRevision;
    disposeObservatory?.();
    disposeObservatory = undefined;
    observatory.replaceChildren();
  }

  async function loadObservatory() {
    if (observatory.hidden) return;
    if (observatory.contains(document.activeElement)) byId('observatory-tab').focus({ preventScroll: true });
    clearObservatory();
    const version = observatoryRevision;
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.textContent = t('historyLoading');
    observatory.append(status);
    try {
      const data = demo ? demo.observatory() : await request('/observatory');
      if (version !== observatoryRevision) return;
      if (data.mode !== mode || data.schema_version !== 1 || !Array.isArray(data.cases)) {
        throw new Error('incompatible snapshot');
      }
      observatory.replaceChildren();
      disposeObservatory = window.FactoryObservatory.mount(observatory, {
        data, lang, refresh: () => { if (version === observatoryRevision) void loadObservatory(); }
      });
    } catch (error) {
      if (version !== observatoryRevision) return;
      if ([401, 403].includes(error.status)) return clearWorkspace(error);
      clearObservatory();
      status.textContent = t('requestError');
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = t('refresh');
      retry.addEventListener('click', loadObservatory, { once: true });
      observatory.append(status, retry);
    }
  }

  function tab(view) {
    for (const name of ['queue', 'chat', 'observatory']) {
      byId(`${name}-tab`).setAttribute('aria-pressed', String(name === view));
      show(`${name}-view`, name === view);
    }
    const observing = view === 'observatory';
    const modes = document.querySelector('[data-demo-modes]');
    if (modes) modes.dataset.demoModes = observing ? 'observatory' : 'desk';
    for (const [id, key] of [['page-title', observing ? 'observatoryTitle' : 'title'],
      ['workspace-intro', observing ? 'observatoryIntro' : 'intro']]) {
      byId(id).dataset.i18n = key;
      setText(id, t(key));
    }
    if (observing) void loadObservatory();
    else clearObservatory();
  }

  async function request(path, payload) {
    const response = await fetch(`/api/v1/workbench${path}`, {
      method: payload === undefined ? 'GET' : 'POST',
      credentials: 'same-origin', redirect: 'error', cache: 'no-store',
      headers: payload === undefined ? { Accept: 'application/json' } : {
        Accept: 'application/json', 'Content-Type': 'application/json'
      },
      body: payload === undefined ? undefined : JSON.stringify(payload),
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
      throw Object.assign(new Error('request failed'), { status: response.status });
    }
    return response.json();
  }

  function reportError(error, noticeId, caseId = '') {
    displayNotice(noticeId, error.status === 409 ? 'refreshRequired' :
      error.status === 401 || error.status === 403 ? 'blocked' : 'requestError', true, caseId);
  }

  function clearWorkspace(error = null) {
    ++listRevision;
    ++workspaceEpoch;
    const lostFocus = ['chat-view', 'case-detail', 'observatory-view', 'observatory-tab']
      .some(id => byId(id).contains(document.activeElement));
    mode = error ? 'unavailable' : 'loading';
    cases = [];
    pendingDecisionId = null;
    capabilities = {};
    displayNotice('workspace-notice');
    selectCase(null, true);
    if (error || observatory.hidden) tab('queue');
    else clearObservatory();
    displayConnection();
    setRefreshing(false);
    if (error) {
      if (lostFocus) focusSelectedCase();
      reportError(error, 'inbox-notice');
    } else displayNotice('inbox-notice');
  }

  async function loadCases(fromEntry = false) {
    const version = ++listRevision;
    ++historyRevision;
    if (!observatory.hidden) clearObservatory();
    setRefreshing(true);
    try {
      const result = demo ? demo.cases(lang) : await request(`/cases?lang=${lang}`);
      if (version !== listRevision) return;
      if (!Array.isArray(result.cases) || !['demo', 'protected_demo', 'portfolio'].includes(result.mode)) throw new Error('bad response');
      mode = staticMode ? 'static' : result.mode;
      const previous = current();
      const previousById = new Map(cases.map(item => [item.id, item]));
      cases = result.cases.map(item => mergeCase(previousById.get(item.id), item))
        .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
      if (!cases.some(item => item.id === pendingDecisionId)) pendingDecisionId = null;
      capabilities = result.capabilities ?? {};
      if (fromEntry && staticMode && (query.has('demo_case') || query.has('demo_revision'))) {
        const guided = window.FactoryDemoDecision;
        const ids = query.getAll('demo_case');
        const revisions = query.getAll('demo_revision');
        if (ids.length === 1 && ids[0] === guided.id && revisions.length === 1 && revisions[0] === String(guided.revision) &&
            cases.some(item => item.id === guided.id && item.revision === guided.revision)) openCase(guided.id);
        else selectCase(null);
        return;
      }
      const next = current();
      const replaced = previous && next && (previous.revision !== next.revision || previous.proposal_hash !== next.proposal_hash);
      const lostDetail = previous && !next && byId('case-detail').contains(document.activeElement);
      // The first escalation from an empty inbox has no linked case until the user opens it.
      const unlinkedChat = selectedId === null && !byId('chat-view').hidden;
      selectCase(unlinkedChat ? null : next?.id ?? cases[0]?.id ?? null, replaced);
      if (previous && !next) showInbox(lostDetail);
      if (!byId('history-panel').hidden) void loadHistory();
      if (replaced) {
        const workspaceNotice = byId('workspace-notice');
        if (workspaceNotice.dataset.key === 'refreshRequired' && workspaceNotice.dataset.caseId === next.id) {
          displayNotice('workspace-notice');
        }
        displayNotice('case-notice', 'proposalUpdated', true);
        if (!byId('case-detail').getClientRects().length) {
          displayNotice('workspace-notice', 'proposalUpdated', true, next.id);
        }
      }
      if (fromEntry && query.getAll('view').length === 1 && query.get('view') === 'observatory') {
        tab('observatory');
      } else if (!observatory.hidden) void loadObservatory();
    } catch (error) {
      if (version !== listRevision) return;
      clearWorkspace(error);
    } finally {
      if (version === listRevision) {
        setRefreshing(false);
        displayConnection();
      }
    }
  }

  function translate() {
    document.documentElement.lang = lang;
    byId('language').value = lang;
    for (const item of document.querySelectorAll('[data-i18n]')) item.textContent = t(item.dataset.i18n);
    for (const notice of document.querySelectorAll('.notice[data-key]')) renderNotice(notice);
    byId('workspace-nav').setAttribute('aria-label', t('workspace'));
    byId('return-factory').href = `../index.html?lang=${lang}`;
    displayConnection();
    renderList();
    displayCase();
  }

  function appendMessage(author, text, source) {
    const row = document.createElement('li');
    const label = document.createElement('strong');
    const body = document.createElement('p');
    if (author === 'user') row.dataset.author = 'user';
    label.textContent = author === 'user' ? t('ownMessage') : `${t(author)} · ${t(source || 'simulation')}`;
    body.textContent = text;
    row.append(label, body);
    show('chat-empty', false);
    byId('messages').append(row);
    if (byId('messages').children.length > 60) byId('messages').firstElementChild.remove();
  }

  async function submit(event, noticeId, perform) {
    event.preventDefault();
    if (busy) return;
    busy = true;
    event.submitter?.setAttribute('aria-busy', 'true');
    const caseId = selectedId;
    const epoch = workspaceEpoch;
    const selection = selectionEpoch;
    const stillCurrent = () => epoch === workspaceEpoch && selection === selectionEpoch;
    displayNotice(noticeId);
    displayNotice('workspace-notice');
    try {
      await perform(event.submitter?.value, stillCurrent);
    } catch (error) {
      if (epoch !== workspaceEpoch) return;
      const originVisible = stillCurrent() && byId(noticeId).getClientRects().length;
      reportError(error, originVisible ? noticeId : 'workspace-notice', originVisible ? '' : caseId);
      if ([401, 403, 409].includes(error.status)) await loadCases();
    } finally {
      busy = false;
      pendingDecisionId = null;
      event.submitter?.removeAttribute('aria-busy');
    }
  }

  byId('cases').addEventListener('click', event => {
    const button = event.target.closest('button[data-case-id]');
    if (button) openCase(button.dataset.caseId);
  });
  byId('back-to-cases').addEventListener('click', () => showInbox(true));
  for (const [button, notice] of [['refresh', 'inbox-notice'], ['refresh-case', 'case-notice']]) {
    byId(button).addEventListener('click', () => {
      if (byId(button).getAttribute('aria-disabled') === 'true') return;
      displayNotice(notice);
      displayNotice('workspace-notice');
      void loadCases();
    });
  }
  byId('queue-view').addEventListener('focusin', event => {
    if (!narrow.matches) {
      byId('queue-view').dataset.screen = byId('case-detail').contains(event.target) ? 'detail' : 'inbox';
    }
  });
  byId('history-toggle').addEventListener('click', () => {
    if (byId('history-panel').hidden) void loadHistory();
    else closeHistory();
  });
  for (const view of ['queue', 'chat', 'observatory']) {
    byId(`${view}-tab`).addEventListener('click', () => tab(view));
  }
  // The mode bar switches between the desk and the Observatory without reloading the workspace.
  document.addEventListener('factorymodes:navigate', event => {
    const view = { desk: 'queue', observatory: 'observatory' }[event.detail.page];
    if (!view || byId(`${view}-tab`).disabled) return;
    event.preventDefault();
    tab(view);
    byId(`${view}-tab`).focus({ preventScroll: true });
  });
  // The browser may restore this document from history after a change of identity.
  window.addEventListener('pagehide', () => {
    if (staticMode) clearObservatory();
    else clearWorkspace();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted && (!staticMode || !observatory.hidden)) void loadCases();
  });
  byId('language').addEventListener('change', event => {
    lang = event.target.value === 'fr' ? 'fr' : 'en';
    translate();
    void loadCases();
  });
  byId('decision-form').addEventListener('submit', event => submit(event, 'decision-notice', async decision => {
    const item = current();
    const rationale = (item?.status === 'applying' ? item.decision_rationale ?? '' : byId('rationale').value).trim();
    if (!item || !canDecide(item) || !['approve', 'request_changes', 'reject'].includes(decision)) return;
    if (!rationale) return displayNotice('decision-notice', 'reasonRequired', true);
    const input = { decision, revision: item.revision, proposal_hash: item.proposal_hash, rationale };
    pendingDecisionId = item.id;
    const updated = demo ? demo.decide(item.id, input, lang) :
      await request(`/cases/${encodeURIComponent(item.id)}/decisions`, input);
    if (pendingDecisionId !== item.id) return;
    if (updated?.id !== item.id || updated.revision !== input.revision || updated.proposal_hash !== input.proposal_hash) {
      throw new Error('bad response');
    }
    const previous = cases.find(record => record.id === item.id);
    if (!previous) return;
    const next = mergeCase(previous, updated);
    if (next === previous) return;
    const sameCase = current()?.id === item.id;
    const focusedForm = sameCase && byId('decision-form').contains(document.activeElement);
    if (sameCase) byId('rationale').value = '';
    cases = cases.map(record => record.id === item.id ? next : record);
    renderList();
    displayCase();
    if (!observatory.hidden) void loadObservatory();
    if (sameCase) {
      displayNotice('decision-notice', 'recorded');
      if (focusedForm && byId('decision-form').hidden) byId('decision-notice').focus();
      if (!byId('history-panel').hidden) void loadHistory();
    }
  }));
  byId('feedback-form').addEventListener('submit', event => submit(event, 'feedback-notice', async (rating, stillCurrent) => {
    const item = current();
    if (!item || !['helpful', 'needs_work'].includes(rating)) return;
    const field = byId('feedback-comment');
    const input = { rating, comment: field.value.trim() };
    const response = demo ? demo.feedback(item.id, input) :
      await request(`/cases/${encodeURIComponent(item.id)}/feedback`, input);
    if (!stillCurrent()) return;
    if (response?.recorded !== true) throw new Error('incompatible feedback');
    const edited = field.value.trim() !== input.comment;
    if (!edited) field.value = '';
    displayNotice('feedback-notice', edited ? 'feedbackEdited' : 'feedbackRecorded');
    if (!byId('history-panel').hidden) void loadHistory();
  }));
  byId('chat-form').addEventListener('submit', event => submit(event, 'chat-notice', async (_, stillCurrent) => {
    const field = byId('message');
    const message = field.value.trim();
    if (!message) return displayNotice('chat-notice', 'messageRequired', true);
    const agent = byId('agent').value;
    const input = { agent, message };
    if (current()) input.case_id = current().id;
    const response = demo ? demo.chat(input, lang) : await request(`/chat?lang=${lang}`, input);
    if (!stillCurrent()) return;
    const { answer, escalated, case_id: caseId, source } = response;
    if (typeof answer !== 'string' || !answer.trim() || typeof escalated !== 'boolean' ||
        !['local', 'simulation'].includes(source) ||
        ((!demo || escalated) && (typeof caseId !== 'string' || !caseId)) ||
        (!demo && !escalated && caseId !== input.case_id)) throw new Error('incompatible advice');
    if (field.value.trim() === message) field.value = '';
    appendMessage('user', message);
    appendMessage(agent, answer, source);
    escalationId = escalated ? caseId : null;
    show('escalation', Boolean(escalationId));
    if (escalationId) await loadCases();
    else if (!observatory.hidden) void loadObservatory();
  }));
  byId('escalation').addEventListener('click', () => {
    if (!cases.some(item => item.id === escalationId)) return;
    openCase(escalationId, true);
  });

  translate();
  void loadCases(true);
})();
