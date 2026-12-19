// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = createRequire(import.meta.url)('playwright')); }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sources = new Map([
  'assets/factory-demo-decision.js', 'assets/demo-identity.css',
  'companion/index.html', 'companion/companion.css', 'companion/companion.js', 'companion/demo.js',
  'companion/demo-policies.js', 'companion/observatory.css', 'companion/observatory-model.js', 'companion/observatory.js',
  'companion/handoff.css', 'companion/handoff.js', 'companion/vendor/qrcode.js',
  'companion/fonts/fonts.css', 'companion/fonts/Geist-Variable.woff2', 'companion/fonts/GeistMono-Variable.woff2',
  'exercise/index.html', 'exercise/uc04.css', 'exercise/uc04.js'
].map(name => [`/project/${name}`, name]));
const contentTypes = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.woff2': 'font/woff2' };
const browser = await chromium.launch({ executablePath: process.env.APPROVAL_CHROME || undefined });
const caseFixture = {
  id: 'WK-42', title: 'Protected <img src=x> action', kind: 'action', status: 'waiting_review',
  revision: 4, proposal_hash: 'f'.repeat(64), priority: 88, reason: 'Review a simulated CRM event.',
  evidence: ['<b>Evidence</b>'], action: { type: 'erp.order.create_draft', fields: { amount: 42 } }, can_decide: true
};

async function serve(page, api, staticMode = false) {
  await page.route('https://factory.test/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/api/')) return api(route, url);
    const source = sources.get(url.pathname);
    if (!source) return route.fulfill({ status: 404 });
    const bytes = await readFile(path.join(root, 'dashboard', source));
    const body = staticMode && source === 'companion/index.html'
      ? bytes.toString().replace('<html ', '<html data-static-demo="1" ') : bytes;
    return route.fulfill({ status: 200, contentType: contentTypes[path.extname(source)], body });
  });
}

async function checkFonts(page) {
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() => [...document.fonts].filter(face => face.status === 'loaded').map(face => face.family));
  assert.ok(loaded.includes('Geist'));
  assert.ok(loaded.includes('Geist Mono'));
}

async function checkNarrow(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
}

const caseList = cases => ({ json: { mode: 'protected_demo', cases, capabilities: { can_decide: true } } });

