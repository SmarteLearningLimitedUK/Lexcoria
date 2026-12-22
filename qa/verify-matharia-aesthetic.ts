import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { missionTextLayoutIssues } from './assert-mission-layout';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const directory = 'qa-artifacts/matharia-aesthetic';
const routes = [6, 6, 6, 5].flatMap((count, island) => Array.from({ length: count }, (_, level) => `/game/${island + 1}/${level + 1}`));
const captures: { file: string; route: string; width: number; title: string }[] = [];
const errors: string[] = [];
await mkdir(directory, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.addInitScript('window.__name = value => value');
  page.on('pageerror', error => errors.push(error.message));
  for (const viewport of [{ width: 320, height: 568 }, { width: 667, height: 375 }, { width: 1180, height: 820 }]) {
    await page.setViewportSize(viewport);
    for (const route of routes) {
      await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
      await page.locator('.game-screen-layout').waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      const audit = await page.evaluate(() => {
        const visible = (element: HTMLElement) => element.getClientRects().length > 0;
        const labels = (element: HTMLElement) => element.getAttribute('aria-label') || element.textContent?.trim() || '';
        const controls = [...document.querySelectorAll<HTMLElement>('.game-screen-layout button, .legend-dock-button')].filter(visible);
        const hud = document.querySelector<HTMLElement>('[data-testid="shared-top-hud"]')!;
        const dock = document.querySelector<HTMLElement>('.legend-dock-button')!;
        const question = document.querySelector<HTMLElement>('.game-question-card');
        return {
          title: document.querySelector('.legend-hud-title')?.textContent || 'English activity',
          hud: getComputedStyle(hud).backgroundImage,
          dock: getComputedStyle(dock).backgroundImage,
          question: question ? getComputedStyle(question).backgroundImage : null,
          small: controls.filter(element => { const bounds = element.getBoundingClientRect(); return bounds.width < 47.5 || bounds.height < 47.5; }).map(labels),
          clipped: controls.filter(element => !element.matches('.lexcoria-scene-book') && (element.scrollHeight > element.clientHeight + 5 || element.scrollWidth > element.clientWidth + (element.matches('.lexcoria-connection-choice') ? 7 : 5))).map(labels),
          broken: [...document.images].filter(element => element.complete && !element.naturalWidth).map(element => element.currentSrc),
        };
      });
      assert.match(audit.hud, /67, 32, 121/, `${route}: purple shared HUD`);
      assert.match(audit.dock, /113, 65, 173/, `${route}: purple dock controls`);
      if (audit.question) assert.match(audit.question, /67, 32, 121/, `${route}: purple question surface`);
      assert.deepEqual(audit.small, [], `${route} at ${viewport.width}: touch targets`);
      assert.deepEqual(audit.clipped, [], `${route} at ${viewport.width}: control text`);
      assert.deepEqual(audit.broken, [], `${route}: images`);
      if (await page.locator('.variety-game-layout').count()) assert.deepEqual(await missionTextLayoutIssues(page), [], `${route}: text collisions`);
      const file = `${viewport.width}-${route.replaceAll('/', '-')}.png`;
      await page.screenshot({ path: `${directory}/${file}`, animations: 'disabled' });
      captures.push({ file, route, width: viewport.width, title: audit.title });
    }
    console.log(`PASS all 23 routes at ${viewport.width}×${viewport.height}: purple shell, readable controls, targets and assets`);
  }
  await page.goto(origin + '/game/1/5');
  const button = page.locator('.mission-rune-bank button').first();
  const states: Record<string, string> = {};
  for (const state of ['', 'selected', 'correct', 'incorrect']) {
    states[state || 'default'] = await button.evaluate((element, state) => {
      element.setAttribute('class', `sats-answer-btn ${state ? `sats-answer-btn--${state}` : ''}`);
      return getComputedStyle(element).backgroundImage;
    }, state);
  }
  assert.equal(new Set(Object.values(states)).size, 4, 'Answer feedback must remain distinct from the shell');
  assert.deepEqual(errors, []);
  await writeFile(`${directory}/report.json`, JSON.stringify({ states, captures, errors }, null, 2));
  await writeFile(`${directory}/index.html`, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lexcoria visual refresh</title><style>body{margin:0;padding:24px;background:#110b20;color:#fff;font:16px system-ui}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px}figure{margin:0;padding:12px;background:#231637;border-radius:12px}img{display:block;max-width:100%;max-height:680px;margin:auto}a{color:#e0ccff}figcaption{padding-top:12px}</style><h1>Lexcoria · Matharia-inspired game shell</h1><p>Purple framing · Teal play surfaces · Gold accents · Existing English adventures</p><main>${captures.map(capture => `<figure><a href="${capture.file}"><img src="${capture.file}" alt="${capture.title} at ${capture.width}px" loading="lazy"></a><figcaption><a href="${capture.route}">${capture.title}</a> · ${capture.width}px</figcaption></figure>`).join('')}</main></html>`);
  console.log('PASS distinct blue, yellow, green and red answer backgrounds; no runtime errors');
} finally {
  await browser.close();
}
