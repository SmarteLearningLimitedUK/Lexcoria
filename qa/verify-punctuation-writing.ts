import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { PUNCTUATION_MASTERY_QUESTIONS } from '../src/systems/content/english/satsSpec';
import { getPunctuationPanicQuestions, PUNCTUATION_PANIC_LEVELS } from '../src/systems/content/english/punctuationPanic';

const origin = process.env.ENGLISH_QA_URL ?? 'http://127.0.0.1:4175';
const engine = process.env.LEXCORIA_IOS_QA_ENGINE === 'webkit' ? webkit : chromium;
const panicRoutes = [3, 7, 8, 9, 10] as const;
const cases = [
  ...PUNCTUATION_PANIC_LEVELS.map(level => ({ url: `/game/1/${panicRoutes[level - 1]}`, level, bank: getPunctuationPanicQuestions(level), submit: 'Cast spell', choiceGroup: /^Choices for gap/ })),
  { url: '/game/1/6', level: null, bank: PUNCTUATION_MASTERY_QUESTIONS, submit: 'Stamp plate', choiceGroup: /^Engraving dies$/ },
];
const browser = await engine.launch();
try {
  for (const viewport of [{ width: 320, height: 568 }, { width: 667, height: 375 }]) {
    const page = await browser.newPage({ viewport, hasTouch: true, reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      const player = { playerName: 'Rowan', avatarId: 'barratt', completedLevels: { 1: [1, 2, 3] } };
      localStorage.setItem('maths_quest_player_v2', JSON.stringify(player));
      if (sessionStorage.getItem('punctuation-prerequisites-seeded')) return;
      sessionStorage.setItem('punctuation-prerequisites-seeded', 'true');
      localStorage.setItem('legends-outbox:00000000-0000-4000-8000-000000000002:english', JSON.stringify({
        revision: 0,
        attempt: null,
        latest: { player, progression: { levels: {}, totalStars: 0 } },
      }));
    });
    if (engine === chromium && viewport.width > viewport.height) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 47, right: 47, top: 0, bottom: 21 } });
      await cdp.detach();
    }
    page.setDefaultTimeout(60000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const { url, level, bank, submit, choiceGroup } of cases) {
      await page.goto(origin + url, { waitUntil: 'domcontentloaded' });
      const stage = page.locator('[data-question-id]');
      const seen = new Set<string>();
      let lastDifficulty = 0;
      for (let index = 0; index < bank.length; index++) {
        await stage.waitFor();
        const id = await stage.getAttribute('data-question-id');
        const round = bank.find(item => item.id === id);
        assert.ok(round && !seen.has(round.id), String(id));
        seen.add(round.id);
        if (level !== null) {
          await page.getByText(`Level ${level} · Page ${index + 1}/${bank.length}`, { exact: true }).waitFor();
          assert.ok(round.difficulty >= lastDifficulty);
          lastDifficulty = round.difficulty;
        }
        const slots = round.parts.filter(part => typeof part !== 'string');
        assert.ok(slots.length > 0);
        for (let slot = 0; slot < slots.length; slot++) {
          const target = stage.locator('[data-placement-target]').nth(slot);
          if (level !== null) {
            const overflow = await stage.locator('.punctuation-spell-workbench, .english-punctuation-line button, .punctuation-cast-tray button').evaluateAll(elements => {
              const main = document.querySelector('.game-screen-main')!.getBoundingClientRect();
              return elements.filter(element => {
                const bounds = element.getBoundingClientRect();
                return bounds.top < main.top - 1 || bounds.bottom > main.bottom + 1 || bounds.left < main.left - 1 || bounds.right > main.right + 1;
              }).map(element => element.textContent);
            });
            assert.deepEqual(overflow, [], `${viewport.width}×${viewport.height}: ${id} overflows the playfield`);
          }
          await target.tap();
          const mark = page.getByRole('group', { name: choiceGroup }).getByRole('button', { name: slots[slot].correct || 'No mark', exact: true });
          await mark.tap();
          assert.ok((await target.getAttribute('aria-label'))?.endsWith(slots[slot].correct || 'no mark'));
        }
        assert.equal(await stage.locator('input, textarea, [contenteditable]').count(), 0);
        const phantom = page.getByRole('progressbar', { name: 'Punctuation Phantom health' });
        const before = level === null ? null : Number(await phantom.getAttribute('aria-valuenow'));
        await page.getByRole('button', { name: submit, exact: true }).tap();
        if (before !== null) {
          await page.getByText(/Punctuation fixed/).waitFor();
          const after = Number(await phantom.getAttribute('aria-valuenow'));
          assert.ok(before > after, 'Every cleared round should remove health');
          assert.equal(after === 0, index + 1 === bank.length, 'The phantom falls on the final perfect round');
        } else {
          await page.getByText('Plate printed.', { exact: true }).waitFor();
          await page.getByRole('button', { name: index + 1 === bank.length ? 'Finish' : 'Next plate', exact: true }).tap();
        }
        if (index + 1 < bank.length) await page.waitForFunction(prior => document.querySelector('[data-question-id]')?.getAttribute('data-question-id') !== prior, id);
      }
      await page.getByRole('button', { name: 'Close results', exact: true }).waitFor();
      if (viewport.width === 320 && (level === 1 || level === 5)) {
        const nextGame = level === 1 ? '1/7' : '1/5';
        await page.getByRole('button', { name: 'Next Level', exact: true }).tap();
        await page.waitForURL(`**/game/${nextGame}`);
        if (level === 1) await page.getByText('Level 2 · Page 1/5', { exact: true }).waitFor();
        else await page.locator('.game-screen-layout[data-game="cohesion_connector"]').waitFor();
        console.log(`PASS Punctuation Panic level ${level} Next Level → /game/${nextGame}`);
      }
      assert.deepEqual(errors, []);
      console.log('PASS', viewport, url, seen.size + ' fully answered rounds', level === null ? '' : `level ${level}, ordered by difficulty`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
