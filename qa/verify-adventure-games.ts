import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
import { WORD_CLASS_ADVENTURES, CLAUSE_ADVENTURES, VOICE_ADVENTURES, FORMAL_ADVENTURES } from '../src/systems/content/english/adventurePuzzles';
import type { AdventurePuzzle } from '../src/systems/content/english/adventurePuzzles';

const games = [
  { route: '/game/3/1', key: 'clause-bridge', puzzles: CLAUSE_ADVENTURES },
  { route: '/game/3/2', key: 'rune-chambers', puzzles: WORD_CLASS_ADVENTURES },
  { route: '/game/3/5', key: 'voice-vault', puzzles: VOICE_ADVENTURES },
  { route: '/game/3/6', key: 'royal-letters', puzzles: FORMAL_ADVENTURES },
];
const all = games.flatMap(game => game.puzzles);
assert.equal(new Set(all.map(puzzle => puzzle.id)).size, 24);
for (const puzzle of all) {
  assert.ok(puzzle.instruction && puzzle.sentence && puzzle.explanation);
  assert.equal(new Set(puzzle.tokens).size, puzzle.tokens.length);
  if (puzzle.kind === 'sort') {
    assert.equal(puzzle.answer.length, puzzle.tokens.length);
    assert.ok(puzzle.answer.every(answer => answer >= 0 && answer < puzzle.categories!.length));
  } else {
    assert.ok(puzzle.answer.every(answer => answer >= 0 && answer < puzzle.tokens.length));
    assert.equal(new Set(puzzle.answer).size, puzzle.answer.length);
    if (puzzle.kind === 'order') assert.equal(puzzle.answer.length, puzzle.tokens.length);
    if (puzzle.kind === 'repair') assert.ok(puzzle.target && puzzle.sentence.includes(puzzle.target) && puzzle.answer.length === 1);
    if (puzzle.kind === 'span') assert.ok(puzzle.answer.every((answer, index) => index === 0 || answer === puzzle.answer[index - 1] + 1));
  }
}
console.log('PASS 24 structured puzzles: valid answers, unique tokens, contiguous clauses and repair targets');
const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const browser = await (process.env.ENGLISH_QA_BROWSER === 'webkit' ? webkit : chromium).launch();
const errors: string[] = [];
await mkdir('qa-artifacts/adventure', { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultNavigationTimeout(60000);
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.abort());
  const open = async (route: string) => {
    await page.goto(`${origin}${route}`, { waitUntil: 'domcontentloaded' });
    await page.locator('.adventure-workbench').waitFor();
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
    await page.waitForTimeout(400);
  };
  const solve = async (puzzle: AdventurePuzzle) => {
    if (puzzle.kind === 'sort') {
      for (const [token, category] of puzzle.answer.entries()) {
        const source = await page.locator(`[data-token-id="${token}"]`).boundingBox();
        const target = await page.locator(`[data-sort-target="${category}"]`).boundingBox();
        assert.ok(source && target);
        await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
        await page.mouse.down();
        await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 10 });
        await page.mouse.up();
      }
    } else for (const token of puzzle.answer) await page.locator(`[data-token-id="${token}"]`).click();
  };
  const checkFit = async () => {
    await page.waitForTimeout(500);
    const fit = await page.evaluate(() => {
      const main = document.querySelector('.game-screen-main')!.getBoundingClientRect();
      const board = document.querySelector('.adventure-workbench')!.getBoundingClientRect();
      const buttons = [...document.querySelectorAll<HTMLButtonElement>('.adventure-workbench button')].map(button => ({
        name: button.textContent, bounds: button.getBoundingClientRect().toJSON(), clipped: button.scrollWidth > button.clientWidth + 3 || button.scrollHeight > button.clientHeight + 3,
      }));
      return { main: main.toJSON(), board: board.toJSON(), buttons, pageWidth: document.documentElement.scrollWidth, pageHeight: document.documentElement.scrollHeight };
    });
    assert.ok(fit.board.top >= fit.main.top - 1 && fit.board.bottom <= fit.main.bottom + 1, `Workbench escapes playfield: ${JSON.stringify(fit)}`);
    assert.ok(fit.pageWidth <= page.viewportSize()!.width + 1 && fit.pageHeight <= page.viewportSize()!.height + 1);
    for (const button of fit.buttons) {
      assert.ok(button.bounds.height >= 47.5 && button.bounds.width >= 47.5, `Touch target too small: ${button.name} ${JSON.stringify(button.bounds)}`);
      assert.ok(!button.clipped, `Clipped text: ${button.name}`);
      assert.ok(button.bounds.top >= fit.main.top - 1 && button.bounds.bottom <= fit.main.bottom + 1, `Button escapes playfield: ${button.name}`);
    }
  };
  const viewports = process.env.ENGLISH_QA_FOCUS === 'flow' ? [] : [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }, { width: 667, height: 375 }, { width: 844, height: 390 }];
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    for (const game of games) {
      await open(game.route);
      const id = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
      const puzzle = game.puzzles.find(puzzle => puzzle.id === id)!;
      assert.ok(puzzle);
      assert.ok(await page.getByRole('button', { name: 'Submit', exact: true }).isDisabled());
      await checkFit();
      await solve(puzzle);
      const character = page.locator('.lexcoria-encounter-character');
      assert.match(await character.evaluate(element => getComputedStyle(element).backgroundImage), /neutral/, 'Selection must retain transparent base character art');
      assert.ok(await page.getByRole('button', { name: 'Submit', exact: true }).isEnabled());
      if (viewport.width === 390) await page.screenshot({ path: `qa-artifacts/adventure/${game.key}.png`, animations: 'disabled' });
      await page.getByRole('button', { name: 'Submit', exact: true }).click();
      assert.equal(await page.locator('.adventure-main').getAttribute('data-result'), 'success');
      assert.match(await character.evaluate(element => getComputedStyle(element).backgroundImage), /neutral/, 'Feedback must not swap in opaque checkerboard poses');
      await checkFit();
    }
    console.log(`PASS ${viewport.width}×${viewport.height}: four interactive modes, correct feedback and 48px controls fit`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const game of games) {
    await open(game.route);
    const id = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
    const puzzle = game.puzzles.find(puzzle => puzzle.id === id)!;
    if (puzzle.kind === 'sort') {
      const source = await page.locator('[data-token-id="0"]').boundingBox();
      const target = await page.locator(`[data-sort-target="${puzzle.answer[0]}"]`).boundingBox();
      assert.ok(source && target);
      await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
      await page.mouse.down();
      await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 10 });
      await page.mouse.up();
      assert.match(await page.locator('.adventure-board-status').innerText(), /1\/3 sorted/);
    } else {
      await page.locator('[data-token-id="0"]').focus();
      await page.keyboard.press('Enter');
      assert.ok(await page.locator('.adventure-token.sats-answer-btn--selected').count());
    }
    await page.getByRole('button', { name: 'Reset puzzle' }).click();
    assert.equal(await page.locator('.adventure-token.sats-answer-btn--selected').count(), 0);
    await page.getByRole('button', { name: 'Skills', exact: true }).click();
    await page.getByRole('button', { name: 'Topics', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Topics', exact: true }).click();
    assert.ok(await page.locator('.revision-topic-grid .sats-answer-btn').count());
    console.log(`PASS ${game.key}: drag/keyboard selection, reset and full curriculum remain available`);
  }
  for (const game of games) {
    await open(game.route);
    for (let round = 0; round < game.puzzles.length; round += 1) {
      const id = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
      const puzzle = game.puzzles.find(puzzle => puzzle.id === id)!;
      await solve(puzzle);
      await page.getByRole('button', { name: 'Submit', exact: true }).click();
      assert.equal(await page.locator('.adventure-main').getAttribute('data-result'), 'success');
      assert.match(await page.locator('.game-question-card').innerText(), new RegExp(`Quest ${round + 1}/6`), 'Every round must advance exactly once');
      if (round + 1 < game.puzzles.length) await page.waitForFunction(previous => document.querySelector('[data-puzzle-id]')?.getAttribute('data-puzzle-id') !== previous, id);
      else {
        try {
          await page.getByRole('button', { name: 'Close results', exact: true }).waitFor();
        } catch (error) {
          await page.screenshot({ path: `qa-artifacts/adventure/${game.key}-completion-failure.png` });
          console.error(await page.locator('body').innerText());
          throw error;
        }
        assert.match(await page.locator('body').innerText(), /Level Complete|Practice Complete/i);
      }
    }
    console.log(`PASS ${game.key}: all six shuffled rounds award correct feedback and reach completion`);
  }
  await open('/game/3/1');
  const wrongId = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
  const wrongPuzzle = CLAUSE_ADVENTURES.find(puzzle => puzzle.id === wrongId)!;
  const wrongToken = wrongPuzzle.tokens.findIndex((_, token) => !wrongPuzzle.answer.includes(token));
  await page.locator(`[data-token-id="${wrongToken}"]`).click();
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  assert.equal(await page.locator('.adventure-main').getAttribute('data-result'), 'miss');
  assert.ok(await page.locator('.adventure-token.sats-answer-btn--incorrect').count());
  assert.equal(await page.locator('.adventure-token.sats-answer-btn--correct').count(), wrongPuzzle.answer.length);
  assert.match(await page.locator('.game-question-card').innerText(), /Lives 2/);
  console.log('PASS incorrect clause selection consumes one life and reveals every correct word');
  let previousId = wrongId;
  for (let mistake = 1; mistake < 3; mistake += 1) {
    await page.waitForFunction(previous => document.querySelector('[data-puzzle-id]')?.getAttribute('data-puzzle-id') !== previous, previousId);
    previousId = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
    const nextPuzzle = CLAUSE_ADVENTURES.find(puzzle => puzzle.id === previousId)!;
    const token = nextPuzzle.tokens.findIndex((_, index) => !nextPuzzle.answer.includes(index));
    await page.locator(`[data-token-id="${token}"]`).click();
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Close results', exact: true }).waitFor();
  assert.match(await page.locator('body').innerText(), /Try Again|Practice Run Over/i);
  console.log('PASS three incorrect puzzles end the run using the shared results system');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open('/game/3/2');
  await page.locator('[data-token-id="0"]').click();
  assert.equal(await page.locator('.adventure-chamber').first().evaluate(element => getComputedStyle(element).animationName), 'none');
  assert.equal(await page.locator('.lexcoria-interaction-burst').count(), 0);
  console.log('PASS reduced motion preserves selection without chamber or burst animations');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
