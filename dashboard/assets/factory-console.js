/* SPDX-License-Identifier: MIT */
/* Stateless console HTML for local files, Pages and private deployments. */
(() => {
  'use strict';

  const TIER_BADGES = new Map([
    ['prohibited', { className: 't-prohibited', label: 'Interdit (art. 5)' }],
    ['high', { className: 't-high', label: 'Haut risque' }],
    ['limited', { className: 't-limited', label: 'Transparence (art. 50)' }],
    ['minimal', { className: 't-minimal', label: 'Minimal' }],
  ]);
  const AREA_FR = { biometrics: 'Biométrie', critical_infrastructure: 'Infrastructures critiques', education: 'Éducation', employment: 'Emploi', essential_services: 'Services essentiels',
    law_enforcement: 'Répression', migration_border: 'Migration & frontières', justice_democracy: 'Justice & démocratie' };
  const NIST_FR = [['govern', 'Gouverner'], ['map', 'Cartographier'], ['measure', 'Mesurer'], ['manage', 'Gérer']];
  const RULE_FR = { oversized_model: 'Modèle surdimensionné', low_cache_hit: 'Cache sous-utilisé', retry_storm: 'Tempête de relances', prompt_bloat: 'Prompt qui gonfle',
    idle_gpu: 'GPU inactif', orphan_index: 'Index orphelin', eval_overspend: 'Évaluations trop coûteuses', budget_breach: 'Budget dépassé' };
  const STAGE_FR = { ingestion: 'Ingestion', indexing: 'Découpage & index', versioning: 'Versions prompts/agents', eval_gate: 'Gate d’évaluation', deploy: 'Déploiement', feedback: 'Retours d’usage', rollback_guard: 'Garde rollback' };
  const METRIC_FR = { faithfulness: 'Fidélité', answer_relevancy: 'Pertinence', context_precision: 'Précision contexte', context_recall: 'Rappel contexte', judge_score: 'Juge LLM', redteam_pass: 'Red team' };
  const BLOCK_FR = { risk_reassessment: 'réévaluation de risque requise', eval_gate: 'gate d’évaluation non franchi', prohibited: 'pratique interdite (art. 5)', human_review: 'revue humaine en attente' };
  const TRIGGER_FR = { thumbs_down_ratio: 'ratio de votes négatifs', error_rate: 'taux d’erreur', latency_p95_ms: 'latence p95', ttft_p95_ms: 'TTFT p95', faithfulness_drop: 'baisse de fidélité', cost_per_request: 'coût par requête', guardrail_violations: 'violations de garde-fous' };
  const AGENT_SLO_BREACHES = {
    ttft_ms_p95: ['TTFT p95 > SLO', 'TTFT p95 > SLO'],
    vector_latency_ms_p95: ['vector latency p95 > SLO', 'latence vectorielle p95 > SLO'],
    tokens_per_task_p95: ['tokens per task p95 > SLO', 'tokens par tâche p95 > SLO'],
    success_rate: ['success rate < SLO', 'taux de succès < SLO'],
  };
  const PSTATUS_FR = { passed: 'OK', failed: 'Échec', blocked: 'Bloqué', running: 'En cours', pending: 'En attente', skipped: 'Ignoré' };
  const SIGNAL_FR = { retrieval_hit_rate: 'Taux de récupération en baisse', query_drift: 'Dérive des requêtes', corpus_freshness: 'Corpus obsolète', eval_failure_cluster: 'Cluster d’échecs d’évaluation', cost_drift: 'Dérive des coûts', latency_drift: 'Dérive de latence' };
  const ACTION_FR = { reindex: 'Réindexation', update_eval_set: 'Mise à jour du jeu d’évaluation', change_routing: 'Changement de routage', human_review: 'Revue humaine' };

  /* Isolated Observatory data. Only the explicitly static edition uses these fictional rows. */
  const SHADOW_DEMO = {
    privacy_threshold: 5,
    evidence: { window_start: '2026-09-01', window_end: '2026-10-01', events: 387, unique_users: 41 },
    team_usage: [
      { period: '2026-09', team: 'delivery', tool: 'demo-writing-assistant', kind: 'observation', people: 14, events: 31 },
      { period: '2026-09', team: 'platform', tool: 'demo-code-assistant', kind: 'usage', people: 12, events: 83 },
      { period: '2026-09', team: 'platform', tool: 'internal-ai-studio', kind: 'usage', people: 18, events: 127 },
    ],
    adoption: [
      { period: '2026-09', team: 'delivery', tool: 'internal-ai-studio', active: 15, eligible: 29 },
      { period: '2026-09', team: 'platform', tool: 'internal-ai-studio', active: 18, eligible: 24 },
    ],
    policies: [
      { tool: 'demo-writing-assistant', status: 'restricted', alternative: 'internal-ai-studio' },
      { tool: 'demo-code-assistant', status: 'pilot', alternative: null },
      { tool: 'internal-ai-studio', status: 'approved', alternative: null },
    ],
    proposals: [], capabilities: { propose: false, decide: false },
  };
  const SHADOW_POLICY = new Map([['reviewing', ['Under review', 'En revue']], ['pilot', ['Pilot', 'Pilote']], ['approved', ['Approved', 'Approuvé']], ['restricted', ['Restricted', 'Restreint']]]);
  const SHADOW_KIND = new Map([['inventory', ['Inventory', 'Inventaire']], ['observation', ['Observation', 'Observation']], ['usage', ['Measured use', 'Usage mesuré']]]);

  function sparkSvg(vals, w = 90, h = 22) {
    const v = (vals || []).filter(Number.isFinite); if (v.length < 2) return '';
    const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
    const pts = v.map((x, i) => `${((i / (v.length - 1)) * w).toFixed(1)},${(h - 2 - ((x - lo) / span) * (h - 4)).toFixed(1)}`).join(' ');
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${pts}"/></svg>`;
  }

  // Milestones sharing a date are shown together (e.g. Art. 5 prohibitions and Art. 4 literacy)
  function milestoneGroups(ms) {
    const out = [];
    for (const m of [...ms].sort((a, b) => String(a.date).localeCompare(String(b.date)))) {
      const g = out.find(x => x.date === m.date);
      const item = { label: m.label, check: m.verified && m.verified !== 'confirmed' };
      if (g) g.labels.push(item); else out.push({ date: m.date, labels: [item] });
    }
    return out;
  }
  // French wording of the re-evaluation reason, rebuilt from the data (the API text is technical)
  function reasonFR(u) {
    const r = u.risk || {}, a = u.assessment || {}, mv = u.model?.version, rv = a.reviewed_model_version;
    if (!r.reevaluation_required) return '';
    if (mv && rv && mv !== rv) return `modèle ${mv} non revu (dernière revue sur ${rv})`;
    if (a.reviewed_revision && a.reviewed_revision !== u.review_revision) return 'la proposition a changé depuis la dernière revue';
    if ((a.decision || r.decision) === 'pending') return 'revue de risque en attente de validation';
    return 'réévaluation de risque requise';
  }

  // Build helpers per render so that a new snapshot, language or access mode takes effect immediately.
  function formatters({ snapshot, useCases, apiConnected }, tools) {
    const { esc, ui, locale, eur } = tools;
    // Small unit costs (per request, per 1k tokens, per task) need significant digits, not cents
    const eurFine = v => v != null && Number.isFinite(+v) ? (+v === 0 || Math.abs(+v) >= 1 ? eur(v) : (+v).toLocaleString(locale(), { style: 'currency', currency: snapshot?.factory?.currency || 'EUR', maximumSignificantDigits: 2 })) : '—';
    const compact = v => Number.isFinite(+v) ? (+v).toLocaleString(locale(), { notation: 'compact', maximumSignificantDigits: 3 }) : '—';
    const ucCode = id => esc(useCases[id]?.code || id || '—');
    const chip = (cls, txt, title = '') => `<span class="cchip ${esc(cls)}"${title ? ` title="${esc(title)}"` : ''}>${esc(txt)}</span>`;
    function tierChip(r) {
      const tier = r?.tier;
      const badge = TIER_BADGES.get(tier);
      const area = r?.annex_iii_area;
      return chip(badge?.className ?? (tier ? '' : 't-minimal'), badge?.label ?? (tier || '—'),
        area ? 'Annexe III : ' + (AREA_FR[area] || area) : '');
    }

    const apiOnly = () => apiConnected ? '' : ` disabled title="${ui('Requires the aggregation API on a deployed stack', 'Nécessite l’API d’agrégation (stack déployée)')}"`;

    const shadowLabel = (labels, key) => labels.has(key) ? ui(...labels.get(key)) : '—';
    return { ...tools, apiOnly, chip, compact, eurFine, shadowLabel, tierChip, ucCode };
  }

  function secShadow({ shadowView, language }, { ui, esc, shadowLabel }) {
    const shadowNumber = value => Number.isSafeInteger(value) ? new Intl.NumberFormat(language).format(value) : '—';
    const shadowDate = value => {
      const day = String(value || '').slice(0, 10);
      const instant = Date.parse(day);
      return Number.isNaN(instant) ? '—' : new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' }).format(instant);
    };
    function shadowTable(title, headers, rows, empty) {
      if (!rows.length) return `<p>${esc(empty)}</p>`;
      return `<div class="shadow-table"><table class="ctable" role="table" aria-label="${esc(title)}"><thead role="rowgroup"><tr role="row">${headers.map(h => `<th role="columnheader" scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody role="rowgroup">${rows.map(row => `<tr role="row">${row.map((cell, index) => `<td role="cell"><span class="shadow-cell-label" aria-hidden="true">${esc(headers[index])}</span>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    }
    function shadowOptions(options, selected) {
      return options.map(([key, label]) => `<option value="${esc(key)}"${key === selected ? ' selected' : ''}>${esc(label)}</option>`).join('');
    }
    function shadowDataSections(view, data) {
      const { evidence, team_usage, adoption, policies } = data;
      const rows = [...team_usage, ...adoption];
      const periods = [...new Set(rows.map(r => r.period))].sort().reverse();
      const { filters } = view;
      const period = periods.includes(filters.period) ? filters.period : periods[0];
      const monthRows = rows.filter(r => r.period === period);
      const teams = [...new Set(monthRows.map(r => r.team))].sort();
      const team = teams.includes(filters.team) ? filters.team : '';
      const tools = [...new Set(monthRows.filter(r => !team || r.team === team).map(r => r.tool))].sort();
      const tool = tools.includes(filters.tool) ? filters.tool : '';
      const inScope = r => r.period === period && (!team || r.team === team) && (!tool || r.tool === tool);
      const usageTitle = ui('Signals by team and tool', 'Signaux par équipe et outil');
      const adoptionTitle = ui('Measured adoption', 'Adoption mesurée');
      const policyTitle = ui('Tool governance', 'Gouvernance des outils');
      const empty = ui('No publishable data for this selection.', 'Aucune donnée publiable pour cette sélection.');
      const common = [ui('Team', 'Équipe'), ui('Tool', 'Outil')];
      return `<section class="shadow-section"><h3>${ui('Enterprise signals', 'Signaux de l’entreprise')}</h3>
    ${evidence ? `<dl class="shadow-metrics"><div><dt>${ui('Evidence events', 'Événements collectés')}</dt><dd>${shadowNumber(evidence.events)}</dd></div>
    <div><dt>${ui('Distinct observed identities', 'Identités distinctes observées')}</dt><dd>${shadowNumber(evidence.unique_users)}</dd></div></dl>
    <p>${shadowDate(evidence.window_start)} → ${shadowDate(evidence.window_end)} · Open Shadow AI</p>` : `<p>${ui('No publishable Open Shadow AI aggregate.', 'Aucun agrégat Open Shadow AI publiable.')}</p>`}
    <p>${ui('Enterprise totals may include inventory and observations. They do not measure adoption.', 'Le bilan global peut inclure des inventaires et des observations. L’adoption est mesurée séparément.')}</p></section>
    <section class="shadow-section"><h3>${esc(usageTitle)}</h3>
    ${periods.length ? `<div class="shadow-tools"><label class="shadow-field">${ui('Month (UTC)', 'Mois (UTC)')}<select data-shadow-filter="period">${shadowOptions(periods.map(v => [v, v]), period)}</select></label>
    <label class="shadow-field">${ui('Team', 'Équipe')}<select data-shadow-filter="team">${shadowOptions([['', ui('All teams', 'Toutes les équipes')], ...teams.map(v => [v, v])], team)}</select></label>
    <label class="shadow-field">${ui('Tool', 'Outil')}<select data-shadow-filter="tool">${shadowOptions([['', ui('All tools', 'Tous les outils')], ...tools.map(v => [v, v])], tool)}</select></label></div>` : ''}
    <p>${ui(`Privacy threshold: ${shadowNumber(data.privacy_threshold)} people. Small cohorts are hidden.`, `Seuil de confidentialité de ${shadowNumber(data.privacy_threshold)} personnes. Les petits groupes sont masqués.`)}</p>
    ${shadowTable(usageTitle, [...common, ui('Evidence', 'Type de signal'), ui('People', 'Personnes'), ui('Events', 'Événements')], team_usage.filter(inScope).map(r => [esc(r.team), esc(r.tool), esc(shadowLabel(SHADOW_KIND, r.kind)), shadowNumber(r.people), shadowNumber(r.events)]), empty)}</section>
    <section class="shadow-section"><h3>${esc(adoptionTitle)}</h3>
    <p>${ui('Active users among eligible users in the selected month. Both active and inactive groups must meet the privacy threshold.', 'Utilisateurs actifs parmi les personnes éligibles sur le mois sélectionné. Les groupes actifs et inactifs doivent atteindre le seuil.')}</p>
    ${shadowTable(adoptionTitle, [...common, ui('Active / eligible', 'Actifs / éligibles'), ui('Rate', 'Taux')], adoption.filter(inScope).map(r => [esc(r.team), esc(r.tool), `${shadowNumber(r.active)} / ${shadowNumber(r.eligible)}`, r.eligible > 0 ? new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 0 }).format(r.active / r.eligible) : '—']), empty)}</section>
    <section class="shadow-section"><h3>${esc(policyTitle)}</h3>
    ${shadowTable(policyTitle, [ui('Tool', 'Outil'), ui('Status', 'Statut'), ui('Approved alternative', 'Alternative approuvée')], policies.map(r => [esc(r.tool), esc(shadowLabel(SHADOW_POLICY, r.status)), esc(r.alternative || '—')]), ui('No governance decisions recorded yet.', 'Aucune décision de gouvernance enregistrée.'))}
    ${view.status === 'ready' ? shadowGovernance(view, data) : ''}</section>`;
    }
    function shadowGovernance(view, data) {
      const { propose, decide } = data.capabilities || {};
      if (propose !== true && decide !== true) return '';
      const { draft, busy } = view, disabled = busy ? ' disabled' : '';
      const alternatives = data.policies.filter(r => r.status === 'approved').map(r => [r.tool, r.tool]);
      const queue = ui('Decisions pending', 'Décisions en attente');
      return `<p>${ui('A proposal changes the policy only after approval by a different authorized person.', 'Une autre personne habilitée doit approuver la proposition avant toute modification de la politique.')}</p>
    ${propose === true ? `<p id="shadowDraftHint">${ui('Switching tabs or leaving this view clears your unsent proposal.', 'Changer d’onglet ou quitter cette vue efface la proposition non envoyée.')}</p>
    <form id="shadowProposal" class="shadow-form" aria-describedby="shadowDraftHint"><label class="shadow-field">${ui('Tool ID', 'Identifiant de l’outil')}<input data-shadow-field="tool" name="tool" value="${esc(draft.tool)}" maxlength="64" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" placeholder="internal-ai-studio" required></label>
    <label class="shadow-field">${ui('Proposed status', 'Statut proposé')}<select data-shadow-field="status" name="status">${shadowOptions([...SHADOW_POLICY].map(([key, value]) => [key, ui(...value)]), draft.status)}</select></label>
    <label class="shadow-field">${ui('Alternative', 'Alternative')}<select data-shadow-field="alternative" name="alternative">${shadowOptions([['', ui('None', 'Aucune')], ...alternatives], draft.alternative)}</select></label>
    <button class="btn" type="submit"${disabled}>${ui('Submit proposal', 'Soumettre la proposition')}</button></form>` : ''}
    ${shadowTable(queue, [ui('Tool', 'Outil'), ui('Proposed status', 'Statut proposé'), ui('Alternative', 'Alternative'), ...(decide === true ? [ui('Decision', 'Décision')] : [])], data.proposals.map(r => [esc(r.tool), esc(shadowLabel(SHADOW_POLICY, r.status)), esc(r.alternative || '—'), ...(decide === true ? [`<div class="shadow-actions"><button type="button" class="btn" data-shadow-action="approve-${esc(r.id)}"${disabled}>${ui('Approve', 'Approuver')}</button><button type="button" class="btn" data-shadow-action="reject-${esc(r.id)}"${disabled}>${ui('Reject', 'Rejeter')}</button></div>`] : [])]), ui('No pending proposals.', 'Aucune proposition en attente.'))}`;
    }
    const view = shadowView, demo = view.status === 'demo';
    const states = {
      demo: ['Fictional demo', 'Démo fictive'], ready: ['Protected workspace', 'Espace protégé'],
      loading: ['Loading', 'Chargement'], off: ['Observatory disabled', 'Observatoire désactivé'],
      blocked: ['Access restricted', 'Accès restreint'], error: ['Service unavailable', 'Service indisponible'],
    };
    const details = {
      demo: ['This sample uses fictional teams, tools and measurements. The demonstration is read-only.', 'Cet exemple présente des équipes, outils et mesures fictifs. La démonstration est en lecture seule.'],
      ready: ['Review detected signals, adoption of alternatives and decisions by authorized reviewers.', 'Consultez les signaux détectés, l’adoption des alternatives et les décisions des personnes habilitées.'],
      loading: ['Loading aggregate evidence and governance decisions…', 'Chargement des agrégats et des décisions de gouvernance…'],
      off: ['An administrator can enable the Observatory on this deployment.', 'L’administrateur peut activer l’Observatoire sur ce déploiement.'],
      blocked: ['Access requires an authorized account on the enterprise deployment.', 'L’accès nécessite un compte habilité sur le déploiement de l’entreprise.'],
      error: ['Unable to load the Observatory. Try refreshing this view.', 'Impossible de charger l’Observatoire. Actualisez cette vue pour réessayer.'],
    };
    return `<div class="shadow-console" data-shadow-state="${view.status}"><header class="shadow-hero">
    <span class="shadow-kicker">Open Shadow AI · ${ui(...states[view.status])}</span><h3>${ui('From evidence to decisions', 'Des signaux aux décisions')}</h3>
    <p>${ui(...details[view.status])}</p></header>
    ${demo || view.status === 'ready' ? shadowDataSections(view, demo ? SHADOW_DEMO : view.data) : ''}
    ${!demo && view.status !== 'loading' ? `<div class="shadow-tools"><button type="button" class="btn" data-shadow-action="refresh"${view.busy ? ' disabled' : ''}>${ui('Refresh', 'Actualiser')}</button></div>` : ''}
    <div class="shadow-message" role="status">${view.notice ? ui(...view.notice) : ''}</div></div>`;
  }

  function secRegistry({ snapshot, useCases, sensitiveClasses }, tools) {
    const { esc, num, pctS, shortDate, apiOnly, todayISO, parseISO, tierChip, chip, stageLabels } = tools;
    const reg = snapshot?.registry || [], ms = snapshot?.factory?.regulatory?.ai_act?.milestones || [], today = todayISO();
    const tn = parseISO(today).getTime();
      let h = `<section class="csec"><h3>Calendrier AI Act</h3><p class="cnote">${esc(snapshot?.factory?.regulatory?.ai_act?.regulation || '')}${snapshot?.factory?.regulatory?.ai_act?.amended_by ? ', modifié par ' + esc(snapshot.factory.regulatory.ai_act.amended_by) : ''}. Dates issues de <code>config/factory.yaml</code> (à vérifier au JO).</p>
    <ol class="rtl2">${(groups => groups.map(g => {
      const past = g.date <= today, next = !past && g === groups.find(x => x.date > today), days = Math.round((parseISO(g.date).getTime() - tn) / 864e5);
      return `<li class="${past ? 'past' : ''}${next ? ' next' : ''}"><b>${esc(shortDate(g.date))} ${esc(String(g.date).slice(0, 4))}</b><em>${past ? 'en vigueur' : `${next ? 'prochaine échéance · ' : ''}dans ${num(days)} j`}</em>${g.labels.map(l => `<span>${esc(l.label)}${l.check ? ' <i class="tocheck" title="Date non confirmée par une source primaire : à vérifier au Journal officiel">à vérifier</i>' : ''}</span>`).join('')}</li>`;
    }).join(''))(milestoneGroups(ms))}</ol></section>`;
    const counts = reg.reduce((a, u) => (a[u.risk?.tier || 'minimal'] = (a[u.risk?.tier || 'minimal'] || 0) + 1, a), {});
    const re = reg.filter(u => u.risk?.reevaluation_required);
    h += `<section class="csec"><h3>Registre des use cases <em>${reg.length}</em></h3>
    <div class="ctiles">${['prohibited', 'high', 'limited', 'minimal'].map(t => `<div class="ctile"><b>${counts[t] || 0}</b>${tierChip({ tier: t })}</div>`).join('')}
    <div class="ctile ${re.length ? 'warn' : ''}"><b>${re.length}</b><span>réévaluation(s) requise(s) après changement de version de modèle</span></div></div>
    <div class="ctable-wrap"><table class="ctable"><thead><tr><th>Use case</th><th>Phase</th><th>Données</th><th>Niveau AI Act</th><th>Applicable</th><th>NIST AI RMF</th><th>ISO 42001</th><th>Modèle</th></tr></thead><tbody>`;
    for (const u of reg) {
      const r = u.risk || {}, nist = r.nist || {};
      h += `<tr class="${r.reevaluation_required ? 'row-warn' : ''}"><td><span class="ucsq" style="--u:${esc(useCases[u.id]?.color || '#888')}"></span><b>${esc(u.code)}</b> ${esc(u.name)}</td>
      <td>${esc(stageLabels[u.stage] || u.stage || '')}</td><td>${chip(sensitiveClasses.has(u.sensitivity) ? 'sens' : 'nsens', u.sensitivity || '—', sensitiveClasses.has(u.sensitivity) ? 'Données sensibles : traitement au Lab sur GPU local' : '')}</td>
      <td>${tierChip(r)}${r.gpai ? chip('gpai', 'GPAI') : ''}${r.annex_iii_area ? `<small>${esc(AREA_FR[r.annex_iii_area] || r.annex_iii_area)}</small>` : ''}</td>
      <td>${r.applicable_from ? `${esc(shortDate(r.applicable_from))} ${esc(String(r.applicable_from).slice(0, 4))}<small>${r.days_left > 0 ? 'dans ' + r.days_left + ' j' : 'en vigueur'}</small>` : '—'}</td>
      <td><span class="nist">${NIST_FR.map(([k, l]) => `<i class="n-${esc(nist[k] || 'todo')}" title="${l} : ${esc(nist[k] || 'à faire')}">${l[0]}</i>`).join('')}</span><small>${pctS(r.nist_progress)}</small></td>
      <td>${(r.iso42001 || []).length} contrôle(s)</td>
      <td>${esc(u.model?.version || '—')}${r.reevaluation_required ? `<small class="warn">⚠ ${esc(reasonFR(u))}</small>` : '<small>revue à jour</small>'}
        <span class="cact"><button type="button" class="mini" data-cact="newver" data-uc="${esc(u.id)}"${apiOnly()}>Nouvelle version</button>${r.reevaluation_required ? `<button type="button" class="mini" data-cact="approve" data-uc="${esc(u.id)}" data-review-revision="${esc(u.review_revision || '')}"${apiOnly()}>Valider la revue</button>` : ''}</span></td></tr>`;
    }
    h += `</tbody></table></div><p class="cnote">Tout changement de version de modèle invalide l’évaluation de risque : le déploiement est bloqué jusqu’à la nouvelle revue (cycle NIST Govern → Map → Measure → Manage).</p></section>`;
    const cw = snapshot?.frameworks?.crosswalk || [];
    if (cw.length) h += `<section class="csec"><h3>Correspondance NIST AI RMF ↔ AI Act ↔ ISO/IEC 42001 <em>indicative</em></h3><div class="ctable-wrap"><table class="ctable"><thead><tr><th>Famille de contrôles</th><th>NIST AI RMF</th><th>AI Act</th><th>ISO/IEC 42001</th><th>Niveaux</th></tr></thead><tbody>${cw.map(c => `<tr><td><b>${esc(c.title || c.id)}</b>${c.evidence_hint ? `<small>${esc(c.evidence_hint)}</small>` : ''}</td><td>${esc((c.nist || []).join(', '))}</td><td>${esc((c.ai_act || []).join(', '))}</td><td>${esc((c.iso42001 || []).join(', '))}</td><td>${(c.tiers || []).map(t => tierChip({ tier: t })).join(' ')}</td></tr>`).join('')}</tbody></table></div></section>`;
    return h;
  }

  function secFinops({ snapshot, costMode }, tools) {
    const { esc, ui, num, pctS, clamp, ucCode, compact, eur, eurFine } = tools;
    const c = snapshot?.costs || {}, t = c.totals || {}, attributed = c.scope === 'attributed_only';
    const mode = attributed ? 'showback' : costMode || c.mode || 'showback';
    let h = `<section class="csec"><h3>Coûts sur ${num(c.days || 30)} jours ${attributed ? '' : `<span class="seg2"><button type="button" class="chip" data-cact="mode" data-mode="showback" aria-pressed="${mode === 'showback'}">Showback</button><button type="button" class="chip" data-cact="mode" data-mode="chargeback" aria-pressed="${mode === 'chargeback'}">Chargeback</button></span>`}</h3>
    ${attributed ? `<p class="cnote">${ui('Attributed costs only. Shared platform fees are excluded.', 'Coûts attribués uniquement. Les frais de plateforme partagés sont exclus.')}</p>` : ''}
    <div class="ctiles"><div class="ctile"><b>${eur(t.total_eur)}</b><span>total</span></div><div class="ctile"><b>${eur(t.llm_eur)}</b><span>tokens LLM</span></div><div class="ctile"><b>${eur(t.gpu_eur)}</b><span>GPU (cloud + local amorti)</span></div>
    <div class="ctile"><b>${eur(t.platform_eur)}</b><span>plateforme partagée</span></div><div class="ctile"><b>${compact(t.tokens_in)} / ${compact(t.tokens_out)}</b><span>tokens entrée / sortie</span></div></div></section>`;
    const al = c.alerts || [];
    h += `<section class="csec"><h3>Alertes de gaspillage <em>${al.length}</em></h3>${al.length ? `<ul class="clist">${al.map(a => `<li class="${a.severity === 'crit' ? 'crit' : 'warn'}"><b>${esc(RULE_FR[a.rule] || a.rule)}</b> · ${ucCode(a.usecase)}<span>${esc(a.message || '')}</span>${a.action ? `<small>Action : ${esc(a.action)}</small>` : ''}${Number.isFinite(+a.saving_eur_month) && +a.saving_eur_month > 0 ? `<em>≈ ${eur(a.saving_eur_month)}/mois</em>` : ''}</li>`).join('')}</ul>` : '<p class="cnote">Aucune alerte.</p>'}</section>`;
    h += `<section class="csec"><h3>Par use case</h3><div class="ctable-wrap"><table class="ctable"><thead><tr><th>Use case</th><th>Tokens in/out</th><th>Cache</th><th>Relances</th><th>LLM</th><th>GPU</th>${mode === 'chargeback' ? '<th>Plateforme</th>' : ''}<th>Total</th><th>€/requête</th><th>30 j</th></tr></thead><tbody>${(c.by_usecase || []).map(u => `<tr><td><b>${ucCode(u.usecase)}</b></td><td>${num((u.tokens_in || 0) / 1e3)} k / ${num((u.tokens_out || 0) / 1e3)} k</td><td>${pctS(u.cached_ratio)}</td><td>${pctS(u.retry_ratio)}</td><td>${eur(u.llm_eur)}</td><td>${eur(u.gpu_eur)}${u.gpu_hours ? `<small>${num(u.gpu_hours, 1)} h</small>` : ''}</td>${mode === 'chargeback' ? `<td>${eur(u.platform_eur)}</td>` : ''}<td><b>${eur(mode === 'chargeback' ? u.total_eur : (u.llm_eur || 0) + (u.gpu_eur || 0))}</b></td><td>${eurFine(u.eur_per_request)}</td><td>${sparkSvg((u.daily || []).map(d => d.eur))}</td></tr>`).join('')}</tbody></table></div></section>`;
    h += `<section class="csec"><h3>Centres de coûts · ${mode === 'chargeback' ? 'refacturation interne' : 'showback (information)'}</h3><div class="ccards">${(c.by_cost_center || []).map(cc => {
    const b = cc.budget_eur || 0, sp = cc.spent_eur || 0, fc = cc.forecast_eur || 0, over = b && fc > b;
    return `<div class="ccard"><b>${esc(cc.name || cc.cost_center)}</b><div class="cbar" title="Dépensé ${eur(sp)} · prévision ${eur(fc)} · budget ${eur(b)}"><i style="width:${b ? clamp((sp / b) * 100, 0, 100) : 0}%"></i><em style="left:${b ? clamp((fc / b) * 100, 0, 100) : 0}%"></em></div>
      <small>${eur(sp)} dépensés · prévision ${eur(fc)} · budget ${eur(b)}${over ? ' · <span class="warn">dépassement prévu</span>' : ''}</small>
      ${mode === 'chargeback' ? `<ul class="clines">${(cc.invoice_lines || []).map(l => `<li><span>${ucCode(l.usecase)}</span><b>${eur(l.eur)}</b></li>`).join('')}</ul>` : ''}</div>`;
  }).join('')}</div></section>`;
    return h;
  }

  function secPipeline({ snapshot, privateView }, tools) {
    const { esc, ui, num, ucCode } = tools;
    const p = snapshot?.pipeline || {}, stages = p.stages || Object.keys(STAGE_FR);
    let h = `<section class="csec"><h3>Ingestion → index → versions → gate d’évaluation → déploiement → retours → rollback</h3><div class="ctable-wrap"><table class="ctable pipe"><thead><tr><th>Use case · version</th>${stages.map(s => `<th>${esc(STAGE_FR[s] || s)}</th>`).join('')}</tr></thead><tbody>`;
    for (const it of p.items || []) {
      const by = Object.fromEntries((it.stages || []).map(x => [x.key, x]));
      h += `<tr><td><b>${ucCode(it.usecase)}</b> ${esc(it.version || '')}<small>prompt ${esc(it.prompt_version || '—')} · agent ${esc(it.agent_version || '—')}</small>${it.blocked_by ? `<small class="warn">⛔ bloqué : ${esc(BLOCK_FR[it.blocked_by] || it.blocked_by)}</small>` : ''}</td>`;
      for (const s of stages) {
        const x = by[s] || { status: 'pending' }, m = x.metrics || {}, th = x.thresholds || {};
        const ok = k => th[k] == null || +m[k] >= +th[k];
        const met = Object.keys(m).map(k => `${METRIC_FR[k] || k} ${num(m[k], 2)}${th[k] != null ? ' (seuil ' + num(th[k], 2) + ')' : ''}`).join(' · ');
        const metHtml = Object.keys(m).map(k => `<span class="pm ${ok(k) ? 'ok' : 'ko'}">${ok(k) ? '✓' : '✗'} ${esc(METRIC_FR[k] || k)} <b>${num(m[k], 2)}</b>${th[k] != null ? `<i>/ ${num(th[k], 2)}</i>` : ''}</span>`).join('');
        h += `<td><span class="ps ps-${esc(x.status)}" title="${esc([PSTATUS_FR[x.status] || x.status, x.detail, met].filter(Boolean).join(' — '))}">${esc(PSTATUS_FR[x.status] || x.status)}</span>${s === 'eval_gate' && metHtml ? `<span class="pms">${metHtml}</span>` : ''}</td>`;
      }
      h += '</tr>';
    }
    h += `</tbody></table></div><p class="cnote">Seuils du gate selon le niveau AI Act du use case (plus stricts en haut risque) : RAGAS (faithfulness, answer relevancy, context precision) + LLM-as-judge + red team.</p></section>`;
    const rb = p.rollbacks || [];
    const live = privateView || snapshot?.meta?.sections?.pipeline === 'live';
    const rollbackTitle = live ? ui('Observed or recommended rollbacks', 'Retours arrière observés ou recommandés') : 'Retours arrière automatiques';
    h += `<section class="csec"><h3>${rollbackTitle} <em>${rb.length}</em></h3>${rb.length ? `<ul class="clist">${rb.map(r => `<li class="warn"><b>${ucCode(r.usecase)}</b> ${esc(r.from)} → ${esc(r.to)}<span>déclencheur : ${esc(TRIGGER_FR[r.trigger] || r.trigger)} = ${num(r.value, 2)} (seuil ${num(r.threshold, 2)})${live ? ` · ${r.status === 'observed' ? ui('observed', 'observé') : ui('recommended', 'recommandé')}` : r.auto ? ' · automatique' : ''}</span><small>${esc(String(r.at || '').replace('T', ' ').slice(0, 16))}</small></li>`).join('')}</ul>` : '<p class="cnote">Aucun rollback.</p>'}</section>`;
    return h;
  }

  function secDataloop({ snapshot, privateView }, tools) {
    const { esc, ui, num, ucCode, chip } = tools;
    const d = snapshot?.dataloop || {}, ev = d.events || [];
    const live = privateView || snapshot?.meta?.sections?.dataloop === 'live';
    const mode = live ? ui('Drift recommendations await validation. Execution remains with the authorized system.', 'Les recommandations de dérive attendent validation. L’exécution relève du système habilité.') : 'Sur dérive, la démo montre une réindexation, une mise à jour du jeu d’évaluation ou un changement de routage.';
    return `<section class="csec"><div class="cbanner">Réentraînement : <b>${d.retraining === 'disabled' || snapshot?.meta?.fine_tuning === false ? 'désactivé' : esc(d.retraining)}</b> — ${mode}</div>
    <h3>Événements de dérive <em>${ev.length}</em></h3><div class="ctable-wrap"><table class="ctable"><thead><tr><th>Quand</th><th>Use case</th><th>Signal</th><th>Valeur / seuil</th><th>Action</th><th>Statut</th></tr></thead><tbody>${ev.map(e => `<tr><td>${esc(String(e.at || '').replace('T', ' ').slice(5, 16))}</td><td><b>${ucCode(e.usecase)}</b></td><td>${esc(SIGNAL_FR[e.signal] || e.signal)}${e.detail ? `<small>${esc(e.detail)}</small>` : ''}</td><td>${num(e.value, 2)} / ${num(e.threshold, 2)}</td><td>${chip('act', ACTION_FR[e.action] || e.action)}</td><td>${esc({ done: 'fait', running: 'en cours', proposed: 'proposé' }[e.status] || e.status || '')}</td></tr>`).join('')}</tbody></table></div></section>`;
  }

  function gpuCards(gpu, { esc, ui, num, clamp, gpuName }) {
    if (!gpu?.devices?.length) return '';
    const cards = gpu.devices.map(d => {
      const utilization = Number.isFinite(d.util_pct) ? clamp(d.util_pct, 0, 100) : null;
      const source = d.telemetry ?? gpu.source;
      return `<div class="ccard gpu-card">
      <small>${esc(d.id)} · ${esc(source === 'dcgm' ? 'DCGM' : source || '—')}</small>
      <b>${esc(gpuName(d))}</b>
      <div>${ui('GPU utilization', 'Utilisation GPU')} · ${utilization === null ? '—' : num(utilization, 1) + ' %'}</div>
      <div class="cbar" aria-hidden="true"><i style="width:${utilization ?? 0}%"></i></div>
      <small>${num(d.temp_c)} °C · ${num(d.power_w)} W · ${num(d.mem_used_gb, 1)}/${num(d.mem_total_gb)} ${ui('GB', 'Go')}</small>
    </div>`;
    });
    return `<section class="csec"><h3>${ui('GPU telemetry', 'Télémétrie GPU')}</h3><div class="ccards">${cards.join('')}</div></section>`;
  }

  function secPlacement({ snapshot, sensitiveClasses }, tools) {
    const { esc, ui, num, ucCode, targetLabels, localizedLabel, eurFine, chip } = tools;
    const p = snapshot?.placement || {};
    const classes = esc([...sensitiveClasses].join(', '));
    const status = { up: ['available', 'disponible'], degraded: ['degraded', 'dégradé'], down: ['unavailable', 'indisponible'] };
    return `<section class="csec"><h3>${ui('Execution targets', 'Cibles d’exécution')}</h3><div class="ccards">${(p.targets || []).map(t => `<div class="ccard tgt-${esc(t.status)}"><b>${esc(localizedLabel(targetLabels, t.id, t.label || t.id))}</b>${chip('st-' + t.status, localizedLabel(status, t.status))}
      <small>${ui('utilization', 'utilisation')} ${num(t.util_pct)} % · ${eurFine(t.eur_per_1k_tokens)}/1k tokens · p95 ${num(t.latency_ms_p95)} ms</small></div>`).join('')}</div>
    <p class="cnote">${ui(`Direct ${classes} requests require the local GPU and fail if it is unavailable. The planner may recommend waiting and does not enqueue work.`, `Les requêtes directes ${classes} nécessitent le GPU local et échouent s’il est indisponible. Le simulateur peut recommander d’attendre, sans mettre la charge en file.`)}</p></section>
    ${gpuCards(snapshot?.gpu, tools)}
    <section class="csec"><h3>${ui('Workloads and recommendations', 'Charges et recommandations')}</h3><div class="ctable-wrap"><table class="ctable"><thead><tr><th>${ui('Workload', 'Charge')}</th><th>Use case</th><th>${ui('Data', 'Données')}</th><th>${ui('Target', 'Cible')}</th><th>${ui('Fallback', 'Repli')}</th><th>${ui('Gateway alias', 'Alias passerelle')}</th><th>${ui('Reasons', 'Raisons')}</th></tr></thead><tbody>${(p.workloads || []).map(w => {
      const wait = w.target === 'queued' || w.queued;
      return `<tr><td>${esc(w.id)}</td><td><b>${ucCode(w.usecase)}</b></td><td>${chip(sensitiveClasses.has(w.sensitivity) ? 'sens' : 'nsens', w.sensitivity || '—')}</td><td><b${wait ? ' class="warn"' : ''}>${wait ? '⏸ ' : ''}${esc(localizedLabel(targetLabels, wait ? 'queued' : w.target))}</b></td><td>${esc((w.fallback || []).map(f => localizedLabel(targetLabels, f)).join(' → ') || '—')}</td><td><code>${esc(w.model_alias || '')}</code></td><td><small>${esc((w.reasons || []).join(' · '))}</small></td></tr>`;
    }).join('')}</tbody></table></div></section>`;
  }

  function secAgentops({ snapshot }, tools) {
    const { esc, ui, icon, num, pctS, consoleTitle, ucCode, localizedLabel, eurFine } = tools;
    const a = snapshot?.agentops || {}, g = a.global || {}, s = a.slo || {}, ser = a.series || [];
    const tile = (label, v, lim, unit, key) => { const bad = Number.isFinite(v) && Number.isFinite(lim) && v > lim;
      return `<div class="ctile ${bad ? 'warn' : 'ok'}"><b>${num(v)}${unit}</b><span>${label} · SLO ${num(lim)}${unit}</span>${sparkSvg(ser.map(p => p[key]), 120, 26)}</div>`; };
    return `<section class="csec"><h3>${ui('Window', 'Fenêtre')} ${esc(a.window || '1h')} · ${num(g.tasks)} ${ui('tasks', 'tâches')} · ${ui('success', 'succès')} ${pctS(g.success_rate)}</h3><button type="button" class="mini" data-activity-open>${icon('clock')} ${consoleTitle('activity')}</button><div class="ctiles">
    ${tile('TTFT p95', g.ttft_ms_p95, s.ttft_ms_p95, ' ms', 'ttft_ms_p95')}${tile(ui('Tokens per task p95', 'Tokens par tâche p95'), g.tokens_per_task_p95, s.tokens_per_task_p95, '', 'tokens_per_task_avg')}${tile(ui('Vector latency p95', 'Latence vectorielle p95'), g.vector_latency_ms_p95, s.vector_latency_ms_p95, ' ms', 'vector_latency_ms_p95')}
    <div class="ctile"><b>${num(g.ttft_ms_p50)} ms</b><span>TTFT p50</span></div><div class="ctile"><b>${num(g.tokens_per_task_avg)}</b><span>${ui('tokens per task (average)', 'tokens par tâche (moyenne)')}</span></div><div class="ctile"><b>${num(g.vector_latency_ms_p50)} ms</b><span>${ui('vector latency p50', 'latence vectorielle p50')}</span></div></div></section>
    <section class="csec"><h3>${ui('By agent', 'Par agent')}</h3><div class="ctable-wrap"><table class="ctable"><thead><tr><th>Agent</th><th>Use case</th><th>TTFT p95</th><th>${ui('Tokens/task p95', 'Tokens/tâche p95')}</th><th>${ui('Vector latency p95', 'Latence vect. p95')}</th><th>${ui('Success', 'Succès')}</th><th>${ui('Cost/task', 'Coût/tâche')}</th><th>${ui('Tasks', 'Tâches')}</th></tr></thead><tbody>${(a.by_agent || []).map(x => `<tr class="${(x.breaches || []).length ? 'row-warn' : ''}"><td><b>${esc(snapshot?.catalog?.agents?.find(c => c.id === x.agent)?.name || x.agent)}</b>${(x.breaches || []).length ? `<small class="warn">⚠ ${esc(x.breaches.map(b => localizedLabel(AGENT_SLO_BREACHES, b)).join(', '))}</small>` : ''}</td><td>${ucCode(x.usecase)}</td><td>${num(x.ttft_ms_p95)} ms</td><td>${num(x.tokens_per_task_p95)}</td><td>${num(x.vector_latency_ms_p95)} ms</td><td>${pctS(x.success_rate)}</td><td>${eurFine(x.eur_per_task)}</td><td>${num(x.tasks)}</td></tr>`).join('')}</tbody></table></div></section>`;
  }

  function secCatalog({ snapshot, catalogFilter }, tools) {
    const { esc, ui, num, ucCode, shadowLabel, targetLabels, localizedLabel, eur, personName, tierChip } = tools;
    const c = snapshot?.catalog || {}, tabs = [['models', 'Modèles'], ['agents', 'Agents'], ['tools', 'Outils'], ['repos', 'Dépôts intégrés']];
    const f = catalogFilter, items = c[f] || [];
    const card = {
      models: m => `<b>${esc(m.id)}</b><small>${esc(m.provider || '')} · ${esc(localizedLabel(targetLabels, m.hosting, m.hosting || ''))} · ${esc(m.license || '')}</small><small>alias <code>${esc(m.alias || '')}</code> · ${ui('context', 'contexte')} ${num(m.context_k)} k · ${m.price_in_per_1k != null ? `${eur(m.price_in_per_1k)} / ${eur(m.price_out_per_1k)} ${ui('per 1k', 'par 1k')}` : ui('GPU cost', 'coût GPU')}</small><small>${ui('allowed classes', 'classes autorisées')} : ${esc((m.allowed_classes || []).join(', '))}${m.eval ? ui(' · eval ', ' · éval ') + Object.entries(m.eval).map(([k, v]) => `${esc(k)} ${num(v, 2)}`).join(', ') : ''}</small>`,
      agents: a => `<b>${esc(a.name || a.id)}</b><small>${esc(a.framework || '')} ${esc(a.version || '')} · ${ucCode(a.usecase)} · ${tierChip({ tier: a.risk_tier })}</small><small>outils : ${esc((a.tools || []).join(', '))}</small><small>éval : ${esc(a.eval_status || '—')} · responsable ${esc(personName(a.owner))}</small>`,
      tools: t => `<b>${esc(t.name || t.id)}</b><small>${esc(t.kind || '')} · permissions ${esc((t.permissions || []).join(', '))} · risque ${esc(t.risk || '')}</small><small>responsable ${esc(personName(t.owner))}</small>${t.shadow_policy ? `<small>${ui('Observatory policy', 'Politique Observatoire')} · ${esc(shadowLabel(SHADOW_POLICY, t.shadow_policy.status))}${t.shadow_policy.alternative ? ` · ${ui('Approved alternative', 'Alternative approuvée')} ${esc(t.shadow_policy.alternative)}` : ''}</small>` : ''}${c.shadow_governance === 'unavailable' ? `<small>${ui('Observatory policy unavailable', 'Politique Observatoire indisponible')}</small>` : ''}`,
      repos: r => `<b>${esc(r.name || r.id)}</b><small>${esc(r.pillar || '')} · ${esc(r.license || 'sans licence')} · ${esc({ integrated: 'intégré (sous-module)', to_relicense: 'à relicencier en MIT', excluded: 'exclu' }[r.status] || r.status || '')}</small>${r.description ? `<small>${esc(r.description)}</small>` : ''}<small>${r.submodule ? `<code>${esc(r.submodule)}</code>${r.commit ? ` @ <code>${esc(r.commit)}</code>` : ''} · ` : ''}secrets : ${esc({ clean: 'aucun', triaged: 'faux positifs triés' }[r.secrets_scan] || r.secrets_scan || '—')}</small>${r.secrets_detail ? `<small title="${esc(r.secrets_detail)}">${esc(r.secrets_detail)}</small>` : ''}${/^https:\/\/github\.com\//.test(r.url || '') ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Voir le dépôt</a>` : ''}`,
    }[f];
    return `<section class="csec"><div class="chips" role="group" aria-label="Type d’élément">${tabs.map(([k, l]) => `<button type="button" class="chip" data-cact="catf" data-f="${k}" aria-pressed="${k === f}">${l} · ${(c[k] || []).length}</button>`).join('')}</div>
    <div class="ccards">${items.map(x => `<div class="ccard">${card(x)}</div>`).join('') || '<p class="cnote">Catalogue vide.</p>'}</div>
    <p class="cnote">Libre-service : chaque fiche vient de <code>config/catalog/</code> (GitOps). Les dépôts sont intégrés en sous-modules git, jamais copiés.</p></section>`;
  }

  function secSkills({ snapshot, roles }, tools) {
    const { esc, ui, num, pctS, clamp, ucCode, shortDate, todayISO, personName } = tools;
    const k = snapshot?.skills || {}, r = snapshot?.rnd || {}, today = todayISO();
    const ses = (k.sessions || []).filter(s => s.date >= today).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const stages = { explore: ['Exploration', 'Exploration'], prototype: ['Prototype', 'Prototype'], evaluate: ['Evaluation', 'Évaluation'], transfer: ['Transfer', 'Transfert'], stopped: ['Stopped', 'Arrêtée'] };
    const overdue = (k.people || []).filter(p => (p.overdue || []).length);
    return `<section class="csec"><div class="cbanner">${esc(k.art4?.note || ui('AI Act Article 4. Tailor AI literacy measures to the role, risk and context.', 'Art. 4 AI Act. Adaptez les mesures de maîtrise de l’IA au rôle, au risque et au contexte.'))}</div>
    <h3>${ui('Learning path coverage', 'Couverture des parcours')} <em>${pctS(k.coverage)}</em></h3><div class="cbars">${(k.roles || []).map(x => `<div><span>${esc(roles[x.role]?.label || x.role)}</span><i><em style="width:${clamp((x.coverage || 0) * 100, 0, 100)}%"></em></i><b>${pctS(x.coverage)}</b></div>`).join('')}</div>
    ${overdue.length ? `<p class="cnote">${ui('Overdue', 'En retard')} · ${overdue.map(p => `${esc(personName(p.person))} (${p.overdue.length})`).join(', ')}</p>` : ''}</section>
    <section class="csec"><h3>${ui('Upcoming Skills Lab sessions', 'Sessions Skills Lab à venir')} <em>${ses.length}</em></h3><ul class="clist">${ses.slice(0, 8).map(s => { const m = (k.modules || []).find(x => x.id === s.module);
      return `<li><b>${esc(m?.title || s.title || s.module)}</b><span>${esc(shortDate(s.date))} · ${esc(s.start)}–${esc(s.end)} · ${ui('trainer', 'formateur')} ${esc(personName(s.trainer))} · ${(s.attendees || []).length} ${ui('enrolled', 'inscrit(s)')}${m?.format ? ' · ' + esc(m.format) : ''}</span><button type="button" class="mini" data-cact="s1" data-date="${esc(s.date)}">${ui('View room', 'Voir la salle')}</button></li>`; }).join('') || `<li>${ui('No upcoming sessions.', 'Aucune session à venir.')}</li>`}</ul></section>
    <section class="csec"><h3>R&D Lab · ${num(r.gpu_hours_month)} ${ui('GPU h / month', 'h GPU / mois')}</h3>
      <a class="mini" href="./docs/flow-lab.html?lang=${ui('en', 'fr')}">${ui('Open the Flow Lab', 'Ouvrir le laboratoire de flux')}</a>
      <div class="kanban">${Object.entries(stages).map(([id, label]) => `<div><h4>${ui(...label)}</h4>${(r.experiments || []).filter(e => e.stage === id).map(e => `<div class="kcard"><b>${esc(e.title)}</b><small>${esc(e.id)} · ${esc(personName(e.owner))}${e.linked_usecase ? ' · ' + ucCode(e.linked_usecase) : ''} · ${num(e.gpu_hours)} ${ui('GPU h', 'h GPU')}</small>${e.transfer_criteria ? `<small>${ui('Transfer criteria', 'Critères de transfert')} · ${esc(e.transfer_criteria)}</small>` : ''}</div>`).join('')}</div>`).join('')}</div></section>`;
  }

  function secGrafana({ snapshot, privateView }, tools) {
    const { esc } = tools;
    const g = snapshot?.grafana || {};
    return `<section class="csec"><p class="cnote">Grafana est interrogé par l’API d’agrégation via le proxy du VPS : aucun jeton dans le navigateur. Grafana (AGPLv3) tourne comme service séparé, non modifié.</p>
    ${g.available ? `<ul class="clist">${(g.dashboards || []).map(d => `<li><b>${esc(d.title)}</b><span><code>${esc(d.uid)}</code></span>${!privateView && /^(\/|https:\/\/)/.test(d.url || '') ? `<a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">Ouvrir dans Grafana</a>` : ''}</li>`).join('')}</ul>` : '<p class="cnote">Grafana non disponible dans ce périmètre. Les tableaux versionnés sont dans <code>compose/grafana/dashboards/</code>.</p>'}</section>`;
  }

  const sections = Object.freeze({
    registry: secRegistry, shadow: secShadow, finops: secFinops, pipeline: secPipeline,
    dataloop: secDataloop, placement: secPlacement, agentops: secAgentops, catalog: secCatalog,
    skills: secSkills, grafana: secGrafana,
  });

  function render(section, view, tools) {
    if (!Object.hasOwn(sections, section)) return '';
    return sections[section](view, formatters(view, tools));
  }

  const api = Object.freeze({ render });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.FactoryConsole = api;
})();
