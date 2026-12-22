import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { CLAUSE_ADVENTURES } from '../src/systems/content/english/adventurePuzzles';

const browser = await chromium.launch();
const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript('window.__name = value => value');
  page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(60000);
  await page.goto(`${origin}/game/3/1`, { waitUntil: 'commit' });
  const board = page.locator('[data-construction-id]');
  const id = await board.getAttribute('data-construction-id');
  const puzzle = CLAUSE_ADVENTURES.find(item => item.id === id)!;
  for (const token of puzzle.answer) await page.locator(`[data-construction-token="${token}"]`).click();
  await page.getByRole('button', { name: 'Check clause' }).click();
  assert.equal(await board.getAttribute('data-construction-phase'), 'classify');
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 667, height: 375 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport); await page.waitForTimeout(150);
    const issues = await page.evaluate(() => {
      const top = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
      const bottom = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
      return [...document.querySelectorAll<HTMLElement>('[data-independence]')].flatMap(button => {
        const rect = button.getBoundingClientRect();
        return rect.width < 48 || rect.height < 48 || rect.top < top.bottom - 1 || rect.bottom > bottom.top + 1 || button.scrollHeight > button.clientHeight + 1 ? [button.innerText] : [];
      });
    });
    assert.deepEqual(issues, [], `${viewport.width}x${viewport.height}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(`[data-independence="${!puzzle.instruction.includes('main')}"]`).click();
  await page.getByRole('button', { name: 'Build bridge' }).click();
  assert.equal(await board.getAttribute('data-result'), 'miss');
  assert.equal(await page.getByRole('progressbar', { name: 'Bridge spans built' }).getAttribute('aria-valuenow'), '0');
  assert.equal(await page.locator('[data-independence].sats-answer-btn--correct').count(), 1);
  console.log('PASS clause independence, correct-answer reveal, no unearned span and four viewports');
} finally { await browser.close(); }
