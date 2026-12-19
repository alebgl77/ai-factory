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
  for (const [choices, score, gap] of [
    [[0, 1, 0], 0, 0], [[1, 1, 1], 2, 1], [[1, 0, 0], 2, 2], [[1, 0, 1], 3, null],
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
      if (answers.length === 2) {
        const observed = await round.locator('.retry-result').textContent();
        assert.match(observed, index ? /2 ×/ : /1 ×/);
      }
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
    const outcome = await page.locator('#summary dd').allTextContents();
    const amount = lang === 'en' ? '€1,299' : '1299€';
    assert.deepEqual(outcome.map(value => value.replace(/\s/g, '')),
      [(choices[1] ? '2×' : '1×') + amount, '1×' + amount]);
    assert.match(await page.locator('#summary h2').textContent(),
      choices[1] ? /duplicate|doublon/ : /one draft|un seul brouillon/);
    const replay = await page.locator('#summary .next').getAttribute('href');
    const trace = choices[1] ? 'fresh_key_control' : 'same_key_control';
    assert.equal(replay, '../index.html?lang=' + lang + '&replay=erp&trace=' + trace);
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
  // The answers can still be scored when a recorded run is missing or contradicts the verdict.
  const data = await page.evaluate(() => window.FactoryERPReplay);
  const { workbench, same_key_control: same, fresh_key_control: fresh } = data.traces;
  for (const [retry, changes] of [
    [0, { workbench: { ...workbench, ...fresh, receipt_stable: true, approved_revisions: [1, 2] } }],
    [0, { workbench: { ...workbench, approved_revisions: [1] } }],
    [0, { workbench: { ...workbench, timeout_error: 'unknown' } }],
    [0, { same_key_control: fresh }],
    [1, { fresh_key_control: same }],
    [0, undefined],
  ]) {
    const recorded = changes && { ...data, traces: { ...data.traces, ...changes } };
    await page.evaluate(value => { window.FactoryERPReplay = value; }, recorded);
    for (const index of [1, retry, 1]) {
      await round.locator('.answer').nth(index).press('Enter');
      await round.locator('.next').press('Enter');
    }
    assert.match(await page.locator('#summary h2').textContent(), /unavailable|indisponible/);
    assert.deepEqual(await page.locator('#summary dd').allTextContents(), ['—', '—']);
    assert.equal(await page.locator('#score').textContent(), retry ? '2' : '3');
    await page.locator('#restart').press('Enter');
  }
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
