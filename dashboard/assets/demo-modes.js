/* SPDX-License-Identifier: MIT */
// Shared demo navigation: three modes, the same on every public page.
// A page opts in with <nav class="factory-modes" data-demo-modes="<page id>"></nav>.
(() => {
  'use strict';
  const script = document.currentScript;
  const root = new URL('../', script ? script.src : location.href);
  const t = (lang, en, fr) => (lang === 'fr' ? fr : en);
  const PAGES = {
    floor: { mode: 'explore', href: lang => `index.html?lang=${lang}`, label: ['3D floor', 'Usine 3D'] },
    projects: { mode: 'operate', href: lang => `index.html?lang=${lang}&open=portfolio`, label: ['Projects and tasks', 'Projets et tâches'],
      note: ['Delegate work to agents and take it back.', 'Déléguer aux agents et reprendre la main.'] },
    desk: { mode: 'operate', href: lang => `companion/index.html?lang=${lang}`, label: ['Decision desk', 'Bureau de décision'],
      note: ['Approve or reject what an agent proposes.', 'Valider ou refuser ce que propose un agent.'] },
    workshop: { mode: 'operate', href: lang => `exercise/index.html?lang=${lang}`, label: ['Release review', 'Revue de mise en production'],
      note: ['Decide with three teams whether a model ships.', 'Décider à trois équipes si un modèle part en production.'] },
    mission: { mode: 'replay', href: lang => `index.html?lang=${lang}&open=mission`, label: ['Mission replay', 'Rejeu de mission'],
      note: ['Step through a shared mission and check its record.', 'Parcourir une mission partagée et contrôler son historique.'] },
    erp: { mode: 'replay', href: lang => (lang === 'fr' ? 'docs/validation-agent.html' : 'docs/agent-approval.html'), label: ['ERP retry', 'Relance ERP'],
      note: ['See what each answer does to the ERP.', 'Voir ce que chaque réponse change dans l’ERP.'] },
    observatory: { mode: 'replay', href: lang => `companion/index.html?lang=${lang}&view=observatory`,
      label: ['Decision observatory', 'Observatoire des décisions'],
      note: ['Compare policies on decisions already made.', 'Comparer les règles sur des décisions déjà prises.'] },
    flows: { mode: 'replay', href: lang => `docs/flow-lab.html?lang=${lang}`, label: ['AI Flow Lab', 'Laboratoire de flux'],
      note: ['Send a synthetic batch through a topology.', 'Faire passer un lot fictif dans une topologie.'] },
  };
  const MODES = [
    { id: 'explore', label: ['Explore', 'Explorer'] },
    { id: 'operate', label: ['Operate', 'Piloter'], purpose: ['Assign, approve and take back shared work.', 'Confier, valider et reprendre le travail partagé.'] },
    { id: 'replay', label: ['Replay', 'Rejouer'], purpose: ['Rerun a scenario and check what each choice causes.', 'Rejouer un scénario et vérifier l’effet de chaque choix.'] },
  ];
  const popoverSupported = typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover');
  const language = () => (document.documentElement.lang || '').toLowerCase().startsWith('fr') ? 'fr' : 'en';
  const element = (tag, attributes = {}, text) => {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const chevron = () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 12 12');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'm2.5 4.5 3.5 3.5 3.5-3.5');
    svg.append(path);
    return svg;
  };
  let serial = 0;

  // Popovers sit in the top layer, so they escape clipped headers. Keep each one under its button.
  function place(button, panel, width = panel.offsetWidth) {
    const anchor = button.getBoundingClientRect();
    const left = Math.max(8, Math.min(anchor.left, innerWidth - width - 8));
    panel.style.top = `${Math.round(anchor.bottom + 6)}px`;
    panel.style.left = `${Math.round(left)}px`;
  }

  function pageLink(id, lang, current, panel) {
    const page = PAGES[id];
    const link = element('a', { href: new URL(page.href(lang), root).href, 'data-demo-page': id });
    if (id === current) link.setAttribute('aria-current', 'page');
    link.append(element('span', { class: 'factory-modes-page' }, t(lang, ...page.label)));
    if (page.note) link.append(element('span', { class: 'factory-modes-note' }, t(lang, ...page.note)));
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      // The host page may handle a destination it can show without a reload.
      const routed = !link.dispatchEvent(new CustomEvent('factorymodes:navigate', { bubbles: true, cancelable: true, detail: { page: id } }));
      if (!routed) return;
      event.preventDefault();
      if (panel?.matches(':popover-open')) panel.hidePopover();
    });
    return link;
  }

  function render(nav) {
    const lang = language();
    const current = Object.hasOwn(PAGES, nav.dataset.demoModes) ? nav.dataset.demoModes : null;
    const currentMode = current && PAGES[current].mode;
    nav.setAttribute('aria-label', t(lang, 'Demo modes', 'Modes de la démo'));
    const list = element('ul', { class: 'factory-modes-list' });
    for (const mode of MODES) {
      const item = element('li', { class: 'factory-modes-item' });
      if (mode.id === currentMode) item.dataset.current = '';
      const pages = Object.keys(PAGES).filter(id => PAGES[id].mode === mode.id);
      const label = t(lang, ...mode.label);
      if (pages.length === 1 || !popoverSupported) {
        // Without the Popover API each mode still leads to its first page.
        const link = pageLink(pages.includes(current) ? current : pages[0], lang, current, null);
        link.className = 'factory-modes-mode';
        link.replaceChildren(label);
        item.append(link);
      } else {
        const panelId = `factory-modes-${++serial}`;
        const button = element('button', { type: 'button', class: 'factory-modes-mode', popovertarget: panelId, 'aria-expanded': 'false' });
        button.append(label);
        if (mode.id === currentMode) button.append(element('span', { class: 'factory-modes-sr' }, t(lang, ' (current mode)', ' (mode actuel)')));
        button.append(chevron());
        const panel = element('div', { id: panelId, class: 'factory-modes-panel', popover: 'auto' });
        panel.append(element('p', { class: 'factory-modes-purpose' }, t(lang, ...mode.purpose)));
        const links = element('ul', { 'aria-label': label });
        for (const id of pages) {
          const row = element('li');
          row.append(pageLink(id, lang, current, panel));
          links.append(row);
        }
        panel.append(links);
        const follow = () => place(button, panel);
        // beforetoggle is synchronous, toggle comes after the first paint: place the panel before it shows.
        panel.addEventListener('beforetoggle', event => {
          const open = event.newState === 'open';
          button.setAttribute('aria-expanded', String(open));
          if (open) place(button, panel, Math.min(320, innerWidth - 16));
        });
        panel.addEventListener('toggle', event => {
          if (event.newState === 'open') {
            follow();
            addEventListener('scroll', follow, { capture: true, passive: true });
            addEventListener('resize', follow, { passive: true });
          } else {
            removeEventListener('scroll', follow, { capture: true });
            removeEventListener('resize', follow);
          }
        });
        item.append(button, panel);
      }
      list.append(item);
    }
    for (const panel of nav.querySelectorAll('.factory-modes-panel')) if (panel.matches(':popover-open')) panel.hidePopover();
    nav.replaceChildren(list);
  }

  const watched = new WeakSet();
  function mount(scope = document) {
    for (const nav of scope.querySelectorAll('[data-demo-modes]')) {
      render(nav);
      if (watched.has(nav)) continue;
      watched.add(nav);
      new MutationObserver(() => render(nav)).observe(nav, { attributes: true, attributeFilter: ['data-demo-modes'] });
    }
  }
  new MutationObserver(() => mount()).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  window.FactoryDemoModes = Object.freeze({ mount, pages: Object.freeze(Object.keys(PAGES)) });
  mount();
})();
