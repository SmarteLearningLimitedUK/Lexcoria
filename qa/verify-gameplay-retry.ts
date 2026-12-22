import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { SPELLING_RULE_ENTRIES, statutoryEntries } from '../src/systems/content/english/spellingBank';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const browser = await (process.env.ENGLISH_QA_BROWSER === 'webkit' ? webkit : chromium).launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  await page.addInitScript('window.__name = value => value');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${origin}/game/3/3`, { waitUntil: 'domcontentloaded' });
  const result = page.getByRole('button', { name: 'Close results', exact: true });
  const lives = page.locator('.legend-hud-lives');
  const strike = page.getByRole('button', { name: 'Strike anvil', exact: true });
  const word = page.getByRole('textbox', { name: 'Your spelling', exact: true });
  const saved = () => page.evaluate(() => ({
    progression: Number(JSON.parse(localStorage.getItem('sats-legends-save') || '{}').state?.levels?.['3-3']?.timesPlayed ?? 0),
    completed: Boolean(JSON.parse(localStorage.getItem('sats-legends-save') || '{}').state?.levels?.['3-3']?.completed),
    telemetry: Number(JSON.parse(localStorage.getItem('maths_quest_player_v2') || '{}').telemetry?.sessionsPlayed ?? 0),
  }));
  await word.waitFor();
  const initial = await saved();
  for (let run = 1; run <= 2; run++) {
    assert.equal(await lives.getAttribute('aria-label'), '3 of 3 lives remaining');
    for (let mistake = 0; mistake < 3; mistake++) {
      await word.fill('incorrect spelling');
      await strike.tap();
      if (mistake < 2) await page.getByRole('button', { name: 'Next rune', exact: true }).tap();
    }
    await result.waitFor();
    assert.ok(await page.getByText('Try Again', { exact: true }).isVisible());
    await page.waitForTimeout(400); // Legacy global fallback fired after 160ms.
    const after = await saved();
    console.log(`Attempt ${run}: saved comparisons ${JSON.stringify({ initial, after })}`);
    assert.equal(after.progression - initial.progression, run, 'A failed attempt must increment saved timesPlayed only once');
    assert.equal(after.telemetry - initial.telemetry, run, 'A failed attempt must increment saved telemetry only once');
    assert.equal(after.completed, false, 'A failed attempt does not complete the game');
    await page.getByRole('button', { name: 'Retry', exact: true }).tap();
    await result.waitFor({ state: 'hidden' });
    await word.waitFor();
    assert.ok(await strike.isDisabled(), 'Retry starts with an empty answer');
  }
  const collect = page.getByRole('button', { name: 'Collect XP', exact: true });
  const spellingBank = [...SPELLING_RULE_ENTRIES, ...statutoryEntries('Y34'), ...statutoryEntries('Y56')];
  for (let rounds = 0; !await collect.isVisible(); rounds++) {
    assert.ok(rounds < 30, 'The Forge must reach its results after the expected rounds');
    const id = await page.locator('[data-word-id]').getAttribute('data-word-id');
    const correct = spellingBank.find(item => item.id === id);
    assert.ok(correct, `Unknown dictation item ${id}`);
    await word.fill(correct.word);
    await strike.tap();
    await page.getByRole('button', { name: 'Next rune', exact: true }).tap();
  }
  await collect.tap();
  await result.waitFor();
  assert.ok(await page.getByText('Level Complete', { exact: true }).isVisible());
  await page.waitForFunction(() => Boolean(JSON.parse(localStorage.getItem('sats-legends-save') || '{}').state?.levels?.['3-3']?.completed));
  const victory = await saved();
  assert.equal(victory.progression - initial.progression, 3);
  assert.equal(victory.telemetry - initial.telemetry, 3);
  assert.deepEqual(errors, []);
  console.log('PASS two losses and a subsequent win: terminal results recorded once, Retry restores three hearts and completion is saved');
} finally { await browser.close(); }
