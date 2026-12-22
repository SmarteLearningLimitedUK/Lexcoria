import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { STORY_SEQUENCER_QUESTIONS } from '../src/systems/content/english/satsSpec';
import { artworkInsetIssues } from './assert-artwork-insets';

assert.ok(STORY_SEQUENCER_QUESTIONS.length >= 9);
for (const question of STORY_SEQUENCER_QUESTIONS) {
  assert.equal(new Set(question.correctOrder).size, 4);
  assert.equal(new Set(question.causeOptions).size, 2);
  assert.ok(question.causeQuestion && question.passageText);
}
const browser = await chromium.launch();
const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript('window.__name = value => value');
  page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${origin}/game/4/3`, { waitUntil: 'commit' });
  await page.locator('[data-sequence-stage="order"]').waitFor();
  const seen = new Set<string>();
  for (let round = 0; round < 3; round++) {
    const openBook = page.getByRole('button', { name: 'Open passage', exact: true });
    const title = (await openBook.getAttribute('title'))?.replace('Open passage: ', '');
    const question = STORY_SEQUENCER_QUESTIONS.find(item => item.passageTitle === title)!;
    assert.ok(question); assert.ok(!seen.has(question.id)); seen.add(question.id);
    for (const [slot, position] of question.correctOrder.entries()) {
      await page.locator('.story-dispatch-bank').getByRole('button', { name: question.events[position], exact: true }).click();
      await page.locator(`.lexcoria-sequence-rail [data-placement-target="${slot}"]`).click();
    }
    await page.getByRole('button', { name: 'Play the sequence', exact: true }).click();
    assert.equal(await page.locator('[data-sequence-stage]').getAttribute('data-sequence-stage'), 'cause');
    await page.getByRole('button', { name: 'Open passage' }).click();
    await page.getByRole('button', { name: 'Close passage' }).click();
    if (round === 0) {
      for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 667, height: 375 }, { width: 768, height: 1024 }]) {
        await page.setViewportSize(viewport); await page.waitForTimeout(150);
        const issues = await page.evaluate(() => {
          const top = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
          const bottom = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
          return [...document.querySelectorAll<HTMLElement>('[data-sequence-stage="cause"] .story-dispatch-bank button')].flatMap(button => {
            const bounds = button.getBoundingClientRect();
            return bounds.height < 48 || bounds.top < top.bottom - 1 || bounds.bottom > bottom.top + 1 || button.scrollHeight > button.clientHeight + 1 ? [button.innerText] : [];
          });
        });
        assert.deepEqual(issues, [], `${viewport.width}x${viewport.height}`);
        assert.deepEqual(await artworkInsetIssues(page), [], `Text insets at ${viewport.width}x${viewport.height}`);
        if (viewport.width === 667) {
          const safeArea = await page.addStyleTag({ content: ':root { --shell-safe-left: 44px; --shell-safe-right: 44px; --shell-safe-bottom: 21px; }' });
          await openBook.click();
          const passage = page.getByRole('dialog', { name: `${title} passage` });
          await passage.locator('.lexcoria-book-cover-title').waitFor();
          assert.equal(await passage.locator('.lexcoria-book-cover-title').innerText(), title);
          await page.getByRole('button', { name: 'Close passage' }).click();
          assert.deepEqual(await artworkInsetIssues(page), [], 'Landscape safe area');
          await safeArea.evaluate((style: HTMLStyleElement) => style.remove());
        }
      }
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await page.getByRole('button', { name: question.causeOptions[round === 1 ? 1 : 0], exact: true }).click();
    await page.getByRole('button', { name: 'Lock the cause', exact: true }).click();
    await page.getByText(round === 1 ? `Check the timeline and clue: ${question.causeOptions[0]}` : 'Correct order and cause!').waitFor();
    if (round < 2) await page.locator('[data-sequence-stage="order"]').waitFor();
  }
  await page.getByRole('button', { name: 'Close results', exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS three shuffled stories, cause marking, feedback, book access and four viewports');
} finally { await browser.close(); }
