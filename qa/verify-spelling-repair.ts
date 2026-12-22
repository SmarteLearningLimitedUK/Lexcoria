import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { SPELLING_RULE_ENTRIES } from '../src/systems/content/english/spellingBank';

const browser = await chromium.launch();
const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript('window.__name = value => value');
  page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(60000);
  await page.goto(`${origin}/game/3/3`, { waitUntil: 'commit' });
  const bench = page.locator('[data-word-id]');
  await bench.waitFor();
  const id = await bench.getAttribute('data-word-id');
  const word = SPELLING_RULE_ENTRIES.find(entry => entry.id === id)!.word;
  await page.getByRole('textbox', { name: 'Your spelling' }).fill('zzzzzzzzzzzz');
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await page.getByRole('button', { name: 'Repair', exact: true }).click();
  const repair = page.getByRole('textbox', { name: 'Repair your spelling' });
  const livesBefore = await page.locator('.legend-hud-lives').getAttribute('aria-label');
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 667, height: 375 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport); await page.waitForTimeout(150);
    const issue = await page.evaluate(() => {
      const top = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
      const bottom = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
      const rect = document.querySelector<HTMLElement>('input[aria-label="Repair your spelling"]')!.getBoundingClientRect();
      return rect.height < 48 || rect.top < top.bottom - 1 || rect.bottom > bottom.top + 1;
    });
    assert.equal(issue, false, `${viewport.width}x${viewport.height}: repair control outside playfield`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await repair.fill(word);
  await page.getByRole('button', { name: 'Check repair', exact: true }).click();
  await page.getByText('Repair complete. Your first-attempt mark is unchanged.').waitFor();
  assert.equal(await page.locator('.legend-hud-lives').getAttribute('aria-label'), livesBefore);
  assert.match(await page.locator('.game-question-card').innerText(), /0 marks/);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  assert.notEqual(await bench.getAttribute('data-word-id'), id);
  console.log('PASS spelling repair, unchanged first mark/lives, next word and four viewports');
} finally { await browser.close(); }
