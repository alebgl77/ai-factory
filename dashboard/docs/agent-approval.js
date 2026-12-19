// SPDX-License-Identifier: MIT
(() => {
  'use strict';
  const rounds = Array.from(document.querySelectorAll('.round'));
  const summary = document.getElementById('summary');
  const review = document.getElementById('review');
  const entry = document.getElementById('review-entry');
  const marks = Array.from(document.querySelectorAll('.steps li'));
  const adviceTitle = summary.querySelector('.takeaway h3');
  const advice = summary.querySelector('.takeaway p');
  const restart = document.getElementById('restart');

  // Use the localized answers and feedback already shown in each round.
  function answerText(button) {
    const copy = button.cloneNode(true);
    copy.querySelector('[aria-hidden]').remove();
    return copy.textContent.trim();
  }

  // Match only the visitor's retry strategy to a recorded control. The other
  // answers affect the review, not the SDK run or the amount in that control.
  function showRecovery(sameReference) {
    const data = window.FactoryERPReplay;
    const trace = sameReference ? 'same_key_control' : 'fresh_key_control';
    const control = data?.traces?.[trace];
    const checked = data?.traces?.workbench;
    const valid = (run, count) => run?.draft_count === count && run.duplicates === count - 1 &&
      run.drafts_after_timeout === 1 && run.drafts_after_recovery === count &&
      Array.isArray(run.amounts_minor) && run.amounts_minor.length === count &&
      run.amounts_minor.every(value => value === data.corrected_minor);
    const available = data?.schema_version === 1 && data.synthetic === true && data.currency === 'EUR'
      && data.original_minor === 128900 && data.corrected_minor === 129900 && /^[a-f0-9]{64}$/.test(data.sha256)
      && valid(control, sameReference ? 1 : 2) && control.approved_revisions === null
      && valid(checked, 1) && checked.stale_approval_error === 'stale_proposal'
      && checked.timeout_error === 'outcome_unknown_retry_same_approval' && control.receipt_stable === null
      && checked.receipt_stable === true && checked.drafts_before_reapproval === 0
      && Array.isArray(checked.approved_revisions) && checked.approved_revisions.length === 2
      && checked.approved_revisions[0] === 1 && checked.approved_revisions[1] === 2;
    const fr = document.documentElement.lang === 'fr';
    const choose = (en, french) => fr ? french : en;
    const line = summary.querySelector('.receipt');
    const heading = summary.querySelector('h2');
    const details = summary.querySelector('dl');
    const feedback = rounds[1].querySelector('.retry-result');
    const replay = summary.querySelector('.next');
    const query = new URLSearchParams({ lang: document.documentElement.lang, replay: 'erp', trace });
    replay.setAttribute('href', '../index.html?' + query);
    details.hidden = !available;
    if (!available) {
      heading.textContent = choose('Draft count unavailable', 'Nombre de brouillons indisponible');
      line.textContent = choose('The recorded runs could not be read. Use the Python test below.',
        'Les traces sont indisponibles. Utilisez le test Python ci-dessous.');
      for (const cell of details.querySelectorAll('dd')) cell.textContent = '—';
      feedback.textContent = line.textContent;
      return;
    }
    const money = new Intl.NumberFormat(fr ? 'fr-FR' : 'en-US',
      { style: 'currency', currency: data.currency, maximumFractionDigits: 0 });
    const describe = row => row.draft_count + ' × ' + money.format(row.amounts_minor[0] / 100);
    const counts = details.querySelectorAll('dd');
    counts[0].textContent = describe(control);
    counts[1].textContent = describe(checked);
    const duplicate = control.draft_count > checked.draft_count;
    heading.textContent = duplicate
      ? choose('The new reference created a duplicate', 'La nouvelle référence crée un doublon')
      : choose('Both paths kept one draft', 'Les deux reprises conservent un seul brouillon');
    line.textContent = choose('The ERP enforces one draft per reference. Workbench also checked the new approval and recovered the original receipt.',
      'L’ERP impose un brouillon par référence. Le Workbench a aussi vérifié le nouvel accord et retrouvé le reçu initial.');
    feedback.textContent = heading.textContent + ' · ' + describe(control);
  }

  function renderReview() {
    let score = 0;
    let firstGap;
    review.replaceChildren();
    for (const round of rounds) {
      const picked = round.querySelector('.chosen');
      const expected = round.querySelector('[data-correct]');
      const correct = picked === expected;
      if (correct) score += 1;
      else firstGap ??= round.dataset.action;
      const row = entry.content.cloneNode(true);
      row.querySelector('details').open = !correct;
      row.querySelector('.review-title').textContent = round.querySelector('h2').textContent;
      row.querySelector('.picked').textContent = answerText(picked);
      row.querySelector('.expected').hidden = correct;
      row.querySelector('.expected span').textContent = answerText(expected);
      const reason = round.querySelector('.feedback p').cloneNode(true);
      const verdict = reason.querySelector('strong');
      row.querySelector('strong').textContent = verdict.textContent;
      verdict.remove();
      row.querySelector('.explanation').textContent = reason.textContent.trim();
      review.append(row);
    }
    document.getElementById('score').textContent = String(score);
    adviceTitle.textContent = firstGap ? adviceTitle.dataset.gap : adviceTitle.dataset.ready;
    advice.textContent = firstGap ?? advice.dataset.ready;
  }

  function show(index) {
    rounds.forEach((round, i) => { round.hidden = i !== index; });
    summary.hidden = index !== rounds.length;
    marks.forEach((mark, i) => {
      mark.classList.toggle('complete', i < index);
      if (i === index) mark.setAttribute('aria-current', 'step');
      else mark.removeAttribute('aria-current');
    });
    (rounds[index] || summary).querySelector('h2').focus();
  }

  rounds.forEach((round, index) => {
    const choices = Array.from(round.querySelectorAll('.answer'));
    const feedback = round.querySelector('.feedback');
    choices.forEach((button) => {
      button.addEventListener('click', () => {
        if (!feedback.hidden) return;
        const correct = button.hasAttribute('data-correct');
        choices.forEach((choice) => {
          choice.disabled = true;
          choice.classList.toggle('chosen', choice === button);
        });
        feedback.querySelector('strong').textContent =
          correct ? feedback.dataset.good : feedback.dataset.bad;
        if (index === 1) showRecovery(correct);
        feedback.hidden = false;
        feedback.focus();
      });
    });
    round.querySelector('.next').addEventListener('click', () => {
      if (feedback.hidden) return;
      if (index === rounds.length - 1) renderReview();
      show(index + 1);
    });
  });
  restart.addEventListener('click', () => {
    review.replaceChildren();
    adviceTitle.textContent = '';
    advice.textContent = '';
    document.getElementById('score').textContent = '0';
    rounds.forEach((round) => {
      round.querySelector('.feedback').hidden = true;
      round.querySelectorAll('.answer').forEach((choice) => {
        choice.disabled = false;
        choice.classList.remove('chosen');
      });
    });
    show(0);
  });
})();
