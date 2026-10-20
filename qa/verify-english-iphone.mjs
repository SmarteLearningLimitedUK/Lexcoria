import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:3000';
const islandGameCounts = [6, 6, 6, 5];
const routes = islandGameCounts.flatMap((count, islandIndex) => (
  Array.from({ length: count }, (_, levelIndex) => `/game/${islandIndex + 1}/${levelIndex + 1}`)
));

const isWebKit = process.env.ENGLISH_QA_BROWSER === 'webkit';
const browser = await (isWebKit ? webkit : chromium).launch({ headless: true });
const fontCache = new Map();
const failedFonts = new Set();
const newPage = async options => {
  const page = await browser.newPage(options);
  page.setDefaultNavigationTimeout(60000);
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, async route => {
    const url = route.request().url();
    if (fontCache.has(url)) { await route.fulfill(fontCache.get(url)); return; }
    if (failedFonts.has(url)) { await route.abort().catch(() => {}); return; }
    try {
      const response = await route.fetch({ timeout: 10000 });
      const cached = { status: response.status(), contentType: response.headers()['content-type'], headers: { 'access-control-allow-origin': '*' }, body: await response.body() };
      fontCache.set(url, cached);
      await route.fulfill(cached);
    } catch {
      failedFonts.add(url);
      console.warn('Remote font unavailable; checking the app’s fallback font layout.');
      await route.abort().catch(() => {});
    }
  });
  return page;
};
try {
  const viewports = [
    { width: 320, height: 568 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
    { width: 844, height: 390 },
    { width: 667, height: 375 },
  ];
  for (const viewport of isWebKit ? viewports.filter(({ width }) => width === 390 || width === 667) : viewports) {
    const page = await newPage({ viewport });
    page.setDefaultNavigationTimeout(60000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const route of routes) {
      await page.goto(`${origin}${route}`, { waitUntil: 'domcontentloaded' });
      await page.locator('.game-screen-layout').waitFor();
      const layout = await page.evaluate(() => {
        const shell = document.querySelector('.game-screen-layout')?.getBoundingClientRect();
        const main = document.querySelector('.game-screen-main')?.getBoundingClientRect();
        const question = document.querySelector('.game-question-card')?.getBoundingClientRect();
        const answers = [...document.querySelectorAll('.sats-answer-btn')].filter(button => button.getClientRects().length > 0).map(button => ({
          rect: button.getBoundingClientRect().toJSON(),
          clipped: button.scrollHeight > button.clientHeight + 6 || button.scrollWidth > button.clientWidth + 6,
          text: button.textContent,
          scrollHeight: button.scrollHeight,
          clientHeight: button.clientHeight,
        }));
        const actions = [...document.querySelectorAll('.game-screen-bottom button')].filter(button => button.getClientRects().length).map(button => button.getBoundingClientRect().toJSON());
        const questionElement = document.querySelector('.game-question-card');
        const controls = [...document.querySelectorAll('.game-question-card, .game-screen-main button')];
        const overlapArea = (first, second) => {
          const firstRect = first.getBoundingClientRect();
          const secondRect = second.getBoundingClientRect();
          return Math.max(0, Math.min(firstRect.right, secondRect.right) - Math.max(firstRect.left, secondRect.left))
            * Math.max(0, Math.min(firstRect.bottom, secondRect.bottom) - Math.max(firstRect.top, secondRect.top));
        };
        const overlaps = ['.lexcoria-encounter-health', '.lexcoria-forge-prop', '.lexcoria-cast-button'].flatMap(selector => {
          const element = document.querySelector(selector);
          if (!element?.getClientRects().length) return [];
          return controls.filter(control => control !== element && control.getClientRects().length && overlapArea(element, control) > 100)
            .map(control => `${selector} overlaps ${control.className.toString().split(' ')[0]}`);
        });
        const sharedDuel = document.querySelector('.english-game-layout:not(.english-reading-layout)');
        if (sharedDuel && (window.innerWidth === 390 || window.innerWidth >= 800)) {
          const character = sharedDuel.querySelector('.lexcoria-encounter-character');
          const foe = sharedDuel.querySelector('.lexcoria-encounter-foe, .lexcoria-forge-prop');
          const choices = sharedDuel.querySelector('.grid.grid-cols-2');
          for (const element of [character, foe]) {
            if (!element?.getClientRects().length) continue;
            if (foe && element === character && foe.getClientRects().length && overlapArea(character, foe) > 100) {
              overlaps.push('character overlaps encounter target');
            }
            if (choices && overlapArea(element, choices) > 100) overlaps.push('encounter art overlaps answer choices');
            if (questionElement && overlapArea(element, questionElement) > 100) overlaps.push('encounter art overlaps question');
          }
        }
        return { shell: shell?.toJSON(), main: main?.toJSON(), question: question?.toJSON(),
          questionClipped: Boolean(questionElement && questionElement.scrollHeight > questionElement.clientHeight + 6),
          answers, actions, overlaps,
          pageWidth: document.documentElement.scrollWidth, pageHeight: document.documentElement.scrollHeight };
      });
      assert.ok(layout.main && layout.question && layout.actions.length, `${route}: missing playfield, question or actions`);
      assert.ok(layout.pageWidth <= viewport.width + 1 && layout.pageHeight <= viewport.height + 1, `${route}: page scrolls`);
      assert.ok(layout.question.top >= layout.shell.top - 1 && layout.question.bottom <= layout.main.bottom + 1, `${route}: question outside game shell`);
      assert.ok(layout.question.bottom <= layout.main.top + 1 || layout.question.top >= layout.main.top - 1, `${route}: question overlaps shell regions`);
      assert.ok(!layout.questionClipped, `${route}: question text clipped`);
      assert.deepEqual(layout.overlaps, [], `${route}: encounter UI overlaps a question or control`);
      for (const { rect, clipped, text, scrollHeight, clientHeight } of layout.answers) {
        assert.ok(rect.x >= -1 && rect.right <= viewport.width + 1 && rect.y >= layout.main.top - 1 && rect.bottom <= layout.main.bottom + 1, `${route}: answer outside playfield (${text}, ${JSON.stringify(rect)}, main ${JSON.stringify(layout.main)})`);
        assert.ok(!clipped, `${route}: answer text clipped (${text}, ${scrollHeight}/${clientHeight})`);
      }
      for (const rect of layout.actions) {
        assert.ok(rect.x >= -1 && rect.right <= viewport.width + 1 && rect.y >= layout.main.bottom - 2 && rect.bottom <= viewport.height + 1, `${route}: action overlaps playfield or screen edge`);
        assert.ok(rect.height >= 44, `${route}: action below touch target height`);
      }
    }
    assert.deepEqual(errors, [], `Browser errors at ${viewport.width}px`);
    console.log(`PASS ${viewport.width}×${viewport.height}: ${routes.length} English games fit the viewport`);
    await page.close();
  }
  for (const viewport of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
    const avatarPage = await newPage({ viewport });
    await avatarPage.goto(origin, { waitUntil: 'domcontentloaded' });
    await avatarPage.getByRole('button', { name: 'Start' }).click();
    await avatarPage.locator('.lexcoria-avatar-name').waitFor();
    const placement = await avatarPage.evaluate(() => {
      const name = document.querySelector('.lexcoria-avatar-name')?.getBoundingClientRect();
      const action = [...document.querySelectorAll('button')]
        .find(button => button.textContent?.trim() === 'Begin Adventure')?.getBoundingClientRect();
      return { name: name?.toJSON(), action: action?.toJSON() };
    });
    assert.ok(placement.name && placement.action && placement.name.bottom <= placement.action.top - 2,
      'Avatar name overlaps the Begin Adventure button');
    await avatarPage.close();
  }
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    const mapPage = await newPage({ viewport });
    await mapPage.goto(origin, { waitUntil: 'domcontentloaded' });
    await mapPage.getByRole('button', { name: 'Start' }).click();
    await mapPage.getByRole('button', { name: 'Begin Adventure' }).click();
    await mapPage.locator('[data-qa-screen="world_map"]').waitFor();
    assert.equal(await mapPage.locator('.lexcoria-island-label').count(), 4);
    assert.ok(await mapPage.getByRole('button', { name: 'Select Wordcraft Stronghold' }).isVisible());
    assert.equal(await mapPage.locator('.legend-map-dock-button').count(), 4);
    const stageWidth = await mapPage.locator('.iphone-game-stage').evaluate(element => element.getBoundingClientRect().width);
    assert.ok(Math.abs(stageWidth - viewport.width) < 2, 'Map must fill the available viewport');
    await mapPage.locator('.lexcoria-island-label').first().click();
    assert.ok(await mapPage.getByRole('button', { name: 'Close island details' }).isVisible());
    await mapPage.getByRole('button', { name: 'Close island details' }).click();
    await mapPage.getByRole('button', { name: 'Select GPS Grounds' }).click();
    await mapPage.getByRole('button', { name: 'Explore Island' }).click();
    await mapPage.locator('[data-qa-screen="island_levels"]').waitFor();
    assert.ok(await mapPage.locator('.lexcoria-island-backdrop').isVisible());
    assert.equal(await mapPage.locator('.lexcoria-island-group').count(), 6);
    await mapPage.getByRole('button', { name: 'Back to islands' }).click();
    await mapPage.locator('[data-qa-screen="world_map"]').waitFor();
    await mapPage.getByRole('button', { name: 'Open player profile' }).click();
    await mapPage.locator('[data-qa-screen="profile"]').waitFor();
    assert.ok(await mapPage.locator('.lexcoria-profile-portrait').isVisible());
    assert.equal(await mapPage.locator('.lexcoria-profile-stat').count(), 4);
    console.log(`PASS ${viewport.width}×${viewport.height}: map, island list and character profile`);
    await mapPage.close();
  }
  const gameNames = new Set();
  for (const [index, count] of islandGameCounts.entries()) {
    const islandPage = await newPage({ viewport: { width: 390, height: 844 } });
    await islandPage.goto(`${origin}/island/${index + 1}`, { waitUntil: 'domcontentloaded' });
    await islandPage.locator('.lexcoria-island-group').first().waitFor();
    const groups = islandPage.locator('.lexcoria-island-group');
    assert.equal(await groups.count(), count, `Island ${index + 1} should contain ${count} games`);
    for (const group of await groups.all()) {
      const name = await group.locator('.lexcoria-island-game-name').innerText();
      assert.ok(!gameNames.has(name), `${name} appears on two islands`);
      gameNames.add(name);
      assert.match(await group.locator('.lexcoria-island-availability').innerText(), /UP NEXT|PLAYABLE|CLEARED|LOCKED/);
    }
    const layerOrder = await islandPage.evaluate(() => {
      const root = document.querySelector('.lexcoria-island-root');
      const content = root.querySelector('.premium-page-content');
      return { shade: Number(getComputedStyle(root, '::after').zIndex), content: Number(getComputedStyle(content).zIndex) };
    });
    assert.ok(layerOrder.shade < layerOrder.content, 'Island shade must stay behind game cards');
    await islandPage.close();
  }
  assert.equal(gameNames.size, routes.length, 'All games must remain available after regrouping');
  console.log('PASS four islands contain at most six distinct games with visible availability');

  const migratedPage = await newPage({ viewport: { width: 390, height: 844 } });
  await migratedPage.addInitScript(() => {
    const progress = (levelId, bestStars) => ({
      levelId, unlocked: true, completed: true, bestStars, bestScore: 0,
      bestAccuracy: 1, bestTimeMs: null, timesPlayed: 1, firstClearXpAwarded: true,
    });
    localStorage.setItem('sats-legends-save', JSON.stringify({
      version: 2,
      state: {
        player: { avatarId: '', level: 1, currentXp: 0, totalXpEarned: 0 },
        levels: { '2-9': progress('2-9', 3), '3-8': progress('3-8', 2) }, totalStars: 5,
      },
    }));
    localStorage.setItem('maths_quest_player_v2', JSON.stringify({
      completedLevels: { 2: [9], 3: [8] }, levelStars: { '2-9': 3, '3-8': 2 },
    }));
  });
  await migratedPage.goto(`${origin}/island/1`, { waitUntil: 'domcontentloaded' });
  await migratedPage.locator('.lexcoria-island-group').first().waitFor();
  assert.match(await migratedPage.locator('.lexcoria-island-group').filter({ hasText: 'Punctuation Mastery' }).innerText(), /2\/3/);
  await migratedPage.goto(`${origin}/island/4`, { waitUntil: 'domcontentloaded' });
  await migratedPage.locator('.lexcoria-island-group').first().waitFor();
  assert.match(await migratedPage.locator('.lexcoria-island-group').filter({ hasText: 'Compare & Contrast Canyon' }).innerText(), /3\/3/);
  console.log('PASS moved games retain saved Brainpower');
  await migratedPage.close();

  const page = await newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${origin}/game/2/6`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Open passage' }).click();
  assert.match(await page.locator('.lexcoria-book-pagination').innerText(), /Page 1 of (?:[2-9]|[1-9]\d+)/);
  const firstPageText = await page.locator('.reading-scroll-panel').innerText();
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.getByText('Page 2 of', { exact: false }).waitFor();
  assert.notEqual(await page.locator('.reading-scroll-panel').innerText(), firstPageText);
  await page.getByRole('button', { name: 'Previous page' }).click();
  await page.getByText('Page 1 of', { exact: false }).waitFor();
  const passageLine = page.locator('.english-passage-line').first();
  const unmarkedColor = await passageLine.evaluate(element => getComputedStyle(element).backgroundColor);
  await passageLine.click();
  assert.equal(await passageLine.getAttribute('aria-pressed'), 'true');
  assert.notEqual(await passageLine.evaluate(element => getComputedStyle(element).backgroundColor), unmarkedColor);
  await page.getByRole('button', { name: 'Close passage' }).click();
  assert.match(await page.locator('.lexcoria-book-mark-count').innerText(), /1/);
  await page.getByRole('button', { name: 'Open passage' }).click();
  assert.equal(await page.locator('.reading-scroll-panel').count(), 1);
  assert.equal(await page.locator('.english-passage-line').first().getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: 'Close passage' }).click();
  await page.locator('.sats-answer-btn').first().click();
  assert.ok((await page.locator('.sats-answer-btn').first().getAttribute('class'))?.includes('sats-answer-btn--selected'));
  await page.getByRole('button', { name: 'Open passage' }).click();
  assert.equal(await page.getByRole('button', { name: 'Submit' }).isDisabled(), true);
  await page.getByRole('button', { name: 'Close passage' }).click();
  await page.getByRole('button', { name: 'Submit' }).click();
  assert.equal(await page.locator('.sats-answer-btn--correct').count(), 1);
  assert.ok(await page.locator('.sats-answer-btn--incorrect').count() <= 1);
  await page.goto(`${origin}/game/4/1`, { waitUntil: 'domcontentloaded' });
  await page.locator('.game-screen-layout').waitFor();
  assert.match(await page.locator('body').innerText(), /Question 1\/40/);
  assert.match(await page.locator('body').innerText(), /0\/50 marks/);
  await page.goto(`${origin}/game/4/2`, { waitUntil: 'domcontentloaded' });
  await page.locator('.game-screen-layout').waitFor();
  assert.match(await page.locator('body').innerText(), /Question 1\/50/);
  assert.match(await page.locator('body').innerText(), /0\/50 marks/);
  await page.getByRole('button', { name: 'Spelling', exact: true }).click();
  assert.match(await page.locator('body').innerText(), /Word 1\/20/);
  console.log('PASS reading book reopen, answer feedback and both practice-paper lengths');
  await page.close();

  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }, { width: 667, height: 375 }]) {
    const bookPage = await newPage({ viewport });
    await bookPage.goto(`${origin}/game/2/1`, { waitUntil: 'domcontentloaded' });
    await bookPage.getByRole('button', { name: 'Open passage' }).click();
    await bookPage.waitForTimeout(400);
    const bookLayout = await bookPage.evaluate(() => {
      // The passage is now a modal over the full game shell, including the HUD.
      const main = document.querySelector('.game-screen-layout').getBoundingClientRect();
      const overlay = document.querySelector('.reading-book-overlay').getBoundingClientRect();
      const paper = document.querySelector('.lexcoria-book-paper').getBoundingClientRect();
      const scrollPanel = document.querySelector('.reading-scroll-panel');
      return { main, overlay, paper, readingHeight: scrollPanel.clientHeight };
    });
    assert.ok(bookLayout.overlay.top >= bookLayout.main.top - 1 && bookLayout.overlay.bottom <= bookLayout.main.bottom + 1,
      `${viewport.width}×${viewport.height}: Reading Room escapes the game shell`);
    assert.equal(await bookPage.locator('.lexcoria-book-controls').count(), 1, 'Long reading passages should support turning pages');
    if (viewport.width === 667) assert.ok(bookLayout.readingHeight >= 80, 'Landscape passage needs a usable scroll area');
    await bookPage.locator('.english-passage-line').first().click();
    assert.equal(await bookPage.locator('.english-passage-line').first().getAttribute('aria-pressed'), 'true');
    await bookPage.getByRole('button', { name: 'Close passage' }).click();
    await bookPage.close();
  }
  const landscapeBookPage = await newPage({ viewport: { width: 667, height: 375 } });
  await landscapeBookPage.goto(`${origin}/game/2/6`, { waitUntil: 'domcontentloaded' });
  await landscapeBookPage.getByRole('button', { name: 'Open passage' }).click();
  assert.ok(await landscapeBookPage.locator('.reading-scroll-panel').evaluate(element => element.clientHeight >= 80),
    'Multipage landscape passage needs a usable scroll area');
  await landscapeBookPage.getByRole('button', { name: 'Next page' }).click();
  await landscapeBookPage.getByText('Page 2 of', { exact: false }).waitFor();
  await landscapeBookPage.close();
  console.log('PASS compact Reading Room stays readable on portrait and landscape screens');

  const dragChoiceTo = async (gamePage, selector) => {
    const choice = await gamePage.locator('.sats-answer-btn').first().boundingBox();
    const target = await gamePage.locator(selector).boundingBox();
    assert.ok(choice && target, `Missing drag source or ${selector}`);
    await gamePage.mouse.move(choice.x + choice.width / 2, choice.y + choice.height / 2);
    await gamePage.mouse.down();
    await gamePage.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
    await gamePage.mouse.up();
    await gamePage.waitForFunction(() => ['success', 'miss'].includes(document.querySelector('.lexcoria-encounter-scene')?.getAttribute('data-reaction')));
  };

  const duelPage = await newPage({ viewport: { width: 390, height: 844 } });
  await duelPage.goto(`${origin}/game/1/2`, { waitUntil: 'domcontentloaded' });
  await duelPage.getByRole('button', { name: 'Verb quiz', exact: true }).click();
  await duelPage.locator('.lexcoria-encounter-foe img').waitFor();
  await duelPage.waitForFunction(() => document.querySelector('.lexcoria-encounter-foe img')?.naturalWidth > 0);
  await dragChoiceTo(duelPage, '.lexcoria-encounter-foe');
  const duelReaction = await duelPage.locator('.lexcoria-encounter-scene').getAttribute('data-reaction');
  assert.equal(await duelPage.locator('.lexcoria-encounter-health i.is-lit').count(), duelReaction === 'success' ? 4 : 5);
  await duelPage.close();

  const spellPage = await newPage({ viewport: { width: 390, height: 844 } });
  await spellPage.goto(`${origin}/game/3/3`, { waitUntil: 'domcontentloaded' });
  await spellPage.getByRole('button', { name: 'Word Lab', exact: true }).click();
  await spellPage.locator('.lexcoria-forge-prop img').waitFor();
  await spellPage.waitForFunction(() => document.querySelector('.lexcoria-forge-prop img')?.naturalWidth > 0);
  assert.equal(await spellPage.locator('.lexcoria-encounter-scene').getAttribute('data-scene'), 'forge');
  assert.equal(await spellPage.locator('.lexcoria-cast-button').isHidden(), true);
  assert.equal(await spellPage.getByRole('button', { name: 'Submit' }).isDisabled(), true);
  await dragChoiceTo(spellPage, '.lexcoria-forge-prop');
  assert.equal(await spellPage.locator('.sats-answer-btn--correct').count(), 1);
  assert.equal(await spellPage.getByRole('button', { name: 'Next', exact: true }).isEnabled(), true);
  console.log('PASS drag-to-duel and drag-to-forge resolve questions with visual feedback');
  await spellPage.close();

  const castPage = await newPage({ viewport: { width: 1440, height: 900 } });
  await castPage.goto(`${origin}/game/1/5`, { waitUntil: 'domcontentloaded' });
  await castPage.locator('.game-screen-layout').waitFor();
  const castButton = castPage.getByRole('button', { name: 'Cast selected answer' });
  assert.equal(await castButton.isDisabled(), true);
  await castPage.locator('.sats-answer-btn').first().click();
  assert.equal(await castPage.locator('.lexcoria-interaction-burst').count(), 1);
  assert.equal(await castButton.isEnabled(), true);
  await castButton.click();
  await castPage.locator('.lexcoria-spell-shot').waitFor();
  await castPage.locator('.lexcoria-encounter-impact').waitFor();
  assert.equal(await castPage.locator('.sats-answer-btn--correct').count(), 1);
  console.log('PASS desktop tap-to-cast animates the selected answer and encounter');
  await castPage.close();

  const reducedMotionPage = await newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await reducedMotionPage.goto(`${origin}/game/1/5`, { waitUntil: 'domcontentloaded' });
  await reducedMotionPage.locator('.game-screen-layout').waitFor();
  await reducedMotionPage.locator('.sats-answer-btn').first().click();
  assert.equal(await reducedMotionPage.locator('.lexcoria-interaction-burst').count(), 0);
  assert.equal(await reducedMotionPage.locator('.lexcoria-encounter-motes').evaluate(element => getComputedStyle(element).display), 'none');
  await reducedMotionPage.getByRole('button', { name: 'Submit' }).click();
  assert.equal(await reducedMotionPage.locator('.sats-answer-btn--correct').count(), 1);
  console.log('PASS reduced-motion mode keeps gameplay functional without transient effects');
  await reducedMotionPage.close();

  const sequencePage = await newPage({ viewport: { width: 390, height: 844 } });
  await sequencePage.goto(`${origin}/game/4/3`, { waitUntil: 'domcontentloaded' });
  await sequencePage.locator('.lexcoria-sequence-rail').waitFor();
  const eventChoices = sequencePage.locator('.game-screen-main .grid.grid-cols-2 > .sats-answer-btn');
  await eventChoices.first().click();
  assert.equal(await sequencePage.locator('.lexcoria-sequence-slot--filled').count(), 1);
  await sequencePage.locator('.lexcoria-sequence-slot--filled').click();
  assert.equal(await sequencePage.locator('.lexcoria-sequence-slot--filled').count(), 0);
  for (let index = 0; index < 4; index += 1) await eventChoices.nth(index).click();
  assert.equal(await sequencePage.locator('.lexcoria-sequence-slot--filled').count(), 4);
  assert.equal(await sequencePage.getByRole('button', { name: 'Submit' }).isEnabled(), true);
  console.log('PASS story timeline fills and removes ordered events');
  await sequencePage.close();

  const punctuationAnswers = {
    'pp-001': ['What', '?'],
    'pp-002': ['I', 'London', '.'],
    'pp-003': ["It's", '.'],
    'pp-004': ["dogs'", '.'],
    'pp-005': ['“', ',', '”', '.'],
    'pp-006': [',', '.'],
  };
  const encounterPage = await newPage({ viewport: { width: 390, height: 844 } });
  await encounterPage.goto(`${origin}/game/1/3`, { waitUntil: 'domcontentloaded' });
  await encounterPage.locator('.english-phantom-encounter').waitFor();
  const questionId = await encounterPage.locator('.english-punctuation-playfield').getAttribute('data-question-id');
  const correctSlots = punctuationAnswers[questionId];
  assert.ok(correctSlots, `Unknown punctuation question ${questionId}`);
  const slots = encounterPage.locator('.english-punctuation-line .sats-answer-btn');
  assert.equal(await slots.count(), correctSlots.length);
  for (let index = 0; index < correctSlots.length; index += 1) {
    const slot = slots.nth(index);
    for (let attempt = 0; attempt < 5 && (await slot.innerText()) !== correctSlots[index]; attempt += 1) {
      await slot.click();
    }
    assert.equal(await slot.innerText(), correctSlots[index]);
  }
  const health = encounterPage.getByRole('progressbar', { name: 'Punctuation Phantom health' });
  const healthBefore = Number(await health.getAttribute('aria-valuenow'));
  await encounterPage.getByRole('button', { name: 'Submit' }).click();
  assert.ok(Number(await health.getAttribute('aria-valuenow')) < healthBefore, 'Correct answer must damage the Phantom');
  await encounterPage.locator('[aria-label="1 correct answers in a row"]').waitFor();
  const correctFeedbackFits = await encounterPage.evaluate(() => {
    const main = document.querySelector('.game-screen-main')?.getBoundingClientRect();
    const sentence = document.querySelector('.english-punctuation-sentence')?.getBoundingClientRect();
    const feedback = document.querySelector('.english-punctuation-playfield .mission-panel-shell')?.getBoundingClientRect();
    return Boolean(main && sentence && feedback && sentence.bottom <= feedback.top + 1 && feedback.bottom <= main.bottom + 1);
  });
  assert.ok(correctFeedbackFits, 'Correct feedback overlaps the playfield');
  await encounterPage.goto(`${origin}/game/1/3`, { waitUntil: 'domcontentloaded' });
  await encounterPage.locator('.english-phantom-encounter').waitFor();
  const wrongId = await encounterPage.locator('.english-punctuation-playfield').getAttribute('data-question-id');
  const firstCorrect = punctuationAnswers[wrongId]?.[0];
  assert.ok(firstCorrect, `Unknown punctuation question ${wrongId}`);
  const firstSlot = encounterPage.locator('.english-punctuation-line .sats-answer-btn').first();
  if ((await firstSlot.innerText()) === firstCorrect) await firstSlot.click();
  await encounterPage.getByRole('button', { name: 'Submit' }).click();
  assert.match(await encounterPage.locator('.mission-panel-shell').last().innerText(), /Correct sentence:/);
  assert.ok(await encounterPage.locator('.english-punctuation-line .sats-answer-btn--incorrect').count() >= 1);
  const incorrectFeedbackFits = await encounterPage.evaluate(() => {
    const main = document.querySelector('.game-screen-main')?.getBoundingClientRect();
    const sentence = document.querySelector('.english-punctuation-sentence')?.getBoundingClientRect();
    const feedback = document.querySelector('.english-punctuation-playfield .mission-panel-shell')?.getBoundingClientRect();
    return Boolean(main && sentence && feedback && sentence.bottom <= feedback.top + 1 && feedback.bottom <= main.bottom + 1);
  });
  assert.ok(incorrectFeedbackFits, 'Correction feedback overlaps the playfield');
  console.log('PASS Punctuation Phantom damage, focus streak and correct-sentence reveal');
  await encounterPage.close();
} finally {
  await browser.close();
}
