import { chromium, webkit } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import { baselineFixture, distribution } from './baseline-fixture.mjs';

const root = 'qa-artifacts/baseline';
await mkdir(root, { recursive: true });
const records = [];
const base = 'http://127.0.0.1:4175/';
const workflow = (page, label) => page.locator('nav[aria-label="Workflow"] button').filter({ hasText: label });
const frame = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
async function snapshot(page, name, prefix, views) {
  await frame(page);
  const metrics = await page.evaluate(() => {
    const elements = [...document.querySelectorAll('body *')];
    const visible = elements.filter(el => el.getClientRects().length > 0);
    return {
      domNodes: elements.length, visibleNodes: visible.length,
      backdropFilterElements: visible.filter(el => {
        const style = getComputedStyle(el);
        return (style.backdropFilter && style.backdropFilter !== 'none') ||
          (style.webkitBackdropFilter && style.webkitBackdropFilter !== 'none');
      }).length,
      viewport: document.documentElement.clientWidth,
      horizontalOverflow: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
    };
  });
  await page.screenshot({ path: root + '/' + prefix + '-' + name + '.png', fullPage: true });
  views.push({ name, ...metrics });
}

for (const [engine, launcher, widths] of [['chromium', chromium, [320,375,390,430,1280]], ['webkit', webkit, [390]]]) {
  const browser = await launcher.launch();
  try {
    for (const width of widths) {
      const mobile = width < 760;
      const context = await browser.newContext({ viewport: { width, height: mobile ? 844 : 900 },
        isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      try {
        const page = await context.newPage();
        const errors = [];
        const views = [], navigation = [], edits = [];
        const prefix = engine + '-' + width;
        page.on('pageerror', error => errors.push(error.message));
        await page.addInitScript(state => {
          localStorage.setItem('tea-tipout-mira-v1', JSON.stringify(state));
          const original = Storage.prototype.setItem;
          window.__qaStorageDurations = [];
          Storage.prototype.setItem = function(key, value) {
            const start = performance.now();
            const result = original.call(this, key, value);
            if (key.startsWith('tea-tipout-mira')) window.__qaStorageDurations.push(performance.now() - start);
            return result;
          };
        }, baselineFixture());
        await page.goto(base);
        await page.locator('.app-shell--home').waitFor({ state: 'visible' });
        await snapshot(page, 'home', prefix, views);
        await page.getByRole('button', { name: /Resume service/ }).click();
        await page.locator('.daily-roster').waitFor({ state: 'visible' });
        await snapshot(page, 'roster', prefix, views);
        await page.locator('button[aria-controls="report-panel-cocktails"]').click();
        await snapshot(page, 'cocktails', prefix, views);
        await page.locator('button[aria-controls="report-panel-reports"]').click();
        await snapshot(page, 'reports', prefix, views);
        await workflow(page, /Support/).click();
        await page.locator('.support-workspace').waitFor({ state: 'visible' });
        await snapshot(page, 'support', prefix, views);
        for (const role of ['busser','host','bartender','runner']) {
          if (mobile) await page.locator('button[aria-controls="support-panel-' + role + '"]').click();
          await snapshot(page, 'support-' + role, prefix, views);
        }
        await workflow(page, /Settle/).click();
        await page.getByText('Balanced settlement', { exact: true }).waitFor({ state: 'visible' });
        await snapshot(page, 'settlement', prefix, views);
        await workflow(page, /History/).click();
        await snapshot(page, 'history', prefix, views);
        for (const [label, view] of [['Settings & About','settings'], ['Share & Export','export']]) {
          await page.getByLabel('More service actions').click();
          await page.getByRole('button', { name: label, exact: true }).click();
          await page.locator('.' + view + '-workspace').waitFor({ state: 'visible' });
          await snapshot(page, view, prefix, views);
        }
        // Repeated end-to-end action timings include Playwright overhead and two
        // animation frames; compare only under identical browser/runner settings.
        for (let i = 0; i < 11; i++) {
          const start = performance.now();
          await workflow(page, /Support/).click();
          await page.locator('.support-workspace').waitFor({ state: 'visible' });
          await frame(page);
          if (i) navigation.push(performance.now() - start);
          if (mobile) await page.locator('button[aria-controls="support-panel-busser"]').click();
          const busser = page.locator('#support-panel-busser');
          const hours = busser.getByLabel('Eligible hours for QA Busser', { exact: true });
          if (!await hours.isVisible()) await busser.getByLabel('By hours', { exact: true }).check();
          const editStart = performance.now();
          await hours.fill(i % 2 ? '8' : '9');
          await hours.blur();
          await frame(page);
          if (i) edits.push(performance.now() - editStart);
          await workflow(page, /Settle/).click();
          await page.getByText('Balanced settlement', { exact: true }).waitFor({ state: 'visible' });
        }
        assert.deepEqual(errors, []);
        const storage = await page.evaluate(() => window.__qaStorageDurations);
        records.push({ engine, browserVersion: browser.version(), width, views,
          supportNavigationMs: distribution(navigation), hoursEditMs: distribution(edits),
          storageSetItemMs: distribution(storage) });
        console.log(prefix, 'baseline captured');
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
await writeFile(root + '/browser.json', JSON.stringify({
  records, limitations: ['Emulated viewports, not real iPhone', 'Navigation/edit timing includes automation and frame wait',
    'DOM/backdrop counts are structural proxies, not measured paint or compositing costs',
    'Production React build: commit duration not directly measured'],
}, null, 2) + '\n');
