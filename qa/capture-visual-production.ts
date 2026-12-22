import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium, webkit, type Page } from 'playwright';
import { build, createServer, preview } from 'vite';
import { installIOSAccountFixture, QA_ACCOUNT_ORIGIN, QA_ACCOUNT_KEY, QA_AUTH_ORIGIN } from './fixtures/ios-account-fixture';

process.env.VITE_SUPABASE_URL = QA_ACCOUNT_ORIGIN;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = QA_ACCOUNT_KEY;
process.env.VITE_IOS_AUTH_ORIGIN = QA_AUTH_ORIGIN;
const baseline = process.argv.includes('--baseline');
const engine = process.env.LEXCORIA_QA_ENGINE === 'webkit' ? 'webkit' : 'chromium';
const output = resolve(process.env.VISUAL_QA_OUTPUT || `qa-artifacts/visual-rebuild/${baseline ? 'before' : `after-${engine}`}`);
const bundle = resolve(process.env.VISUAL_QA_BUNDLE || 'qa-artifacts/visual-rebuild/browser-build');
await mkdir(output, { recursive: true });
const catalog = await createServer({ mode: 'ios', server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, entries: [] } });
const { ISLANDS, AVATARS } = await catalog.ssrLoadModule('/src/constants.ts');
await catalog.close();
if (!process.argv.includes('--reuse-build')) await build({ mode: 'ios', logLevel: 'warn', build: { outDir: bundle } });
console.log('BUILD FROZEN: screenshot server uses the compiled bundle, not live source');
const server = await preview({ mode: 'ios', build: { outDir: bundle }, preview: { port: 0, host: '127.0.0.1' } });
const origin = server.resolvedUrls!.local[0].replace(/\/$/, '');
const browser = await (engine === 'webkit' ? webkit : chromium).launch();
const records: any[] = [];
const errors: string[] = [];
const profiles = baseline || process.argv.includes('--quick') ? [{ width: 390, height: 844 }, { width: 844, height: 390 }]
  : process.argv.includes('--compact') ? [{ width: 320, height: 568 }, { width: 667, height: 375 }]
  : [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 430, height: 932 }, { width: 667, height: 375 }, { width: 844, height: 390 }, { width: 1024, height: 768 }];

async function capture(page: Page, name: string, title: string) {
  await page.locator('.app-viewport').waitFor();
  await page.waitForFunction(() => !document.querySelector('.legend-save-status'), undefined, { timeout: 15000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(image => image.decode().catch(() => undefined)));
  });
  await page.waitForTimeout(400);
  const geometry = await page.evaluate(() => {
    const bounds = (selector: string) => document.querySelector(selector)?.getBoundingClientRect().toJSON() ?? null;
    const field = document.querySelector('[data-gameplay-content-viewport]')?.getBoundingClientRect();
    const controls = [...document.querySelectorAll<HTMLElement>('button,input,textarea')].filter(element => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && getComputedStyle(element).visibility !== 'hidden' && !element.closest('[inert]');
    }).map(element => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return { text: (element.getAttribute('aria-label') || element.textContent || '').trim().slice(0, 120), bounds: rect.toJSON(), font: parseFloat(style.fontSize),
        enabled: !element.matches(':disabled'), clipped: element.scrollHeight > element.clientHeight + 2 || element.scrollWidth > element.clientWidth + 2,
        inOwnedScroller: Boolean(element.closest('.revision-paper-options,.revision-question-reader,.mission-question-reader,.lexcoria-book-text,.results-summary')),
        outsideField: Boolean(field && element.closest('.game-screen-layout') && (rect.top < field.top - 1 || rect.bottom > field.bottom + 1 || rect.left < field.left - 1 || rect.right > field.right + 1)) };
    });
    const scrollingRegions = [...document.querySelectorAll<HTMLElement>('.game-screen-layout *')].filter(element => {
      const rectangle = element.getBoundingClientRect();
      return rectangle.width > 0 && rectangle.height > 0 && ['auto', 'scroll'].includes(getComputedStyle(element).overflowY) && element.scrollHeight > element.clientHeight + 2;
    }).map(element => ({ className: element.className, role: element.getAttribute('role'), scrollHeight: element.scrollHeight, clientHeight: element.clientHeight }));
    return { viewport: { width: innerWidth, height: innerHeight }, top: bounds('[data-testid="shared-top-hud"]'), bottom: bounds('[data-testid="shared-bottom-hud"]'), playfield: bounds('[data-gameplay-content-viewport]'), scrollingRegions,
      bodyScroll: document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1,
      brokenImages: [...document.images].filter(image => image.complete && !image.naturalWidth).map(image => image.getAttribute('src')), controls,
      state: [...document.querySelectorAll<HTMLElement>('[data-question-id],[data-round-id],[data-construction-id],[data-mission-id]')].map(element => ({ ...element.dataset })),
      preferredOrientation: document.documentElement.dataset.preferredOrientation ?? null, settingsHeading: bounds('.fantasy-settings-panel h1') };
  });
  await page.screenshot({ path: `${output}/${name}.png`, animations: 'disabled' });
  records.push({ name, title, screenshot: `${output}/${name}.png`, ...geometry });
  await writeFile(`${output}/manifest.json`, JSON.stringify({ engine, nativeVerified: false, baseline, records, errors }, null, 2));
  console.log(`CAPTURE ${name}`);
}

