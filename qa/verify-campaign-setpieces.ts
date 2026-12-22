import assert from 'node:assert/strict';
import { chromium, type Page } from 'playwright';
import { READING_MISSIONS } from '../src/systems/content/english/readingMissions';
import { PUNCTUATION_MASTERY_QUESTIONS, TEXT_DETECTIVE_LEVELS } from '../src/systems/content/english/satsSpec';
import { FACT_FICTION_MISSIONS } from '../src/systems/content/english/factFictionMissions';
import { STATEMENT_TABLE_ROUNDS } from '../src/systems/content/english/paperPuzzles';
import { GPS_REVISION_QUESTIONS } from '../src/systems/content/english/gpsBank';
import { SPELLING_RULE_ENTRIES } from '../src/systems/content/english/spellingBank';
import { installIOSAccountFixture } from './fixtures/ios-account-fixture';

const origin = process.env.ENGLISH_QA_URL ?? 'http://127.0.0.1:4218';
const browser = await chromium.launch();
const viewports = [{ width: 320, height: 568 }, { width: 667, height: 375 }];
const open = async (page: Page, route: string) => {
  await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
  await page.locator('.game-screen-layout').waitFor();
  await page.evaluate(() => document.fonts.ready);
};
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const layoutIssues = (page: Page) => page.evaluate(() => {
  const frame = document.querySelector('.game-screen-layout')!.getBoundingClientRect();
  const dock = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
  const top = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
  return [...document.querySelectorAll<HTMLElement>('.game-screen-layout button, .campaign-reading-main [data-workbench], .engraving-press [data-workbench], .detective-file-slot')].flatMap(node => {
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height || node.closest('.reading-book-overlay, .evidence-source-lines')) return [];
    const answer = node.matches('.sats-answer-btn, .engraving-press button, .author-book-pages button, .verdict-ingot');
    const overflow = rect.left < frame.left - 2 || rect.right > frame.right + 2 || rect.top < top.bottom - 2 || rect.bottom > dock.top + 2;
    const textClipped = answer && (node.scrollHeight > node.clientHeight + 5 || node.scrollWidth > node.clientWidth + 5);
    return overflow || textClipped ? [`${node.textContent?.trim()}: ${JSON.stringify(rect.toJSON())}`] : [];
  });
});

