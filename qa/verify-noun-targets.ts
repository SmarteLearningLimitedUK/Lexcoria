import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { NOUN_PHRASE_BUILDER_QUESTIONS } from '../src/systems/content/english/satsSpec';

const browser = await chromium.launch();
const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript('window.__name = value => value');
  page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(60000);
  await page.goto(`${origin}/game/3/4`, { waitUntil: 'commit' });
  const stage = page.locator('[data-question-id]');
  await stage.waitFor();
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 667, height: 375 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport); await page.waitForTimeout(150);
    const issues = await page.evaluate(() => {
      const top = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
      const bottom = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
      return [...document.querySelectorAll<HTMLElement>('.lexcoria-draggable-choice, .lexcoria-phrase-slot')].flatMap(button => {
        const rect = button.getBoundingClientRect();
        return rect.width < 48 || rect.height < 48 || rect.top < top.bottom - 1 || rect.bottom > bottom.top + 1 || button.scrollHeight > button.clientHeight + 1 ? [button.innerText] : [];
      });
    });
    assert.deepEqual(issues, [], `${viewport.width}x${viewport.height}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const firstId = await stage.getAttribute('data-question-id');
  const first = NOUN_PHRASE_BUILDER_QUESTIONS.find(question => question.id === firstId)!;
  const distractor = first.modifiers.find(modifier => !first.correctSequence.includes(modifier))!;
  for (const word of [distractor, ...first.correctSequence.slice(0, 2)]) await page.locator('.lexcoria-draggable-choice').filter({ hasText: word }).click();
  await page.getByRole('button', { name: 'Lock target', exact: true }).click();
  await page.getByText(/Incorrect. Correct phrase:/).waitFor();
  await page.waitForFunction(previous => document.querySelector('[data-question-id]')?.getAttribute('data-question-id') !== previous, firstId);
  const secondId = await stage.getAttribute('data-question-id');
  const second = NOUN_PHRASE_BUILDER_QUESTIONS.find(question => question.id === secondId)!;
  for (const word of [second.correctSequence[2], second.correctSequence[0], second.correctSequence[1]]) await page.locator('.lexcoria-draggable-choice').filter({ hasText: word }).click();
  await page.getByRole('button', { name: 'Lock target', exact: true }).click();
  await page.getByText('Correct!', { exact: true }).waitFor();
  console.log('PASS target description, distractor rejection, answer sequence and four layouts');
} finally { await browser.close(); }
