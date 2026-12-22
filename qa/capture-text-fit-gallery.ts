import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { build, createServer, preview } from 'vite';
import { installIOSAccountFixture, QA_ACCOUNT_KEY, QA_ACCOUNT_ORIGIN, QA_AUTH_ORIGIN } from './fixtures/ios-account-fixture';

process.env.VITE_SUPABASE_URL = QA_ACCOUNT_ORIGIN;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = QA_ACCOUNT_KEY;
process.env.VITE_IOS_AUTH_ORIGIN = QA_AUTH_ORIGIN;

const directory = process.env.ENGLISH_QA_GALLERY_DIR || 'qa-artifacts/text-fit-gallery';
const bundle = `${directory}-build`;
await mkdir(directory, { recursive: true });
const catalog = await createServer({ mode: 'ios', server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, entries: [] } });
const { ISLANDS, AVATARS } = await catalog.ssrLoadModule('/src/constants.ts');
await catalog.close();
await build({ mode: 'ios', logLevel: 'warn', build: { outDir: bundle } });
const server = await preview({ mode: 'ios', build: { outDir: bundle }, preview: { port: 0, host: '127.0.0.1' } });
const origin = server.resolvedUrls!.local[0].replace(/\/$/, '');
const browser = await chromium.launch();
const captures: { title: string; island: string; portrait: string; landscape: string }[] = [];
const views = [
  { name: 'portrait', width: 320, height: 568 },
  { name: 'landscape', width: 667, height: 375 },
] as const;

try {
  for (const view of views) {
    const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, hasTouch: true, reducedMotion: 'reduce' });
    await installIOSAccountFixture(context, AVATARS[0].id);
    const page = await context.newPage();
    for (const island of ISLANDS) for (const level of island.levels) {
      await page.goto(`${origin}/game/${island.id}/${level.id}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await page.locator('.game-screen-layout').waitFor({ timeout: 60000 });
      await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      const file = `game-${island.id}-${level.id}-${view.name}.png`;
      await page.screenshot({ path: `${directory}/${file}` });
      if (view.name === 'portrait') captures.push({ title: level.displayName, island: island.name, portrait: file, landscape: '' });
      else captures.find(capture => capture.portrait === `game-${island.id}-${level.id}-portrait.png`)!.landscape = file;
      console.log(`Captured ${level.displayName} — ${view.name}`);
    }
    await context.close();
  }
} finally {
  await browser.close();
  await new Promise<void>((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()));
}

const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
await writeFile(`${directory}/index.html`, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lexcoria text fit gallery</title><style>body{margin:0;background:#0b142b;color:#fff;font:16px system-ui}main{max-width:1500px;margin:auto;padding:24px}p{color:#c4d6ec}section{display:grid;gap:22px}article{padding:18px;background:#192741;border-radius:14px}h2{margin:0 0 4px;font-size:21px}h3{margin:14px 0 8px;font-size:15px;color:#bcd7f1}.views{display:flex;flex-wrap:wrap;align-items:start;gap:20px}figure{margin:0;max-width:100%}figure.portrait{width:320px}figure.landscape{width:667px}img{display:block;max-width:100%;height:auto;border-radius:8px}a{color:#fff}</style><main><h1>Lexcoria — game text fit</h1><p>Latest local build · initial gameplay screen · 320 × 568 portrait and 667 × 375 landscape. Select an image to view it at full size. Questions are randomised and other screens or later questions may differ.</p><section>${captures.map(({ title, island, portrait, landscape }) => `<article><h2>${escape(title)}</h2><p>${escape(island)}</p><div class="views"><figure class="portrait"><h3>Portrait · 320 × 568</h3><a href="${portrait}"><img loading="lazy" src="${portrait}" alt="${escape(title)} in portrait"></a></figure><figure class="landscape"><h3>Landscape · 667 × 375</h3><a href="${landscape}"><img loading="lazy" src="${landscape}" alt="${escape(title)} in landscape"></a></figure></div></article>`).join('')}</section></main></html>`);
console.log(`Captured ${captures.length} games in ${directory}/index.html`);