try {
  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
    if (process.env.ENGLISH_QA_NATIVE_ACCOUNT === 'true') await installIOSAccountFixture(page.context(), 'mochi');
    await page.addInitScript('window.__name = value => value');
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const [island, total] of [6, 6, 6, 5].entries()) for (let game = 1; game <= total; game++) {
      const route = `/game/${island + 1}/${game}`;
      await open(page, route);
      assert.equal(await page.getByRole('button', { name: /^(Revision|Trails|Skills|Topics|Rules|Word Lab|Link clues|Connections|Verb quiz|Practice 1|Practice 2|Spelling|Full paper|Fact or opinion)$/i }).count(), 0, route);
      if (['/game/1/6', '/game/2/1', '/game/2/2', '/game/2/5', '/game/2/6', '/game/4/4', '/game/4/5'].includes(route)) assert.deepEqual(await layoutIssues(page), [], route);
    }

    await open(page, '/game/1/6');
    const press = page.locator('.engraving-press');
    const plateId = await press.getAttribute('data-question-id');
    const round = PUNCTUATION_MASTERY_QUESTIONS.find(item => item.id === plateId)!;
    assert.ok(await button(page, 'Stamp plate').isDisabled());
    for (const [position, slot] of round.parts.filter(part => typeof part !== 'string').entries()) {
      await press.locator(`[data-placement-target="${position}"]`).click();
      await button(page, slot.correct || 'No mark').click();
    }
    await button(page, 'Stamp plate').click();
    assert.equal(await press.getAttribute('data-stamp'), 'printed');
    assert.deepEqual(await layoutIssues(page), []);

    await open(page, '/game/2/5');
    const caseId = await page.locator('[data-mission-id]').getAttribute('data-mission-id');
    const author = READING_MISSIONS.author.find(item => item.id === caseId)!;
    if (author.swap) {
      const alternative = page.locator('.author-book-pages').getByRole('button', { name: `Try ${author.swap.to}`, exact: true });
      await alternative.click();
      assert.equal(await alternative.getAttribute('aria-pressed'), 'true');
    }
    await button(page, author.claims[0]).click();
    await button(page, 'Find evidence').click();
    await button(page, author.evidence[0]).click();
    await button(page, 'Check evidence').click();
    assert.equal(await page.locator('.campaign-reading-field').getAttribute('data-cleared'), 'true');
    assert.deepEqual(await layoutIssues(page), []);

    await open(page, '/game/4/5');
    const bridgeId = await page.locator('[data-mission-id]').getAttribute('data-mission-id');
    const compare = READING_MISSIONS.compare.find(item => item.id === bridgeId)!;
    await button(page, compare.claims[0]).click();
    await button(page, 'Find evidence').click();
    await button(page, compare.evidence[0]).click();
    assert.equal(await page.locator('.compare-span [data-placed="true"]').count(), 1);
    await button(page, 'Set first span').click();
    await button(page, compare.secondEvidence![0]).click();
    assert.equal(await page.locator('.compare-span [data-placed="true"]').count(), 2);
    await button(page, 'Test crossing').click();
    assert.equal(await page.locator('.campaign-reading-field').getAttribute('data-cleared'), 'true');
    assert.deepEqual(await layoutIssues(page), []);

    await open(page, '/game/2/6');
    const clueId = await page.locator('.detective-case').getAttribute('data-question-id');
    const clue = TEXT_DETECTIVE_LEVELS.flatMap(level => level.questions).find(item => item.id === clueId)!;
    await button(page, clue.options[clue.correctAnswerIndex]).click();
    await button(page, 'File clue').click();
    assert.equal(await page.locator('.detective-file-slot').getAttribute('data-file-state'), 'filed');
    assert.equal(await page.locator('.detective-case-tabs [data-filed="true"]').count(), 1);
    assert.deepEqual(await layoutIssues(page), []);

    await open(page, '/game/4/4');
    const verdict = page.locator('[data-verdict-id]');
    for (let index = 0; index < 8; index++) {
      const id = await verdict.getAttribute('data-verdict-id');
      const claim = FACT_FICTION_MISSIONS.find(item => item.id === id);
      const statement = STATEMENT_TABLE_ROUNDS.flatMap(item => item.statements).find(item => item.id === id);
      const answer = claim ? { supported: 'Supported', contradicted: 'Contradicted', 'not-stated': 'Not stated' }[claim.verdict] : statement?.correctAnswerIndex === 0 ? 'Fact' : 'Opinion';
      assert.equal(Boolean(claim), index < 6);
      await button(page, answer).click();
      assert.notEqual(await page.locator('.verdict-scale').getAttribute('data-side'), '-1');
      await button(page, 'Weigh evidence').click();
      assert.equal(await verdict.getAttribute('data-verdict-result'), 'success');
      assert.deepEqual(await layoutIssues(page), []);
      await button(page, index === 7 ? 'Finish' : 'Next claim').click();
    }
    await button(page, 'Close results').waitFor();
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`PASS ${viewport.width}×${viewport.height}: 23 routes, no mode menus, changed playfields fit`);
  }
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  if (process.env.ENGLISH_QA_NATIVE_ACCOUNT === 'true') await installIOSAccountFixture(page.context(), 'mochi');
  await page.addInitScript('window.__name = value => value');
  await open(page, '/game/4/2');
  for (let index = 0; index < 50; index++) {
    const id = await page.locator('.revision-assessment-main').getAttribute('data-question-id');
    const question = GPS_REVISION_QUESTIONS.find(item => item.id === id)!;
    await button(page, question.choices[question.answerIndex]).click();
    await button(page, 'Submit').click();
    const advance = button(page, index === 49 ? 'Results' : 'Next');
    await advance.click();
  }
  await button(page, 'Begin spelling').click();
  for (let index = 0; index < 20; index++) {
    const id = await page.locator('[data-word-id]').getAttribute('data-word-id');
    await page.getByRole('textbox', { name: 'Your spelling' }).fill(SPELLING_RULE_ENTRIES.find(item => item.id === id)!.word);
    await button(page, 'Submit').click();
    await button(page, 'Next').click();
  }
  await page.getByText('Combined: 70/70 marks', { exact: true }).waitFor();
  await button(page, 'Collect XP').click();
  await button(page, 'Close results').waitFor();
  console.log('PASS 50 GPS questions followed by 20 spellings, 70/70 combined and one result');
  await page.close();
} finally { await browser.close(); }
