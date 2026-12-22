import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
import { GRAMMAR_GAUNTLET_QUESTIONS, NOUN_PHRASE_BUILDER_QUESTIONS, STORY_SEQUENCER_QUESTIONS } from '../src/systems/content/english/satsSpec';
import { createGrammarAdventure } from '../src/systems/content/english/grammarAdventure';
import { getGpsQuestionsForGame } from '../src/systems/content/english/gpsBank';
import { SURGERY_MISSIONS } from '../src/systems/content/english/varietyMissions';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const browser = await (process.env.ENGLISH_QA_BROWSER === 'webkit' ? webkit : chromium).launch();
await mkdir('qa-artifacts/legends', { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const open = async (route: string) => {
    await page.goto(`${origin}${route}`);
    await page.locator('.game-screen-layout').waitFor();
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
    await page.waitForTimeout(300);
  };
  for (const [name, route] of [['grammar', '/game/1/1'], ['reading', '/game/2/1'], ['spelling', '/game/3/3'], ['phrase', '/game/3/4'], ['sequence', '/game/4/3'], ['matching', '/game/1/2'], ['punctuation', '/game/1/3']]) {
    await open(route);
    await page.screenshot({ path: `qa-artifacts/legends/${name}.png` });
  }
  await open('/game/1/4');
  const surgeryId = await page.locator('[data-mission-id]').getAttribute('data-mission-id');
  const surgery = SURGERY_MISSIONS.find(mission => mission.id === surgeryId)!;
  assert.ok(surgery);
  await page.getByRole('button', { name: surgery.diagnosis[0], exact: true }).click();
  await page.getByRole('button', { name: 'Confirm diagnosis', exact: true }).click();
  await page.getByRole('textbox', { name: 'Repaired sentence' }).fill(surgery.pieces.join(' '));
  await page.getByRole('button', { name: 'Repair sentence', exact: true }).click();
  assert.ok(await page.locator('textarea.sats-answer-btn--correct').count(), 'Written repairs must be marked');
  await open('/game/1/1');
  const sentence = (await page.locator('.lexcoria-word-stone').allTextContents()).join(' ');
  const question = GRAMMAR_GAUNTLET_QUESTIONS.find(item => item.sentence === sentence)!;
  assert.ok(question, 'Grammar sentence must belong to the content bank');
  const replacement = question.replacements[question.correctReplacementIndex];
  await page.getByRole('button', { name: `Select word ${question.wrongWord}`, exact: true }).click();
  const choice = page.locator('.manuscript-choices').getByRole('button', { name: replacement, exact: true });
  const source = await choice.boundingBox();
  const target = await page.locator('[data-repair-slot]').boundingBox();
  assert.ok(source && target);
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
  await page.mouse.up();
  assert.equal(await page.locator('.sats-answer-btn--correct').count(), 0, 'Placement must not auto-submit a grammar answer');
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  assert.ok(await page.locator('.lexcoria-word-stone.sats-answer-btn--correct').count());
  await open('/game/1/1');
  const secondSentence = (await page.locator('.lexcoria-word-stone').allTextContents()).join(' ');
  const secondQuestion = GRAMMAR_GAUNTLET_QUESTIONS.find(item => item.sentence === secondSentence)!;
  const correctReplacement = secondQuestion.replacements[secondQuestion.correctReplacementIndex];
  const incorrectWord = secondSentence.split(' ').find(word => word.replace(/[.,!?;:]/g, '') !== secondQuestion.wrongWord)!;
  await page.getByRole('button', { name: `Select word ${incorrectWord}`, exact: true }).click();
  await page.locator('.manuscript-choices').getByRole('button', { name: correctReplacement, exact: true }).click();
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  assert.equal(await page.locator('.lexcoria-word-stone.sats-answer-btn--incorrect').count(), 1, 'Replacing the wrong word must not win');
  assert.equal(await page.locator('.legend-hud-lives').getAttribute('aria-label'), '2 of 3 lives remaining', 'A failed grammar repair must consume one life');

  await open('/game/3/4');
  const modifiers = await page.locator('.grid.grid-cols-2 button').allTextContents();
  const phrase = NOUN_PHRASE_BUILDER_QUESTIONS.find(item => item.modifiers.every(word => modifiers.some(text => text.trim() === word)))!;
  assert.ok(phrase);
  const firstModifier = page.locator('.grid.grid-cols-2 button').filter({ hasText: phrase.correctSequence[0] });
  const modifierSource = await firstModifier.boundingBox();
  const modifierTarget = await page.locator('.lexcoria-phrase-slots').boundingBox();
  assert.ok(modifierSource && modifierTarget);
  await page.mouse.move(modifierSource.x + modifierSource.width / 2, modifierSource.y + modifierSource.height / 2);
  await page.mouse.down();
  await page.mouse.move(10, 200, { steps: 12 });
  await page.mouse.up();
  assert.equal(await page.locator('.lexcoria-phrase-slot.sats-answer-btn--selected').count(), 0, 'A modifier dropped outside its workbench must not be placed');
  await page.mouse.move(modifierSource.x + modifierSource.width / 2, modifierSource.y + modifierSource.height / 2);
  await page.mouse.down();
  await page.mouse.move(modifierTarget.x + modifierTarget.width / 2, modifierTarget.y + modifierTarget.height / 2, { steps: 12 });
  await page.mouse.up();
  for (const token of phrase.correctSequence.slice(1)) {
    await page.locator('.grid.grid-cols-2 button').filter({ hasText: token }).click();
  }
  assert.equal(await page.locator('.lexcoria-phrase-slot.sats-answer-btn--selected').count(), phrase.modifiers.length);
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  assert.match(await page.getByRole('status').innerText(), /Correct/);

  await open('/game/4/3');
  const events = await page.locator('.grid.grid-cols-2 button > div:last-child').allTextContents();
  const story = STORY_SEQUENCER_QUESTIONS.find(item => item.events.every(event => events.includes(event)))!;
  assert.ok(story);
  const firstEvent = page.locator('.grid.grid-cols-2 button').filter({ hasText: story.events[story.correctOrder[0]] });
  const eventSource = await firstEvent.boundingBox();
  const eventTarget = await page.locator('.lexcoria-sequence-rail').boundingBox();
  assert.ok(eventSource && eventTarget);
  await page.mouse.move(eventSource.x + eventSource.width / 2, eventSource.y + eventSource.height / 2);
  await page.mouse.down();
  await page.mouse.move(eventTarget.x + eventTarget.width / 2, eventTarget.y + eventTarget.height / 2, { steps: 12 });
  await page.mouse.up();
  for (const eventIndex of story.correctOrder.slice(1)) {
    await page.locator('.grid.grid-cols-2 button').filter({ hasText: story.events[eventIndex] }).click();
  }
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  assert.match(await page.getByRole('status').innerText(), /Correct order/);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.waitForTimeout(1500);
  assert.ok(await page.locator('.lexcoria-island-root').isVisible(), 'Exiting during feedback must cancel pending progression');

  await open('/game/2/1');
  await page.getByRole('button', { name: 'Open passage', exact: true }).click();
  assert.ok(await page.getByRole('dialog').isVisible());
  await page.getByRole('button', { name: 'Close passage' }).click();
  await page.getByRole('button', { name: 'Open passage', exact: true }).click();
  assert.ok(await page.getByRole('dialog').isVisible());
  await page.getByRole('button', { name: 'Close passage' }).click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await open('/game/3/1');
  await page.screenshot({ path: 'qa-artifacts/legends/desktop.png' });
  for (const viewport of [{ width: 320, height: 568 }, { width: 667, height: 375 }]) {
    await page.setViewportSize(viewport);
    for (const [route, total] of [['/game/1/1', createGrammarAdventure().length], ['/game/3/4', NOUN_PHRASE_BUILDER_QUESTIONS.length], ['/game/4/3', STORY_SEQUENCER_QUESTIONS.length]] as const) {
      await open(route);
      for (let round = 0; round < total; round++) {
        const previousRound = route === '/game/1/1' ? await page.locator('.grammar-adventure-main').getAttribute('data-round-id') : null;
        if (route === '/game/1/1') {
          const repair = GRAMMAR_GAUNTLET_QUESTIONS.find(item => item.id === previousRound);
          const challenge = getGpsQuestionsForGame('grammar_gauntlet').find(item => item.id === previousRound);
          assert.ok(repair || challenge, `Unknown grammar round ${previousRound}`);
          if (repair) {
            const word = repair.sentence.split(' ').find(token => token.replace(/[.,!?;:]/g, '') === repair.wrongWord)!;
            await page.getByRole('button', { name: `Select word ${word}`, exact: true }).click();
          }
          const correct = repair ? repair.replacements[repair.correctReplacementIndex] : challenge!.choices[challenge!.answerIndex];
          await page.locator('.manuscript-choices').getByRole('button', { name: correct, exact: true }).click();
        } else if (route === '/game/3/4') {
          const tokens = await page.locator('.grid.grid-cols-2 button').allTextContents();
          const active = NOUN_PHRASE_BUILDER_QUESTIONS.find(item => item.modifiers.every(token => tokens.some(text => text.trim() === token)))!;
          for (const token of active.correctSequence) await page.locator('.grid.grid-cols-2 button').filter({ hasText: token }).click();
        } else {
          const cards = await page.locator('.grid.grid-cols-2 button > div:last-child').allTextContents();
          const active = STORY_SEQUENCER_QUESTIONS.find(item => item.events.every(event => cards.includes(event)))!;
          for (const index of active.correctOrder) await page.locator('.grid.grid-cols-2 button').filter({ hasText: active.events[index] }).click();
        }
        await page.getByRole('button', { name: 'Submit', exact: true }).click();
        await page.waitForTimeout(150);
        const fit = await page.evaluate(() => {
          const main = document.querySelector('.game-screen-main')!.getBoundingClientRect();
          return [...document.querySelectorAll('.game-screen-main .grid.grid-cols-2 button, .game-screen-main [data-workbench] button, .game-screen-main [role="status"]')].filter(element => element.getClientRects().length).map(element => {
            const rect = element.getBoundingClientRect();
            return { text: element.textContent, inside: rect.top >= main.top - 1 && rect.bottom <= main.bottom + 1, clipped: element.scrollHeight > element.clientHeight + 3 };
          });
        });
        assert.ok(fit.every(item => item.inside && !item.clipped), `${route} resolved round ${round + 1} at ${viewport.width}px: ${JSON.stringify(fit)}`);
        if (round < total - 1) {
          if (route === '/game/1/1') await page.waitForFunction(previous => document.querySelector('.grammar-adventure-main')?.getAttribute('data-round-id') !== previous, previousRound);
          else await page.locator('.game-question-card').filter({ hasText: `Question ${round + 2}/${total}` }).waitFor();
        }
      }
    }
    console.log(`PASS all workbench rounds and feedback fit ${viewport.width}×${viewport.height}`);
  }
  assert.deepEqual(errors, []);
  console.log('PASS Matharia scene skins, real grammar repair, phrase building, chronology and reusable story book');
} finally {
  await browser.close();
}
