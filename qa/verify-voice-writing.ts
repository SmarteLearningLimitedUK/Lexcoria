import assert from 'node:assert/strict';
import { chromium, type Page } from 'playwright';
import { VOICE_ADVENTURES } from '../src/systems/content/english/adventurePuzzles';
import { artworkInsetIssues } from './assert-artwork-insets';

const browser = await chromium.launch();
const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
async function assemble(page: Page, order: number[]) {
  for (const token of order) await page.locator(`.adventure-token-bank [data-token-id="${token}"]`).click();
  assert.equal(await page.locator('textarea, input:not([type="hidden"])').count(), 0);
}
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript('window.__name = value => value');
  page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(60000);
  await page.goto(`${origin}/game/3/5`, { waitUntil: 'commit' });
  const board = page.locator('[data-puzzle-id]');
  await board.waitFor();
  const puzzleId = await board.getAttribute('data-puzzle-id');
  const puzzle = VOICE_ADVENTURES.find(item => item.id === puzzleId)!;
  assert.equal(await page.getByRole('button', { name: 'Write instead' }).count(), 0);
  await assemble(page, puzzle.answer);
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 667, height: 375 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport); await page.waitForTimeout(150);
    const issues = await page.evaluate(() => {
      const top = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
      const bottom = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
      const track = document.querySelector<HTMLElement>('.adventure-order-track')!;
      const rect = track.getBoundingClientRect();
      const buttons = [...document.querySelectorAll<HTMLElement>('.revision-footer button')].filter(button => button.getClientRects().length).map(button => button.getBoundingClientRect());
      const issues: string[] = [];
      if (rect.height < 44 || rect.top < top.bottom - 1 || rect.bottom > bottom.top + 1) issues.push('sentence track outside playfield');
      for (let index = 0; index < buttons.length; index++) {
        if (buttons[index].width < 48 || buttons[index].height < 48) issues.push('small footer control');
        if (index && buttons[index].left < buttons[index - 1].right - 1) issues.push('overlapping footer controls');
      }
      return issues;
    });
    assert.deepEqual(issues, [], `${viewport.width}x${viewport.height}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Check action', exact: true }).click();
  await page.addStyleTag({ content: '@media (orientation: landscape) { :root { --shell-safe-left: 44px; --shell-safe-right: 44px; --shell-safe-bottom: 21px; } }' });
  for (const viewport of [{ width: 320, height: 568 }, { width: 667, height: 375 }]) {
    await page.setViewportSize(viewport); await page.waitForTimeout(150);
    const issues = await page.evaluate(() => {
      const top = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
      const bottom = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
      return [...document.querySelectorAll<HTMLElement>('.adventure-actor-options button')].flatMap(button => {
        const rect = button.getBoundingClientRect();
        return rect.width < 48 || rect.height < 48 || rect.top < top.bottom - 1 || rect.bottom > bottom.top + 1 || button.scrollHeight > button.clientHeight + 1 ? [button.innerText] : [];
      });
    });
    assert.deepEqual(issues, [], `Actor check ${viewport.width}x${viewport.height}`);
    assert.deepEqual(await artworkInsetIssues(page), [], `Actor label insets at ${viewport.width}x${viewport.height}`);
    const question = await page.locator('.game-question-card').boundingBox();
    const submit = await page.getByRole('button', { name: 'Submit', exact: true }).boundingBox();
    assert.ok(question && submit && question.y + question.height <= submit.y - 3, `Question frame crowds Submit at ${viewport.width}px: ${JSON.stringify({ question, submit })}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: puzzle.actorCheck![0], exact: true }).click();
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  assert.equal(await board.getAttribute('data-result'), 'success');
  await page.waitForFunction(previous => document.querySelector('[data-puzzle-id]')?.getAttribute('data-puzzle-id') !== previous, puzzleId);
  const nextId = await board.getAttribute('data-puzzle-id');
  const nextPuzzle = VOICE_ADVENTURES.find(item => item.id === nextId)!;
  await assemble(page, [...nextPuzzle.answer].reverse());
  await page.getByRole('button', { name: 'Check action', exact: true }).click();
  await page.getByRole('button', { name: nextPuzzle.actorCheck![0], exact: true }).click();
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  assert.equal(await board.getAttribute('data-result'), 'miss');
  assert.equal(await page.locator('.adventure-actor-model').innerText(), nextPuzzle.answer.map(index => nextPuzzle.tokens[index]).join(' '));
  await page.waitForFunction(previous => document.querySelector('[data-puzzle-id]')?.getAttribute('data-puzzle-id') !== previous, nextId);
  const thirdId = await board.getAttribute('data-puzzle-id');
  const third = VOICE_ADVENTURES.find(item => item.id === thirdId)!;
  await assemble(page, third.answer);
  await page.getByRole('button', { name: 'Check action', exact: true }).click();
  await page.getByRole('button', { name: third.actorCheck![1], exact: true }).click();
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  assert.equal(await board.getAttribute('data-result'), 'miss');
  console.log('PASS voice tiles, action check, no text entry and four responsive layouts');
} finally { await browser.close(); }
