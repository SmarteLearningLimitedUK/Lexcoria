import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, type Page } from 'playwright';
import { GRAMMAR_GAUNTLET_QUESTIONS } from '../src/systems/content/english/satsSpec';
import { GRAMMAR_TRANSFERS } from '../src/systems/content/english/grammarAdventure';
import { getGpsQuestionsForGame } from '../src/systems/content/english/gpsBank';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4176';
const output = 'qa-artifacts/native-shell/wall';
const browser = await chromium.launch();
const errors: string[] = [];
const results: unknown[] = [];
const challenges = getGpsQuestionsForGame('grammar_gauntlet');
await mkdir(output, { recursive: true });

async function open(page: Page) {
  await page.goto(`${origin}/game/1/1`, { waitUntil: 'domcontentloaded' });
  await page.locator('.grammar-wall-masonry').waitFor();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
  await page.evaluate(() => document.fonts.ready);
}

async function checkLayout(page: Page, name: string) {
  const issues = await page.evaluate(() => {
    const problems: string[] = [];
    const main = document.querySelector('.game-screen-main')!.getBoundingClientRect();
    const wall = document.querySelector('.grammar-wall-masonry')!.getBoundingClientRect();
    const status = document.querySelector('.grammar-wall-status')!.getBoundingClientRect();
    const choices = document.querySelector('.grammar-wall-choices')!.getBoundingClientRect();
    const portrait = innerHeight > innerWidth;
    const visible = (element: Element) => Boolean(element.getClientRects().length);
    const inside = (rect: DOMRect, bounds: DOMRect) => rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1 && rect.top >= bounds.top - 1 && rect.bottom <= bounds.bottom + 1;
    for (const element of document.querySelectorAll<HTMLElement>('.grammar-wall-word-course > .grammar-wall-brick, .grammar-wall-inscription, .grammar-wall-status, .grammar-wall-choices button')) {
      if (!visible(element)) continue;
      const rect = element.getBoundingClientRect();
      if (!inside(rect, main)) problems.push(`Outside playfield: ${element.textContent}`);
      if (element.classList.contains('grammar-wall-brick') && !inside(rect, wall)) problems.push(`Outside masonry: ${element.textContent}`);
      if (element.tagName === 'BUTTON' && (rect.width < 43.5 || rect.height < 43.5)) problems.push(`Small touch target: ${element.textContent} ${rect.width}×${rect.height}`);
    }
    for (const element of document.querySelectorAll<HTMLElement>('.grammar-wall-word,.grammar-wall-prompt,.grammar-wall-status,.grammar-wall-inscription p,.grammar-wall-chosen-answer,.grammar-wall-choice > span')) {
      if (!visible(element) || !element.textContent?.trim()) continue;
      const parent = element.matches('.grammar-wall-word,.grammar-wall-choice > span,.grammar-wall-inscription p') ? element.parentElement! : element;
      const rect = parent.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(element);
      const text = range.getBoundingClientRect();
      if (!inside(text, rect)) problems.push(`Text escapes: ${element.textContent}`);
      if (element.classList.contains('grammar-wall-word') && (text.left < rect.left + 3 || text.right > rect.right - 3)) problems.push(`Insufficient word padding: ${element.textContent}`);
    }
    if (portrait && wall.bottom > status.top - 2) problems.push('Wall overlaps the feedback strip');
    if (portrait && document.querySelector('.grammar-wall-main')?.getAttribute('data-round-kind') === 'repair') {
      if (wall.height > innerHeight * .33) problems.push('Wall occupies too much screen height');
      if (wall.width > main.width * .94) problems.push('Wall leaves insufficient scenery at its sides');
      if (wall.top - main.top < 28) problems.push('Wall leaves insufficient scenery above it');
    }
    if (status.right > choices.left && status.left < choices.right && status.bottom > choices.top - 2) problems.push('Feedback overlaps the replacement bricks');
    const buttons = [...document.querySelectorAll<HTMLElement>('.lexcoria-word-stone')].map(element => element.getBoundingClientRect());
    for (let index = 0; index < buttons.length; index++) for (let other = index + 1; other < buttons.length; other++) {
      const a = buttons[index], b = buttons[other];
      if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) problems.push('Word bricks overlap');
    }
    if (document.documentElement.scrollHeight > innerHeight + 2 || document.documentElement.scrollWidth > innerWidth + 2) problems.push('Whole-screen gameplay scrolling');
    const prompt = document.querySelector('.grammar-wall-prompt')!;
    if (getComputedStyle(prompt).textAlign !== 'center') problems.push('Question is not centred');
    return problems;
  });
  assert.deepEqual(issues, [], `${name}: ${issues.join('; ')}`);
}

