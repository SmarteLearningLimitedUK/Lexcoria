import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, type Locator, type Page } from 'playwright';
import { EVIDENCE_HUNTER_QUESTIONS, STORY_SEQUENCER_QUESTIONS } from '../src/systems/content/english/satsSpec';
import { getPunctuationPanicQuestions } from '../src/systems/content/english/punctuationPanic';
import { installIOSAccountFixture } from './fixtures/ios-account-fixture';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4812';
const output = 'qa-artifacts/interactive-playfields';
await mkdir(output, { recursive: true });
const browser = await chromium.launch();

async function open(page: Page, key: string, route: string) {
  await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
  await page.locator(`.game-screen-layout[data-game="${key}"]`).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
}

async function fit(page: Page, selector: string, scenario: string) {
  const errors = await page.locator(selector).evaluateAll(elements => {
    const hud = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
    const dock = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
    const problems: string[] = [];
    for (const item of elements) {
      const bounds = item.getBoundingClientRect();
      if (!bounds.width || !bounds.height || getComputedStyle(item).visibility === 'hidden') continue;
      const description = item.getAttribute('aria-label') || item.textContent;
      if (bounds.top < hud.bottom - 1 || bounds.bottom > dock.top + 1 || bounds.left < 0 || bounds.right > innerWidth + 1) problems.push(`Outside playfield: ${description}`);
      const playfield = item.closest('.game-screen-main')?.getBoundingClientRect();
      if (playfield && (bounds.top < playfield.top - 1 || bounds.bottom > playfield.bottom + 1)) problems.push(`Clipped by playfield: ${description} (${Math.round(bounds.top)}–${Math.round(bounds.bottom)} vs ${Math.round(playfield.top)}–${Math.round(playfield.bottom)})`);
      if (item.tagName === 'BUTTON' && (bounds.height < 43.5 || bounds.width < 43.5)) problems.push(`Small target: ${description}`);
      if (item.scrollWidth > item.clientWidth + 4 || item.scrollHeight > item.clientHeight + 4) problems.push(`Clipped: ${description}`);
    }
    return problems;
  });
  assert.deepEqual(errors, [], scenario);
}

async function dragTile(page: Page, from: Locator, to: Locator, touch: boolean) {
  if (!touch) {
    await from.dragTo(to, { timeout: 7000 });
    return;
  }
  const source = (await from.boundingBox())!;
  const target = (await to.boundingBox())!;
  const originX = source.x + source.width / 2;
  const originY = source.y + source.height / 2;
  const destinationX = target.x + target.width / 2;
  const destinationY = target.y + target.height / 2;
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: originX, y: originY }] });
    for (let step = 1; step <= 10; step++) {
      const x = originX + (destinationX - originX) * step / 10;
      const y = originY + (destinationY - originY) * step / 10;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally {
    await cdp.detach();
  }
}

