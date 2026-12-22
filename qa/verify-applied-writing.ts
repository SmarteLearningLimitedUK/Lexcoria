import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { SPELLING_RULE_ENTRIES, statutoryEntries } from '../src/systems/content/english/spellingBank';
import { WORD_APPLICATIONS } from '../src/systems/content/english/writingApplications';
import { containsPassageQuote } from '../src/utils/exactPassageQuote';
import { SURGERY_MISSIONS, CIRCUIT_MISSIONS, SUMMIT_MISSIONS, makeSurgeryRun } from '../src/systems/content/english/varietyMissions';
import { ROYAL_LETTERS } from '../src/systems/content/english/royalLetters';
import { PUNCTUATION_MASTERY_QUESTIONS } from '../src/systems/content/english/satsSpec';
import { TENSE_TIMELINE_ROUNDS } from '../src/systems/content/english/tenseTimeline';
import { installIOSAccountFixture } from './fixtures/ios-account-fixture';

for (const [word, task] of Object.entries(WORD_APPLICATIONS)) {
  assert.ok(containsPassageQuote(task.model, word), word);
  assert.ok(task.purpose.includes(word), word);
}
for (const bank of [SURGERY_MISSIONS, CIRCUIT_MISSIONS, ROYAL_LETTERS, TENSE_TIMELINE_ROUNDS]) {
  assert.equal(new Set(bank.map(item => item.id)).size, bank.length);
}
for (let attempt = 0; attempt < 100; attempt++) {
  const run = makeSurgeryRun();
  assert.equal(run.length, 6);
  assert.ok(run.every(Boolean));
  for (const source of run.slice(0, 3)) {
    const transfer = run.slice(3).find(item => item.transferOf === source.id);
    assert.ok(transfer && transfer.pieces.join(' ') !== source.pieces.join(' '));
  }
}
const browser = await (process.env.LEXCORIA_IOS_QA_ENGINE === 'webkit' ? webkit : chromium).launch();
const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4220';
const entries = [...SPELLING_RULE_ENTRIES, ...statutoryEntries('Y34'), ...statutoryEntries('Y56')];
try {
  if (process.env.ENGLISH_QA_NATIVE_ACCOUNT === 'true') {
    const context = await browser.newContext();
    await installIOSAccountFixture(context, 'mochi', { signedIn: false });
    const login = await context.newPage();
    await login.goto(origin + '/account/login', { waitUntil: 'domcontentloaded' });
    await login.getByRole('button', { name: 'Sign in', exact: true }).waitFor();
    assert.equal(await login.getByRole('link', { name: 'Back to adventure' }).count(), 0);
    await context.close();
    console.log('PASS signed-out parent starts on a reachable sign-in form');
  }
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  if (process.env.ENGLISH_QA_NATIVE_ACCOUNT === 'true') await installIOSAccountFixture(page.context(), 'mochi');
  page.setDefaultNavigationTimeout(60000);
  const openGame = (path: string) => page.evaluate(path => {
    history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(origin + '/game/3/3');
  const bench = page.locator('[data-word-id]');
  await bench.waitFor();
  const id = await bench.getAttribute('data-word-id');
  const entry = entries.find(item => item.id === id)!;
  assert.ok(entry);
  await page.getByRole('textbox', { name: 'Your spelling', exact: true }).fill(entry.word);
  await page.getByRole('button', { name: 'Strike anvil', exact: true }).click();
  const lives = await page.locator('.legend-hud-lives').getAttribute('aria-label');
  const score = await page.locator('.game-question-card').innerText();
  const progressBefore = await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage).filter(([key]) => /revision/i.test(key)))));
  await page.getByRole('button', { name: 'Use word', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Put your word to work' });
  await dialog.waitFor();
  assert.match(await dialog.innerText(), /ungraded practice/i);
  const writing = dialog.getByRole('textbox', { name: 'Your application writing' });
  const model = dialog.getByRole('button', { name: /^(Compare with an example|Review your writing)$/ });
  assert.ok(await model.isDisabled());
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 667, height: 375 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport);
    await page.waitForTimeout(120);
    const bounds = await dialog.boundingBox();
    assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= viewport.width + 1 && bounds.y + bounds.height <= viewport.height + 1);
    await writing.fill(`A different sentence with ${entry.word}.`);
    assert.match(await dialog.innerText(), /does not tell us whether you used it correctly/);
    await model.click();
    assert.match(await dialog.innerText(), /different and still be valid/);
    assert.equal(await dialog.locator('.sats-answer-btn--incorrect, .sats-answer-btn--correct').count(), 0);
    await dialog.getByRole('button', { name: 'Hide review' }).click();
  }
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.legend-hud-lives').getAttribute('aria-label'), lives);
  assert.equal(await page.locator('.game-question-card').innerText(), score);
  assert.equal(await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage).filter(([key]) => /revision/i.test(key))))), progressBefore);
  await page.getByRole('button', { name: 'Use word', exact: true }).click();
  assert.equal(await writing.inputValue(), '');
  await writing.fill('A different sentence.');
  assert.match(await dialog.innerText(), /This is not a mark/);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Next rune', exact: true }).click();
  assert.notEqual(await bench.getAttribute('data-word-id'), id);

  await page.setViewportSize({ width: 390, height: 844 });
  await openGame('/game/2/4');
  const stage = page.locator('[data-mission-id]');
  await stage.waitFor();
  const missionId = await stage.getAttribute('data-mission-id');
  const mission = SUMMIT_MISSIONS.find(item => item.id === missionId)!;
  assert.ok(mission);
  const summitLives = await page.locator('.legend-hud-lives').getAttribute('aria-label');
  await page.getByRole('button', { name: 'Open passage', exact: true }).click();
  const passage = page.getByRole('dialog');
  await passage.waitFor();
  assert.equal(await passage.getByRole('textbox').count(), 0);
  assert.equal(await passage.getByRole('button', { name: /write a summary/i }).count(), 0);
  await page.keyboard.press('Escape');
  assert.equal(await stage.getAttribute('data-mission-id'), missionId);
  assert.equal(await stage.getAttribute('data-result'), 'playing');
  for (const id of mission.essential) {
    await page.getByRole('group', { name: 'Story details' }).getByRole('button', { name: mission.facts[id], exact: true }).click();
  }
  await page.getByRole('button', { name: /tap or swipe up to climb/i }).click();
  assert.equal(await stage.getAttribute('data-result'), 'correct');
  assert.equal(await page.locator('.legend-hud-lives').getAttribute('aria-label'), summitLives);
  console.log('PASS ungraded spelling application and selectable story summary');
  for (const viewport of [{ width: 320, height: 568 }, { width: 667, height: 375 }]) {
    await page.setViewportSize(viewport);
    await openGame('/game/3/6');
    const letterStage = page.locator('[data-puzzle-id]');
    await letterStage.waitFor();
    const seen = new Set<string>();
    for (let index = 0; index < ROYAL_LETTERS.length; index++) {
      const id = await letterStage.getAttribute('data-puzzle-id');
      const letter = ROYAL_LETTERS.find(item => item.id === id)!;
      assert.ok(letter && !seen.has(letter.id)); seen.add(letter.id);
      const answer = page.getByRole('group', { name: 'Word tiles' }).getByRole('button', { name: letter.tokens[letter.answer[0]], exact: true });
      await answer.click();
      assert.ok((await page.locator('.adventure-letter-preview').innerText()).includes(letter.sentence.replace(letter.target!, letter.tokens[letter.answer[0]])));
      await page.getByRole('button', { name: 'Send letter', exact: true }).click();
      assert.equal(await letterStage.getAttribute('data-result'), 'success');
      if (index + 1 < ROYAL_LETTERS.length) await page.waitForFunction(previous => document.querySelector('[data-puzzle-id]')?.getAttribute('data-puzzle-id') !== previous, id);
    }
    const results = page.getByRole('dialog', { name: 'Level results' });
    await results.waitFor();
    const timeTile = results.locator('.legend-result-stat').filter({ hasText: 'Time Taken' });
    const duration = (await timeTile.innerText()).match(/(\d+):(\d{2})/);
    assert.ok(duration && Number(duration[1]) * 60 + Number(duration[2]) > 0, 'Elapsed play time must be positive after a full run');
    await results.getByRole('button', { name: 'Map', exact: true }).click();
    await page.waitForURL('**/map');
    console.log('PASS results duration', duration?.[0], 'and Map opens the world map');
    await openGame('/game/1/6');
    const plate = page.locator('.engraving-press');
    await plate.waitFor();
    const plates = new Set<string>();
    for (let index = 0; index < PUNCTUATION_MASTERY_QUESTIONS.length; index++) {
      const id = await plate.getAttribute('data-question-id');
      const question = PUNCTUATION_MASTERY_QUESTIONS.find(item => item.id === id)!;
      assert.ok(question && !plates.has(question.id)); plates.add(question.id);
      for (const [position, slot] of question.parts.filter(part => typeof part !== 'string').entries()) {
        await plate.locator(`[data-placement-target="${position}"]`).click();
        await page.getByRole('group', { name: 'Engraving dies' }).getByRole('button', { name: slot.correct || 'No mark', exact: true }).click();
      }
      await page.getByRole('button', { name: 'Stamp plate', exact: true }).click();
      assert.equal(await plate.getAttribute('data-stamp'), 'printed');
      const fits = await plate.locator('.engraving-plate').evaluate(node => node.scrollWidth <= node.clientWidth + 2 && node.scrollHeight <= node.clientHeight + 2);
      assert.ok(fits, id ?? '');
      await page.getByRole('button', { name: index + 1 === PUNCTUATION_MASTERY_QUESTIONS.length ? 'Finish' : 'Next plate', exact: true }).click();
    }
    await page.getByRole('button', { name: 'Close results', exact: true }).click();
    console.log(`PASS ${viewport.width}: all ${ROYAL_LETTERS.length} letters and ${PUNCTUATION_MASTERY_QUESTIONS.length} punctuation plates`);
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log('PASS contextual content, paired transfers, ungraded writing, unchanged marks and four dialog sizes');
} finally { await browser.close(); }