async function checkCaseIsolation(context) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });
  const other = { ...caseFixture, id: 'WK-43', title: 'Another case' };
  const history = revision => ({ json: { case_id: caseFixture.id,
    decisions: [{ decision: 'approve', revision, rationale: `Reason v${revision}` }] } });
  let historyReply = history(4);
  let cases = [];
  const feedback = Promise.withResolvers();
  let chatReply = { json: { answer: 'Human review created', escalated: true, case_id: caseFixture.id, source: 'simulation' } };
  await serve(page, async (route, url) => {
    if (url.pathname.endsWith('/cases')) return route.fulfill(caseList(cases));
    if (url.pathname.endsWith('/chat')) return route.fulfill(await chatReply);
    if (url.pathname.endsWith('/feedback')) return route.fulfill(await feedback.promise);
    if (url.pathname.endsWith('/history')) return historyReply ? route.fulfill(await historyReply) : route.abort();
    return route.fulfill({ status: 404 });
  });
  await page.goto('https://factory.test/project/companion/index.html?lang=en');
  await page.locator('#chat-tab').click();
  await page.locator('#message').fill('Review from an empty inbox');
  cases = [caseFixture, other];
  await page.locator('#chat-form button').click();
  await page.locator('#chat-form [aria-busy="true"]').waitFor({ state: 'detached' });
  await page.locator('#messages').getByText('Human review created').waitFor();
  assert.equal(await page.locator('#chat-context').innerText(), 'No linked case');
  await page.locator('#message').fill('Unlinked draft');
  await page.locator('#escalation').click();
  assert.equal(await page.locator('#messages').textContent(), '');
  assert.equal(await page.locator('#message').inputValue(), '');

  // A late reply must not attach to another conversation, even after returning to the same case.
  const delayed = Promise.withResolvers();
  chatReply = delayed.promise;
  await page.locator('#chat-tab').click();
  await page.locator('#message').fill('Private question');
  const submitted = page.waitForRequest(req => new URL(req.url()).pathname.endsWith('/chat'));
  await page.locator('#chat-form button').click();
  await submitted;
  await page.locator('#queue-tab').click();
  await page.locator('#cases [data-case-id="WK-43"]').click();
  await page.locator('#cases [data-case-id="WK-42"]').click();
  await page.locator('#chat-tab').click();
  await page.locator('#message').fill('New conversation');
  delayed.resolve({ json: { answer: 'Private answer', escalated: true, case_id: other.id, source: 'simulation' } });
  await page.locator('#chat-form [aria-busy="true"]').waitFor({ state: 'detached' });
  assert.equal(await page.locator('#message').inputValue(), 'New conversation');
  assert.equal(await page.locator('#messages').textContent(), '');
  assert.equal(await page.locator('#escalation').isVisible(), false);
  chatReply = { json: { answer: 'Advice for another case', escalated: false, case_id: other.id, source: 'local' } };
  await page.locator('#chat-form button').click();
  await page.locator('#chat-notice').getByText(/could not complete/).waitFor();
  assert.equal(await page.locator('#message').inputValue(), 'New conversation');
  assert.equal(await page.locator('#messages').textContent(), '');

  await page.locator('#queue-tab').click();
  await page.locator('#feedback-comment').fill('About revision 4');
  const sent = page.waitForRequest(req => req.url().endsWith('/feedback'));
  await page.locator('#feedback-form button').first().click();
  await sent;
  await page.locator('#feedback-comment').fill('Updated feedback');
  feedback.resolve({ json: { recorded: true } });
  await page.locator('#feedback-notice').getByText(/latest edits/).waitFor();
  assert.equal(await page.locator('#feedback-comment').inputValue(), 'Updated feedback');
  await page.locator('#history-toggle').click();
  const items = page.locator('#history-items');
  await items.getByText('Reason v4').waitFor();
  cases = [{ ...caseFixture, revision: 5, proposal_hash: 'a'.repeat(64) }, other];
  historyReply = history(5);
  await page.locator('#refresh').click();
  await items.getByText('Reason v5').waitFor();
  assert.doesNotMatch(await items.textContent(), /Reason v4/);
  assert.equal(await page.locator('#feedback-comment').inputValue(), '');
  assert.equal(await page.locator('#message').inputValue(), '');
  assert.match(await page.locator('#chat-context').textContent(), /WK-42 · Revision 5/);

  for (const reply of [null, { json: { ...history(5).json, case_id: other.id } }]) {
    historyReply = reply;
    await page.locator('#refresh').click();
    await page.locator('#history-status').getByText(/could not complete/).waitFor();
    assert.equal(await items.textContent(), '');
    assert.equal(await page.locator('#decision-form').isVisible(), true);
    historyReply = history(5);
    await page.locator('#refresh').click();
    await items.getByText('Reason v5').waitFor();
  }
  historyReply = { status: 403, json: { detail: 'blocked' } };
  await page.locator('#refresh').click();
  await page.locator('#connection').getByText('Workspace unavailable').waitFor();
  assert.equal(await items.textContent(), '');
  assert.equal(await page.locator('#case-title').textContent(), '');
  assert.equal(await page.locator('#cases button').count(), 0);
  assert.equal(await page.locator('#decision-form').isVisible(), false);

  // A restored document can belong to a different session. Recheck access before showing a case.
  await page.locator('#refresh').click();
  await page.locator('#case-title').getByText(caseFixture.title).waitFor();
  await page.locator('#rationale').fill('Review from the previous session');
  await page.locator('#chat-tab').click();
  await page.locator('#message').fill('Private draft');
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  assert.equal(await page.locator('#cases button').count(), 0);
  assert.equal(await page.locator('#case-title').textContent(), '');
  assert.equal(await page.locator('#rationale').inputValue(), '');
  assert.equal(await page.locator('#message').inputValue(), '');
  cases = [other];
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await page.locator('#case-title').getByText(other.title).waitFor();
  assert.equal(await page.locator('#cases button').count(), 1);
  await page.close();
}

