import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium, type Page } from 'playwright';
import { build, createServer } from 'vite';
import { installIOSAccountFixture, QA_ACCOUNT_KEY, QA_AUTH_ORIGIN } from './fixtures/ios-account-fixture';
import { selectPassageQuote } from './fixtures/select-passage-quote';

const origin = 'https://lexcoria-motion.invalid';
process.env.VITE_SUPABASE_URL = origin;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = QA_ACCOUNT_KEY;
process.env.VITE_IOS_AUTH_ORIGIN = QA_AUTH_ORIGIN;
const output = resolve(process.argv.find(arg => arg.startsWith('--output='))?.slice('--output='.length) ?? 'qa-artifacts/lexcoria-playfield-motion');
const bundle = resolve(output, 'ios-browser-build');
await mkdir(output, { recursive: true });

const catalog = await createServer({ mode: 'ios', server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, entries: [] } });
const { ISLANDS } = await catalog.ssrLoadModule('/src/constants.ts') as typeof import('../src/constants');
const { getGameOrientation } = await catalog.ssrLoadModule('/src/design/gameOrientation.ts') as typeof import('../src/design/gameOrientation');
const { GRAMMAR_GAUNTLET_QUESTIONS, PUNCTUATION_PANIC_QUESTIONS, PUNCTUATION_MASTERY_QUESTIONS } = await catalog.ssrLoadModule('/src/systems/content/english/satsSpec.ts') as typeof import('../src/systems/content/english/satsSpec');
const { makeReadingQuestions } = await catalog.ssrLoadModule('/src/systems/content/english/assessmentQuestions.ts') as typeof import('../src/systems/content/english/assessmentQuestions');
const { GPS_REVISION_QUESTIONS } = await catalog.ssrLoadModule('/src/systems/content/english/gpsBank.ts') as typeof import('../src/systems/content/english/gpsBank');
const { SURGERY_MISSIONS, CIRCUIT_MISSIONS, SUMMIT_MISSIONS } = await catalog.ssrLoadModule('/src/systems/content/english/varietyMissions.ts') as typeof import('../src/systems/content/english/varietyMissions');
const { TENSE_TIMELINE_ROUNDS } = await catalog.ssrLoadModule('/src/systems/content/english/tenseTimeline.ts') as typeof import('../src/systems/content/english/tenseTimeline');
const { READING_MISSIONS } = await catalog.ssrLoadModule('/src/systems/content/english/readingMissions.ts') as typeof import('../src/systems/content/english/readingMissions');
const { WORD_DEFENCE_WAVES } = await catalog.ssrLoadModule('/src/systems/content/english/wordDefence.ts') as typeof import('../src/systems/content/english/wordDefence');
const { SPELLING_RULE_ENTRIES } = await catalog.ssrLoadModule('/src/systems/content/english/spellingBank.ts') as typeof import('../src/systems/content/english/spellingBank');
await catalog.close();
if (!process.argv.includes('--reuse')) await build({ mode: 'ios', logLevel: 'warn', build: { outDir: bundle } });

const mime: Record<string, string> = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
};
const browser = await chromium.launch();
const games = ISLANDS.flatMap(island => island.levels.map(level => ({
  key: level.blueprintKey!, title: level.displayName ?? level.blueprintKey!, island: island.name, route: `/game/${island.id}/${level.id}`,
})));
const filter = process.argv.slice(2).filter(arg => !arg.startsWith('--'));
const pace = (page: Page) => page.waitForTimeout(430);
const labelled = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function readingMission(page: Page, kind: keyof typeof READING_MISSIONS) {
  const missionId = await page.locator('[data-mission-id]').getAttribute('data-mission-id');
  const mission = READING_MISSIONS[kind].find(item => item.id === missionId)!;
  for (const [choice, action] of [
    [mission.claims[0], 'Find evidence'],
    [mission.evidence[0], 'Connect'],
    [kind === 'inference' ? mission.claims[1] : mission.secondEvidence?.[0], 'Connect'],
  ]) {
    if (!choice) continue;
    await labelled(page, choice).tap();
    await pace(page);
    await labelled(page, action!).tap();
    await pace(page);
  }
  await page.locator('.reading-mission-scene[data-outcome="success"]').waitFor();
}

