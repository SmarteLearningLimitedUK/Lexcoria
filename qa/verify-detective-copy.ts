import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { TEXT_DETECTIVE_LEVELS } from '../src/systems/content/english/satsSpec';
import { containsPassageQuote, normalizePassageQuote } from '../src/utils/exactPassageQuote';
import { selectPassageQuote } from './fixtures/select-passage-quote';

assert.ok(containsPassageQuote('She met Mr Patel at the gate.', 'Mr Patel'));
assert.ok(!containsPassageQuote('The gate was closed.', 'he'));
assert.ok(!containsPassageQuote("He's at the gate.", 'He'));
assert.ok(containsPassageQuote("The note said: 'Meet at three o'clock.'", "Three o'clock"));
assert.equal(normalizePassageQuote("three o'clock.'"), "three o'clock");
assert.equal(normalizePassageQuote(' “Monday\nMorning.” '), 'monday morning');
assert.equal(normalizePassageQuote('THREE O’CLOCK'), "three o'clock");

const browser = await chromium.launch();
const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  // The default case picker chooses the first case with this deterministic random value.
  await page.addInitScript('window.__name = value => value; Math.random = () => 0.01');
  page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(60000);
  let completedClues = 0;
  {
    await page.goto(`${origin}/game/2/6`, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-question-id]').waitFor();
    await page.getByRole('button', { name: 'Copy answer', exact: true }).waitFor();
    const id = await page.locator('[data-question-id]').getAttribute('data-question-id');
    const level = TEXT_DETECTIVE_LEVELS.find(item => item.questions.some(question => question.id === id))!;
    assert.equal(level.questions.length, 8);
    const question = level.questions.find(item => item.id === id)!;
    const answer = question.options[question.correctAnswerIndex];
    assert.ok(containsPassageQuote(level.passageText, answer));
    await page.getByRole('button', { name: 'Copy answer', exact: true }).click();
    await page.getByRole('button', { name: 'Open passage' }).click();
    await page.getByRole('button', { name: 'Close passage' }).click();
    const picker = page.locator('.passage-quote-picker');
    const words = await picker.locator('[data-word-index]').allTextContents();
    const alternative = words.find(word => word.length > 3 && normalizePassageQuote(word) !== normalizePassageQuote(answer) && containsPassageQuote(level.passageText, word))!;
    const livesBefore = await page.locator('.legend-hud-lives').getAttribute('aria-label');
    await selectPassageQuote(picker, alternative);
    if (answer.trim().split(/\s+/).length > 1) await selectPassageQuote(picker, alternative);
    await page.getByRole('button', { name: 'File clue', exact: true }).click();
    await page.getByText(/That quote is in the passage/).waitFor();
    assert.equal(await page.locator('.legend-hud-lives').getAttribute('aria-label'), livesBefore);
    await selectPassageQuote(picker, answer);
    for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 667, height: 375 }, { width: 768, height: 1024 }]) {
      await page.setViewportSize(viewport); await page.waitForTimeout(150);
      const fits = await page.evaluate(() => {
        const top = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
        const bottom = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
        const rect = document.querySelector<HTMLElement>('.passage-quote-picker')!.getBoundingClientRect();
        return rect.height >= 48 && rect.top >= top.bottom - 1 && rect.bottom <= bottom.top + 1;
      });
      assert.ok(fits, `${viewport.width}x${viewport.height}: quote picker outside playfield`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'File clue', exact: true }).click();
    await page.getByText('Clue solved! The answer is in the case file.').waitFor();
    const clues = new Set([id]);
    while (clues.size < level.questions.length) {
      await page.waitForFunction(previous => document.querySelector('[data-question-id]')?.getAttribute('data-question-id') !== previous, [...clues].at(-1));
      const nextId = await page.locator('[data-question-id]').getAttribute('data-question-id');
      const next = level.questions.find(item => item.id === nextId);
      assert.ok(next && !clues.has(nextId), `Unexpected or repeated clue ${nextId}`);
      clues.add(nextId);
      await page.getByRole('button', { name: next.options[next.correctAnswerIndex], exact: true }).click();
      await page.getByRole('button', { name: 'File clue', exact: true }).click();
      await page.getByText('Clue solved! The answer is in the case file.').waitFor();
    }
    await page.getByRole('button', { name: 'Close results', exact: true }).waitFor();
    completedClues = clues.size;
  }
  assert.ok(completedClues, 'An eligible literal-copy question appeared and the case completed');
  console.log(`PASS ${completedClues}-clue case: literal-copy retry, exact copy, reopenable passage, results and four layouts`);
} finally { await browser.close(); }
