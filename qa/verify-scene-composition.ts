import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const engine = process.env.ENGLISH_QA_BROWSER === 'webkit' ? 'webkit' : 'chromium';
const browser = await (engine === 'webkit' ? webkit : chromium).launch();
const directory = 'qa-artifacts/scene-composition';
await mkdir(directory, { recursive: true });
const routes = [6, 6, 6, 5].flatMap((count, island) => Array.from({ length: count }, (_, level) => `/game/${island + 1}/${level + 1}`));
const captures: { route: string; width: number; file: string }[] = [];
const requestedWidths = process.env.ENGLISH_QA_SIZES?.split(',').map(Number);
try {
  const page = await browser.newPage();
  await page.addInitScript('window.__name = value => value');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1180, height: 820 }, { width: 667, height: 375 }, { width: 844, height: 390 }]) {
    if (requestedWidths && !requestedWidths.includes(viewport.width)) continue;
    await page.setViewportSize(viewport);
    for (const route of routes) {
      await page.goto(origin + route, { waitUntil: 'commit' });
      await page.locator('.game-screen-layout').waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
      await page.waitForTimeout(1200);
      const problems = await page.evaluate(() => {
        const issues: string[] = [];
        const visible = (element: Element) => element.getBoundingClientRect().height > 0 && element.getClientRects().length > 0;
        for (const scene of document.querySelectorAll('.rune-defence-arena, .lexcoria-encounter-actors')) {
          if (!visible(scene)) continue;
          const floor = scene.querySelector('.defence-ground-shadow, .adventure-stage-floor');
          if (!floor || !visible(floor)) continue;
          const surface = floor.getBoundingClientRect().top;
          for (const actor of scene.querySelectorAll('.defence-hero, .defence-enemy-wave > svg, .lexcoria-encounter-character, .lexcoria-encounter-foe, .lexcoria-forge-prop')) {
            if (!visible(actor)) continue;
            const bounds = actor.getBoundingClientRect();
            if (Math.abs(bounds.bottom - surface) > 2) issues.push(`Ungrounded ${actor.getAttribute('class')}: ${bounds.bottom - surface}px`);
            if (bounds.top < scene.getBoundingClientRect().top - 1) issues.push(`Actor above scene: ${actor.className}`);
          }
        }
        const bridge = document.querySelector('.bridge-structure');
        for (const artwork of document.querySelectorAll('.grounded-artwork')) {
          if (visible(artwork) && artwork.getAttribute('data-art-ready') !== 'true') issues.push('Scene artwork not prepared');
        }
        if (bridge) {
          const bounds = bridge.getBoundingClientRect();
          if (Math.abs(bounds.width / bounds.height - 1600 / 530) > .02) issues.push('Bridge artwork stretched');
          const actor = bridge.querySelector<HTMLElement>('.bridge-traveller')!;
          const deck = bounds.top + parseFloat(actor.style.top) / 100 * bounds.height;
          if (Math.abs(actor.getBoundingClientRect().bottom - deck) > 2) issues.push('Hero feet detached from bridge deck');
          if (actor.getBoundingClientRect().top < bridge.parentElement!.getBoundingClientRect().top - 1) issues.push('Bridge hero clipped above scene');
        }
        for (const hero of document.querySelectorAll('.legend-action-hero')) {
          if (!visible(hero)) continue;
          if (hero.getAttribute('data-hero-ready') !== 'true') issues.push('Visible hero alpha bounds not prepared');
          if (hero.querySelector('svg')?.getAttribute('preserveAspectRatio') !== 'xMidYMax meet') issues.push('Hero feet not bottom-aligned');
          const main = hero.closest('.game-screen-main')!.getBoundingClientRect();
          const bounds = hero.getBoundingClientRect();
          if (bounds.top < main.top - 1 || bounds.bottom > main.bottom + 1) issues.push('Hero clipped outside playfield');
        }
        if (document.documentElement.scrollWidth > innerWidth + 1 || document.documentElement.scrollHeight > innerHeight + 1) issues.push('Document overflow');
        return issues;
      });
      assert.deepEqual(problems, [], `${engine} ${viewport.width} ${route}: ${problems.join('; ')}`);
      if ([390, 1180].includes(viewport.width)) {
        const file = `${engine}-${route.split('/').slice(2).join('-')}-${viewport.width}.png`;
        await page.screenshot({ path: `${directory}/${file}` });
        captures.push({ route, width: viewport.width, file });
      }
    }
    console.log(`PASS ${engine} ${viewport.width}×${viewport.height}: all 23 scenes, grounded actors, preserved bridge proportions, no document overflow`);
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
await writeFile(`${directory}/index.html`, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lexcoria scene review</title><style>body{margin:0;background:#091b34;color:#fff4cc;font:16px system-ui}main{padding:24px;max-width:1600px;margin:auto}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px}figure{margin:0}img{width:100%;height:auto}a{color:#86ddff}h2{margin-top:40px}figcaption{padding:12px}</style><main><h1>Lexcoria — scene composition</h1><p>Actual game captures. Standing actors share a surface; bridge travellers follow the deck. Gameplay, curriculum and access gates are unchanged.</p>${[390, 1180].map(width => `<h2>${width === 390 ? 'iPhone' : 'Desktop'}</h2><section>${captures.filter(capture => capture.width === width).map(capture => `<figure><img loading="lazy" src="${capture.file}" alt="Lexcoria ${capture.route}"><figcaption><a href="${capture.route}">${capture.route}</a></figcaption></figure>`).join('')}</section>`).join('')}</main></html>`);
