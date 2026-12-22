import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4199';
const browser = await chromium.launch();
try {
  for (const motion of ['no-preference', 'reduce'] as const) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: motion });
    await page.goto(`${origin}/game/2/6`, { waitUntil: 'domcontentloaded' });
    await page.locator('.game-screen-layout').waitFor();
    const card = page.locator('.game-question-card').first();
    await card.waitFor();
    const colors = await card.evaluate(element => ({ background: getComputedStyle(element).backgroundImage, text: getComputedStyle(element.querySelector('.game-question-copy')!).color }));
    assert.ok(colors.background.includes('gradient'), 'Question uses the shared illustrated-shell panel');
    assert.notEqual(colors.text, 'rgb(41, 32, 57)', 'Question text must not retain dark parchment ink');
    await page.locator('.sats-answer-btn').first().click();
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    const correct = page.locator('button.sats-answer-btn--correct').first();
    await correct.waitFor();
    const animation = await correct.evaluate(element => ({ name: getComputedStyle(element).animationName, duration: getComputedStyle(element).animationDuration }));
    if (motion === 'reduce') assert.equal(animation.duration, '0s');
    else assert.equal(animation.name, 'english-answer-success');
    await page.close();
  }
  const compact = await browser.newPage({ viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  await compact.goto(`${origin}/game/1/1`, { waitUntil: 'domcontentloaded' });
  await compact.locator('.game-screen-layout').waitFor();
  await compact.evaluate(() => document.fonts.ready);
  await compact.screenshot({ path: 'qa-artifacts/current-scenes/grammar-320.png' });
  const geometry = await compact.evaluate(() => {
    const main = document.querySelector('.game-screen-main')!.getBoundingClientRect();
    const field = document.querySelector('[data-gameplay-content-viewport]')!.getBoundingClientRect();
    const answers = [...document.querySelectorAll('.sats-answer-btn')].map(element => element.getBoundingClientRect().toJSON());
    const book = document.querySelector('.manuscript-book')!.getBoundingClientRect();
    const choices = document.querySelector('.manuscript-choices')!.getBoundingClientRect();
    return { main: main.toJSON(), field: field.toJSON(), answers, book: book.toJSON(), choices: choices.toJSON() };
  });
  assert.ok(geometry.book.bottom <= geometry.choices.top + 1, 'Sentence workbench must not overlap answer choices');
  assert.ok(geometry.answers.every(answer => answer.height >= 48 && answer.bottom <= geometry.field.bottom + 1), 'Answers must fit in the playfield with touch-friendly targets');
  await compact.goto(`${origin}/game/2/1`, { waitUntil: 'domcontentloaded' });
  await compact.locator('.game-screen-layout').waitFor();
  await compact.screenshot({ path: 'qa-artifacts/current-scenes/inference-320.png' });
  const reading = await compact.evaluate(() => Object.fromEntries(['.game-screen-layout', '.game-screen-main', '.game-question-card', '[data-gameplay-content-viewport]'].map(selector => [selector, document.querySelector(selector)?.getBoundingClientRect().toJSON()])));
  console.log('320px reading geometry:', JSON.stringify(reading));
  await compact.goto(`${origin}/game/1/6`, { waitUntil: 'domcontentloaded' });
  await compact.locator('.game-screen-layout').waitFor();
  await compact.screenshot({ path: 'qa-artifacts/current-scenes/punctuation-320.png' });
  await compact.goto(`${origin}/game/3/4`, { waitUntil: 'domcontentloaded' });
  await compact.locator('.game-screen-layout').waitFor();
  await compact.screenshot({ path: 'qa-artifacts/current-scenes/noun-phrase-320.png' });
  await compact.goto(`${origin}/game/4/3`, { waitUntil: 'domcontentloaded' });
  await compact.locator('.game-screen-layout').waitFor();
  await compact.screenshot({ path: 'qa-artifacts/current-scenes/sequencer-320.png' });
  await compact.close();
  const landscape = await browser.newPage({ viewport: { width: 667, height: 375 }, reducedMotion: 'reduce' });
  await landscape.goto(`${origin}/game/4/4`, { waitUntil: 'domcontentloaded' });
  await landscape.locator('.game-screen-layout').waitFor();
  for (let attempt = 0; attempt < 20 && !await landscape.locator('.lexcoria-statement-context').count(); attempt++) {
    await landscape.reload({ waitUntil: 'domcontentloaded' });
    await landscape.locator('.game-screen-layout').waitFor();
  }
  assert.ok(await landscape.locator('.lexcoria-statement-context').count(), 'Exercise the longer statement context');
  const landscapeGeometry = await landscape.evaluate(() => ({
    question: document.querySelector('.game-question-card')!.getBoundingClientRect().toJSON(),
    actions: document.querySelector('.game-screen-bottom')!.getBoundingClientRect().toJSON(),
  }));
  assert.ok(landscapeGeometry.question.bottom <= landscapeGeometry.actions.top + 1, 'Landscape question must not overlap the action row');
  await landscape.screenshot({ path: 'qa-artifacts/current-scenes/fact-fiction-667.png' });
  await landscape.close();
  const map = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await map.goto(`${origin}/map`, { waitUntil: 'domcontentloaded' });
  const island = map.getByRole('button', { name: 'Select GPS Grounds' });
  await island.click();
  await map.getByRole('button', { name: 'Close island details' }).click();
  await island.click();
  assert.ok(await map.getByRole('button', { name: 'Explore Island' }).isVisible(), 'Island remains selectable after closing its details');
  await map.close();
  console.log('PASS fantasy question styling and real answer feedback with normal and reduced motion');
} finally { await browser.close(); }
