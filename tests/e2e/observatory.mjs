// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ executablePath: process.env.APPROVAL_CHROME || undefined });
const url = new URL('../../dashboard/companion/index.html', import.meta.url);

async function exportFile(page, format) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#obs-' + format).click()]);
  assert.equal(file.suggestedFilename(), 'ai-factory-decisions.' + format);
  return readFile(await file.path(), 'utf8');
}

async function exercise(lang, width) {
  const mobile = width <= 860;
  const page = await browser.newPage({ viewport: { width, height: 850 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  await page.addInitScript(() => {
    window.policyViolations = [];
    document.addEventListener('securitypolicyviolation', event => window.policyViolations.push(event.effectiveDirective));
  });
  page.on('pageerror', err => errors.push(err.message));
  await page.route(/^https?:/, route => {
    errors.push(route.request().url());
    return route.abort();
  });
  const fits = async () => assert.equal(await page.evaluate(() =>
    document.documentElement.scrollWidth <= innerWidth && ![...document.querySelectorAll('.obs article, .obs-metrics, .obs-levels li')]
      .some(el => el.scrollWidth > el.clientWidth)), true, lang + ' ' + width);
  const choose = id => mobile ? page.selectOption('#obs-picker', id) : page.locator('.obs-list [data-case-id="' + id + '"]').click();
  const outcomes = () => page.locator('.obs-levels li').evaluateAll(nodes => nodes.map(n => n.dataset.outcome));
  const price = () => page.locator('.obs-metrics strong').last().textContent();
  const panel = section => page.locator('[data-panel="' + section + '"]').click();

  await page.goto(url.href + '?lang=' + lang + '&view=observatory');
  await page.locator('#obs-variant').waitFor();
  const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  assert.match(policy, /(?:^|;\s*)script-src 'self'(?:;|$)/);
  assert.equal(await page.locator('#observatory-tab').getAttribute('aria-pressed'), 'true');
  assert.match(await page.locator('#page-title').textContent(), lang === 'fr' ? /Observatoire/ : /Decision observatory/);
  assert.deepEqual(await outcomes(), ['suggestion', 'human_required', 'service_eligible']);
  await page.evaluate(() => document.fonts.ready);
  await fits();
  const hashes = new Set([await page.locator('.obs-fingerprint code').textContent()]);
  for (const id of ['missing_evidence', 'expired']) {
    await page.selectOption('#obs-variant', id);
    assert.deepEqual(await outcomes(), ['blocked', 'blocked', 'blocked']);
    hashes.add(await page.locator('.obs-fingerprint code').textContent());
    await fits();
  }
  assert.equal(hashes.size, 3);

  await choose('DEMO-105');
  assert.deepEqual(await outcomes(), ['suggestion', 'human_required', 'human_required']);
  await choose('DEMO-103');
  assert.deepEqual(await outcomes(), ['blocked', 'blocked', 'blocked']);
  assert.ok(await page.locator('.obs-report .obs-warning').isVisible());
  const holdReason = () => page.locator('.obs-levels + [role="status"]').textContent();
  assert.doesNotMatch(await holdReason(), /already decided|déjà tranché/);
  await choose('DEMO-102');
  assert.deepEqual(await outcomes(), ['blocked', 'blocked', 'blocked']);
  assert.match(await holdReason(), lang === 'fr' ? /déjà tranché/ : /already decided/);
  await panel('history');
  assert.equal(await page.locator('.obs-history li').count(), 2);
  assert.match(await page.locator('.obs-history li').first().textContent(), lang === 'fr' ? /Approuvé/ : /Approved/);
  await panel('proof');
  assert.equal(await page.locator('.obs-proof code').count(), 6);
  await fits();

  if (mobile) await page.locator('.obs-mobile button').click();
  await page.selectOption('#obs-exception', '*');
  assert.equal(await page.locator('.obs-list button').count(), 2);
  await page.selectOption('#obs-status', 'applying');
  assert.equal(await price(), '—');
  const unknown = JSON.parse(await exportFile(page, 'json'));
  assert.equal(unknown.payload.cases.length, 1);
  assert.equal(unknown.payload.cases[0].case_id, 'DEMO-103');
  assert.equal(unknown.payload.summary.estimated_eur, null);
  await page.fill('#obs-query', 'unknown');
  assert.ok(await page.locator('#obs-json').isDisabled());
  assert.ok(await page.locator('#obs-csv').isDisabled());
  await page.locator('.obs-link').click();
  await page.fill('#obs-query', 'demo-104');
  await page.locator('.obs-rates summary').click();
  await page.fill('#obs-input', '-1');
  await page.locator('.obs-rates button[type=submit]').click();
  assert.ok(await page.locator('.obs-rates [role=alert]').isVisible());
  await page.fill('#obs-input', '0,5');
  await page.fill('#obs-output', '3');
  await page.locator('.obs-rates button[type=submit]').press('Enter');
  await panel('compare');
  assert.equal(await page.locator('#obs-variant').inputValue(), 'expired');
  assert.deepEqual(await outcomes(), ['blocked', 'blocked', 'blocked']);
  await page.fill('#obs-query', '104');
  assert.equal(await page.locator('#obs-variant').inputValue(), 'expired');
  await page.locator('.obs-rates button[type=submit]').click();
  assert.deepEqual(await outcomes(), ['blocked', 'blocked', 'blocked']);
  await fits();

  const { sha256, payload } = JSON.parse(await exportFile(page, 'json'));
  assert.equal(sha256, createHash('sha256').update(JSON.stringify(payload)).digest('hex'));
  assert.equal(payload.cases.length, 1);
  assert.equal(payload.cases[0].status, 'waiting_review');
  assert.equal(payload.cases[0].receipt_hash, null);
  assert.equal(payload.cases[0].amount_minor, 245000);
  assert.deepEqual(payload.cost_model.rates, { input: .5, output: 3 });
  assert.equal(payload.summary.estimated_eur, (18420 * .5 + 3260 * 3) / 1e6);
  assert.deepEqual(payload.cases[0].replay.variants.map(item => item.scenario_hash), [...hashes]);
  const csv = await exportFile(page, 'csv');
  assert.equal(csv.trim().split('\n').length, 2);
  assert.match(csv, /DEMO-104/);
  assert.doesNotMatch(csv, /DEMO-103|Aster|rationale/);
  await page.locator('#obs-refresh').click();
  assert.equal(await page.locator('.obs-list button').count(), 5);
  assert.deepEqual(errors, []);
  assert.deepEqual(await page.evaluate(() => window.policyViolations), []);
  await page.close();
}

try {
  for (const [lang, width] of [['fr', 320], ['en', 390], ['fr', 900], ['en', 1280]]) {
    await exercise(lang, width);
  }
  console.log('OK: decision history, policy outcomes, read-only replay, cost coverage and filtered downloads in EN and FR.');
} finally {
  await browser.close();
}
