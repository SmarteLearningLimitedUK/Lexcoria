import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
import { WORD_DEFENCE_WAVES as WORD_CLASS_ADVENTURES } from '../src/systems/content/english/wordDefence';
import { artworkInsetIssues } from './assert-artwork-insets';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const useWebKit = process.env.ENGLISH_QA_BROWSER === 'webkit';
const browser = await (useWebKit ? webkit : chromium).launch();
await mkdir('qa-artifacts/word-class-drag', { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  page.setDefaultNavigationTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.abort());
  const open = async () => {
    await page.goto(`${origin}/game/3/2`, { waitUntil: 'domcontentloaded' });
    await page.locator('.word-class-drag-board').waitFor();
    if (page.viewportSize()?.width === 667) await page.addStyleTag({ content: ':root { --shell-safe-left: 44px; --shell-safe-right: 44px; --shell-safe-bottom: 21px; }' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
    await page.locator('[data-hero-ready="true"]').waitFor({state:'attached'});
    await page.waitForTimeout(500);
  };
  const move = async (token: number, category: number) => {
    const source = await page.locator(`[data-token-id="${token}"]`).boundingBox();
    const target = await page.locator(`[data-sort-target="${category}"]`).boundingBox();
    assert.ok(source && target);
    await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
    await page.locator('.word-class-drag-ghost').waitFor({ timeout: 5000 });
    await page.waitForFunction(target => document.querySelector(`[data-sort-target="${target}"]`)?.getAttribute('data-drop-active') === 'true', category);
    await page.mouse.up();
    assert.equal(await page.locator('.word-class-drag-ghost').count(), 0);
  };
  const fit = async () => {
    await page.waitForTimeout(500);
    const state = await page.evaluate(() => {
      const region = document.querySelector('.game-screen-main')!;
      const main = (getComputedStyle(region).display === 'contents' ? document.querySelector('.game-screen-layout')! : region).getBoundingClientRect();
      const board = document.querySelector('.adventure-workbench')!.getBoundingClientRect();
      const escapedChambers = [...document.querySelectorAll('.word-class-drop-zone')].filter(zone => {
        const tile = zone.querySelector('button');
        if (!tile) return false;
        const outer = zone.getBoundingClientRect();
        const inner = tile.getBoundingClientRect();
        return inner.left < outer.left || inner.right > outer.right || inner.top < outer.top || inner.bottom > outer.bottom;
      }).length;
      return { main: main.toJSON(), board: board.toJSON(), escapedChambers, buttons: [...document.querySelectorAll<HTMLButtonElement>('.word-class-drag-board button')].map(button => ({ text: button.textContent, rect: button.getBoundingClientRect().toJSON(), clipped: button.scrollWidth > button.clientWidth + 3 || button.scrollHeight > button.clientHeight + 3 })) };
    });
    assert.ok(state.board.top >= state.main.top - 1 && state.board.bottom <= state.main.bottom + 1, `Board escapes playfield ${JSON.stringify(state)}`);
    assert.equal(state.escapedChambers, 0, 'Placed tiles must fit inside their chambers');
    for (const button of state.buttons) {
      assert.ok(button.rect.width >= 47.5 && button.rect.height >= 47.5, `Small target ${button.text}`);
      assert.ok(!button.clipped, `Clipped token ${button.text}`);
    }
    assert.deepEqual(await artworkInsetIssues(page), [], 'Word labels stay clear of the artwork');
  };
  for (const size of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }, { width: 667, height: 375 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(size);
    await open();
    await page.locator('[data-token-id="0"]').tap();
    assert.equal(await page.locator('[data-token-id="0"]').getAttribute('aria-pressed'), 'true');
    const towerTap = page.locator('[data-placement-tap-target="0"]');
    const towerBox = (await towerTap.boundingBox())!;
    assert.ok(towerBox.width >= 44 && towerBox.height >= 44, 'Tower tap areas are at least 44 × 44');
    await towerTap.tap();
    assert.equal(await page.locator('[data-sort-target="0"] [data-token-id="0"]').count(), 1, 'Tap a word and then its tower');
    await page.locator('[data-token-id="0"]').tap();
    await page.getByRole('button', { name: 'Return selected word to the bank' }).tap();
    assert.equal(await page.locator('.word-class-word-bank [data-token-id="0"]').count(), 1, 'Tap placement can be undone');
    assert.equal(await page.locator('.word-class-tap-target').count(), 0, 'Tap targets clear after moving a word');
    assert.ok(await page.getByRole('button', { name: 'Fire towers', exact: true }).isDisabled());
    await fit();
    await move(0, 0);
    assert.equal(await page.locator('[data-sort-target="0"] [data-token-id="0"]').count(), 1);
    await move(1, 0);
    assert.equal(await page.locator('.word-class-word-bank [data-token-id="0"]').count(), 1, 'Displaced word must return to bank');
    await move(0, 1);
    await move(1, 1);
    assert.equal(await page.locator('[data-sort-target="0"] [data-token-id="0"]').count(), 1, 'Moving between occupied chambers swaps words');
    await move(1, -1);
    assert.equal(await page.locator('.word-class-word-bank [data-token-id="1"]').count(), 1);
    await page.getByRole('button', { name: 'Reset puzzle' }).click();
    for (const token of [0, 1, 2]) await move(token, token);
    assert.equal(await page.locator('.word-class-word-bank button').count(), 0);
    assert.equal(await page.locator('.word-class-drop-zone button').count(), 3);
    await fit();
    if (size.width === 390) await page.screenshot({ path: 'qa-artifacts/word-class-drag/placed.png', animations: 'disabled' });
    await page.getByRole('button', { name: 'Fire towers', exact: true }).click();
    assert.equal(await page.locator('.adventure-main').getAttribute('data-result'), 'success');
    assert.equal(await page.locator('.word-class-drag-board .sats-answer-btn--correct').count(), 3);
    await fit();
    console.log(`PASS ${size.width}×${size.height}: tap placement/undo, drag swaps, reset and feedback fit`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await open();
  const token = page.locator('[data-token-id="0"]');
  await token.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('[data-sort-target="1"] [data-token-id="0"]').count(), 1);
  await token.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.word-class-word-bank [data-token-id="0"]').count(), 1);
  await token.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('[data-drop-active="true"]').count(), 0);
  console.log('PASS accessible keyboard drag: lift, target, drop, return and cancel');
  if (!useWebKit) {
    await open();
    const client = await page.context().newCDPSession(page);
    await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    const source = await page.locator('[data-token-id="0"]').boundingBox();
    const target = await page.locator('[data-sort-target="0"]').boundingBox();
    assert.ok(source && target);
    const start = { x: source.x + source.width / 2, y: source.y + source.height / 2 };
    const end = { x: target.x + target.width / 2, y: target.y + target.height / 2 };
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...start, id: 0 }] });
    for (let step = 1; step <= 12; step += 1) await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x + (end.x - start.x) * step / 12, y: start.y + (end.y - start.y) * step / 12, id: 0 }] });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.equal(await page.locator('[data-sort-target="0"] [data-token-id="0"]').count(), 1);
    await client.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    await client.detach();
    console.log('PASS native browser touch events move a word into a chamber');
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await open();
  const wrongWaveId = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
  const wrongWave = WORD_CLASS_ADVENTURES.find(puzzle => puzzle.id === wrongWaveId)!;
  for (const [token, category] of wrongWave.answer.entries()) await move(token, (category + 1) % 3);
  await page.getByRole('button', { name: 'Fire towers', exact: true }).click();
  assert.equal(await page.locator('.rune-defence-arena').getAttribute('data-outcome'), 'breached');
  await page.waitForFunction(() => document.querySelector('.legend-hud-lives')?.getAttribute('aria-label')?.includes('2'));
  assert.match(await page.locator('.defence-wave-status').innerText(), /0 stopped/);
  console.log('PASS incorrect loadout triggers enemy breach, costs one heart and does not count a stopped wave');
  for (const viewport of [{ width: 390, height: 844 }, { width: 667, height: 375 }]) {
  await page.setViewportSize(viewport);
  await open();
  const total=Number((await page.locator('.defence-wave-status').innerText()).match(/Wave \d+\/(\d+)/)![1]);
  assert.ok(total<=WORD_CLASS_ADVENTURES.length&&total>=6,'A run includes a contextual pair and the core word classes');
  for (let round = 0; round < total; round += 1) {
    await page.waitForTimeout(400);
    const id = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
    const puzzle = WORD_CLASS_ADVENTURES.find(puzzle => puzzle.id === id)!;
    assert.equal(new Set(puzzle.answer).size, 3, 'Each chamber takes one word');
    for (const [token, category] of puzzle.answer.entries()) await move(token, category);
    await fit();
    await page.getByRole('button', { name: 'Fire towers', exact: true }).click();
    assert.equal(await page.locator('.adventure-main').getAttribute('data-result'), 'success');
    assert.equal(await page.locator('.rune-defence-arena').getAttribute('data-outcome'), 'firing');
    await fit();
    if (round < total - 1) await page.waitForFunction(previous => document.querySelector('[data-puzzle-id]')?.getAttribute('data-puzzle-id') !== previous, id);
    else await page.getByRole('button', { name: 'Close results', exact: true }).waitFor();
  }
  console.log(`PASS all ${total} shuffled defence waves at ${viewport.width}px, firing, feedback and completion using drag and drop`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
