// SPDX-License-Identifier: MIT
(() => {
  'use strict';
  const rounds = Array.from(document.querySelectorAll('.round'));
  const summary = document.getElementById('summary');
  const review = document.getElementById('review');
  const entry = document.getElementById('review-entry');
  const marks = Array.from(document.querySelectorAll('.steps span'));
  const restart = document.getElementById('restart');

  // Use the localized answers and feedback already shown in each round.
  function answerText(button) {
    const copy = button.cloneNode(true);
    copy.querySelector('[aria-hidden]').remove();
    return copy.textContent.trim();
  }

  function renderReview() {
    let score = 0;
    review.replaceChildren();
    for (const round of rounds) {
      const picked = round.querySelector('.chosen');
      const expected = round.querySelector('[data-correct]');
      const correct = picked === expected;
      if (correct) score += 1;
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
  }

  function show(index) {
    rounds.forEach((round, i) => { round.hidden = i !== index; });
    summary.hidden = index !== rounds.length;
    marks.forEach((mark, i) => { mark.classList.toggle('active', i <= index); });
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
      if (index === rounds.length - 1) renderReview();
      show(index + 1);
    });
  });
  restart.addEventListener('click', () => {
    review.replaceChildren();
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
