// SPDX-License-Identifier: MIT
// Check the public entry points as a single product under a Pages project path.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../../dashboard/', import.meta.url));
const base = 'https://factory.test/ai-factory/';
const fileFor = href => {
  const url = new URL(href);
  if (!url.href.startsWith(base)) return null;
  const suffix = url.pathname.slice(new URL(base).pathname.length);
  const file = path.resolve(root, suffix, url.pathname.endsWith('/') ? 'index.html' : '');
  return file.startsWith(root) && existsSync(file) ? file : null;
};

async function serve(route) {
  const file = fileFor(route.request().url());
  // Exercise the offline dashboard here. run.mjs covers the Three.js renderer.
  if (!file) return route.abort();
  if (file.endsWith('.html')) return route.fulfill({
    contentType: 'text/html; charset=utf-8',
    body: readFileSync(file, 'utf8').replace('<html ', '<html data-static-demo="1" '),
  });
  return route.fulfill({ path: file });
}

function pages(lang) {
  const suffix = lang === 'en' ? '.en.html' : '.html';
  return [
    'index.html?lang=' + lang,
    'companion/index.html?lang=' + lang,
    'exercise/index.html?lang=' + lang,
    'docs/flow-lab.html?lang=' + lang,
    lang === 'en' ? 'docs/agent-approval.html' : 'docs/validation-agent.html',
    'docs/index' + suffix,
    'docs/architecture' + suffix,
    'docs/roadmap.html?lang=' + lang,
  ];
}