try {
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 667, height: 375 }]) {
    const touch = viewport.width === 390;
    const page = await browser.newPage({ viewport, reducedMotion: 'reduce', hasTouch: touch });
    if (process.env.ENGLISH_QA_NATIVE_ACCOUNT === 'true') await installIOSAccountFixture(page.context(), 'mochi');
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));

    await open(page, 'evidence_hunter', '/game/2/2');
    for (let round = 0; round < 3; round++) {
      const id = await page.locator('.evidence-hunter-main').getAttribute('data-question-id');
      const question = EVIDENCE_HUNTER_QUESTIONS.find(candidate => candidate.id === id)!;
      const clue = page.locator('.evidence-hunter-main .game-question-card');
      const initialClue = await clue.boundingBox();
      const lines = page.locator('.evidence-source-line');
      await lines.last().click();
      assert.equal(await lines.last().getAttribute('aria-pressed'), 'true');
      await lines.last().click();
      assert.equal(await lines.last().getAttribute('aria-pressed'), 'false');
      assert.deepEqual(await clue.boundingBox(), initialClue, 'Pinning and scrolling keep the clue in place');
      const wrong = question.sentences.findIndex((_, index) => !question.answerIndices.includes(index));
      const selected = round === 1 ? [wrong] : question.answerIndices;
      for (const index of selected) await lines.nth(index).click();
      if (round === 0) await page.screenshot({ path: `${output}/evidence-${viewport.width}.png` });
      await page.getByRole('button', { name: 'Seal evidence', exact: true }).click();
      assert.equal(await page.locator('.evidence-source-line[data-mark="proof"]').count(), question.answerIndices.length);
      assert.equal(await page.locator('.evidence-source-line[data-mark="miss"]').count(), round === 1 ? 1 : 0);
      await fit(page, '.evidence-dossier,.evidence-dossier-status,.evidence-hunter-main .game-question-card', 'Evidence feedback fits');
      await page.getByRole('button', { name: round === 2 ? 'Close the case' : 'Next clue', exact: true }).click();
    }
    await page.getByRole('button', { name: 'Close results', exact: true }).waitFor();
    console.log(`PASS ${viewport.width}: pinned proof, correction and case completion`);

    await open(page, 'story_sequencer', '/game/4/3');
    const events = await page.locator('.story-dispatch-event').allTextContents();
    const story = STORY_SEQUENCER_QUESTIONS.find(item => item.events.every(event => events.includes(event)))!;
    assert.ok(story, 'Use the real story loaded by the game');
    const slots = page.locator('.lexcoria-sequence-slot');
    const exactEvent = (index: number) => page.getByRole('button', { name: story.events[index], exact: true });
    await dragTile(page, exactEvent(story.correctOrder[0]), slots.nth(1), touch);
    assert.ok((await slots.nth(1).textContent())!.includes(story.events[story.correctOrder[0]]));
    await slots.nth(1).click();
    await slots.nth(0).click();
    for (let index = 1; index < 4; index++) {
      await exactEvent(story.correctOrder[index]).click();
      await slots.nth(index).click();
      await fit(page, '.lexcoria-sequence-slot,.story-dispatch-bank button,.story-dispatch-field .game-question-card', 'Available and loaded events fit');
      if (index === 1) await page.screenshot({ path: `${output}/timeline-${viewport.width}.png` });
    }
    await fit(page, '.lexcoria-sequence-slot,.story-dispatch-field .game-question-card', 'Loaded timeline fits');
    await page.getByRole('button', { name: 'Play the sequence', exact: true }).click();
    await page.getByRole('button', { name: story.causeOptions[0], exact: true }).click();
    await fit(page, '.story-dispatch-bank button,.story-dispatch-field .game-question-card', 'Cause options fit');
    await page.getByRole('button', { name: 'Lock the cause', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Correct order and cause!' }).waitFor();
    console.log(`PASS ${viewport.width}: drag to a specified slot, move by tap, play and confirm cause`);

    const punctuationRounds = getPunctuationPanicQuestions(2);
    await open(page, 'punctuation_panic', '/game/1/7');
    for (let round = 0; round < punctuationRounds.length; round++) {
      const id = await page.locator('.english-punctuation-playfield').getAttribute('data-question-id');
      const problem = punctuationRounds.find(item => item.id === id)!;
      const gaps = problem.parts.filter(part => typeof part !== 'string');
      const cast = page.getByRole('button', { name: 'Cast spell', exact: true });
      assert.ok(await cast.isDisabled(), 'A spell must not fire with missing marks');
      for (const [index, gap] of gaps.entries()) {
        const tray = page.locator('.punctuation-cast-tray');
        const choice = tray.getByRole('button', { name: gap.correct || 'No mark', exact: true });
        if (round === 0 && index === 0) await dragTile(page, choice, page.locator(`.english-punctuation-line [data-placement-target="${index}"]`), touch);
        else await choice.click();
        assert.equal(await page.locator(`.english-punctuation-line [data-placement-target="${index}"]`).getAttribute('data-punctuation-value'), gap.correct);
        await fit(page, '.punctuation-cast-tray button,.english-punctuation-line button,.punctuation-spell-workbench', `Punctuation ${id} filled through gap ${index + 1}`);
      }
      if (id === 'pp-008') await page.screenshot({ path: `${output}/spell-${viewport.width}.png` });
      const healthBar = page.getByRole('progressbar', { name: 'Punctuation Phantom health' });
      const before = Number(await healthBar.getAttribute('aria-valuenow'));
      await cast.click();
      await page.getByRole('status').filter({ hasText: /Punctuation fixed/ }).waitFor();
      if (before > 0) assert.ok(Number(await healthBar.getAttribute('aria-valuenow')) < before);
      if (round < punctuationRounds.length - 1) await page.waitForFunction(previous => document.querySelector('.english-punctuation-playfield')?.getAttribute('data-question-id') !== previous, id);
    }
    await page.getByRole('button', { name: 'Close results', exact: true }).waitFor();
    assert.deepEqual(errors, []);
    console.log(`PASS ${viewport.width}: placed marks, no-mark choice and the spell results for Punctuation Panic Level 2`);
    await page.close();
  }
} finally {
  await browser.close();
}
