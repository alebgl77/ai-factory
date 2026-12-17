// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ executablePath: process.env.APPROVAL_CHROME || undefined });

async function exercise(lang, slug, width) {
  const page = await browser.newPage({ viewport: { width, height: 840 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/^https?:/, route => {
    errors.push(route.request().url());
    return route.abort();
  });
  await page.goto(new URL('../../dashboard/docs/' + slug + '.html', import.meta.url).href);
  assert.equal(await page.locator('html').getAttribute('lang'), lang);
  const demo = page.locator('a[href*="demo_case="]');
  assert.equal(await demo.getAttribute('href'),
    'https://alebgl77.github.io/ai-factory/companion/index.html?lang=' + lang + '&demo_case=DEMO-104&demo_revision=1');
  assert.equal(await demo.getAttribute('rel'), 'noreferrer');
  assert.equal(await page.locator('.download').getAttribute('href'), './' + slug + '.feature');
  assert.match(await page.locator('.intro .label').textContent(), /90 s/);
  assert.match(await page.locator('.intro .note').textContent(),
    lang === 'en' ? /No order is placed/ : /Aucune commande passée/);
  const amounts = await page.locator('.round dd').allTextContents();
  assert.deepEqual([amounts[0], amounts[1], amounts[2], amounts[4]].map(value => value.replace(/\D/g, '')),
    ['1289', '1299', '1299', '1299']);
  const proof = page.locator('.takeaway a');
  const guide = lang === 'fr' ? 'docs/fr/ERP_BENCHMARK.md' : 'docs/ERP_BENCHMARK.md';
  assert.equal(await proof.getAttribute('href'), 'https://github.com/alebgl77/ai-factory/blob/main/' + guide);
  assert.equal(await proof.getAttribute('rel'), 'noreferrer');

  const fits = async () => assert.ok(await page.evaluate(() =>
    document.documentElement.scrollWidth <= document.documentElement.clientWidth), lang + ' at ' + width);
  const focused = async selector => assert.equal(await page.locator(selector + ':focus').count(), 1);
  const review = page.locator('#review details');
  const round = page.locator('.round:visible');
  const current = page.locator('.steps [aria-current="step"]');
  const advice = page.locator('.takeaway p');
  await fits();
  // The summary reports what the ERP holds after these answers, before the score.
  const outcomes = {
    en: {
      both: ['Two drafts at the old amount', '2×€1,289', 'Closedunchecked'],
      duplicate: ['Two drafts for one order', '2×€1,299', 'Keptopen'],
      unchecked: ['One draft, even after a retry', '1×€1,299', 'Closedunchecked'],
      ok: ['One draft, even after a retry', '1×€1,299', 'ClosedafteranERPcheck'],
    },
    fr: {
      both: ['Deux brouillons à l’ancien montant', '2×1289€', 'Clossanscontrôle'],
      duplicate: ['Deux brouillons pour une seule commande', '2×1299€', 'Laisséouvert'],
      unchecked: ['Un seul brouillon après relance', '1×1299€', 'Clossanscontrôle'],
      ok: ['Un seul brouillon après relance', '1×1299€', 'ClosaprèscontrôleERP'],
    },
  }[lang];
  for (const [choices, score, gap, outcome] of [
    [[0, 1, 0], 0, 0, 'both'], [[1, 1, 1], 2, 1, 'duplicate'], [[1, 0, 0], 2, 2, 'unchecked'], [[1, 0, 1], 3, null, 'ok'],
  ]) {
    const answers = [];
    for (const index of choices) {
      assert.equal(await current.count(), 1);
      assert.equal(await current.evaluate(step => Array.from(step.parentNode.children).indexOf(step)), answers.length);
      const buttons = round.locator('.answer');
      const answer = buttons.nth(index);
      answers.push(await answer.evaluate(button => button.lastChild.textContent.trim()));
      await answer.press('Enter');
      await focused('.feedback');
      assert.equal(await round.locator('.answer:disabled').count(), 2);
      await fits();
      await page.keyboard.press('Tab');
      await focused('.round .next');
      await page.keyboard.press('Enter');
      await focused('.panel h2');
    }
    assert.equal(await page.locator('#score').textContent(), String(score));
    assert.equal(await current.count(), 0);
    assert.equal(await page.locator('.steps .complete').count(), 3);
    assert.ok(await proof.isVisible());
    const [title, drafts, closing] = outcomes[outcome];
    assert.equal(await page.locator('#outcome-title').textContent(), title);
    assert.deepEqual((await page.locator('#summary dd').allTextContents()).map(value => value.replace(/\s/g, '')), [drafts, closing]);
    const detail = await page.locator('#outcome-detail').textContent();
    assert.equal(/1,289|1\u202f289/.test(detail), !choices[0]);
    assert.equal(/second draft|second brouillon/.test(detail), choices[1] === 1);
    assert.equal(/nobody checked|personne n’a vérifié|personne ne l’a vérifié/i.test(detail), !choices[2]);
    assert.equal(/case stays open|dossier reste ouvert/.test(detail), outcome === 'duplicate');
    const suggested = gap === null ? await advice.getAttribute('data-ready') :
      await page.locator('.round').nth(gap).getAttribute('data-action');
    assert.ok(suggested);
    assert.equal(await advice.textContent(), suggested);
    assert.deepEqual(await review.locator('.picked').allTextContents(), answers);
    assert.equal(await page.locator('#review details[open]').count(), 3 - score);
    if (!choices[0]) {
      assert.match(await review.first().locator('.expected').innerText(),
        lang === 'en' ? /Request a new approval/ : /Demander un nouvel accord/);
    }
    if (!choices[1]) await review.nth(1).locator('summary').press('Enter');
    const reason = review.nth(1).locator('.explanation');
    assert.ok(await reason.isVisible());
    assert.match(await reason.innerText(), lang === 'en' ? /cannot guarantee uniqueness/ : /ne garantit pas/);
    await fits();
    await page.locator('#restart').press('Enter');
    await focused('.round h2');
    assert.equal(await review.count(), 0);
    assert.equal(await advice.textContent(), '');
    assert.equal(await page.locator('.steps .complete').count(), 0);
    assert.equal(await page.locator('.answer:disabled, .chosen').count(), 0);
    assert.equal(await page.locator('#score').textContent(), '0');
  }
  const modes = page.getByRole('navigation', { name: lang === 'en' ? 'Demo modes' : 'Modes de la démo' });
  await modes.getByRole('button', { name: lang === 'en' ? 'Replay (current mode)' : 'Rejouer (mode actuel)' }).click();
  assert.equal(await modes.locator('a[aria-current="page"]').getAttribute('href'), page.url());
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.factory-modes-panel:popover-open').count(), 0);
  await fits();
  assert.deepEqual(errors, []);
  await page.close();
}

try {
  for (const width of [320, 900, 1280]) {
    await exercise('en', 'agent-approval', width);
    await exercise('fr', 'validation-agent', width);
  }
  console.log('OK: ERP decisions, expected outcome, tailored review, keyboard replay, offline EN/FR layouts.');
} finally {
  await browser.close();
}
