import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const directory = 'qa-artifacts/quality-review';
const routes = [6, 6, 6, 5].flatMap((count, island) => Array.from({ length: count }, (_, level) => `/game/${island + 1}/${level + 1}`));
const captures: { route: string; width: number; title: string; file: string; smallTargets: string[]; clipped: string[]; unnamed: string[]; brokenImages: string[]; runningMotion: number }[] = [];
const errors: string[] = [];
await mkdir(directory, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.addInitScript('window.__name = value => value');
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.url().startsWith(origin) && response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [route, enter, leave, activity] of [
    ['/game/3/5', 'Skills', 'Vault', '.adventure-workbench'],
    ['/game/3/3', 'Word Lab', 'Dictation', '.revision-dictation-bench'],
    ['/game/1/6', 'Topics', 'Workshop', '.punctuation-chip-bank'],
  ]) {
    await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: enter, exact: true }).click();
    await page.getByRole('button', { name: leave, exact: true }).click();
    await page.locator(activity).waitFor();
  }
  console.log('PASS round-trip navigation: Vault Skills, spelling Word Lab and punctuation Topics');
  for (const viewport of [{ width: 390, height: 844 }, { width: 667, height: 375 }]) {
    await page.setViewportSize(viewport);
    await page.goto(origin + '/game/2/1', { waitUntil: 'domcontentloaded' });
    const opener = page.getByRole('button', { name: 'Open passage', exact: true });
    await opener.click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    const book = await dialog.evaluate(element => {
      const bounds = element.getBoundingClientRect();
      const field = element.closest('.game-screen-layout')!.getBoundingClientRect();
      return {
        fits: bounds.top >= field.top - 1 && bounds.bottom <= field.bottom + 1 && bounds.left >= field.left - 1 && bounds.right <= field.right + 1,
        readingHeight: element.querySelector('.reading-scroll-panel')!.clientHeight,
        smallTargets: [...element.querySelectorAll('button')].filter(button => { const target = button.getBoundingClientRect(); return target.width < 47.5 || target.height < 47.5; }).map(button => button.getAttribute('aria-label') || button.textContent),
      };
    });
    assert.ok(book.fits && book.readingHeight >= 80, `Passage usability at ${viewport.width}: ${JSON.stringify(book)}`);
    assert.deepEqual(book.smallTargets, [], 'Passage controls must retain 48px targets');
    await page.keyboard.press('Escape');
    assert.ok(await opener.evaluate(element => element === document.activeElement), 'Closing the book restores focus');
  }
  console.log('PASS full-playfield book, usable passage height, 48px controls and Escape focus restoration');
  for (const viewport of [{ width: 390, height: 844 }, { width: 1180, height: 820 }]) {
    await page.setViewportSize(viewport);
    for (const route of routes) {
      await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
      await page.locator('.game-screen-layout').waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500);
      const audit = await page.evaluate(() => {
        const visible = (element: HTMLElement) => !!element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden';
        const controls = [...document.querySelectorAll<HTMLElement>('.game-screen-layout button, .legend-dock-button')].filter(visible);
        const label = (element: HTMLElement) => element.getAttribute('aria-label') || element.textContent?.trim() || element.getAttribute('title') || '';
        return {
          title: document.querySelector('.legend-hud-title')?.textContent || document.querySelector('.question-title')?.textContent || '',
          smallTargets: controls.filter(element => { const bounds = element.getBoundingClientRect(); return bounds.width < 47.5 || bounds.height < 47.5; }).map(label),
          clipped: controls.filter(element => {
            const allowance = element.matches('.lexcoria-connection-choice') ? 7 : 5;
            if (element.matches('.lexcoria-scene-book')) return false;
            return element.scrollHeight > element.clientHeight + 5 || element.scrollWidth > element.clientWidth + allowance;
          }).map(label),
          unnamed: controls.filter(element => !label(element)).map(element => element.outerHTML.slice(0, 200)),
          brokenImages: [...document.images].filter(element => element.complete && element.naturalWidth === 0).map(element => element.currentSrc),
          runningMotion: document.getAnimations().filter(animation => animation.playState === 'running' && Number(animation.effect?.getTiming().duration) > 100).length,
        };
      });
      const file = `${viewport.width}-${route.replaceAll('/', '-')}.png`;
      await page.screenshot({ path: `${directory}/${file}`, animations: 'disabled' });
      captures.push({ route, width: viewport.width, file, ...audit });
    }
    console.log(`CAPTURED ${viewport.width}: all 23 games, control and asset audit`);
  }
  await writeFile(`${directory}/report.json`, JSON.stringify({ errors, captures }, null, 2));
  const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  await writeFile(`${directory}/index.html`, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lexcoria QA review</title><style>body{margin:0;padding:24px;background:#101d34;color:#f5f7ff;font:16px system-ui}h1{margin-top:0}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:24px}figure{margin:0}img{display:block;max-width:100%;max-height:740px;margin:auto}figcaption{padding:12px 0}a{color:#9ceaff}</style><h1>Lexcoria quality review</h1><p>Current local build · 23 routes · phone and desktop · reduced-motion captures. Screenshots are evidence, not an AAA-quality certification.</p><p><a href="report.json">Control, asset and motion audit</a></p><main>${captures.map(capture => `<figure><a href="${capture.file}"><img loading="lazy" src="${capture.file}" alt="${escape(capture.title)} at ${capture.width}px"></a><figcaption>${escape(capture.title)} · ${capture.route} · ${capture.width}px</figcaption></figure>`).join('')}</main></html>`);
  assert.deepEqual(errors, [], 'Runtime errors or missing local assets');
  assert.deepEqual(captures.flatMap(capture => capture.brokenImages), [], 'Broken images');
  assert.deepEqual(captures.flatMap(capture => capture.unnamed), [], 'Unnamed game controls');
  assert.deepEqual(captures.flatMap(capture => capture.smallTargets), [], 'Targets below 48px');
  assert.deepEqual(captures.flatMap(capture => capture.clipped), [], 'Clipped control content');
  assert.equal(captures.reduce((total, capture) => total + capture.runningMotion, 0), 0, 'Motion must respect reduced-motion preference');
  console.log('PASS runtime, local assets, images, named controls, 48px targets, control content and reduced motion');
} finally {
  await browser.close();
}