async function punctuation(page: Page, reduced: boolean) {
  const duel = page.locator('.punctuation-story-duel');
  const gameplay = page.locator('.english-punctuation-playfield');
  const buttons = gameplay.locator('[data-punctuation-value]');
  const phantom = page.getByRole('progressbar', { name: 'Punctuation Phantom health' });
  const submit = page.getByRole('button', { name: 'Submit', exact: true });
  const flight = page.locator('.punctuation-mark-flight');
  assert.equal(await duel.evaluate(element => getComputedStyle(element, '::before').content), 'none', 'No floor halo');
  const playRound = async (correct: boolean) => {
    const questionId = await gameplay.getAttribute('data-question-id');
    const question = PUNCTUATION_PANIC_QUESTIONS.find(item => item.id === questionId);
    assert.ok(question);
    const slots = question.parts.filter(part => typeof part !== 'string');
    const health = Number(await phantom.getAttribute('aria-valuenow'));
    const first = buttons.first();
    await first.focus();
    await first.press('Space');
    assert.match(await first.getAttribute('class') ?? '', /sats-answer-btn--selected/);
    for (const [index, slot] of slots.entries()) {
      const target = !correct && index === 0 ? slot.options.find(value => value !== slot.correct)! : slot.correct;
      for (let turn = 0; turn < slot.options.length && await buttons.nth(index).getAttribute('data-punctuation-value') !== target; turn++) {
        await buttons.nth(index).tap();
      }
      assert.equal(await buttons.nth(index).getAttribute('data-punctuation-value'), target);
    }
    assert.equal(await flight.count(), 0, 'Editing must not trigger a hit');
    assert.equal(Number(await phantom.getAttribute('aria-valuenow')), health);
    if (!reduced) await page.waitForTimeout(650);
    await submit.tap();
    if (correct && !reduced) {
      await flight.waitFor({ state: 'attached' });
      const landing = await flight.evaluate(element => ({
        x: parseFloat((element as HTMLElement).style.getPropertyValue('--cast-x')),
        y: parseFloat((element as HTMLElement).style.getPropertyValue('--cast-y')),
      }));
      assert.ok(Math.hypot(landing.x, landing.y) > 15, 'Cast travels between the socket and the character');
      assert.equal(await duel.locator('.english-phantom-portrait img').evaluate(element => getComputedStyle(element).animationDelay), '0.33s');
    } else assert.equal(await flight.count(), 0);
    assert.equal(Number(await phantom.getAttribute('aria-valuenow')), correct ? health - question.difficulty : health);
    await page.waitForFunction(id => document.querySelector('.english-punctuation-playfield')?.getAttribute('data-question-id') !== id, questionId);
  };
  await playRound(true);
  if (!reduced) await playRound(false);
}

