/* SPDX-License-Identifier: MIT */
(() => {
  'use strict';
  const bilingual = (en, fr) => ({ en, fr });
  const guided = window.FactoryDemoDecision;
  const samples = [
    {
      id: guided.id, revision: guided.revision, kind: 'action', priority: 85,
      title: bilingual('Aster opportunity · prepare an order', 'Opportunité Aster · préparer une commande'),
      reason: bilingual('The CRM opportunity is marked won. Review the exact draft before the simulated ERP records it.',
        'L’opportunité CRM est gagnée. Examinez le brouillon exact avant son enregistrement dans l’ERP simulé.'),
      action: { type: 'erp.create_draft_order', fields: { customer: 'Aster', opportunity: guided.opportunity, amount: '2 450 EUR' } },
      amount_minor: 245000,
      usage: { calls: 4, failed: 0, input_tokens: 18420, output_tokens: 3260, total_tokens: 21680 },
      evidence: [bilingual(`${guided.evidenceLabel.en} · ${guided.opportunity}`, `${guided.evidenceLabel.fr} · ${guided.opportunity}`),
        bilingual('ERP customer · ASTER-014', 'Client ERP · ASTER-014'),
        bilingual('Expected change · one new draft order', 'Modification prévue · une nouvelle commande brouillon')]
    },
    {
      id: 'DEMO-105', kind: 'strategic', priority: 70,
      title: bilingual('Extend the pilot to another region', 'Étendre le pilote à une autre région'),
      reason: bilingual('The scope change needs a decision from the pilot owner.',
        'Le changement de périmètre nécessite une décision du responsable du pilote.'),
      action: null, evidence: [bilingual('The current scope covers one region.', 'Le périmètre actuel couvre une région.')]
    },
    {
      id: 'DEMO-106', kind: 'undocumented', priority: 63,
      title: bilingual('Define the split-order rule', 'Définir la règle des commandes fractionnées'),
      reason: bilingual('The published procedure leaves this case open.',
        'La procédure publiée laisse ce cas ouvert.'),
      action: null, evidence: [bilingual('No applicable step was found in the sample procedure.',
        'Aucune étape applicable trouvée dans la procédure de démonstration.')]
    }
  ];

  // Only metadata leaves the inbox. New chat cases have no precomputed replay or
  // evidence hashes. In particular, never include a message, feedback or rationale.
  function project(item) {
    const { id, kind, status, revision, created_at, decision = null, usage = null } = item;
    const proof = window.FactoryDemoProofs[id];
    const proposal_hash = proof?.proposal_hash ?? item.proposal_hash;
    const exceptions = [];
    if (kind === 'undocumented') exceptions.push('undocumented');
    if (item.reconciliation_required) exceptions.push('reconciliation_required');
    if (['rejected', 'changes_requested'].includes(status)) exceptions.push(status);
    if (status === 'applying') exceptions.push('pending_execution');
    if (usage?.failed) exceptions.push('advice_failed');
    return {
      case_id: id, kind, status, revision, created_at, proposal_hash, decision, exceptions,
      ...(item.sample ? { sample: true } : {}),
      evidence_count: item.evidence?.length ?? proof.evidence_hashes.length,
      evidence_hashes: proof?.evidence_hashes ?? [],
      receipt_hash: status === 'executed' ? proof.receipt_hash : null,
      amount_minor: item.amount_minor ?? null, currency: item.amount_minor == null ? null : 'EUR',
      decisions: decision ? [{ revision, proposal_hash, decision, created_at: item.decided_at }] : [],
      history_truncated: false, usage,
      replay: proof ? window.FactoryDemoPolicies[id][status] : null
    };
  }

  function createDemo() {
    const started = Date.now();
    const hoursAgo = hours => new Date(started - hours * 3600000).toISOString();
    // Historical examples stay out of the actionable inbox.
    const archive = [
      { id: 'DEMO-103', sample: true, kind: 'action', revision: 1, status: 'applying',
        created_at: hoursAgo(28), decided_at: hoursAgo(25), decision: 'approve', amount_minor: 189000,
        reconciliation_required: true,
        usage: { calls: 3, failed: 1, input_tokens: null, output_tokens: null, total_tokens: null } },
      { id: 'DEMO-102', sample: true, kind: 'action', revision: 1, status: 'executed',
        created_at: hoursAgo(53), decided_at: hoursAgo(49), decision: 'approve', amount_minor: 129900,
        usage: { calls: 2, failed: 0, input_tokens: 9310, output_tokens: 790, total_tokens: 10100 } }
    ];
    const cases = new Map(samples.map((item, index) => {
      const revision = item.revision ?? 1;
      return [item.id, { ...item, status: 'waiting_review', revision, created_at: hoursAgo(index + 1),
        proposal_hash: window.FactoryDemoProofs?.[item.id]?.proposal_hash ?? `demo-${item.id}-${revision}` }];
    }));
    let sequence = 106;
    const present = (item, lang) => ({
      ...item,
      title: item.title[lang],
      reason: item.reason[lang],
      evidence: item.evidence.map(line => line[lang])
    });
    return {
      cases(lang) {
        return { mode: 'demo', capabilities: { can_decide: true, chat_source: 'simulation' },
          cases: [...cases.values()].map(item => present(item, lang)) };
      },
      observatory() {
        const latest = item => item.decided_at ?? item.created_at;
        const records = [...cases.values(), ...archive].sort((a, b) => latest(b).localeCompare(latest(a)));
        const now = new Date();
        const since = new Date(now);
        since.setUTCDate(since.getUTCDate() - 89);
        since.setUTCHours(0, 0, 0, 0);
        return {
          schema_version: 1, mode: 'static', truncated: records.length > 100,
          activity: { view: 'own', since: since.toISOString(), until: now.toISOString(), truncated: false },
          cases: records.slice(0, 100).map(project)
        };
      },
      decide(id, input, lang) {
        const item = cases.get(id);
        if (!item || item.status !== 'waiting_review' || item.revision !== input.revision ||
            item.proposal_hash !== input.proposal_hash) throw Object.assign(new Error('stale'), { status: 409 });
        if (input.decision === 'approve' && item.kind === 'action') {
          item.status = 'executed';
          item.receipt = { id: `ERP-DRAFT-${id.split('-').pop()}`, executed_at: new Date().toISOString() };
        } else {
          item.status = { approve: 'decided', reject: 'rejected', request_changes: 'changes_requested' }[input.decision];
        }
        item.decision = input.decision;
        item.rationale = input.rationale;
        item.decided_at = new Date().toISOString();
        return present(item, lang);
      },
      feedback(id, input) {
        cases.get(id).feedback = input;
        return { recorded: true };
      },
      history(id) {
        const item = cases.get(id);
        return {
          decisions: item.decision ? [{
            decision: item.decision, revision: item.revision, rationale: item.rationale, created_at: item.decided_at
          }] : [],
          feedback_counts: item.feedback ? { [item.feedback.rating]: 1 } : {},
          my_feedback: item.feedback
        };
      },
      chat(input, lang) {
        const text = input.message.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
        const strategic = /strateg|budget|scope|perimetre|priority|priorite/.test(text);
        const undocumented = /undocumented|non document|unknown|inconnu|human review|revue humaine|humain/.test(text);
        if (strategic || undocumented) {
          const id = `DEMO-${++sequence}`;
          cases.set(id, {
            id, kind: strategic ? 'strategic' : 'undocumented', priority: 90, status: 'waiting_review',
            revision: 1, proposal_hash: `demo-${id}-1`, action: null, created_at: new Date().toISOString(),
            title: bilingual('Review requested in chat', 'Revue demandée dans la conversation'),
            reason: bilingual('The agent requested a human decision.', 'L’agent a demandé une décision humaine.'),
            evidence: [bilingual(input.message, input.message)]
          });
          return {
            answer: bilingual('I sent this choice to the decision inbox. Review the question there.',
              'J’ai transmis ce choix à la boîte de décision. Retrouvez la question dans le dossier.')[lang],
            escalated: true, case_id: id, source: 'simulation'
          };
        }
        const answers = {
          operations: bilingual('Check the CRM event and ERP customer reference before reviewing the proposal.',
            'Vérifiez l’événement CRM et la référence du client ERP avant d’examiner la proposition.'),
          finance: bilingual('Check the customer, currency and amount against the original opportunity.',
            'Comparez le client, la devise et le montant avec l’opportunité d’origine.'),
          governance: bilingual('Review the evidence and give a reason in the decision inbox.',
            'Vérifiez les preuves et indiquez un motif dans la boîte de décision.')
        };
        return { answer: answers[input.agent][lang], escalated: false, source: 'simulation' };
      }
    };
  }

  window.createCompanionDemo = createDemo;
})();