async function decisionRace(context) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 1440, height: 900 });
  let listReply = caseList([caseFixture]);
  const submitted = Promise.withResolvers();
  const decisionReply = Promise.withResolvers();
  await serve(page, async (route, url) => {
    if (url.pathname.endsWith('/cases')) return route.fulfill(await listReply);
    if (url.pathname.endsWith('/decisions')) {
      submitted.resolve();
      return route.fulfill({ json: await decisionReply.promise });
    }
    return route.fulfill({ status: 404 });
  });
  await page.goto('https://factory.test/project/companion/index.html?lang=en');
  await page.getByLabel('Reason for the decision').fill('Reason for the submitted proposal.');
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await submitted.promise;
  return {
    page,
    async refresh(reply) {
      listReply = reply;
      const requested = page.waitForRequest(req => new URL(req.url()).pathname.endsWith('/cases'));
      await page.locator('#refresh').click();
      await requested;
    },
    async finishDecision(record) {
      decisionReply.resolve(record);
      await page.locator('#decision-form [aria-busy="true"]').waitFor({ state: 'detached' });
    }
  };
}

try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const demo = await context.newPage();
  const demoRequests = [];
  const errors = [];
  demo.on('request', req => { if (/^https?:/.test(req.url())) demoRequests.push(req.url()); });
  demo.on('pageerror', error => errors.push(error.message));
  const file = pathToFileURL(path.join(root, 'dashboard', 'companion', 'index.html'));
  await demo.goto(`${file.href}?lang=fr`);
  await demo.getByText(/Simulation locale/).waitFor();
  await checkFonts(demo);
  await checkNarrow(demo);
  const firstCase = demo.locator('#cases button').first();
  await firstCase.waitFor();
  assert.equal(await demo.locator('#case-detail').isVisible(), false);
  assert.ok((await firstCase.boundingBox()).height >= 44);
  await firstCase.press('Enter');
  assert.equal(await demo.locator('#case-title').evaluate(node => node === document.activeElement), true);
  assert.equal(await demo.locator('.inbox').isVisible(), false);
  await demo.getByRole('button', { name: 'Retour aux dossiers' }).press('Enter');
  assert.equal(await firstCase.evaluate(node => node === document.activeElement), true);
  await firstCase.press('Enter');
  await demo.setViewportSize({ width: 320, height: 700 });
  await checkNarrow(demo);
  const mobileBack = demo.getByRole('button', { name: 'Retour aux dossiers' });
  assert.ok((await mobileBack.boundingBox()).height >= 44);
  await demo.getByLabel('Motif de la décision').fill('   ');
  await demo.getByRole('button', { name: 'Approuver', exact: true }).click();
  await demo.locator('#decision-notice').getByText('Saisissez le motif de votre décision.').waitFor();
  await demo.getByLabel('Motif de la décision').fill('Éléments CRM et ERP concordants.');
  await demo.getByRole('button', { name: 'Approuver', exact: true }).click();
  await demo.getByText('ERP-DRAFT-104').waitFor();
  assert.equal(await demo.locator('#decision-notice').evaluate(node => node === document.activeElement), true);
  await demo.getByLabel('Commentaire (facultatif)').fill('Rapprochement utile.');
  await demo.getByRole('button', { name: 'Utile', exact: true }).click();
  await demo.getByText('Avis enregistré.').waitFor();
  await demo.getByRole('button', { name: 'Afficher l’historique' }).click();
  await demo.locator('#history-items').getByText('Éléments CRM et ERP concordants.').waitFor();
  assert.match(await demo.locator('#history-feedback').innerText(), /Votre avis Utile · Rapprochement utile/);
  await demo.getByRole('button', { name: 'Conversation avec un agent' }).click();
  await demo.getByLabel('Agent', { exact: true }).selectOption('finance');
  assert.match(await demo.locator('#chat-context').innerText(), /DEMO-104 · Révision 1/);
  await checkNarrow(demo);
  assert.match(await demo.locator('#chat-privacy').innerText(), /partagées/);
  await demo.getByLabel('Votre message').fill('Quel est le montant ?');
  await demo.getByRole('button', { name: 'Envoyer' }).click();
  await demo.getByText('Finance · Simulation').waitFor();
  await demo.getByLabel('Votre message').fill('Cette décision stratégique est non documentée. <b>Texte brut</b>');
  await demo.getByRole('button', { name: 'Envoyer' }).click();
  await demo.getByRole('button', { name: 'Ouvrir la revue humaine' }).click();
  await demo.getByRole('heading', { name: 'Revue demandée dans la conversation' }).waitFor();
  assert.equal(await demo.locator('#messages').textContent(), '');
  assert.equal(await demo.locator('#case-title').evaluate(node => node === document.activeElement), true);
  assert.match(await demo.locator('#evidence-items').innerText(), /<b>Texte brut<\/b>/);
  assert.equal(await demo.locator('#evidence-items b').count(), 0);
  await demo.locator('#observatory-tab').press('Enter');
  await demo.locator('#obs-case').waitFor();
  await checkNarrow(demo);
  assert.ok(await demo.locator('#observatory-tab span').evaluate(node => node.getClientRects().length === 1 &&
    node.clientHeight < 24));
  const closed = demo.locator('.obs-levels [data-outcome="blocked"]');
  assert.equal(await closed.count(), 3);
  const rewind = demo.getByRole('button', { name: 'Rejouer avant ma décision' });
  await rewind.press('Enter');
  assert.equal(await demo.locator('.obs-levels [data-outcome="service_eligible"]').count(), 1);
  assert.equal(await demo.locator('#obs-variant').inputValue(), 'current');
  await demo.selectOption('#obs-variant', 'missing_evidence');
  assert.equal(await closed.count(), 3);
  await demo.selectOption('#obs-variant', 'current');
  await checkNarrow(demo);
  await demo.getByRole('button', { name: 'Revenir à la décision enregistrée' }).press('Enter');
  assert.equal(await closed.count(), 3);
  await rewind.click();
  await demo.locator('[data-panel="proof"]').click();
  const receiptHash = await demo.evaluate(() => window.FactoryDemoProofs['DEMO-104'].receipt_hash);
  assert.ok((await demo.locator('#observatory-view').textContent()).includes(receiptHash));
  assert.doesNotMatch(await demo.locator('#observatory-view').textContent(), /concordants|Rapprochement utile|Texte brut/);
  await demo.locator('#queue-tab').click();
  assert.equal(await demo.locator('#observatory-view').textContent(), '');
  await demo.goto(`${file.href}?lang=en&view=observatory&demo_case=DEMO-104&demo_revision=1`);
  assert.equal(await demo.locator('#case-detail').isVisible(), true);
  assert.equal(await demo.locator('#observatory-view').isVisible(), false);
  const projected = await demo.evaluate(() => {
    const fixtures = window.createCompanionDemo();
    const outcomes = [];
    for (const [i, decision] of ['request_changes', 'reject', 'approve'].entries()) {
      const item = fixtures.cases('en').cases[i];
      fixtures.decide(item.id, { ...item, decision, rationale: 'local-only' }, 'en');
      const data = window.FactoryObservatoryModel.validate(fixtures.observatory());
      const row = data.cases.find(entry => entry.case_id === item.id);
      outcomes.push([row.status, row.replay.variants[0].levels[0].reason]);
    }
    fixtures.chat({ message: 'strategic local-only' }, 'en');
    const snapshot = window.FactoryObservatoryModel.validate(fixtures.observatory());
    return { outcomes, snapshot };
  });
  assert.deepEqual(projected.outcomes, [['changes_requested', 'case_closed'], ['rejected', 'case_closed'], ['decided', 'case_closed']]);
  assert.doesNotMatch(JSON.stringify(projected.snapshot), /local-only/);
  assert.equal(projected.snapshot.cases.find(row => row.case_id === 'DEMO-103').usage.total_tokens, null);
  assert.equal(projected.snapshot.cases.find(row => row.case_id === 'DEMO-107').replay, null);
  assert.deepEqual(demoRequests, []);
  assert.deepEqual(errors, []);

  for (const selection of ['demo_case=DEMO-105&demo_revision=1', 'demo_case=DEMO-104&demo_revision=2',
    'demo_case=DEMO-104', 'demo_case=DEMO-104&demo_revision=1&demo_revision=2']) {
    await demo.goto(`${file.href}?lang=en&${selection}`);
    await demo.locator('#cases button').first().waitFor();
    assert.equal(await demo.locator('#case-detail').isVisible(), false);
    assert.equal(await demo.locator('#cases button[aria-current]').count(), 0);
  }

  const workshop = await context.newPage();
  await workshop.setViewportSize({ width: 320, height: 700 });
  const external = [];
  workshop.on('request', req => { if (!req.url().startsWith('https://factory.test/')) external.push(req.url()); });
  await serve(workshop, route => { throw new Error(`Unexpected API request in static mode: ${route.request().url()}`); }, true);
  await workshop.goto('https://factory.test/project/exercise/index.html?lang=fr&token=fixture-only#private');
  const qrButton = workshop.getByRole('button', { name: 'Code QR' });
  await qrButton.click();
  const qrDialog = workshop.getByRole('dialog', { name: 'Ouvrir sur votre téléphone' });
  await qrDialog.locator('canvas').waitFor({ state: 'visible' });
  await checkFonts(workshop);
  assert.equal(await qrDialog.evaluate(node => node.scrollWidth <= node.clientWidth), true);
  await workshop.keyboard.press('Escape');
  await qrDialog.waitFor({ state: 'detached' });
  assert.equal(await qrButton.evaluate(node => node === document.activeElement), true);
  await qrButton.press('Enter');
  await qrDialog.locator('canvas').waitFor({ state: 'visible' });
  const qrLink = qrDialog.getByRole('link');
  assert.equal(await qrLink.getAttribute('href'), 'https://factory.test/project/companion/index.html?lang=fr');
  assert.equal(await qrLink.getAttribute('referrerpolicy'), 'no-referrer');
  const matrixMatches = await qrDialog.locator('canvas').evaluate((canvas, target) => {
    const qr = window.qrcode(0, 'M');
    qr.addData(target);
    qr.make();
    const ctx = canvas.getContext('2d');
    for (let r = 0; r < qr.getModuleCount(); r++) {
      for (let c = 0; c < qr.getModuleCount(); c++) {
        if ((ctx.getImageData(22 + c * 5, 22 + r * 5, 1, 1).data[0] === 0) !== qr.isDark(r, c)) return false;
      }
    }
    return canvas.width === qr.getModuleCount() * 5 + 40;
  }, 'https://factory.test/project/companion/index.html?lang=fr');
  assert.equal(matrixMatches, true);
  await qrLink.click();
  await workshop.getByText(/Simulation locale/).waitFor();
  await checkFonts(workshop);
  assert.deepEqual(external, []);

  const protectedPage = await context.newPage();
  await protectedPage.setViewportSize({ width: 1440, height: 900 });
  const payloads = [];
  let allowRead = false;
  let cases = [caseFixture];
  let pendingFeedback;
  let releaseFeedback;
  await serve(protectedPage, async (route, url) => {
    const req = route.request();
    if (url.pathname.endsWith('/cases')) {
      return allowRead ? route.fulfill({ json: { mode: 'protected_demo', cases, capabilities: { can_decide: true } } }) :
        route.fulfill({ status: 403, json: { detail: 'blocked' } });
    }
    if (url.pathname.endsWith('/history')) return route.fulfill({ json: {
      case_id: caseFixture.id,
      decisions: [{ decision: 'approve', revision: 5, created_at: '2026-11-05T10:00:00Z', rationale: '<b>Recorded reason</b>' }],
      feedback_counts: { helpful: 1 }, my_feedback: { rating: 'helpful', comment: '' }
    } });
    payloads.push(req.postDataJSON());
    if (url.pathname.endsWith('/decisions')) {
      cases = [{ ...cases[0], status: 'executed', receipt: { id: 'ERP-DRAFT-42' } }];
      return route.fulfill({ json: cases[0] });
    }
    if (url.pathname.endsWith('/feedback')) {
      if (!pendingFeedback) return route.fulfill({ json: { recorded: true } });
      await pendingFeedback;
      return route.fulfill({ status: 500, json: { detail: 'fixture failure' } });
    }
    if (url.pathname.endsWith('/chat')) return route.fulfill({ json: {
      answer: '<b>Advice</b>', source: 'local', escalated: false, case_id: caseFixture.id
    } });
    return route.fulfill({ status: 404 });
  });
  await protectedPage.goto('https://factory.test/project/companion/index.html?lang=en&demo_case=DEMO-104&demo_revision=1');
  await protectedPage.getByText('Workspace unavailable').first().waitFor();
  await protectedPage.getByText(/Sign in with an authorized identity/).waitFor();
  assert.equal(await protectedPage.getByRole('button', { name: 'Agent conversation' }).isEnabled(), false);
  assert.equal(await protectedPage.getByText(/Local simulation/).count(), 0);
  allowRead = true;
  await protectedPage.getByRole('button', { name: 'Refresh' }).click();
  await protectedPage.getByText(/Authenticated workspace/).waitFor();
  await protectedPage.getByRole('heading', { name: caseFixture.title }).waitFor();
  assert.equal(await protectedPage.locator('.inbox').isVisible(), true);
  assert.equal(await protectedPage.locator('#back-to-cases').isVisible(), false);
  await checkFonts(protectedPage);
  assert.equal(await protectedPage.locator('#case-title img').count(), 0);
  await protectedPage.getByLabel('Reason for the decision').fill('Draft reason for an earlier revision.');
  cases = [{ ...caseFixture, revision: 5, proposal_hash: 'a'.repeat(64), approval_expired: true }];
  await protectedPage.setViewportSize({ width: 390, height: 844 });
  await protectedPage.locator('#back-to-cases').waitFor();
  await protectedPage.getByLabel('Language').selectOption('fr');
  await protectedPage.getByText(/Cette proposition a expiré/).waitFor();
  await protectedPage.locator('#case-notice').getByText(/Examinez la nouvelle révision avant de décider/).waitFor();
  assert.equal(await protectedPage.getByLabel('Motif de la décision').inputValue(), '');
  assert.equal(await protectedPage.getByRole('button', { name: 'Approuver', exact: true }).isEnabled(), false);
  cases = [{ ...caseFixture, revision: 5, proposal_hash: 'a'.repeat(64) }];
  await protectedPage.getByLabel('Langue').selectOption('en');
  await protectedPage.locator('#case-revision').getByText(/Revision 5/).waitFor();
  await protectedPage.waitForFunction(() => !document.querySelector('#decision-form [value="approve"]').disabled);
  await protectedPage.getByLabel('Reason for the decision').fill('Confirmed the exact proposal.');
  await protectedPage.getByRole('button', { name: 'Approve', exact: true }).click();
  await protectedPage.getByText('ERP-DRAFT-42').waitFor();
  assert.deepEqual(payloads[0], { decision: 'approve', revision: 5, proposal_hash: 'a'.repeat(64), rationale: 'Confirmed the exact proposal.' });
  await protectedPage.getByRole('button', { name: 'Helpful', exact: true }).click();
  await protectedPage.getByText('Feedback recorded.').waitFor();
  assert.deepEqual(payloads[1], { rating: 'helpful', comment: '' });
  await protectedPage.getByRole('button', { name: 'Show history' }).click();
  await protectedPage.locator('#history-items').getByText('<b>Recorded reason</b>').waitFor();
  assert.equal(await protectedPage.locator('#history-items b').count(), 0);
  await protectedPage.getByRole('button', { name: 'Agent conversation' }).click();
  await protectedPage.getByLabel('Your message').fill('What changed?');
  await protectedPage.getByRole('button', { name: 'Send' }).click();
  await protectedPage.getByText('Operations · Local model').waitFor();
  assert.equal(await protectedPage.locator('#messages b').count(), 0);
  assert.deepEqual(payloads[2], { agent: 'operations', message: 'What changed?', case_id: 'WK-42' });
  await protectedPage.getByRole('button', { name: 'Decision inbox' }).click();
  pendingFeedback = new Promise(resolve => { releaseFeedback = resolve; });
  const feedbackSent = protectedPage.waitForRequest(req => req.url().endsWith('/feedback'));
  await protectedPage.getByRole('button', { name: 'Helpful', exact: true }).click();
  await feedbackSent;
  await protectedPage.getByRole('button', { name: 'Back to cases' }).click();
  releaseFeedback();
  await protectedPage.locator('#workspace-notice').getByText(/WK-42 · The workspace could not complete this request/).waitFor();
  await checkNarrow(protectedPage);

  const portfolio = await context.newPage();
  await portfolio.setViewportSize({ width: 1440, height: 900 });
  let portfolioCase = { ...caseFixture, title: 'Portfolio review', kind: 'strategic', action: null, revision: 1 };
  let portfolioDecision = null;
  await serve(portfolio, async (route, url) => {
    if (url.pathname.endsWith('/cases')) return route.fulfill({ json: {
      mode: 'portfolio', cases: [portfolioCase], capabilities: { can_decide: true, chat_source: 'disabled' }
    } });
    if (url.pathname.endsWith('/decisions')) {
      portfolioDecision = route.request().postDataJSON();
      portfolioCase = { ...portfolioCase, status: 'decided', decision: 'approve', can_decide: false };
      return route.fulfill({ json: portfolioCase });
    }
    return route.fulfill({ status: 404 });
  });
  await portfolio.goto('https://factory.test/project/companion/index.html?lang=en');
  await portfolio.getByText('Protected portfolio reviews').waitFor();
  assert.equal(await portfolio.locator('#chat-tab').isVisible(), false);
  assert.equal(await portfolio.locator('#feedback-form').isVisible(), false);
  await portfolio.getByLabel('Reason for the decision').fill('Portfolio review approved.');
  await portfolio.getByRole('button', { name: 'Approve', exact: true }).click();
  await portfolio.locator('#case-status').getByText('Decided').waitFor();
  assert.deepEqual(portfolioDecision, { decision: 'approve', revision: 1, proposal_hash: 'f'.repeat(64),
    rationale: 'Portfolio review approved.' });
  assert.equal(await portfolio.locator('#receipt').isVisible(), false);
  await portfolio.close();

  await checkCaseIsolation(context);

  const observer = await context.newPage();
  await observer.setViewportSize({ width: 1280, height: 900 });
  const fixture = await demo.evaluate(() => window.createCompanionDemo().observatory().cases.find(row => row.case_id === 'DEMO-104'));
  const record = { ...fixture, case_id: 'a'.repeat(32), usage: null };
  const snapshot = { mode: 'protected_demo', schema_version: 1, cases: [record], activity: null, truncated: false };
  const reads = [];
  const delayedChat = Promise.withResolvers();
  let observation = { json: snapshot };
  await serve(observer, async (route, url) => {
    if (url.pathname.endsWith('/cases')) return route.fulfill(caseList([{ ...caseFixture, id: record.case_id }]));
    if (url.pathname.endsWith('/chat')) return route.fulfill(await delayedChat.promise);
    reads.push([route.request().method(), url.pathname + url.search]);
    return route.fulfill(await observation);
  });
  await observer.goto('https://factory.test/project/companion/index.html?lang=en&view=observatory');
  const row = observer.locator(`#observatory-view [data-case-id="${record.case_id}"]`);
  await row.waitFor();
  assert.deepEqual(reads, [['GET', '/api/v1/workbench/observatory']]);
  const delayedReport = Promise.withResolvers();
  observation = delayedReport.promise;
  const firstRead = observer.waitForRequest(req => req.url().endsWith('/observatory'));
  await observer.locator('#obs-refresh').click();
  await firstRead;
  assert.equal(await observer.locator('#obs-json').count(), 0);
  observation = { json: { ...snapshot, cases: [] } };
  await observer.locator('#language').selectOption('fr');
  await observer.locator('#obs-refresh').waitFor({ state: 'attached' });
  const stale = observer.waitForResponse(res => res.url().endsWith('/observatory'));
  delayedReport.resolve({ json: snapshot });
  await (await stale).finished();
  await observer.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await row.count(), 0);
  assert.equal(await observer.locator('#page-title').textContent(), 'Observatoire des décisions');
  observation = { json: { ...snapshot, mode: 'demo' } };
  await observer.locator('#obs-refresh').click();
  await observer.locator('#observatory-view').getByText(/La demande n’a pas abouti/).waitFor();
  assert.equal(await observer.locator('#obs-json').count(), 0);
  observation = { json: snapshot };
  await observer.locator('#observatory-view').getByRole('button', { name: 'Actualiser' }).click();
  await row.waitFor();
  await observer.locator('#chat-tab').click();
  await observer.locator('#message').fill('Private question');
  const chatRead = observer.waitForRequest(req => new URL(req.url()).pathname.endsWith('/chat'));
  await observer.locator('#chat-form button').click();
  await chatRead;
  await observer.locator('#observatory-tab').click();
  await row.waitFor();
  observation = { status: 403, json: { detail: 'forbidden' } };
  await observer.locator('#obs-refresh').click();
  await observer.locator('#connection').getByText('Espace de travail indisponible').waitFor();
  delayedChat.resolve({ json: { answer: 'Private response', escalated: false, source: 'local' } });
  await observer.locator('#chat-form [aria-busy="true"]').waitFor({ state: 'detached' });
  assert.equal(await observer.locator('#messages').textContent(), '');
  assert.equal(await observer.locator('#message').inputValue(), '');
  assert.equal(await observer.locator('#observatory-view').textContent(), '');
  assert.equal(await observer.locator('#case-title').textContent(), '');
  assert.equal(await observer.locator('#cases button').count(), 0);
  assert.ok(await observer.locator('#observatory-tab').isDisabled());
  assert.equal(await observer.getByText(/Simulation locale/).count(), 0);
  assert.ok(reads.every(([method, path]) => method === 'GET' && path === '/api/v1/workbench/observatory'));
  await observer.close();

  const applying = { ...caseFixture, status: 'applying', decision_rationale: 'Reason for the submitted proposal.' };
  const executed = { ...caseFixture, status: 'executed', receipt: { id: 'ERP-DRAFT-RACE' }, can_decide: false };
  const held = { ...applying, reconciliation_required: true, can_decide: false };

  const revised = await decisionRace(context);
  const newer = { ...caseFixture, title: 'New CRM proposal', revision: 5, proposal_hash: 'a'.repeat(64) };
  await revised.refresh(caseList([newer]));
  await revised.page.getByRole('heading', { name: newer.title }).waitFor();
  await revised.page.getByLabel('Reason for the decision').fill('Draft for the new proposal.');
  await revised.finishDecision(applying);
  assert.equal(await revised.page.locator('#case-title').textContent(), newer.title);
  assert.equal(await revised.page.getByLabel('Reason for the decision').inputValue(), 'Draft for the new proposal.');
  await revised.page.locator('#case-notice').getByText(/Review the new revision before deciding/).waitFor();
  await revised.page.close();

  const heldFirst = await decisionRace(context);
  await heldFirst.refresh(caseList([held]));
  await heldFirst.page.locator('#case-status').getByText('ERP reconciliation required').waitFor();
  await heldFirst.finishDecision({ ...applying, reconciliation_required: false });
  assert.equal(await heldFirst.page.locator('#case-status').textContent(), 'ERP reconciliation required');
  assert.equal(await heldFirst.page.locator('#decision-form').isVisible(), false);
  await heldFirst.refresh(caseList([newer]));
  await heldFirst.page.getByRole('heading', { name: newer.title }).waitFor();
  assert.equal(await heldFirst.page.locator('#decision-form').isVisible(), true);
  await heldFirst.page.close();

  for (const [snapshot, status] of [[caseFixture, 'Executed'], [held, 'ERP reconciliation required']]) {
    const decisionFirst = await decisionRace(context);
    const delayed = Promise.withResolvers();
    await decisionFirst.refresh(delayed.promise);
    await decisionFirst.finishDecision(executed);
    assert.equal(await decisionFirst.page.locator('#refresh').getAttribute('aria-disabled'), 'true');
    delayed.resolve(caseList([snapshot]));
    await decisionFirst.page.locator('#refresh[aria-disabled="false"]').waitFor();
    const expectedState = snapshot === held ? 'reconciliationRequired' : 'executed';
    for (const selector of ['#case-status', '#cases .case-list-status']) {
      const badge = decisionFirst.page.locator(selector);
      assert.equal(await badge.textContent(), status);
      assert.equal(await badge.getAttribute('data-status'), expectedState);
    }
    assert.equal(await decisionFirst.page.locator('#queue-count').textContent(), snapshot === held ? '1' : '0');
    assert.equal(await decisionFirst.page.locator('#receipt-id').textContent(), executed.receipt.id);
    assert.equal(await decisionFirst.page.locator('#decision-form').isVisible(), false);
    await decisionFirst.page.close();
  }

  const denied = await decisionRace(context);
  const delayedDenial = Promise.withResolvers();
  await denied.refresh(delayedDenial.promise);
  await denied.finishDecision(executed);
  delayedDenial.resolve({ status: 403, json: { detail: 'blocked' } });
  await denied.page.locator('#connection').getByText('Workspace unavailable').waitFor();
  assert.equal(await denied.page.locator('#case-detail').isVisible(), false);
  assert.equal(await denied.page.locator('#cases button').count(), 0);
  await denied.page.close();

  for (const missing of [caseList([]), { status: 403, json: { detail: 'blocked' } }]) {
    const reopened = await decisionRace(context);
    await reopened.refresh(missing);
    await reopened.page.locator('#case-detail').waitFor({ state: 'hidden' });
    await reopened.refresh(caseList([caseFixture]));
    await reopened.page.getByRole('heading', { name: caseFixture.title }).waitFor();
    await reopened.finishDecision(executed);
    assert.equal(await reopened.page.locator('#case-status').textContent(), 'Review required');
    assert.equal(await reopened.page.locator('#receipt').isVisible(), false);
    await reopened.page.close();
  }

  console.log('Companion passed desktop and mobile navigation, local fonts, QR, escalation, exact-revision decisions, delayed responses, feedback and protected mode.');
} finally {
  await browser.close();
}
