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

  const fits = async () => assert.ok(await page.evaluate(() =>
    document.documentElement.scrollWidth <= document.documentElement.clientWidth), lang + ' at ' + width);
  const focused = async selector => assert.equal(await page.locator(selector + ':focus').count(), 1);
  const review = page.locator('#review details');
  const round = page.locator('.round:visible');
  await fits();
  for (const [choices, score] of [[[0, 0, 1], 2], [[0, 1, 0], 0], [[1, 0, 1], 3]]) {
    const answers = [];
    for (const index of choices) {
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
    assert.equal(await page.locator('.answer:disabled, .chosen').count(), 0);
    assert.equal(await page.locator('#score').textContent(), '0');
  }
  assert.deepEqual(errors, []);
  await page.close();
}

try {
  for (const width of [320, 1280]) {
    await exercise('en', 'agent-approval', width);
    await exercise('fr', 'validation-agent', width);
  }
  console.log('OK: ERP approval review, keyboard replay, isolated demo links and EN/FR layouts.');
} finally {
  await browser.close();
}
