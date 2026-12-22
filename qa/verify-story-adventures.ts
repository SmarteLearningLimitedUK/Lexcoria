import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
import { createGrammarAdventure, GRAMMAR_TRANSFERS } from '../src/systems/content/english/grammarAdventure';
import { getGpsQuestionsForGame } from '../src/systems/content/english/gpsBank';
import { GRAMMAR_GAUNTLET_QUESTIONS, PUNCTUATION_PANIC_QUESTIONS } from '../src/systems/content/english/satsSpec';
import { ROYAL_LETTERS } from '../src/systems/content/english/royalLetters';

const requiredGrammarDomains = [...new Set(getGpsQuestionsForGame('grammar_gauntlet').map(question => question.domain))].sort();
for (let attempt = 0; attempt < 100; attempt++) {
  const run = createGrammarAdventure();
  assert.equal(new Set(run.map(question => question.id)).size, run.length);
  assert.deepEqual([...new Set(run.map(question => question.domain))].sort(), requiredGrammarDomains);
  assert.equal(run.filter(question => question.kind === 'repair').length, 2);
  for (const question of run) {
    assert.equal(question.choices.length, 4);
    assert.equal(new Set(question.choices).size, 4);
    assert.ok(question.choices[question.answerIndex]);
    assert.ok([1, 2, 3].includes(question.difficulty));
    if (question.kind === 'repair') {
      const original = GRAMMAR_GAUNTLET_QUESTIONS.find(candidate => candidate.id === question.id)!;
      assert.equal(question.choices[question.answerIndex], original.replacements[original.correctReplacementIndex]);
    } else if (question.kind === 'transfer') {
      const original = Object.values(GRAMMAR_TRANSFERS).find(candidate => candidate.id === question.id)!;
      assert.equal(question.choices[question.answerIndex], original.choices[original.answerIndex]);
    } else {
      const original = getGpsQuestionsForGame('grammar_gauntlet').find(candidate => candidate.id === question.id)!;
      assert.equal(question.choices[question.answerIndex], original.choices[original.answerIndex]);
    }
  }
}
assert.deepEqual([...new Set(ROYAL_LETTERS.map(letter => letter.domain))].sort(), ['G4.3', 'G7.1', 'G7.2', 'G7.3', 'G7.4']);
for (const letter of ROYAL_LETTERS) {
  assert.equal(letter.tokens.length, 4);
  assert.equal(new Set(letter.tokens).size, 4);
  assert.equal(letter.answer.length, 1);
  assert.ok(letter.target && letter.sentence.includes(letter.target));
  assert.ok(letter.tokens[letter.answer[0]]);
}
console.log(`PASS 100 random grammar runs, every assigned domain, answer-preserving shuffle, ${ROYAL_LETTERS.length} courier messages across five domains`);

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4178';
const browserName = process.env.ENGLISH_QA_BROWSER === 'webkit' ? 'webkit' : 'chromium';
const browser = await (browserName === 'webkit' ? webkit : chromium).launch();
await mkdir('qa-artifacts/story-adventures', { recursive: true });
try {
  const page = await browser.newPage({ hasTouch: true });
  await page.addInitScript('window.__name = value => value');
  page.setDefaultTimeout(60000);
  page.setDefaultNavigationTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const open = async (route: string) => {
    await page.goto(origin + route, { waitUntil: 'commit' });
    await page.bringToFront();
    await page.locator('.game-screen-layout').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
    await page.waitForTimeout(450);
  };
  const widths = process.env.ENGLISH_QA_SIZES?.split(',').map(Number);
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }, { width: 667, height: 375 }, { width: 844, height: 390 }]) {
    if (widths && !widths.includes(viewport.width)) continue;
    await page.setViewportSize(viewport);
    for (const [name, route] of [['grammar', '/game/1/1'], ['punctuation', '/game/1/3'], ['formal', '/game/3/6']]) {
      await open(route);
      const issues = await page.evaluate(() => {
        const violations: string[] = [];
        const hud = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
        const dock = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
        const root = document.querySelector('.game-screen-layout')!.getBoundingClientRect();
        const mainRect = document.querySelector('.game-screen-main')!.getBoundingClientRect();
        const main = mainRect.height ? mainRect : document.querySelector('.grammar-adventure-main, .english-punctuation-playfield, .adventure-main')!.getBoundingClientRect();
        if (root.top < hud.bottom - 1 || root.bottom > dock.top + 1) violations.push('HUD overlap');
        if (document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth) violations.push('Document scrolls');
        for (const button of document.querySelectorAll<HTMLButtonElement>('.game-screen-layout button')) {
          if (!button.getClientRects().length || getComputedStyle(button).display === 'none') continue;
          const bounds = button.getBoundingClientRect();
          if (bounds.width < 47.5 || bounds.height < 47.5) violations.push(`Small target ${button.textContent?.trim()}`);
          if (bounds.top < root.top - 1 || bounds.bottom > root.bottom + 1 || bounds.left < root.left - 1 || bounds.right > root.right + 1) violations.push(`Escaped button ${button.textContent?.trim()}`);
        }
        for (const panel of document.querySelectorAll<HTMLElement>('.manuscript-book, .adventure-workbench, .english-phantom-encounter')) {
          const bounds = panel.getBoundingClientRect();
          if (bounds.top < main.top - 1 || bounds.bottom > main.bottom + 1) violations.push(`Escaped panel ${panel.className}: ${Math.round(bounds.top)}–${Math.round(bounds.bottom)} vs ${Math.round(main.top)}–${Math.round(main.bottom)}`);
          const pageEdge = panel.classList.contains('manuscript-book') ? 6 : 2;
          if (panel.scrollWidth > panel.clientWidth + 2 || panel.scrollHeight > panel.clientHeight + pageEdge) violations.push(`Clipped panel ${panel.className}`);
        }
        return violations;
      });
      await page.screenshot({ path: `qa-artifacts/story-adventures/${browserName}-${name}-${viewport.width}.png` });
      assert.deepEqual(issues, [], `${name} ${viewport.width}x${viewport.height}`);
      assert.equal(await page.getByRole('button', { name: /^(Topics|Repair|Skills)$/ }).count(), 0);
      assert.equal(await page.locator('.lexcoria-forge-prop').count(), 0);
    }
    console.log(`PASS ${browserName} three story games at ${viewport.width}x${viewport.height}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await open('/game/1/1');
  const grammarId = await page.locator('[data-round-id]').getAttribute('data-round-id');
  const grammar = GRAMMAR_GAUNTLET_QUESTIONS.find(question => question.id === grammarId)!;
  const word = grammar.sentence.split(/\s+/).find(token => token.replace(/[.,!?;:]/g, '') === grammar.wrongWord)!;
  await page.getByRole('button', { name: `Select word ${word}`, exact: true }).tap();
  const choice = page.locator('.manuscript-choices').getByRole('button', { name: grammar.replacements[grammar.correctReplacementIndex], exact: true });
  const source = (await choice.boundingBox())!;
  const target = (await page.locator('[data-repair-slot]').boundingBox())!;
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
  await page.mouse.up();
  assert.equal(await page.locator('.manuscript-book').getAttribute('data-outcome'), 'playing', 'Drag previews; Submit confirms');
  await page.getByRole('button', { name: 'Submit', exact: true }).tap();
  assert.equal(await page.getByRole('progressbar', { name: 'Pages restored' }).getAttribute('aria-valuenow'), '1');
  assert.ok(await page.locator('.manuscript-earned-seal').isVisible());
  await page.waitForFunction(previous => document.querySelector('[data-round-id]')?.getAttribute('data-round-id') !== previous, grammarId);
  const transfer = GRAMMAR_TRANSFERS[grammarId!];
  assert.equal(await page.locator('[data-round-id]').getAttribute('data-round-id'), transfer.id);
  await page.locator('.manuscript-choices').getByRole('button', { name: transfer.choices[transfer.answerIndex], exact: true }).tap();
  await page.getByRole('button', { name: 'Submit', exact: true }).tap();
  await page.waitForFunction(previous => document.querySelector('[data-round-id]')?.getAttribute('data-round-id') !== previous, transfer.id);
  const secondId = await page.locator('[data-round-id]').getAttribute('data-round-id');
  const second = GRAMMAR_GAUNTLET_QUESTIONS.find(question => question.id === secondId)!;
  const wrongToken = second.sentence.split(/\s+/).find(token => token.replace(/[.,!?;:]/g, '') !== second.wrongWord)!;
  await page.getByRole('button', { name: `Select word ${wrongToken}`, exact: true }).tap();
  await page.locator('.manuscript-choices').getByRole('button', { name: second.replacements[second.correctReplacementIndex], exact: true }).tap();
  await page.getByRole('button', { name: 'Submit', exact: true }).tap();
  assert.equal(await page.locator('.legend-hud-lives').getAttribute('aria-label'), '2 of 3 lives remaining');
  assert.equal(await page.getByRole('progressbar', { name: 'Pages restored' }).getAttribute('aria-valuenow'), '2');

  await open('/game/1/3');
  const punctuationId = await page.locator('[data-question-id]').getAttribute('data-question-id');
  const punctuationQuestion = PUNCTUATION_PANIC_QUESTIONS.find(question => question.id === punctuationId)!;
  const slots = punctuationQuestion.parts.filter(part => typeof part !== 'string');
  const health = Number(await page.getByRole('progressbar', { name: 'Punctuation Phantom health' }).getAttribute('aria-valuenow'));
  for (const [index, slot] of slots.entries()) {
    const tile = page.locator('.english-punctuation-line button').nth(index);
    for (let attempt = 0; (await tile.getAttribute('data-punctuation-value')) !== slot.correct && attempt <= slot.options.length; attempt++) await tile.tap();
    assert.equal(await tile.getAttribute('data-punctuation-value'), slot.correct);
  }
  await page.getByRole('button', { name: 'Submit', exact: true }).tap();
  assert.ok(Number(await page.getByRole('progressbar', { name: 'Punctuation Phantom health' }).getAttribute('aria-valuenow')) < health);

  await open('/game/3/6');
  const letterId = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
  const letter = ROYAL_LETTERS.find(candidate => candidate.id === letterId)!;
  const replacement = letter.tokens[letter.answer[0]];
  await page.getByRole('button', { name: replacement, exact: true }).tap();
  assert.ok((await page.locator('.adventure-letter-preview').innerText()).includes(replacement));
  await page.getByRole('button', { name: 'Send letter', exact: true }).tap();
  assert.equal(await page.getByRole('progressbar', { name: 'Letters delivered' }).getAttribute('aria-valuenow'), '1');
  assert.equal(await page.locator('.royal-mail-scene').getAttribute('data-outcome'), 'sent');
  assert.deepEqual(errors, []);
  console.log('PASS real grammar drag, page reward/advance, incorrect life loss, punctuation damage, rewritten letter delivery and no runtime errors');
} finally { await browser.close(); }
