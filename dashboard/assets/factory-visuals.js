/* SPDX-License-Identifier: MIT */
(() => {
  'use strict';

  // Give input and rendering a turn between expensive canvas reads. A timer also
  // works in browsers without scheduler.yield and in tabs where rAF is paused.
  const yieldTask = () => globalThis.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0));

  function createQueue({ limit, selected, pause = yieldTask }) {
    const pending = [];
    let active = 0;

    async function runNext() {
      active++;
      try {
        while (pending.length) {
          // Re-evaluate the open profile between jobs, including after a seat change.
          const profile = selected();
          const index = profile ? pending.findIndex(job => job.profile === profile) : -1;
          const [job] = pending.splice(Math.max(0, index), 1);
          try { job.resolve(await job.work()); }
          catch (error) { job.reject(error); }
          if (pending.length) await pause();
        }
      } finally {
        active--;
      }
    }

    return (work, profile) => new Promise((resolve, reject) => {
      pending.push({ work, profile, resolve, reject });
      if (active < limit) void runNext();
    });
  }

  const api = Object.freeze({ createQueue });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.FactoryVisuals = api;
})();
