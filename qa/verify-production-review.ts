import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
import { createServer, preview } from 'vite';
import { installIOSAccountFixture, QA_ACCOUNT_KEY, QA_ACCOUNT_ORIGIN, QA_AUTH_ORIGIN } from './fixtures/ios-account-fixture';
import { artworkInsetIssues } from './assert-artwork-insets';

process.env.VITE_SUPABASE_URL = QA_ACCOUNT_ORIGIN;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = QA_ACCOUNT_KEY;
process.env.VITE_IOS_AUTH_ORIGIN = QA_AUTH_ORIGIN;
const engine = process.env.LEXCORIA_IOS_QA_ENGINE === 'webkit' ? 'webkit' : 'chromium';
const directory = `qa-artifacts/production-review/${engine}`;
await mkdir(directory, { recursive: true });
const catalog = await createServer({ mode: 'ios', server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, entries: [] } });
const { ISLANDS, AVATARS } = await catalog.ssrLoadModule('/src/constants.ts');
await catalog.close();
const server = await preview({ mode: 'ios', build: { outDir: 'qa-artifacts/production-review-build' }, preview: { port: 0, host: '127.0.0.1' } });
const origin = server.resolvedUrls!.local[0].replace(/\/$/, '');
const browser = await (engine === 'webkit' ? webkit : chromium).launch();
type Capture = { title: string; route: string; width: number; file: string; issues: string[] };
const recheck = process.argv.includes('--recheck');
const captures: Capture[] = recheck ? JSON.parse(await readFile(`${directory}/report.json`, 'utf8')).captures : [];
const pending = new Set(captures.filter(item => item.issues.length).map(item => `${item.route}:${item.width}`));
const errors: string[] = [];
const widths = process.env.ENGLISH_QA_SIZES?.split(',').map(Number);
try {
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 667, height: 375 }, { width: 844, height: 390 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
    if (widths && !widths.includes(viewport.width)) continue;
    const context = await browser.newContext({ viewport, hasTouch: true, reducedMotion: 'reduce' });
    await installIOSAccountFixture(context, AVATARS[0].id);
    await context.addInitScript('window.__name = value => value');
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    page.on('pageerror', error => errors.push(`${page.url()}: ${error.message}`));
    page.on('response', response => { if (response.url().startsWith(origin) && response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
    for (const island of ISLANDS) for (const level of island.levels) {
      const route = `/game/${island.id}/${level.id}`;
      if (recheck && !pending.has(`${route}:${viewport.width}`)) continue;
      if (page.url().startsWith(origin)) {
        await page.evaluate(route => { history.pushState({}, '', route); dispatchEvent(new PopStateEvent('popstate')); }, route);
        await page.waitForTimeout(150);
      } else await page.goto(`${origin}${route}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await page.locator(`.game-screen-layout[data-game="${level.blueprintKey}"]`).waitFor();
      await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => [...document.images].filter(item => item.getClientRects().length).every(item => item.complete));
      await page.waitForTimeout(200);
      if (level.blueprintKey === 'evidence_hunter') {
        const passage = page.locator('.evidence-source-lines');
        const last = passage.getByRole('button').last();
        await last.scrollIntoViewIfNeeded();
        await last.click();
        assert.equal(await last.getAttribute('aria-pressed'), 'true', 'The final evidence line remains selectable by scrolling the passage');
        await last.click();
        await passage.evaluate(item => { item.scrollTop = 0; });
      }
      const issues = await page.evaluate(() => {
        const problems: string[] = [];
        const root = document.querySelector('.game-screen-layout')!.getBoundingClientRect();
        const top = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
        const bottom = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
        if (document.documentElement.scrollWidth > innerWidth + 1 || document.documentElement.scrollHeight > innerHeight + 1) problems.push('Document overflow');
        if (root.top < top.bottom - 1 || root.bottom > bottom.top + 1) problems.push('Playfield overlaps HUD');
        const visible = (item: HTMLElement) => !!item.getClientRects().length && getComputedStyle(item).visibility !== 'hidden' && getComputedStyle(item).display !== 'none';
        for (const item of document.querySelectorAll<HTMLElement>('.game-screen-layout button')) {
          if (!visible(item)) continue;
          const bounds = item.getBoundingClientRect();
          const label = item.getAttribute('aria-label') || item.innerText.trim();
          if (!label) problems.push('Unnamed control');
          if (bounds.width < 47.5 || bounds.height < 47.5) problems.push(`Small target: ${label} (${Math.round(bounds.width)}×${Math.round(bounds.height)})`);
          const scrollPanel = item.closest<HTMLElement>('.revision-paper-options, .evidence-source-lines, .passage-quote-words');
          const scrollable = scrollPanel && getComputedStyle(scrollPanel).overflowY === 'auto';
          if (!scrollable && (bounds.top < root.top - 1 || bounds.bottom > root.bottom + 1 || bounds.left < root.left - 1 || bounds.right > root.right + 1)) problems.push(`Escaped control: ${label}`);
          const style = getComputedStyle(item);
          if ((['hidden', 'clip'].includes(style.overflowX) && item.scrollWidth > item.clientWidth + 3) || (['hidden', 'clip'].includes(style.overflowY) && item.scrollHeight > item.clientHeight + 3)) problems.push(`Clipped control: ${label}`);
          const primaryText = item.querySelector('strong') ?? item;
          if (parseFloat(getComputedStyle(primaryText).fontSize) < 14 && primaryText.textContent?.trim()) problems.push(`Small control text: ${label}`);
          if (!item.hasAttribute('disabled') && !scrollable && bounds.width && bounds.height) {
            const hit = document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
            if (hit && !item.contains(hit)) problems.push(`Obscured control: ${label} by ${hit.className}`);
          }
        }
        for (const item of document.querySelectorAll<HTMLElement>('.game-question-card, .tense-raid-sentence, .tense-raid-status, .adventure-workbench')) {
          if (!visible(item)) continue;
          if (item.scrollWidth > item.clientWidth + 3 || item.scrollHeight > item.clientHeight + 3) problems.push(`Clipped panel: ${item.className}`);
          const bounds = item.getBoundingClientRect();
          const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const node = walker.currentNode;
            const parent = node.parentElement;
            if (!node.textContent?.trim() || !parent || !visible(parent) || parent.getBoundingClientRect().width <= 1 || parent.getBoundingClientRect().height <= 1 || parent.closest('.sr-only, [aria-hidden="true"]')) continue;
            const range = document.createRange();
            range.selectNodeContents(node);
            if ([...range.getClientRects()].some(line => line.width > 1 && (line.left < bounds.left - 1 || line.right > bounds.right + 1 || line.top < bounds.top - 1 || line.bottom > bounds.bottom + 1))) problems.push(`Text outside panel: ${node.textContent.trim().slice(0, 65)}`);
          }
        }
        for (const item of document.images) if (item.getClientRects().length && item.complete && !item.naturalWidth) problems.push(`Broken image: ${item.currentSrc}`);
        return [...new Set(problems)];
      });
      issues.push(...await artworkInsetIssues(page));
      const file = `game-${island.id}-${level.id}-${viewport.width}.png`;
      await page.screenshot({ path: `${directory}/${file}` });
      const capture = { title: level.displayName, route, width: viewport.width, file, issues };
      const previous = captures.findIndex(item => item.route === route && item.width === viewport.width);
      if (previous >= 0) captures[previous] = capture;
      else captures.push(capture);
      console.log(`${issues.length ? 'REVIEW' : 'PASS'} ${viewport.width} ${level.displayName}${issues.length ? ': ' + issues.join('; ') : ''}`);
    }
    await context.close();
  }
} finally {
  await browser.close();
  await new Promise<void>((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()));
  const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  await writeFile(`${directory}/report.json`, JSON.stringify({ generatedAt: new Date().toISOString(), engine, targetedRetest: recheck, errors, captures }, null, 2));
  const seen = new Set<string>();
  const overview = captures.filter(item => {
    if (item.width !== 390 || seen.has(item.title)) return false;
    seen.add(item.title);
    return true;
  });
  await writeFile(`${directory}/overview.html`, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Every Lexcoria game</title><style>body{margin:0;padding:24px;background:#0b142b;color:#fff;font:16px system-ui}section{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:16px}figure{margin:0;padding:10px;background:#192741;border-radius:12px}img{display:block;max-width:100%;height:360px;margin:auto}figcaption{padding-top:10px;min-height:40px}a{color:#8fe9ff}@media(max-width:900px){section{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:500px){section{grid-template-columns:repeat(2,minmax(0,1fr))}img{height:auto}}</style><h1>Lexcoria · all ${overview.length} games</h1><p>390px phone captures · opening scenes · <a href="index.html">all viewport screenshots</a> · <a href="report.json">automated findings</a></p><section>${overview.map(item => `<figure><a href="${item.file}"><img src="${item.file}" alt="${escape(item.title)}"></a><figcaption>${escape(item.title)}</figcaption></figure>`).join('')}</section></html>`);
  await writeFile(`${directory}/index.html`, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lexcoria production QA</title><style>body{margin:0;background:#0b142b;color:#fff;font:16px system-ui}main{padding:24px;max-width:1600px;margin:auto}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px}figure{margin:0;background:#192741;padding:12px;border-radius:12px}img{display:block;width:100%;max-height:680px;object-fit:contain}a{color:#8fe9ff}figcaption{padding-top:12px}small{display:block;color:#ffdb87}</style><main><h1>Lexcoria production QA · ${engine}</h1><p>Fresh current-build captures. Isolated test accounts; subscriptions excluded. Opening states only, not proof of complete gameplay or physical-device readiness.</p><p><a href="report.json">Detailed automated findings</a></p><section>${captures.map(item => `<figure><a href="${item.file}"><img loading="lazy" src="${item.file}" alt="${escape(item.title)} at ${item.width}px"></a><figcaption>${escape(item.title)} · ${item.width}px<small>${item.issues.length ? escape(item.issues.join(' · ')) : 'Opening layout checks passed'}</small></figcaption></figure>`).join('')}</section></main></html>`);
}
assert.deepEqual(errors, [], 'Runtime errors and missing assets');
assert.deepEqual(captures.filter(item => item.issues.length).map(({ title, width, issues }) => ({ title, width, issues })), [], 'Visual and interaction findings need review');
console.log(`PASS ${captures.length} opening layouts; physical iOS testing remains separate.`);