const demos: Record<string, { note: string; play: (page: Page) => Promise<void> }> = {
  punctuation_panic: { note: 'Change punctuation with touch or Space; Submit sends the accepted mark and the phantom recoils. A miss never fires.', play: page => punctuation(page, false) },
  grammar_gauntlet: { note: 'Choose the word to repair, then seat a replacement and watch the manuscript respond.', async play(page) {
    const id = await page.locator('[data-round-id]').getAttribute('data-round-id');
    const question = GRAMMAR_GAUNTLET_QUESTIONS.find(item => item.id === id)!;
    const index = question.sentence.split(/\s+/).findIndex(word => word.replace(/[.,!?;:]/g, '') === question.wrongWord);
    await page.locator('.lexcoria-word-stone').nth(index).tap();
    await page.locator('.manuscript-choices button').filter({ hasText: question.replacements[question.correctReplacementIndex] }).and(labelled(page, question.replacements[question.correctReplacementIndex])).tap();
    await page.locator('.manuscript-choices .sats-answer-btn--selected').waitFor();
    await pace(page);
    await labelled(page, 'Submit').tap();
    await page.locator('.grammar-adventure-main[data-result="success"]').waitFor();
  } },
  tense_trials: { note: 'Select the time, watch the clock tilt, then choose and check the verb.', async play(page) {
    const id = await page.locator('[data-timeline-id]').getAttribute('data-timeline-id');
    const round = TENSE_TIMELINE_ROUNDS.find(item => item.id === id)!;
    await labelled(page, round.point === 'past' ? 'Present' : 'Past').tap();
    await pace(page);
    await labelled(page, round.point[0].toUpperCase() + round.point.slice(1)).tap();
    await pace(page);
    await labelled(page, 'Choose verb').tap();
    await labelled(page, round.forms[0]).tap();
    await labelled(page, 'Restore timeline').tap();
    await page.locator('.tense-battle-scene[data-outcome="success"]').waitFor();
  } },
  sentence_surgery: { note: 'Pin the correct diagnosis, assemble the repair and run the press.', async play(page) {
    const id = await page.locator('[data-mission-id]').getAttribute('data-mission-id');
    const mission = SURGERY_MISSIONS.find(item => item.id === id)!;
    await labelled(page, mission.diagnosis[0]).tap();
    await pace(page);
    await labelled(page, 'Confirm diagnosis').tap();
    for (const [slot, part] of mission.pieces.entries()) {
      await page.getByRole('group', { name: 'Scrambled sentence parts' }).getByRole('button', { name: part, exact: true }).tap();
      await page.locator(`.campaign-sentence-sockets [data-placement-target="${slot}"]`).tap();
    }
    await pace(page);
    await labelled(page, 'Run press').tap();
    await page.locator('.variety-main[data-result="correct"]').waitFor();
  } },
  cohesion_connector: { note: 'Seat the runes in the story sockets and turn the real crank with its keyboard alternative.', async play(page) {
    const id = await page.locator('[data-mission-id]').getAttribute('data-mission-id');
    const mission = CIRCUIT_MISSIONS.find(item => item.id === id)!;
    for (const [slot, token] of mission.answer.entries()) {
      await page.locator(`.mission-circuit-board [data-rune-id="${token}"]`).tap();
      await labelled(page, `Socket ${slot + 1}`).tap();
      await page.locator(`[data-placement-target="${slot}"].sats-answer-btn--selected`).waitFor({ state: 'attached' });
      await pace(page);
    }
    for (let turn = 0; turn < 8; turn++) await page.locator('.mission-crank').press('ArrowRight');
    await page.locator('.variety-main[data-result="correct"]').waitFor();
  } },
  punctuation_mastery: { note: 'Fit punctuation into the turning press and stamp the plate.', async play(page) {
    const id = await page.locator('.engraving-press').getAttribute('data-question-id');
    const question = PUNCTUATION_MASTERY_QUESTIONS.find(item => item.id === id)!;
    const slots = question.parts.filter(part => typeof part !== 'string');
    for (const [slot, part] of slots.entries()) {
      await labelled(page, `Slot ${slot + 1}`).tap();
      await labelled(page, part.correct || 'No mark').tap();
    }
    await labelled(page, 'Stamp plate').tap();
    await page.getByText('Plate printed.', { exact: true }).waitFor();
  } },
  inference_island: { note: 'Pin a theory, attach the clue and reject the unsupported idea. The lock lights on an accepted chain.', play: page => readingMission(page, 'inference') },
  evidence_hunter: { note: 'Open the passage, mark a line, then page forward and return with your mark intact.', async play(page) {
    await labelled(page, 'Open passage').tap();
    const book = page.getByRole('dialog');
    await book.locator('.reading-scroll-panel button').first().tap();
    await book.locator('.reading-scroll-panel .sats-answer-btn--selected').waitFor();
    await pace(page);
    await book.getByRole('button', { name: 'Next page' }).tap();
    await pace(page);
    await book.getByRole('button', { name: 'Close passage' }).tap();
    assert.match(await page.locator('.game-question-copy').innerText(), /Selected: 1/i);
  } },
  word_meaning_woods: { note: 'Uncover a word and its meaning with the supported Space shortcut. The matching pair locks and lights the gate.', async play(page) {
    for (const id of [0, 1]) {
      const cover = page.locator(`[data-card-id="${id}"] .mission-scratch-cover`);
      for (let step = 0; step < 4; step++) await cover.press('Space');
      await page.locator(`[data-card-id="${id}"][data-face-up="true"]`).waitFor();
      await pace(page);
    }
    assert.equal(await page.locator('.mission-memory-card.sats-answer-btn--correct').count(), 2);
  } },
  summit_summariser: { note: 'Pack the two key facts and use the climb control to see the hero advance.', async play(page) {
    const id = await page.locator('[data-mission-id]').getAttribute('data-mission-id');
    const mission = SUMMIT_MISSIONS.find(item => item.id === id)!;
    for (const fact of mission.essential) {
      await page.locator(`[data-fact-id="${fact}"]`).tap();
      await pace(page);
    }
    await page.locator('.mission-climb-control').press('ArrowUp');
    await page.locator('.variety-main[data-result="correct"]').waitFor();
  } },
  author_intent_arena: { note: 'Choose an effect and support it with language from the passage. An accepted link lights the lens.', play: page => readingMission(page, 'author') },
  text_detective: { note: 'Select a retrieval answer, preview the prepared case, then submit.', async play(page) {
    await page.locator('.lexcoria-draggable-choice').first().tap();
    await page.locator('.lexcoria-draggable-choice.sats-answer-btn--selected').waitFor();
    await pace(page);
    await labelled(page, 'Submit').tap();
  } },
  clause_crusher: { note: 'Select a stone to load the bridge plan; remove it without committing the answer.', async play(page) {
    const stone = page.locator('.clause-stone').first();
    await stone.tap();
    await page.locator('.clause-plan-drop[data-filled="true"]').waitFor();
    await pace(page);
    await stone.tap();
    await page.locator('.clause-plan-drop[data-filled="false"]').waitFor();
  } },
  word_class_wars: { note: 'Drag the words to their illustrated towers, then fire the accepted volley.', async play(page) {
    const id = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
    const wave = WORD_DEFENCE_WAVES.find(item => item.id === id)!;
    for (const [token, category] of wave.answer.entries()) {
      const source = page.locator(`.word-class-word-bank [data-token-id="${token}"]`);
      const target = page.locator(`[data-sort-target="${category}"]`);
      const start = await source.boundingBox();
      const finish = await target.boundingBox();
      assert.ok(start && finish);
      await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
      await page.mouse.down();
      await page.mouse.move(finish.x + finish.width / 2, finish.y + finish.height / 2, { steps: 12 });
      await page.mouse.up();
      await target.locator(`[data-token-id="${token}"]`).waitFor();
      await pace(page);
    }
    await labelled(page, 'Fire towers').tap();
    await page.locator('.rune-defence-arena[data-outcome="firing"]').waitFor();
  } },
  spellbound_forge: { note: 'Type the dictated word on the ingot and submit a correct spelling to see the anvil react.', async play(page) {
    const id = await page.locator('[data-word-id]').getAttribute('data-word-id');
    const entry = SPELLING_RULE_ENTRIES.find(item => item.id === id)!;
    await page.getByRole('textbox', { name: 'Your spelling' }).pressSequentially(entry.word, { delay: 115 });
    await pace(page);
    await labelled(page, 'Submit').tap();
    await page.locator('[data-forge-state="forged"]').waitFor();
  } },
  noun_phrase_builder: { note: 'Tap word tiles to fill the engraved phrase sockets in sequence.', async play(page) {
    const choices = page.locator('.game-screen-main button.lexcoria-draggable-choice');
    await choices.first().tap();
    await page.locator('.lexcoria-phrase-slot.sats-answer-btn--selected').first().waitFor();
    await pace(page);
    await choices.nth(1).tap();
  } },
  voice_switch_vault: { note: 'Load sentence fragments into the vault track before you check the reconstruction.', async play(page) {
    await page.locator('.adventure-token-bank .adventure-token').first().tap();
    await page.locator('.adventure-order-slot.is-filled').first().waitFor();
    await pace(page);
    await page.locator('.adventure-token-bank .adventure-token:not([aria-pressed="true"])').first().tap();
  } },
  formal_fixer: { note: 'Preview a phrase in the letter, then send it through the existing checker.', async play(page) {
    await page.locator('.adventure-token-bank .adventure-token').first().tap();
    await page.locator('.royal-mail-scene[data-ready="true"]').waitFor();
    await pace(page);
    await labelled(page, 'Send letter').tap();
  } },
  trial_of_reading: { note: 'Open the folio, return to the response sheet and answer the current question using the existing paper format.', async play(page) {
    const id = await page.locator('.revision-assessment-main').getAttribute('data-question-id');
    const question = makeReadingQuestions().find(item => item.id === id)!;
    await labelled(page, 'Open passage').tap();
    await pace(page);
    await page.getByRole('dialog').getByRole('button', { name: 'Close passage' }).tap();
    if (question.type === 'quote') {
      await selectPassageQuote(page.locator('.passage-quote-picker'), question.quote);
    } else {
      const options = question.type === 'mcq' ? [question.choices[question.answerIndex]] : question.answerIndices.map(index => question.sentences[index]);
      for (const option of options) await labelled(page, option).tap();
      await page.locator('.revision-paper-options button[aria-pressed="true"]').first().waitFor();
    }
    await pace(page);
    await labelled(page, 'Submit').tap();
  } },
  trial_of_gps: { note: 'Mark a choice on the paper and submit using the original raw-mark assessment flow.', async play(page) {
    const id = await page.locator('.revision-assessment-main').getAttribute('data-question-id');
    const question = GPS_REVISION_QUESTIONS.find(item => item.id === id)!;
    await labelled(page, question.choices[question.answerIndex]).tap();
    await pace(page);
    await labelled(page, 'Submit').tap();
  } },
  story_sequencer: { note: 'Seat two event plates on the rail and lift the first out again to change the order.', async play(page) {
    for (const index of [0, 1]) {
      await page.locator('[data-sequence-stage] .lexcoria-draggable-choice').nth(index).tap();
      await page.locator('.lexcoria-sequence-slot--filled').nth(index).waitFor();
      await pace(page);
    }
    await page.locator('.lexcoria-sequence-slot--filled').first().tap();
  } },
  fact_or_fiction_forge: { note: 'Try an evidence verdict, watch the scales respond, then submit through the existing marking step.', async play(page) {
    await labelled(page, 'Supported').tap();
    await pace(page);
    await labelled(page, 'Weigh evidence').tap();
    await page.locator('.reading-mission-scene:is([data-outcome="success"], [data-outcome="miss"])').waitFor();
  } },
  compare_contrast_canyon: { note: 'Connect the comparison and its detail. The bridge responds when the whole answer is accepted.', play: page => readingMission(page, 'compare') },
};

