import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { RUNE_MISSIONS } from '../src/systems/content/english/varietyMissions';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const browser = await (process.env.ENGLISH_QA_BROWSER === 'webkit' ? webkit : chromium).launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  await page.addInitScript('window.__name = value => value');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const stage = page.locator('.variety-main--runes');
  const lives = page.locator('.legend-hud-lives');
  const claim = page.getByRole('button', { name: 'Claim runes', exact: true });
  const card = (id: number) => stage.locator(`[data-card-id="${id}"]`);
  const seen = new Set<string>();
  const open = async () => {
    await page.goto(`${origin}/game/2/3`, { waitUntil: 'domcontentloaded' });
    await stage.waitFor();
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
  };
  await open();
  for (let i = 0; i < RUNE_MISSIONS.length; i++) {
    const id = await stage.getAttribute('data-mission-id');
    const mission = RUNE_MISSIONS.find(item => item.id === id);
    assert.ok(mission && !seen.has(mission.id));
    seen.add(mission.id);
    const initialLives = await lives.getAttribute('aria-label');
    const book = page.getByRole('button', { name: 'Open passage', exact: true });
    await book.tap();
    assert.ok((await page.getByRole('dialog').innerText()).includes(mission.passage));
    await page.getByRole('button', { name: 'Close passage', exact: true }).tap();
    for (const key of [0, 3, 5, 1, 2, 4]) {
      const hidden = card(key).locator('.mission-scratch-cover');
      if (i === 0 && key === 0) {
        const bounds = (await hidden.boundingBox())!;
        await page.mouse.move(bounds.x + bounds.width * .125, bounds.y + bounds.height * .125);
        await page.mouse.down();
        for (const y of [.125, .375, .625]) {
          for (const x of [.125, .375, .625, .875]) await page.mouse.move(bounds.x + bounds.width * x, bounds.y + bounds.height * y);
        }
        await page.mouse.up();
      } else {
        await hidden.focus();
        for (let press = 0; press < 4; press++) await page.keyboard.press('Space');
      }
      await card(key).locator('.mission-revealed-rune').waitFor();
    }
    assert.equal(await lives.getAttribute('aria-label'), initialLives, 'Uncovering any combination of runes cannot cost a heart');
    assert.equal(await stage.locator('button[aria-pressed="true"]').count(), 0, 'Uncovering runes neither selects them nor reveals matches');
    assert.ok(await claim.isDisabled());
    if (i === 0) {
      const first = card(0).locator('button');
      await first.tap();
      assert.equal(await first.getAttribute('aria-pressed'), 'true');
      await first.tap();
      assert.equal(await first.getAttribute('aria-pressed'), 'false', 'A selected rune can be deselected');
      await first.tap();
      await card(3).locator('button').tap();
      assert.match(await stage.getByRole('status').innerText(), /do not match/);
      assert.equal(await lives.getAttribute('aria-label'), '2 of 3 lives remaining');
    }
    for (const pair of mission.pairs) {
      await stage.getByRole('button', { name: `Word: ${pair.word}`, exact: true }).tap();
      await stage.getByRole('button', { name: `Meaning: ${pair.meaning}`, exact: true }).tap();
    }
    await claim.tap();
    assert.equal(await stage.getAttribute('data-result'), 'correct');
    if (i + 1 < RUNE_MISSIONS.length) await page.waitForFunction(previous => document.querySelector('.variety-main--runes')?.getAttribute('data-mission-id') !== previous, id);
  }
  await page.getByRole('button', { name: 'Close results', exact: true }).waitFor();
  await open();
  assert.equal(await lives.getAttribute('aria-label'), '3 of 3 lives remaining');
  assert.equal(await stage.locator('.mission-scratch-cover').count(), 6, 'A replay starts with all runes covered');
  assert.deepEqual(errors, []);
  console.log(`PASS ${seen.size} Word Meaning Woods missions: safe reveal in any order, deliberate mistakes, retry, touch matching, result and fresh replay`);
} finally { await browser.close(); }
