import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const files = new Map([
  ['/assets/demo-identity.css', 'text/css'],
  ['/companion/fonts/Geist-Variable.woff2', 'font/woff2'],
  ['/companion/fonts/GeistMono-Variable.woff2', 'font/woff2'],
  ['/flow-lab.html', 'text/html'], ['/flow-lab.css', 'text/css'],
  ['/flow-lab.js', 'application/javascript'], ['/flow-sim.js', 'application/javascript'],
]);
async function comparisonCells(page, metric) {
  const row = page.locator('#comparison tbody tr').filter({ has: page.getByText(metric, { exact: true }) });
  return (await row.locator('td').allTextContents()).map(text => text.replace(/\s/g, ''));
}

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.FLOW_LAB_CHROME || undefined });
  const origin = 'http://flow-lab.test';
  const url = origin + '/flow-lab.html';
  async function labPage(options) {
    const page = await browser.newPage(options);
    await page.route(origin + '/**', async route => {
      const pathname = new URL(route.request().url()).pathname;
      const type = files.get(pathname);
      if (!type) return route.fulfill({ status: 404 });
      const base = pathname.startsWith('/assets/') || pathname.startsWith('/companion/fonts/')
        ? '../../dashboard' : '../../dashboard/docs';
      const body = await readFile(new URL(base + pathname, import.meta.url));
      return route.fulfill({ contentType: type.startsWith('font/') ? type : type + '; charset=utf-8', body });
    });
    return page;
  }
  const page = await labPage({ viewport: { width: 1440, height: 1000 } });
  const requests = [];
  const errors = [];
  page.on('request', request => requests.push(request.url()));
  page.on('pageerror', error => errors.push(error.message));

  await page.goto(url);
  assert.equal(await page.locator('#outcome').textContent(), 'Lot livré');
  assert.equal(await page.evaluate(async () => {
    const families = await Promise.all([document.fonts.load('400 16px "Geist"'), document.fonts.load('650 14px "Geist Mono"')]);
    return families.every(faces => faces.length > 0 && faces.every(face => face.status === 'loaded'));
  }), true);
  assert.match(await page.locator('#model-split').textContent(), /100 distante/);
  await page.getByRole('button', { name: 'Simuler le lot' }).click();
  assert.equal(await page.locator('#history-list li').count(), 1);
  await page.getByRole('button', { name: 'Données sensibles C4' }).click();
  await page.getByRole('button', { name: 'Simuler le lot' }).click();
  assert.match(await page.locator('#model-split').textContent(), /100 inférence\(s\) locale\(s\) · 0 distante/);
  assert.match(await page.locator('#comparison').textContent(), /Lot courant comparé/);
  assert.deepEqual(await comparisonCells(page, 'Coût pour 1 000 demandes livrées'), ['1,038€', '0,3384€', '-0,6996€']);
  if (process.env.FLOW_LAB_SCREENSHOT_DIR) {
    await page.screenshot({ path: join(process.env.FLOW_LAB_SCREENSHOT_DIR, 'ai-factory-flow-lab-desktop.png'), fullPage: true });
  }

  await page.locator('#edge-summary').click();
  await page.getByRole('button', { name: 'Retirer liaison #3 vers #5, C3/C4' }).click();
  await page.getByRole('button', { name: 'Simuler le lot' }).click();
  assert.equal(await page.locator('#outcome').textContent(), 'Lot bloqué');
  assert.match(await page.locator('#warnings').textContent(), /avant toute tentative/);
  assert.deepEqual(await comparisonCells(page, 'Taux de livraison'), ['100%', '0%', '-100pts']);
  assert.deepEqual(await comparisonCells(page, 'Coût pour 1 000 demandes livrées'), ['1,038€', 'N/D', 'N/D']);
  assert.match(await page.locator('#comparison').textContent(), /sans livraison/);

  await page.getByRole('button', { name: 'Ajouter Modèle CPU' }).press('Enter');
  const node = page.getByRole('button', { name: 'Modèle CPU · 7', exact: true });
  assert.equal(await node.getAttribute('data-col'), '0');
  await page.getByRole('button', { name: 'Déplacer vers droite' }).press('Enter');
  assert.equal(await node.getAttribute('data-col'), '1');
  await page.locator('#edge-from').selectOption('7');
  await page.locator('#edge-to').selectOption('6');
  await page.getByRole('button', { name: 'Relier', exact: true }).press('Enter');
  assert.match(await page.locator('#edge-list').textContent(), /#7 → #6/);
  await page.getByRole('button', { name: 'Retirer le nœud' }).click();
  assert.equal(await node.count(), 0);
  assert.doesNotMatch(await page.locator('#edge-list').textContent(), /#7 → #6/);

  await page.reload();
  assert.equal(await page.locator('#history-list li').count(), 3);
  await page.locator('#history-pick').selectOption('0');
  await page.getByRole('button', { name: 'Rejouer la sélection' }).click();
  assert.equal(await page.locator('#outcome').textContent(), 'Lot bloqué');
  assert.equal(await page.locator('#history-list li').count(), 3);
  assert.deepEqual(await comparisonCells(page, 'Coût pour 1 000 demandes livrées'), ['N/D', 'N/D', 'N/D']);
  assert.deepEqual(errors, []);
  assert.ok(requests.some(request => new URL(request).pathname === '/assets/demo-identity.css'));
  assert.ok(requests.some(request => new URL(request).pathname === '/companion/fonts/Geist-Variable.woff2'));
  assert.ok(requests.some(request => new URL(request).pathname === '/companion/fonts/GeistMono-Variable.woff2'));
  assert.ok(requests.every(request => new URL(request).origin === origin && files.has(new URL(request).pathname)));

  const compact = await labPage({ viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true });
  await compact.goto(url);
  await compact.evaluate(async () => { await document.fonts.ready; });
  assert.equal(await compact.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await compact.getByRole('link', { name: /Tester un scénario/ }).tap();
  assert.equal(new URL(compact.url()).hash, '#injection');
  await compact.close();

  const mobile = await labPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await mobile.goto(url);
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  const canvas = mobile.getByRole('region', { name: 'Canevas de topologie défilable' });
  assert.equal(await canvas.evaluate(element => element.scrollWidth > element.clientWidth), true);
  await mobile.getByRole('button', { name: 'Panne du modèle distant' }).click();
  await mobile.getByRole('button', { name: 'Simuler le lot' }).click();
  assert.equal(await mobile.locator('#outcome').textContent(), 'Lot livré');
  assert.match(await mobile.locator('#warnings').textContent(), /activé son repli/);
  await mobile.locator('#requests').fill('200');
  await mobile.locator('#scenario-form .run').click();
  assert.deepEqual(await comparisonCells(mobile, 'Taux de livraison'), ['100%', '100%', '0pts']);
  assert.deepEqual(await comparisonCells(mobile, 'Coût pour 1 000 demandes livrées'), ['0,3384€', '0,3384€', '0,00€']);
  assert.deepEqual(await comparisonCells(mobile, 'Coût du lot'), ['0,03384€', '0,06768€', '+0,03384€']);
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  if (process.env.FLOW_LAB_SCREENSHOT_DIR) {
    await mobile.screenshot({ path: join(process.env.FLOW_LAB_SCREENSHOT_DIR, 'ai-factory-flow-lab-mobile.png'), fullPage: true });
  }
  await page.goto(url + '?lang=en');
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.match(await page.title(), /^AI Flow Lab/);
  assert.equal(await page.getByRole('heading', { name: 'AI Flow Lab' }).count(), 1);
  assert.equal(await page.locator('#dashboard-link').getAttribute('href'), '../index.html?lang=en');
  assert.equal(await page.locator('#history-list li').count(), 3);
  await page.getByRole('button', { name: 'Remote model outage' }).click();
  await page.getByRole('button', { name: 'Simulate the batch' }).click();
  assert.equal(await page.locator('#outcome').textContent(), 'Batch delivered');
  assert.match(await page.locator('#warnings').textContent(), /used its fallback/);
  assert.deepEqual(await comparisonCells(page, 'Delivery rate'), ['0%', '100%', '+100pts']);
  assert.deepEqual(await comparisonCells(page, 'Cost per 1,000 delivered requests'), ['N/A', '€0.3384', 'N/A']);
  assert.match(await page.locator('#comparison').textContent(), /no deliveries/);

  // The normalized cost must not magnify rounding on a one-request batch.
  await page.locator('#requests').fill('1');
  await page.locator('#scenario-form .run').click();
  assert.deepEqual(await comparisonCells(page, 'Cost per 1,000 delivered requests'), ['N/A', '€0.3384', 'N/A']);

  // Fill the bounded history, follow the selected run and then evict it.
  const picker = page.locator('#history-pick');
  for (let size = 2; size <= 8; size++) {
    await page.locator('#requests').fill(String(size));
    await page.locator('#scenario-form .run').click();
  }
  assert.equal(await page.locator('#history-list li').count(), 12);
  await picker.selectOption('10');
  const selectedLabel = await picker.locator('option:checked').textContent();
  await page.locator('#scenario-form .run').click();
  assert.equal(await picker.inputValue(), '11');
  assert.equal(await picker.locator('option:checked').textContent(), selectedLabel);
  await page.locator('#scenario-form .run').click();
  assert.equal(await picker.inputValue(), '');
  assert.equal(await page.locator('#replay').isDisabled(), true);
  assert.equal(await page.locator('#comparison table').count(), 0);
  assert.match(await page.locator('#comparison').textContent(), /no longer in the last 12 batches/);
  await picker.selectOption('0');
  assert.equal(await page.locator('#replay').isEnabled(), true);
  assert.doesNotMatch(await page.locator('#comparison').textContent(), /no longer/);
  // A persistent local GPU outage on the restricted route must not loop back to the same GPU.
  await page.locator('#classification').selectOption('3');
  await page.locator('#fault').selectOption('gpu');
  await page.locator('#requests').fill('100');
  await page.locator('#scenario-form .run').click();
  assert.equal(await page.locator('#outcome').getAttribute('data-outcome'), 'failed');
  assert.match(await page.locator('#warnings').textContent(), /fallback points to the failed model/);
  assert.equal(await page.locator('#metric-list div').filter({ hasText: 'Model attempts' }).locator('dd').textContent(), '100');
  assert.match(await page.locator('#model-split').textContent(), /0 remote · 100 failed requests/);
  assert.equal(await page.evaluate(async () => {
    try { await fetch('./flow-lab.js'); return true; } catch { return false; }
  }), false);
  assert.deepEqual(errors, []);
  assert.ok(requests.every(request => new URL(request).origin === origin && files.has(new URL(request).pathname)));
  console.log('OK : topologie, clavier, blocage, repli, historique, FR/EN, affichage mobile et CSP hors réseau.');
} finally {
  await browser?.close();
}