async function capture(game: typeof games[number], reduced = false, forcedViewport?: { width: number; height: number }) {
  const wide = getGameOrientation(game.key).preferred === 'landscape';
  const viewport = forcedViewport ?? (wide ? { width: 844, height: 390 } : { width: 390, height: 844 });
  const context = await browser.newContext({
    viewport, hasTouch: true, reducedMotion: reduced ? 'reduce' : 'no-preference',
    recordVideo: reduced || forcedViewport ? undefined : { dir: resolve(output, 'video-temp'), size: viewport },
  });
  try {
    await context.route('**/*', route => {
      const request = new URL(route.request().url());
      if (request.origin !== origin) return route.abort();
      const path = resolve(bundle, extname(request.pathname) ? `.${decodeURIComponent(request.pathname)}` : 'index.html');
      if (!path.startsWith(bundle + sep)) return route.abort();
      return route.fulfill({ path, contentType: mime[extname(path)] });
    });
    await installIOSAccountFixture(context, 'mochi', { origin });
    await context.addInitScript({ content: 'window.__name ??= value => value;' });
    const page = await context.newPage();
    page.setDefaultTimeout(9000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + game.route, { waitUntil: 'domcontentloaded' });
    await page.locator(`.game-screen-layout[data-game="${game.key}"]`).waitFor();
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
    await page.evaluate(() => document.fonts.ready);
    if (!reduced && !forcedViewport) {
      await page.screenshot({ path: resolve(output, `${game.key}.png`), animations: 'disabled' });
      await page.waitForTimeout(500);
    }
    if (game.key === 'punctuation_panic') await punctuation(page, reduced);
    else await demos[game.key].play(page);
    if (!reduced && !forcedViewport) {
      await page.waitForTimeout(760);
      await page.screenshot({ path: resolve(output, `${game.key}-interaction.png`), animations: 'disabled' });
    }
    assert.deepEqual(errors, []);
    const video = page.video();
    await page.close();
    if (video) {
      await video.saveAs(resolve(output, `${game.key}.webm`));
      await video.delete();
    }
  } finally {
    await context.close();
  }
  console.log(`PASS ${game.key}${reduced ? ' reduced motion' : forcedViewport ? ' landscape' : ''}`);
}