// Only measure opaque text on a solid background. Mixed layers need visual review.
function contrast(button) {
  const style = getComputedStyle(button);
  const luminance = color => {
    const rgb = color.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
    if (!rgb) return null;
    const [r, g, b] = rgb.slice(1).map(value => value / 255)
      .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const fg = luminance(style.color), bg = luminance(style.backgroundColor);
  if (fg === null || bg === null || style.backgroundImage !== 'none' || style.opacity !== '1') return null;
  return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
}

async function fits(page, label) {
  const widths = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  assert.ok(widths[0] <= widths[1], `${label}: page width ${widths[0]} exceeds ${widths[1]}`);
}

async function check(page, url, lang, width) {
  const label = `${url} at ${width}px`;
  await page.goto(base + url);
  const floor = url.startsWith('index.html');
  const brand = page.locator(floor ? '#demoEntryKicker' : '.factory-bar .factory-name');
  await brand.waitFor();
  const header = await brand.evaluate(async el => {
    await document.fonts.ready;
    const css = getComputedStyle(document.documentElement);
    const { left, right } = el.getBoundingClientRect();
    return {
      locale: document.documentElement.lang, visible: left >= 0 && right <= innerWidth,
      tokens: ['night', 'lime', 'face'].map(name => css.getPropertyValue('--factory-' + name).trim()),
      family: getComputedStyle(el).fontFamily,
      fonts: [...document.fonts].filter(font => font.status === 'loaded').map(font => font.family),
    };
  });
  assert.equal(header.locale, lang, label);
  assert.ok(header.visible, label + ': product name leaves the viewport');
  assert.deepEqual(header.tokens.slice(0, 2), ['#121915', '#def584'], label);
  assert.match(header.tokens[2], /Geist/, label);
  assert.match(header.family, /Geist/, label);
  assert.ok(header.fonts.includes('Geist'), label + ': local font did not load');
  await fits(page, label);
  const links = await page.locator('.factory-bar a[href], #demoEntry a[href]').evaluateAll(nodes =>
    nodes.map(node => node.href).filter(href => new URL(href).origin === location.origin));
  assert.ok(links.length, label + ': no local navigation');
  for (const href of links) assert.ok(fileFor(href), `${label}: missing destination ${href}`);
  if (!floor) assert.ok(links.some(href => {
    const target = new URL(href);
    return target.pathname === new URL('index.html', base).pathname && target.searchParams.get('lang') === lang;
  }), label + ': missing language-preserving route back to the floor');

  await page.keyboard.press('Tab');
  const focus = await page.evaluate(() => {
    const el = document.activeElement;
    const style = getComputedStyle(el);
    return el.matches(':focus-visible') && el.getClientRects().length > 0 &&
      ((parseFloat(style.outlineWidth) > 0 && style.outlineColor !== 'rgba(0, 0, 0, 0)') || style.boxShadow !== 'none');
  });
  assert.ok(focus, label + ': no visible keyboard focus on entry');
  const actions = page.locator('button:is(#demoReplay, .primary, .answer, .run, .uc04-primary):enabled:visible');
  let measured = 0;
  for (const button of await actions.all()) {
    const ratio = await button.evaluate(contrast);
    if (ratio === null) continue;
    assert.ok(ratio >= 4.5, `${label}: ${await button.innerText()} has ${ratio.toFixed(2)}:1 text contrast`);
    measured++;
  }
  if (floor) {
    assert.ok(measured, label + ': no measurable primary action');
    if (width < 861) {
      const summary = page.locator('#occupancyToggle');
      const indicators = page.locator('#occupancy');
      assert.ok(await indicators.isHidden(), label + ': attendance should start folded');
      assert.ok(await page.locator('#stage').evaluate(el => el.getBoundingClientRect().top < innerHeight - 120),
        label + ': controls push the entire floor below the fold');
      await summary.press('Enter');
      assert.ok(await indicators.isVisible() && await summary.getAttribute('aria-expanded') === 'true');
      await fits(page, label + ' expanded attendance');
      await summary.press('Space');
      assert.ok(await indicators.isHidden());
    }
    await page.locator('#demoReplay').click();
    await page.locator('#erpReplay[open]').waitFor();
    await fits(page, label + ' replay');
    await page.keyboard.press('Escape');
    await page.locator('#demoProjects').click();
    await page.locator('.portfolio[data-portfolio-state="demo"]').waitFor();
    await fits(page, label + ' portfolio');
    const activeTab = page.locator('#cTabs [aria-selected="true"]');
    assert.ok(await activeTab.evaluate(el => {
      const active = el.getBoundingClientRect(), container = el.parentElement.getBoundingClientRect();
      return active.left >= container.left - 1 && active.right <= container.right + 1;
    }), label + ': active console tab is clipped');
    if (width === 1280) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForFunction(() => {
        const tab = document.querySelector('#cTabs [aria-selected="true"]');
        const box = tab.parentElement.getBoundingClientRect(), selected = tab.getBoundingClientRect();
        return selected.left >= box.left - 1 && selected.right <= box.right + 1;
      }, null, { timeout: 3000 });
      await page.setViewportSize({ width, height: 844 });
    }
    await page.keyboard.press('Escape');
  } else if (url.startsWith('companion/')) {
    await page.locator('#observatory-tab').click();
    await page.locator('#obs-case').waitFor();
    const held = page.locator('.obs-list [data-case-id="DEMO-103"]');
    const pending = lang === 'fr' ? 'Rapprochement requis' : 'Reconciliation required';
    assert.ok((await held.textContent()).includes(pending), label + ': list hides the pending review');
    const picker = page.locator('#obs-picker');
    assert.ok((await picker.locator('option[value="DEMO-103"]').textContent()).includes(pending));
    if (await picker.isVisible()) {
      await picker.selectOption('DEMO-103');
      const fitsStatus = await picker.evaluate(el => {
        const style = getComputedStyle(el);
        const context = document.createElement('canvas').getContext('2d');
        context.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
        const space = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 20;
        return context.measureText(el.selectedOptions[0].textContent).width <= space;
      });
      assert.ok(fitsStatus, label + ': review status is cut off by the picker');
    } else await held.click();
    assert.equal(await page.locator('.obs-head .pill').textContent(), pending);
    await fits(page, label + ' observatory');
  } else if (url.startsWith('docs/index')) {
    assert.ok(await page.locator('.toc a').first().evaluate(el => getComputedStyle(el, '::before').whiteSpace === 'nowrap'),
      label + ': guide numbers must stay together');
  } else if (url.startsWith('exercise/')) {
    assert.equal(await page.locator('.uc04-code').evaluate(el => el.getClientRects().length), 1, label + ': split use case ID');
  }
  console.log(`PASS ${label} (${measured} opaque action pairs)`);
}

const browser = await chromium.launch();
try {
  for (const width of [320, 390, 1280, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce',
      hasTouch: width < 861, colorScheme: [390, 1440].includes(width) ? 'light' : 'dark', serviceWorkers: 'block' });
    await page.route('**/*', serve);
    for (const lang of ['fr', 'en']) for (const url of pages(lang)) await check(page, url, lang, width);
    await page.close();
  }
} finally {
  await browser.close();
}
