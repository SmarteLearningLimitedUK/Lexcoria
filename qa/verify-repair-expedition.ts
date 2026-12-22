import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { EXTRA_READING_PAPERS } from '../src/systems/content/english/extraReadingPapers';
import { gpsQuestionToAssessment, makeReadingQuestions, READING_TOPICS } from '../src/systems/content/english/assessmentQuestions';
import { GPS_REVISION_QUESTIONS } from '../src/systems/content/english/gpsBank';
import { SPELLING_RULE_ENTRIES } from '../src/systems/content/english/spellingBank';
import { selectRepairQuestions } from '../src/systems/content/english/repairExpedition';

const pool = makeReadingQuestions(Object.keys(READING_TOPICS));
const original = EXTRA_READING_PAPERS[0];
const breakdown = { '2b': { earned: 0, total: 1 }, '2c': { earned: 1, total: 1 } };
for (let attempt = 0; attempt < 50; attempt++) {
  const repairs = selectRepairQuestions(original, pool, breakdown);
  assert.ok(repairs.length > 0 && repairs.length <= 3);
  assert.ok(repairs.every(question => question.domain === '2b' && question.type === 'mcq' && !original.some(item => item.id === question.id)));
  assert.equal(new Set(repairs.map(question => question.id)).size, repairs.length);
}
assert.equal(selectRepairQuestions(original, pool, { '2b': { earned: 1, total: 1 } }).length, 0);
const browser = await chromium.launch();
const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript('window.__name = value => value');
  page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(60000);
  await page.goto(`${origin}/game/4/1`, { waitUntil: 'commit' });
  await page.getByRole('button', { name: 'Practice 1', exact: true }).click();
  let madeMistake = false;
  for (let round = 0; round < original.length; round++) {
    const stage = page.locator('[data-question-id]');
    const id = await stage.getAttribute('data-question-id');
    const question = original.find(item => item.id === id)!;
    if (question.type === 'mcq') {
      const answer = question.choices[madeMistake ? question.answerIndex : (question.answerIndex + 1) % question.choices.length];
      madeMistake = true;
      await stage.getByRole('button', { name: answer, exact: true }).click();
    } else if (question.type === 'evidence') {
      for (const index of question.answerIndices) await stage.getByRole('button', { name: question.sentences[index], exact: true }).click();
    } else throw new Error('Unexpected quote in the short practice');
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    await page.getByRole('button', { name: round + 1 === original.length ? 'Results' : 'Next', exact: true }).click();
  }
  const originalReport = await page.locator('.game-question-card').innerText();
  const progress = await page.evaluate(() => localStorage.getItem('lexcoria-english-revision-v1'));
  await page.getByRole('button', { name: 'Repair', exact: true }).click();
  for (let round = 0; round < 3; round++) {
    const stage = page.locator('[data-question-id]');
    const id = await stage.getAttribute('data-question-id');
    const question = pool.find(item => item.id === id)!;
    assert.ok(question && question.type === 'mcq' && !original.some(item => item.id === id));
    if (question.type !== 'mcq') throw new Error('Expected multiple-choice repair');
    await stage.getByRole('button', { name: question.choices[question.answerIndex], exact: true }).click();
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    const last = await page.getByRole('button', { name: 'Results', exact: true }).count() > 0;
    await page.getByRole('button', { name: last ? 'Results' : 'Next', exact: true }).click();
    if (last) break;
  }
  await page.getByRole('button', { name: 'Return to paper', exact: true }).click();
  assert.equal(await page.locator('.game-question-card').innerText(), originalReport);
  assert.equal(await page.evaluate(() => localStorage.getItem('lexcoria-english-revision-v1')), progress);
  await page.goto(`${origin}/game/4/2`, { waitUntil: 'commit' });
  const gpsPool = GPS_REVISION_QUESTIONS.map(gpsQuestionToAssessment);
  let incorrect = 0;
  for (let round = 0; round < 50; round++) {
    const stage = page.locator('[data-question-id]');
    const id = await stage.getAttribute('data-question-id');
    const question = gpsPool.find(item => item.id === id)!;
    assert.ok(question);
    if (question.type === 'mcq') {
      const makeIncorrect = incorrect < 12;
      if (makeIncorrect) incorrect++;
      await stage.getByRole('button', { name: question.choices[makeIncorrect ? (question.answerIndex + 1) % question.choices.length : question.answerIndex], exact: true }).click();
    } else throw new Error('Expected a selectable GPS answer');
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    await page.getByRole('button', { name: round === 49 ? 'Results' : 'Next', exact: true }).click();
  }
  const gpsReport = await page.locator('.game-question-card').innerText();
  const gpsProgress = await page.evaluate(() => localStorage.getItem('lexcoria-english-revision-v1'));
  await page.getByRole('button', { name: 'Repair', exact: true }).click();
  const gpsRepairId = await page.locator('[data-question-id]').getAttribute('data-question-id');
  assert.ok(gpsPool.some(question => question.id === gpsRepairId));
  await page.getByRole('button', { name: 'Paper report', exact: true }).click();
  assert.equal(await page.locator('.game-question-card').innerText(), gpsReport);
  assert.equal(await page.evaluate(() => localStorage.getItem('lexcoria-english-revision-v1')), gpsProgress);
  await page.goto(`${origin}/game/4/2`, { waitUntil: 'commit' });
  await page.getByRole('button', { name: 'Spelling', exact: true }).click();
  const spellingIds = new Set<string>();
  const spellingWords = new Set<string>();
  let missedDomain = '';
  for (let round = 0; round < 20; round++) {
    const id = await page.locator('[data-word-id]').getAttribute('data-word-id');
    const word = SPELLING_RULE_ENTRIES.find(entry => entry.id === id)!;
    assert.ok(word); spellingIds.add(word.id); spellingWords.add(word.word.toLowerCase());
    if (round === 0) missedDomain = word.domain;
    await page.getByRole('textbox', { name: 'Your spelling' }).fill(round === 0 ? 'zzzzzzzzzz' : word.word);
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
  }
  const spellingReport = await page.locator('.game-question-card').innerText();
  const spellingProgress = await page.evaluate(() => localStorage.getItem('lexcoria-english-revision-v1'));
  await page.getByRole('button', { name: 'Repair', exact: true }).click();
  const repairId = await page.locator('[data-word-id]').getAttribute('data-word-id');
  const repair = SPELLING_RULE_ENTRIES.find(entry => entry.id === repairId)!;
  assert.ok(repair && repair.domain === missedDomain && !spellingIds.has(repair.id) && !spellingWords.has(repair.word.toLowerCase()));
  await page.getByRole('textbox', { name: 'Your spelling' }).fill(repair.word);
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'Return to paper', exact: true }).click();
  assert.equal(await page.locator('.game-question-card').innerText(), spellingReport);
  assert.equal(await page.evaluate(() => localStorage.getItem('lexcoria-english-revision-v1')), spellingProgress);
  console.log('PASS Reading, GPS and spelling repairs, unchanged paper reports and no duplicate revision credit');
} finally { await browser.close(); }
