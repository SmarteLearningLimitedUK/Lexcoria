import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { VOICE_ADVENTURES } from '../src/systems/content/english/adventurePuzzles';
import { WORD_DEFENCE_WAVES } from '../src/systems/content/english/wordDefence';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const engine = process.env.ENGLISH_QA_BROWSER === 'webkit' ? 'webkit' : 'chromium';
const browser = await (engine === 'webkit' ? webkit : chromium).launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript('window.__name = value => value');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const open = async (route: string) => {
    await page.goto(origin + route, { waitUntil: 'commit' });
    await page.locator('.game-screen-layout').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
  };
  for (let attempt = 0; attempt < 12; attempt++) {
    await open('/game/3/1');
    const stones = await page.locator('[data-construction-token]').evaluateAll(elements => elements.map(element => Number(element.getAttribute('data-construction-token'))));
    assert.notDeepEqual(stones, stones.map((_, index) => index));
    await open('/game/3/2');
    const waveId = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
    const wave = WORD_DEFENCE_WAVES.find(puzzle => puzzle.id === waveId)!;
    const words = await page.locator('.word-class-word-bank [data-token-id]').evaluateAll(elements => elements.map(element => Number(element.getAttribute('data-token-id'))));
    assert.notDeepEqual(words.map(token => wave.answer[token]), wave.categories!.map((_, index) => index));
    await open('/game/3/5');
    const identity = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
    const puzzle = VOICE_ADVENTURES.find(candidate => candidate.id === identity)!;
    const order = await page.locator('.adventure-token-bank [data-token-id]').evaluateAll(elements => elements.map(element => Number(element.getAttribute('data-token-id'))));
    assert.notDeepEqual(order, puzzle.answer);
    for (const token of puzzle.answer) await page.locator(`[data-token-id="${token}"]`).click();
    await page.locator('.game-screen-bottom button').first().click();
    await page.getByRole('button', { name: puzzle.actorCheck![0], exact: true }).click();
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    assert.equal(await page.locator('[data-puzzle-id]').getAttribute('data-result'), 'success');
    await open('/game/1/2');
    await page.getByRole('button', { name: 'Connections', exact: true }).click();
    const sources = await page.locator('[data-source-id]').evaluateAll(elements => elements.map(element => element.getAttribute('data-source-id')));
    const targets = await page.locator('[data-match-target]').evaluateAll(elements => elements.map(element => element.getAttribute('data-match-target')));
    assert.ok(sources.length > 1);
    assert.notDeepEqual(sources, targets);
  }
  for (const [island, count] of [6, 6, 6, 5].entries()) for (let level = 1; level <= count; level++) await open(`/game/${island + 1}/${level}`);
  assert.deepEqual(errors, []);
  console.log(`PASS ${engine}: 12 live sessions each of bridge, sorting, voice ordering and matching; correct voice construction still grades correctly; all 23 routes load without runtime errors.`);
} finally { await browser.close(); }
