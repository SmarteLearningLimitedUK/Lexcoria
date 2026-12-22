import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const browser = await (process.env.ENGLISH_QA_BROWSER === 'webkit' ? webkit : chromium).launch();
await mkdir('qa-artifacts/revision', { recursive: true });
try {
  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }, { width: 667, height: 375 }]) {
    const page = await browser.newPage({ viewport });
    page.setDefaultNavigationTimeout(60000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript({ content: `(() => {
      const state = { spoken: [], cancelled: 0, language: '' };
      window.revisionSpeechTest = state;
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: class { constructor(text) { this.text = text; } } });
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
        getVoices: () => [{ lang: 'en-GB' }],
        cancel: () => { state.cancelled++; },
        speak: utterance => { state.spoken.push(utterance.text); state.language = utterance.lang; }
      } });
    })();` });
    await page.goto(`${origin}/game/3/3`, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-word-id]').waitFor();
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
    assert.deepEqual(errors, [], 'Speech test setup must initialise without browser errors');
    const speech = () => page.evaluate(() => (window as unknown as { revisionSpeechTest: { spoken: string[]; cancelled: number; language: string } }).revisionSpeechTest);
    assert.equal((await speech()).spoken.length, 0, 'Audio must not start automatically');
    await page.getByRole('button', { name: 'Listen again', exact: true }).click();
    await page.waitForFunction(() => (window as unknown as { revisionSpeechTest: { spoken: string[] } }).revisionSpeechTest.spoken.length === 1);
    assert.equal((await speech()).spoken.length, 1);
    assert.equal((await speech()).language, 'en-GB');
    await page.getByRole('button', { name: 'Stop audio', exact: true }).click();
    assert.equal((await speech()).spoken.length, 1, 'Stopping must not trigger a new utterance');
    await page.getByRole('button', { name: 'Adult reader', exact: true }).click();
    await page.getByRole('button', { name: 'Back to question', exact: true }).click();
    await page.getByRole('textbox', { name: 'Your spelling' }).fill('test');
    if (viewport.width === 390) {
      await page.setViewportSize({ width: 390, height: 450 });
      await page.getByRole('textbox', { name: 'Your spelling' }).focus();
      await page.waitForTimeout(200);
      const fits = await page.locator('.revision-dictation-bench').evaluate(element => {
        const box = element.getBoundingClientRect(); const main = element.closest('.game-screen-main')!.getBoundingClientRect();
        return box.bottom <= main.bottom + 2 && box.top >= main.top - 2;
      });
      assert.ok(fits, 'Spelling input must fit when the keyboard reduces the visual viewport');
      await page.setViewportSize(viewport);
    }
    await page.getByRole('button', { name: 'Strike anvil', exact: true }).click();
    await page.screenshot({ path: `qa-artifacts/revision/spelling-feedback-${viewport.width}.png` });
    const before = (await speech()).cancelled;
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await page.locator('.lexcoria-island-root').waitFor();
    assert.ok((await speech()).cancelled > before, 'Leaving the game must cancel speech');
    assert.equal((await speech()).spoken.length, 1, 'Audio must not loop after navigation');
    assert.deepEqual(errors, []);
    await page.close();
  }
  const fallback = await browser.newPage({ viewport: { width: 320, height: 568 } });
  await fallback.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: undefined });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: undefined });
  });
  await fallback.goto(`${origin}/game/3/3`, { waitUntil: 'domcontentloaded' });
  await fallback.getByRole('button', { name: 'Adult reader', exact: true }).click();
  assert.ok(await fallback.getByRole('dialog').isVisible());
  await fallback.getByRole('button', { name: 'Back to question', exact: true }).click();
  await fallback.getByRole('button', { name: 'Listen again', exact: true }).click();
  assert.match(await fallback.locator('.revision-dictation-bench').getByRole('status').innerText(), /Audio is unavailable/);
  const fit = await fallback.locator('.revision-dictation-bench').evaluate(element => element.getBoundingClientRect().bottom <= element.closest('.game-screen-main')!.getBoundingClientRect().bottom + 2);
  assert.ok(fit, 'Fallback instructions must not overlap the footer');
  await fallback.close();
  console.log('PASS requested en-GB dictation, stop/unmount cancellation, no autoplay/loop, adult fallback, compact viewport and keyboard layout');
} finally { await browser.close(); }
