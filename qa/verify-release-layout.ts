import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, webkit, type Locator, type Page } from 'playwright';
import { installIOSAccountFixture } from './fixtures/ios-account-fixture';
import { STORY_SEQUENCER_QUESTIONS } from '../src/systems/content/english/satsSpec';

const origin = process.env.ENGLISH_QA_URL ?? 'http://127.0.0.1:3013';
const engine = process.env.ENGLISH_QA_BROWSER === 'webkit' ? webkit : chromium;
const output = `qa-artifacts/release-layout/${engine.name()}`;
const browser = await engine.launch();
await mkdir(output, { recursive: true });

async function open(page: Page, route: string, seed = 1) {
  await page.goto(`${origin}${route}?layoutSeed=${seed}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.game-screen-layout').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
}

async function fullHitTargets(locator: Locator) {
  return locator.evaluateAll(elements => elements.map(element => {
    const rect = element.getBoundingClientRect();
    const hit = [2, rect.height / 2, rect.height - 2].every(offset =>
      element.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + offset)));
    return { label: element.textContent?.trim(), width: rect.width, height: rect.height, hit };
  }));
}

try {
  const context = await browser.newContext({ viewport: { width: 667, height: 375 }, hasTouch: true, reducedMotion: 'reduce' });
  await context.route('**/*', route => new URL(route.request().url()).origin === new URL(origin).origin
    ? route.continue() : route.abort());
  await installIOSAccountFixture(context, 'mochi', { origin: process.env.ENGLISH_QA_ACCOUNT_ORIGIN });
  await context.addInitScript(() => {
    let seed = Number(new URL(location.href).searchParams.get('layoutSeed')) || 1;
    Math.random = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;
  });
  const page = await context.newPage();
  const kitten = STORY_SEQUENCER_QUESTIONS.find(item => item.passageTitle === 'The Lost Kitten')!;
  const storyStates = [];
  for (let attempt = 0; attempt < 50; attempt++) {
    await open(page, '/game/4/3', 1307 + 251 * attempt);
    if (await page.getByRole('button', { name: kitten.events[0], exact: true }).count()) break;
  }
  // A long first entry increases the rail height while three choices still need two rows.
  const firstSlot = page.locator('.lexcoria-sequence-slot').first();
  await page.getByRole('button', { name: 'Ravi carried the kitten to the house', exact: true }).tap();
  await firstSlot.tap();
  const remaining = await fullHitTargets(page.locator('.story-dispatch-bank button:visible'));
  assert.equal(remaining.length, 3);
  assert.ok(remaining.every(button => button.hit), JSON.stringify(remaining));
  await firstSlot.tap();
  await firstSlot.tap();
  for (const [slot, event] of kitten.correctOrder.entries()) {
    const targets = await fullHitTargets(page.locator('.story-dispatch-bank button:visible'));
    assert.equal(targets.length, 4 - slot);
    storyStates.push(targets);
    assert.ok(targets.every(button => button.hit && button.height >= 44), JSON.stringify(targets));
    if (slot === 3) await page.screenshot({ path: output + '/story-remaining-event.png' });
    await page.getByRole('button', { name: kitten.events[event], exact: true }).tap();
    await page.locator('.lexcoria-sequence-slot').nth(slot).tap();
    await page.getByRole('button', { name: `Position ${slot + 1}: ${kitten.events[event]}`, exact: true }).waitFor();
  }
  await page.getByRole('button', { name: 'Play the sequence' }).tap();
  await page.getByRole('button', { name: kitten.causeOptions[0], exact: true }).tap();
  await page.getByRole('button', { name: 'Lock the cause' }).tap();
  await page.getByRole('status').filter({ hasText: 'Correct order and cause!' }).waitFor();

  const authorWidths = new Map<string, number>();
  for (let attempt = 0; attempt < 50 && authorWidths.size < 3; attempt++) {
    await open(page, '/game/2/5', 1307 + 251 * attempt);
    const original = page.locator('.author-book-pages button').first();
    if (!(await original.count())) continue;
    const fit = await original.evaluate(button => {
      const word = button.querySelector('strong')!;
      const range = document.createRange();
      range.selectNodeContents(word);
      const text = range.getBoundingClientRect();
      const box = button.getBoundingClientRect();
      return { word: word.textContent!, padding: Math.min(text.left - box.left, box.right - text.right) };
    });
    assert.ok(fit.padding >= 1, JSON.stringify(fit));
    if (!authorWidths.has(fit.word)) await page.screenshot({ path: output + '/book-' + fit.word + '.png' });
    authorWidths.set(fit.word, fit.padding);
  }
  assert.equal(authorWidths.size, 3);

  await page.setViewportSize({ width: 1024, height: 768 });
  // Exercise a five-choice evidence question. The previous/next controls
  // stay mounted on shorter lists too, so count only answer buttons.
  for (let attempt = 0; attempt < 50; attempt++) {
    await open(page, '/game/4/1', 1307 + 251 * attempt);
    if (await page.locator('.revision-paper-options .sats-answer-btn').count() === 5) break;
  }
  const answers = page.locator('.revision-paper-options .sats-answer-btn');
  await answers.first().waitFor();
  const reading = await fullHitTargets(answers);
  assert.equal(reading.length, 5);
  assert.ok(reading.every(choice => choice.hit && choice.height >= 44), JSON.stringify(reading));
  await answers.last().tap();
  assert.equal(await answers.last().getAttribute('aria-pressed'), 'true');
  await page.screenshot({ path: output + '/ipad-reading-choices.png' });

  const boardResults = [];
  for (const [width, height] of [[320, 568], [375, 667]]) {
    await page.setViewportSize({ width, height });
    await open(page, '/game/3/2');
    const trigger = page.getByRole('button', { name: 'Open on-screen working board' });
    await trigger.tap();
    const dialog = page.getByRole('dialog');
    const targets = await fullHitTargets(dialog.getByRole('button', { name: /^Add / }));
    assert.equal(targets.length, 11);
    assert.ok(targets.every(key => key.width >= 48 && key.height >= 48 && key.hit), JSON.stringify(targets));
    await page.screenshot({ path: output + '/board-' + width + '.png' });
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Open on-screen working board');
    boardResults.push({ width, height, targets, focusRestored: true });
  }
  await writeFile(output + '/results.json', JSON.stringify({ storyStates, authorWidths: Object.fromEntries(authorWidths), reading, boardResults }, null, 2));
  console.log(engine.name(), 'passed compact event placement, book text insets, tablet answers, working board targets and touch-to-keyboard focus restoration');
} finally {
  await browser.close();
}
