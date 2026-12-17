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
  const outcomeCopy = document.getElementById('outcome-copy');
  const say = key => outcomeCopy.content.querySelector(`[data-key="${key}"]`).textContent.trim();
  const correctIn = name => {
    const round = rounds.find(item => item.dataset.outcome === name);
    return round.querySelector('.chosen') === round.querySelector('[data-correct]');
  };

  // Use the localized answers and feedback already shown in each round.
  function answerText(button) {
    const copy = button.cloneNode(true);
    copy.querySelector('[aria-hidden]').remove();
    return copy.textContent.trim();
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

  // The summary shows what the ERP holds after these answers, as in docs/ERP_BENCHMARK.md:
  // the old approval writes the old amount, a fresh reference after a saved write adds a draft.
  function renderOutcome() {
    const reapproved = correctIn('amount');
    const sameReference = correctIn('reference');
    const checked = correctIn('evidence');
    const sound = reapproved && sameReference;
    const title = sound ? 'ok' : reapproved ? 'duplicate' : sameReference ? 'stale' : 'both';
    document.getElementById('outcome-title').textContent = say(`title-${title}`);
    document.getElementById('outcome-drafts').textContent =
      `${sameReference ? 1 : 2} × ${say(reapproved ? 'amount-approved' : 'amount-stale')}`;
    document.getElementById('outcome-case').textContent =
      say(checked ? (sound ? 'case-checked-ok' : 'case-checked-gap') : 'case-trusted');
    const detail = sound ? [say('detail-ok')]
      : [reapproved ? '' : say('detail-stale'), sameReference ? '' : say('detail-duplicate')].filter(Boolean);
    if (!checked) detail.push(say(sound ? 'trusted-ok' : 'trusted-gap'));
    else if (!sound) detail.push(say('checked-gap'));
    document.getElementById('outcome-detail').textContent = detail.join(' ');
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
        feedback.hidden = false;
        feedback.focus();
      });
    });
    round.querySelector('.next').addEventListener('click', () => {
      if (feedback.hidden) return;
      if (index === rounds.length - 1) {
        renderOutcome();
        renderReview();
      }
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