function answerFor(id: string) {
  const repair = GRAMMAR_GAUNTLET_QUESTIONS.find(question => question.id === id);
  if (repair) return { repair, answer: repair.replacements[repair.correctReplacementIndex] };
  const transfer = Object.values(GRAMMAR_TRANSFERS).find(question => question.id === id);
  const challenge = transfer ?? challenges.find(question => question.id === id);
  assert.ok(challenge, `Unknown question ${id}`);
  return { repair: undefined, answer: challenge.choices[challenge.answerIndex] };
}

try {
  for (const viewport of [{ width: 320, height: 568 }, { width: 375, height: 667 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 667, height: 375 }]) {
    const page = await browser.newPage({ viewport });
    await page.addInitScript('window.__name = function (target) { return target; };');
    page.on('pageerror', error => errors.push(error.message));
    await open(page);
    // Include a long repair sentence so compact screens exercise three word courses.
    for (let attempt = 0; attempt < 8 && await page.locator('.lexcoria-word-stone').count() < 6; attempt++) await open(page);
    const prefix = `${viewport.width}x${viewport.height}`;
    await checkLayout(page, `${prefix} initial`);
    await page.screenshot({ path: `${output}/${prefix}-wall.png` });
    let rounds = 0;
    const kinds = new Set<string>();
    while (await page.locator('.grammar-wall-main').count()) {
      const active = page.locator('.grammar-wall-main');
      const id = (await active.getAttribute('data-round-id'))!;
      const kind = (await active.getAttribute('data-round-kind'))!;
      kinds.add(kind);
      const { repair, answer } = answerFor(id);
      if (kind === 'transfer') assert.equal(await page.getByRole('img', { name: 'Missing word brick', exact: true }).count(), 1, 'A transparent missing-word slot must retain its accessible description');
      if (repair) {
        const words = await page.locator('.lexcoria-word-stone').allTextContents();
        assert.equal(words.join(' '), repair.sentence, 'Each sentence word must be inside its own brick');
        const word = repair.sentence.split(/\s+/).find(token => token.replace(/[.,!?;:]/g, '') === repair.wrongWord)!;
        const brick = page.getByRole('button', { name: `Select word ${word}`, exact: true });
        const before = await brick.boundingBox();
        await brick.click();
        assert.equal(await brick.getAttribute('data-empty'), 'true');
        assert.match(await brick.evaluate(element => getComputedStyle(element).backgroundImage), /brick-opening-v2/);
        const opening = await brick.evaluate(async element => {
          const source = getComputedStyle(element).backgroundImage.match(/url\(["']?(.*?)["']?\)/)![1];
          const image = new Image(); image.src = source; await image.decode();
          const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
          const context = canvas.getContext('2d')!; context.drawImage(image, 0, 0);
          const pixels = context.getImageData(Math.floor(canvas.width * .4), Math.floor(canvas.height * .42), Math.floor(canvas.width * .2), Math.floor(canvas.height * .16)).data;
          let maxAlpha = 0;
          for (let pixel = 3; pixel < pixels.length; pixel += 4) maxAlpha = Math.max(maxAlpha, pixels[pixel]);
          const ancestors = [...document.querySelectorAll('.grammar-wall-course,.grammar-wall-masonry,.grammar-wall-scene,.grammar-wall-main')].filter(node => node.contains(element)).map(node => ({ background: getComputedStyle(node).backgroundColor, image: getComputedStyle(node).backgroundImage }));
          return { maxAlpha, ancestors, emptyBackground: getComputedStyle(element).backgroundColor };
        });
        assert.ok(opening.maxAlpha <= 2, 'The central aperture must reveal the live scenery through transparent pixels');
        assert.equal(opening.emptyBackground, 'rgba(0, 0, 0, 0)');
        assert.ok(opening.ancestors.every(layer => layer.background === 'rgba(0, 0, 0, 0)' && layer.image === 'none'), 'No wall backing may close the opening');
        assert.equal(await page.locator('.grammar-wall-hammer').count(), 1);
        assert.deepEqual(await brick.boundingBox(), before, 'Smashing must leave the gap in the same masonry position');
        await checkLayout(page, `${prefix} ${id} gap`);
        if (rounds === 0) await page.screenshot({ path: `${output}/${prefix}-gap.png` });
      }
      const choice = page.locator('.grammar-wall-choices').getByRole('button', { name: answer, exact: true });
      if (viewport.width === 390 && rounds === 0) {
        const source = (await choice.boundingBox())!, target = (await page.locator('[data-repair-slot]').boundingBox())!;
        await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
        await page.mouse.down();
        await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
        await page.mouse.up();
      } else await choice.click();
      assert.equal(await active.getAttribute('data-result'), null, 'Fitting a brick must not automatically submit it');
      if (repair) assert.match(await page.locator('[data-repair-slot]').evaluate(element => getComputedStyle(element).backgroundImage), /word-brick/, 'A fitted word must retain its masonry artwork');
      await checkLayout(page, `${prefix} ${id} fitted`);
      if (rounds === 0) await page.screenshot({ path: `${output}/${prefix}-fitted.png` });
      await page.getByRole('button', { name: 'Submit', exact: true }).click();
      await active.locator(':scope[data-result="success"]').waitFor();
      await checkLayout(page, `${prefix} ${id} success`);
      assert.match(await page.locator('.grammar-wall-status').innerText(), /Wall repaired! \+160 points/);
      if (rounds === 0) await page.screenshot({ path: `${output}/${prefix}-success.png` });
      rounds++;
      await page.waitForFunction(previous => document.querySelector('.grammar-wall-main')?.getAttribute('data-round-id') !== previous || Boolean(document.querySelector('.results-overlay')), id);
      if (await page.locator('.results-overlay').count()) break;
    }
    assert.ok(rounds >= 4 && kinds.has('repair') && kinds.has('transfer') && kinds.has('challenge'));
    results.push({ viewport, rounds, kinds: [...kinds], layout: 'passed', tap: 'passed', drag: viewport.width === 390 ? 'passed' : 'not repeated' });
    console.log(`PASS ${prefix}: ${rounds} rounds, all question types, gap/fitted/feedback layout`);
    await page.getByRole('dialog', { name: 'Level results', exact: true }).waitFor();
    await page.waitForTimeout(1700);
    const resultIssues = await page.evaluate(() => {
      const issues: string[] = [];
      const dialog = document.querySelector('.level-result-card')!.getBoundingClientRect();
      const content = document.querySelector('.level-result-content')!;
      const actions = document.querySelector('.level-result-actions')!.getBoundingClientRect();
      if (dialog.left < -1 || dialog.right > innerWidth + 1 || dialog.top < -1 || dialog.bottom > innerHeight + 1) issues.push('Result frame outside viewport');
      if (content.getBoundingClientRect().bottom > actions.top + 1) issues.push('Results overlap actions');
      for (const e of document.querySelectorAll<HTMLElement>('.level-result-actions button,.level-result-toolbar button')) {
        const r=e.getBoundingClientRect();
        if (r.width<43.5 || r.height<43.5) issues.push('Small result action');
        if (r.left<dialog.left || r.right>dialog.right || r.bottom>dialog.bottom) issues.push('Result action escapes frame');
      }
      return issues;
    });
    assert.deepEqual(resultIssues, [], `${prefix} result layout`);
    await page.screenshot({path:`${output}/${prefix}-results.png`,animations:'disabled'});
    await page.getByRole('button', {name:'Map',exact:true}).click();
    await page.waitForURL('**/island/1');
    await page.close();
  }
  const page = await browser.newPage({ viewport: { width: 320, height: 568 } });
  await page.addInitScript('window.__name = function (target) { return target; };');
  await open(page);
  const id = (await page.locator('.grammar-wall-main').getAttribute('data-round-id'))!;
  const { repair, answer } = answerFor(id);
  assert.ok(repair);
  const wrongWord = repair.sentence.split(/\s+/).find(word => word.replace(/[.,!?;:]/g, '') !== repair.wrongWord)!;
  await page.getByRole('button', { name: `Select word ${wrongWord}`, exact: true }).click();
  await page.locator('.grammar-wall-choices').getByRole('button', { name: answer, exact: true }).click();
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  assert.equal(await page.locator('.grammar-wall-main').getAttribute('data-result'), 'miss', 'Replacing a correct word must not earn success');
  await checkLayout(page, '320px incorrect feedback');
  await page.screenshot({ path: `${output}/320x568-incorrect.png` });
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.waitForTimeout(1400);
  assert.equal(await page.locator('.grammar-wall-main').count(), 0, 'Exiting must cancel pending progression');
  assert.deepEqual(errors, []);
  await writeFile(`${output}/results.json`, JSON.stringify({ runtimeErrors: errors, results, sceneryOpening: 'passed: transparent aperture and no opaque backing', smallerWall: 'passed: visible scenery above and beside the wall', incorrectWord: 'passed', exitDuringFeedback: 'passed', nativeSimulator: 'not run', physicalDevice: 'not run' }, null, 2));
  console.log('PASS wrong-word judgement, exit during feedback, no runtime errors');
} finally { await browser.close(); }