try {
  assert.deepEqual(Object.keys(demos).sort(), games.map(game => game.key).sort());
  const selected = games.filter(game => !filter.length || filter.includes(game.key));
  selected.sort((left, right) => Number(right.key === 'punctuation_panic') - Number(left.key === 'punctuation_panic'));
  const failures: Record<string, string> = {};
  for (const game of selected) {
    try {
      await capture(game);
      if (game.key === 'punctuation_panic') {
        await capture(game, true);
        await capture(game, false, { width: 844, height: 390 });
      }
    } catch (error) {
      failures[game.key] = String(error);
      console.error(game.key, failures[game.key]);
    }
  }
  if (!filter.length) {
    const islands = [...new Set(games.map(game => game.island))];
    const sections = islands.map(island => `<article><h2>${island}</h2><div class="grid">${games.filter(game => game.island === island && !failures[game.key]).map(game => `<section id="${game.key}"><h3>${game.title}</h3><video controls playsinline preload="none" poster="${game.key}.png" src="${game.key}.webm" aria-label="${game.title} gameplay"></video><p>${demos[game.key].note}</p><a href="${game.key}-interaction.png">Interaction screenshot</a> · <a href="${game.key}.webm">Open clip</a></section>`).join('')}</div></article>`).join('');
    await writeFile(resolve(output, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Lexcoria · Playfield motion</title><style>body{background:#102735;color:#fff0d0;font:16px/1.45 system-ui;margin:24px auto;padding:0 18px;max-width:1220px}h1,h2{font-family:Georgia,serif}article{border-top:1px solid #7d6b4c;margin-top:28px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:28px}video{width:100%;max-height:550px;background:#081b24}a{color:#ffe09d}</style><h1>Lexcoria · Playfield motion</h1><p>Watch real interactions in the iOS-target browser build. These are not native-device recordings. Each clip is one representative interaction, not a full run.</p><p><a href="#punctuation_panic">Watch the Punctuation Panic pilot</a></p><main>${sections}</main></html>`);
  }
  await writeFile(resolve(output, filter.length ? 'motion-recheck.json' : 'motion-report.json'), JSON.stringify({ captured: selected.filter(game => !failures[game.key]).map(game => game.key), failures }, null, 2));
  assert.deepEqual(failures, {});
} finally {
  await browser.close();
}
