import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { build, createServer, preview } from 'vite';
import { installIOSAccountFixture, QA_ACCOUNT_KEY, QA_ACCOUNT_ORIGIN, QA_AUTH_ORIGIN } from './fixtures/ios-account-fixture';

process.env.VITE_SUPABASE_URL = QA_ACCOUNT_ORIGIN;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = QA_ACCOUNT_KEY;
process.env.VITE_IOS_AUTH_ORIGIN = QA_AUTH_ORIGIN;
const directory = 'qa-artifacts/current-scenes';
const bundle = 'qa-artifacts/current-scenes-build';
await mkdir(directory, { recursive: true });
const catalog = await createServer({ mode: 'ios', server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, entries: [] } });
const { ISLANDS, AVATARS } = await catalog.ssrLoadModule('/src/constants.ts');
await catalog.close();
await build({ mode: 'ios', logLevel: 'warn', build: { outDir: bundle } });
const server = await preview({ mode: 'ios', build: { outDir: bundle }, preview: { port: 0, host: '127.0.0.1' } });
const origin = server.resolvedUrls!.local[0].replace(/\/$/, '');
const browser = await chromium.launch();
const captures: { title: string; file: string }[] = [];
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  await installIOSAccountFixture(context, AVATARS[0].id);
  const page = await context.newPage();
  for (const island of ISLANDS) for (const level of island.levels) {
    const route = `/game/${island.id}/${level.id}`;
    await page.goto(`${origin}${route}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.locator('.game-screen-layout').waitFor();
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(800);
    const file = `game-${island.id}-${level.id}.png`;
    await page.screenshot({ path: `${directory}/${file}` });
    captures.push({ title: level.displayName, file });
    console.log(`Captured ${level.displayName}`);
  }
  await context.close();
} finally {
  await browser.close();
  await new Promise<void>((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()));
}
const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
await writeFile(`${directory}/index.html`, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lexcoria game scenes</title><style>body{margin:0;background:#0b142b;color:#fff;font:16px system-ui}main{max-width:1600px;margin:auto;padding:24px}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:20px}figure{margin:0;background:#192741;border-radius:14px;overflow:hidden}img{width:100%;height:auto;display:block}figcaption{padding:14px;font-weight:700}</style><main><h1>Lexcoria — current game scenes</h1><p>iPhone-sized captures with isolated test accounts. Screens show initial gameplay states.</p><section>${captures.map(({ title, file }) => `<figure><a href="${file}"><img loading="lazy" src="${file}" alt="${escape(title)} game screen"></a><figcaption>${escape(title)}</figcaption></figure>`).join('')}</section></main></html>`);
console.log(`Captured ${captures.length} games in ${directory}/index.html`);
