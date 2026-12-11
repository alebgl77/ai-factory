// SPDX-License-Identifier: MIT
(() => {
  'use strict';
  const rounds = Array.from(document.querySelectorAll('.round'));
  const summary = document.getElementById('summary');
  const marks = Array.from(document.querySelectorAll('.steps span'));
  const restart = document.getElementById('restart');
  let score = 0;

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
        if (correct) score += 1;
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
      document.getElementById('score').textContent = String(score);
      show(index + 1);
    });
  });
  restart.addEventListener('click', () => {
    score = 0;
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