async function isolatedPage(viewport: { width: number; height: number }) {
  const context = await browser.newContext({ viewport, hasTouch: true, reducedMotion: 'reduce' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await installIOSAccountFixture(context, AVATARS[0].id);
  await context.addInitScript({ content: 'window.__name ??= target => target; let visualSeed=1307; Math.random=()=>((visualSeed=(visualSeed*16807)%2147483647)-1)/2147483646;' });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', error => errors.push(error.message));
  return { context, page };
}

try {
  for (const viewport of profiles) {
    for (const island of ISLANDS) for (const level of island.levels) {
      const { context, page } = await isolatedPage(viewport);
      await page.goto(`${origin}/game/${island.id}/${level.id}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.locator('.game-screen-layout').waitFor();
      await capture(page, `game-${island.id}-${level.id}-${viewport.width}`, level.displayName);
      await context.close();
    }
    for (const route of ['/', '/map', '/island/1', '/settings']) {
      const { context, page } = await isolatedPage(viewport);
      await page.goto(`${origin}${route}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await capture(page, `${route.replaceAll('/', '-') || 'welcome'}-${viewport.width}`, route);
      await context.close();
    }
    if (!baseline) {
      const { context, page } = await isolatedPage(viewport);
      await page.goto(`${origin}/game/1/1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.getByRole('button', { name: 'How to play', exact: true }).click();
      await capture(page, `help-${viewport.width}`, 'Help');
      await context.close();
    }
  }
  assert.deepEqual(errors, []);
  const campaigns = records.filter(record => record.name.startsWith('game-'));
  const shellFailures = campaigns.filter(({ top, bottom, playfield, bodyScroll, brokenImages }) => !top || !bottom || !playfield || playfield.top < top.bottom - 1 || playfield.bottom > bottom.top + 1 || bodyScroll || brokenImages.length);
  await writeFile(`${output}/summary.json`, JSON.stringify({ screenshots: records.length, campaignStates: campaigns.length, shellFailures: shellFailures.map(record => record.name), errors }, null, 2));
  assert.deepEqual(shellFailures, [], 'Shell contract failure');
  const controlFailures = campaigns.flatMap(record => record.controls.filter((control: any) => control.outsideField).map((control: any) => `${record.name}: ${control.text}`));
  await writeFile(`${output}/control-bounds.json`, JSON.stringify(controlFailures, null, 2));
  assert.deepEqual(controlFailures, [], 'Essential controls extend outside the playfield');
  const scrollingFailures = campaigns.filter(record => record.scrollingRegions.length);
  await writeFile(`${output}/gameplay-scrollers.json`, JSON.stringify(scrollingFailures.map(record => ({ name: record.name, regions: record.scrollingRegions })), null, 2));
  assert.deepEqual(scrollingFailures.map(record => record.name), [], 'Initial gameplay must not require scrolling');
  const settingsFailures = records.filter(record => record.name.startsWith('-settings-') && record.top && (!record.settingsHeading || record.settingsHeading.top < record.top.bottom));
  assert.deepEqual(settingsFailures.map(record => record.name), [], 'Settings title must remain below the shared HUD');
  console.log(`PASS ${records.length} captures, ${campaigns.length} campaign shell checks`);
} catch (error) {
  const failed = browser.contexts().flatMap(context => context.pages()).at(-1);
  if (failed) {
    await failed.screenshot({ path: `${output}/failure.png` });
    await writeFile(`${output}/failure.txt`, `${failed.url()}\n${await failed.locator('body').innerText()}`);
  }
  throw error;
} finally {
  await browser.close();
  await new Promise<void>((done, reject) => server.httpServer.close(error => error ? reject(error) : done()));
}
