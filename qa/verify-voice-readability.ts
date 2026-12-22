import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
import { VOICE_ADVENTURES } from '../src/systems/content/english/adventurePuzzles';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const engine = process.env.ENGLISH_QA_BROWSER === 'webkit' ? 'webkit' : 'chromium';
const notched = process.env.ENGLISH_QA_SAFE === 'true';
const browser = await (engine === 'webkit' ? webkit : chromium).launch();
await mkdir('qa-artifacts/voice-readability', { recursive: true });
try {
  const page = await browser.newPage();
  await page.addInitScript('window.__name = value => value');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const size of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1180, height: 820 }, { width: 667, height: 375 }, { width: 844, height: 390 }]) {
    if (notched && ![390, 667].includes(size.width)) continue;
    await page.setViewportSize(size);
    await page.goto(`${origin}/game/3/5`, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-puzzle-id]').waitFor({ timeout: 60000 });
    if (notched) {
      await page.addStyleTag({ content: size.width === 390 ? ':root { --shell-safe-top: 44px; --shell-safe-bottom: 34px; }' : ':root { --shell-safe-left: 44px; --shell-safe-right: 44px; --shell-safe-bottom: 21px; }' });
      await page.setViewportSize({ ...size, width: size.width + 1 });
      await page.waitForTimeout(100);
      await page.setViewportSize(size);
    }
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
    const check = async () => {
      await page.waitForTimeout(300);
      const issues = await page.evaluate(() => {
        const problems: string[] = [];
        const main = document.querySelector('.game-screen-main')!.getBoundingClientRect();
        const short = innerHeight <= 650 && innerWidth < innerHeight || innerHeight <= 520 && innerWidth > innerHeight;
        for (const element of document.querySelectorAll<HTMLElement>('.adventure-token, .adventure-order-slot, .adventure-source-sentence, .adventure-landscape-source, .adventure-workbench, .game-question-card, .lexcoria-scene-objective, .adventure-actor-options button')) {
          if (!element.getClientRects().length) continue;
          const bounds = element.getBoundingClientRect();
          if (element.matches('.adventure-token, .adventure-order-slot, .adventure-source-sentence, .adventure-landscape-source') && parseFloat(getComputedStyle(element).fontSize) < (short ? 16 : 18)) problems.push(`Text too small: ${element.className}`);
          if (element.scrollHeight > element.clientHeight + 3 || element.scrollWidth > element.clientWidth + 3) problems.push(`Clipped text: ${element.className}`);
          if (element.matches('.adventure-token, .adventure-order-slot') && bounds.height < 47.95) problems.push(`Target below 48px: ${bounds.height}`);
          if (element.matches('.adventure-actor-options button') && (bounds.height < 43.5 || bounds.width < 43.5)) problems.push(`Actor target below 44px: ${element.textContent}`);
          if (element.matches('.adventure-workbench') && (bounds.top < main.top - 1 || bounds.bottom > main.bottom + 1)) problems.push('Workbench outside playfield');
          if (element.matches('.game-question-card') && bounds.bottom > main.bottom + 1) problems.push('Question overlaps action area');
          if (bounds.left < -1 || bounds.right > innerWidth + 1) problems.push('Horizontal overflow');
        }
        if (document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1) problems.push('Document scroll');
        return problems;
      });
      assert.deepEqual(issues, [], `${engine} ${size.width}×${size.height}: ${issues.join('; ')}`);
    };
    for (let round = 0; round < VOICE_ADVENTURES.length; round++) {
      const identity = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
      const puzzle = VOICE_ADVENTURES.find(candidate => candidate.id === identity)!;
      await check();
      if (round === 0) await page.screenshot({ path: `qa-artifacts/voice-readability/${engine}-${size.width}${notched ? '-safe' : ''}.png` });
      for (const token of puzzle.answer) await page.locator(`[data-token-id="${token}"]`).click();
      await check();
      await page.locator('.game-screen-bottom button').first().click();
      if (puzzle.actorCheck) {
        const actor = page.locator('.adventure-actor-options').getByRole('button', { name: puzzle.actorCheck[0], exact: true });
        await actor.waitFor();
        await check();
        await actor.click();
        await page.locator('.game-screen-bottom button').first().click();
      }
      await page.locator('[data-result="success"]').waitFor();
      await check();
      if (round < VOICE_ADVENTURES.length - 1) await page.waitForFunction(previous => document.querySelector('[data-puzzle-id]')?.getAttribute('data-puzzle-id') !== previous, identity);
    }
    console.log(`PASS ${engine} ${size.width}×${size.height}${notched ? ' with simulated safe areas' : ''}: all six sentences, larger text, selections, feedback and fit`);
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
