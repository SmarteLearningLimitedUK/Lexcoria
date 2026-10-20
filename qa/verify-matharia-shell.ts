import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const browser = await (process.env.ENGLISH_QA_BROWSER === 'webkit' ? webkit : chromium).launch();
const routes = [6, 6, 6, 5].flatMap((count, island) => Array.from({ length: count }, (_, level) => `/game/${island + 1}/${level + 1}`));
const failures: string[] = [];
const requestedWidths = process.env.ENGLISH_QA_SIZES?.split(',').map(Number);
await mkdir('qa-artifacts/matharia-shell', { recursive: true });
try {
  const page = await browser.newPage();
  await page.bringToFront();
  await page.addInitScript('window.__name = value => value');
  page.setDefaultNavigationTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/^https:\/\/fonts\./, route => route.abort());
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }, { width: 667, height: 375 }, { width: 844, height: 390 }]) {
    if (requestedWidths && !requestedWidths.includes(viewport.width)) continue;
    await page.setViewportSize(viewport);
    for (const route of routes) {
      await page.goto(origin + route, { waitUntil: 'commit' });
      await page.locator('.game-screen-layout').waitFor();
      await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      const violations = await page.evaluate(() => {
        const problems: string[] = [];
        const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        const hud = rect('[data-testid="shared-top-hud"]');
        const dock = rect('[data-testid="shared-bottom-hud"]');
        const game = rect('.game-screen-layout');
        const main = rect('.game-screen-main');
        if (game.top < hud.bottom - 1 || game.bottom > dock.top + 1) problems.push('Playfield overlaps shared HUD');
        if (hud.top < -1 || dock.bottom > innerHeight + 1) problems.push('HUD outside viewport');
        if (document.documentElement.scrollWidth > innerWidth + 1 || document.documentElement.scrollHeight > innerHeight + 1) problems.push('Document scrolls');
        for (const element of document.querySelectorAll<HTMLElement>('.game-question-card, .adventure-workbench, .sats-answer-btn, .game-screen-bottom button, .legend-dock-button')) {
          if (!element.getClientRects().length) continue;
          const bounds = element.getBoundingClientRect();
          if (bounds.left < -1 || bounds.right > innerWidth + 1 || bounds.top < hud.bottom - 1 || bounds.bottom > innerHeight + 1) problems.push(`Outside screen: ${element.textContent?.slice(0, 40)}`);
          if (element.matches('.sats-answer-btn, .adventure-workbench') && (bounds.top < main.top - 1 || bounds.bottom > main.bottom + 1)) problems.push(`Outside playfield: ${element.textContent?.slice(0, 40)}`);
          if (element.matches('.game-question-card') && bounds.bottom > main.bottom + 1) problems.push('Question escapes mission/playfield regions');
          const overflowAllowance = element.matches('.lexcoria-connection-choice') ? 7 : 5;
          if (element.scrollHeight > element.clientHeight + 5 || element.scrollWidth > element.clientWidth + overflowAllowance) problems.push(`Clipped: ${element.textContent?.slice(0, 40)}`);
          if (element.matches('.legend-dock-button') && (bounds.width < 47.5 || bounds.height < 47.5)) problems.push('Dock target smaller than 48px');
        }
        return problems;
      });
      assert.equal(await page.locator('.legend-dock-button').count(), route === '/game/4/1' || route === '/game/4/2' ? 4 : 5);
      assert.equal(await page.locator('.legend-hud-timer, .english-focus-hud').count(), 0);
      if (violations.length) {
        failures.push(`${viewport.width}×${viewport.height} ${route}: ${violations.join('; ')}`);
        console.error(failures.at(-1));
        await page.screenshot({ path: `qa-artifacts/matharia-shell/fail-${viewport.width}-${route.replaceAll('/', '-')}.png`, animations: 'disabled' });
      }
    }
    console.log(`CHECKED ${viewport.width}×${viewport.height}: 23 games inside Matharia shell`);
  }
  for (const safe of [
    { width: 390, height: 844, top: 44, bottom: 34, left: 0, right: 0 },
    { width: 667, height: 375, top: 0, bottom: 21, left: 44, right: 44 },
  ]) {
    await page.setViewportSize({ width: safe.width, height: safe.height });
    for (const route of ['/game/1/1', '/game/2/2', '/game/3/2', '/game/3/3', '/game/3/5', '/game/3/6', '/game/4/3']) {
      await page.goto(origin + route, { waitUntil: 'commit' });
      await page.locator('.game-screen-layout').waitFor();
      await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
      await page.addStyleTag({ content: `:root { --shell-safe-top: ${safe.top}px; --shell-safe-bottom: ${safe.bottom}px; --shell-safe-left: ${safe.left}px; --shell-safe-right: ${safe.right}px; }` });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500);
      const escaped = await page.evaluate(safe => {
        const main = document.querySelector('.game-screen-main')!.getBoundingClientRect();
        return [...document.querySelectorAll<HTMLElement>('[data-testid="shared-top-hud"], .legend-dock-button, .game-question-card, .adventure-workbench, .sats-answer-btn, .game-screen-bottom button')]
          .filter(element => element.getClientRects().length)
          .filter(element => {
            const bounds = element.getBoundingClientRect();
            return bounds.left < safe.left - 1 || bounds.right > innerWidth - safe.right + 1 || bounds.top < safe.top - 1 || bounds.bottom > innerHeight - safe.bottom + 1
              || (element.matches('.adventure-workbench, .sats-answer-btn, .game-question-card') && bounds.bottom > main.bottom + 1);
          }).map(element => element.textContent?.slice(0, 50));
      }, safe);
      assert.deepEqual(escaped, [], `Safe-area overflow ${safe.width}×${safe.height} ${route}`);
    }
    console.log(`PASS ${safe.width}×${safe.height}: simulated notch/home-indicator safe areas`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + '/game/3/2', { waitUntil: 'domcontentloaded' });
  await page.locator('.word-class-drag-board').waitFor();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'How to play', exact: true }).click();
  await page.getByRole('dialog', { name: 'Word Class Wars how to play', exact: true }).waitFor();
  assert.match(await page.getByRole('dialog').innerText(), /Drag each word/);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Open on-screen working board' }).click();
  await page.getByLabel('Your notes', { exact: true }).fill('The nimble fox');
  await page.getByRole('button', { name: 'Add !', exact: true }).click();
  await page.getByRole('button', { name: 'Back to game', exact: true }).click();
  await page.getByRole('button', { name: 'Open on-screen working board' }).click();
  assert.equal(await page.getByLabel('Your notes', { exact: true }).inputValue(), 'The nimble fox!');
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  const sound = page.locator('.legend-dock-button').filter({ hasText: 'Sound' });
  const wasMuted = await sound.getAttribute('aria-pressed');
  await sound.click();
  await page.waitForTimeout(100);
  assert.equal(await sound.getAttribute('aria-pressed'), wasMuted === 'true' ? 'false' : 'true');
  assert.equal(await page.evaluate(() => localStorage.getItem('sats_mastery_muted')), wasMuted === 'true' ? 'false' : 'true');
  const music = page.locator('.legend-dock-button').filter({ hasText: 'Music' });
  const wasMusic = await music.getAttribute('aria-pressed');
  await music.click();
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(() => localStorage.getItem('sats_mastery_music_enabled')), wasMusic === 'true' ? 'false' : 'true');
  await page.screenshot({ path: 'qa-artifacts/matharia-shell/word-class-wars.png', animations: 'disabled' });
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.waitForURL('**/island/3');
  await page.goto(origin + '/game/2/1', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Open passage', exact: true }).click();
  await page.getByRole('dialog').waitFor();
  await page.screenshot({ path: 'qa-artifacts/matharia-shell/reading-book.png', animations: 'disabled' });
  assert.deepEqual(errors, []);
  assert.deepEqual(failures, []);
  console.log('PASS: all shell bounds, Help/focus, English board persistence, Sound/Music preferences, Back and reading book');
} finally {
  await browser.close();
}
