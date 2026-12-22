import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
import { createClauseConstructionRun, isClauseConstructionCorrect } from '../src/systems/content/english/clauseConstruction';
import { CLAUSE_ADVENTURES } from '../src/systems/content/english/adventurePuzzles';
import { getGpsQuestionsForGame } from '../src/systems/content/english/gpsBank';
import { WORD_DEFENCE_WAVES, WORD_DEFENCE_DOMAINS, makeWordDefenceRun } from '../src/systems/content/english/wordDefence';

for (let attempt = 0; attempt < 100; attempt++) {
  const run = createClauseConstructionRun();
  assert.equal(new Set(run.map(round => round.id)).size, run.length);
  assert.deepEqual([...new Set(run.map(round => round.domain))].sort(), [...new Set(getGpsQuestionsForGame('clause_crusher').map(question => question.domain))].sort());
  for (const round of run) {
    assert.ok(round.answer.length > 0);
    assert.ok(round.answer.every(token => round.tokens[token]));
    assert.ok(isClauseConstructionCorrect(round.answer, round.answer));
    assert.ok(!isClauseConstructionCorrect([...round.answer, round.answer[0]], round.answer));
    if (round.kind === 'rune') {
      const original = getGpsQuestionsForGame('clause_crusher').find(question => question.id === round.id)!;
      assert.equal(round.tokens[round.answer[0]], original.choices[original.answerIndex]);
      assert.equal(round.tokens.length, 4);
    }
  }
}
assert.deepEqual([...new Set(WORD_DEFENCE_WAVES.flatMap(wave => wave.categories!.map(category => WORD_DEFENCE_DOMAINS[category])))].sort(), [...new Set(getGpsQuestionsForGame('word_class_wars').map(question => question.domain))].sort());
for (const [random, expected] of [[0, 'light'], [1, 'watch']] as const) {
  const run = makeWordDefenceRun(() => random);
  const pair = run.filter(wave => wave.id.startsWith(`defence-${expected}-`));
  assert.equal(pair.length, 2);
  assert.notEqual(pair[0].categories![pair[0].answer[0]], pair[1].categories![pair[1].answer[0]]);
  assert.deepEqual([...new Set(run.flatMap(wave => wave.categories!.map(category => WORD_DEFENCE_DOMAINS[category])))].sort(), [...new Set(getGpsQuestionsForGame('word_class_wars').map(question => question.domain))].sort());
}
console.log('PASS all assigned clause and word-class domains, valid construction answers, 100 shuffled runs');
const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const engine = process.env.ENGLISH_QA_BROWSER === 'webkit' ? 'webkit' : 'chromium';
const browser = await (engine === 'webkit' ? webkit : chromium).launch();
await mkdir('qa-artifacts/action-adventures', { recursive: true });
try {
  const page = await browser.newPage();
  await page.addInitScript('window.__name = value => value');
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(30000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const open = async (route: string) => {
    if (page.url().startsWith(origin)) await page.waitForFunction(() => !document.querySelector('.legend-save-status'));
    await page.goto(origin + route, { waitUntil: 'commit' });
    await page.bringToFront();
    try { await page.locator('.action-game-layout').waitFor(); }
    catch (error) { console.error((await page.locator('body').innerText()).slice(0, 1600)); await page.screenshot({ path: 'qa-artifacts/action-adventures/startup-failure.png' }); throw error; }
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
    await page.waitForTimeout(500);
  };
  const fit = async () => {
    const violations = await page.evaluate(() => {
      const issues: string[] = [];
      const main = document.querySelector('.game-screen-main')!.getBoundingClientRect();
      const hud = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
      const dock = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
      if (document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth) issues.push('Document scrolls');
      for (const element of document.querySelectorAll<HTMLElement>('.clause-plan-drop,.clause-stone-bank,.rune-defence-arena,.clause-bridge-scene,.adventure-workbench,.game-screen-layout button')) {
        if (!element.getClientRects().length) continue;
        const bounds = element.getBoundingClientRect();
        if (bounds.top < hud.bottom - 1 || bounds.bottom > dock.top + 1 || bounds.left < -1 || bounds.right > innerWidth + 1) issues.push(`Escaped ${element.className}`);
        if (element.matches('.clause-plan-drop,.clause-stone-bank,.adventure-workbench') && (bounds.top < main.top - 1 || bounds.bottom > main.bottom + 1)) issues.push(`Outside main ${element.className}`);
        if (element.tagName === 'BUTTON' && (bounds.width < 47.5 || bounds.height < 47.5)) issues.push(`Small target ${element.textContent}`);
        if (element.matches('button,.clause-plan-drop,.adventure-workbench') && (element.scrollWidth > element.clientWidth + 4 || element.scrollHeight > element.clientHeight + 5)) issues.push(`Clipped ${element.textContent?.slice(0, 40)}`);
      }
      return issues;
    });
    assert.deepEqual(violations, []);
  };
  for (const size of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1180, height: 820 }, { width: 667, height: 375 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(size);
    for (const [name, route] of [['clause', '/game/3/1'], ['defence', '/game/3/2']]) {
      await open(route);
      await page.screenshot({ path: `qa-artifacts/action-adventures/${engine}-${name}-${size.width}.png` });
      await fit();
      assert.equal(await page.getByRole('button', { name: 'Skills', exact: true }).count(), 0);
      assert.equal(await page.locator('.legend-hud-timer').count(), 0);
    }
    console.log(`PASS ${engine} construction/defence ${size.width}x${size.height}`);
  }
  for (const width of (process.env.ENGLISH_QA_FLOW_SIZES || '390,320,667').split(',').map(Number)) {
  await page.setViewportSize({ width, height: width === 320 ? 568 : width === 667 ? 375 : width === 1180 ? 820 : 844 });
  await open('/game/3/1');
  const hudHeight = (await page.locator('[data-testid="shared-top-hud"]').boundingBox())!.height;
  const firstId = await page.locator('[data-construction-id]').getAttribute('data-construction-id');
  const first = CLAUSE_ADVENTURES.find(question => question.id === firstId)!;
  const wrong = first.tokens.findIndex((_, index) => !first.answer.includes(index));
  await page.locator(`[data-construction-token="${wrong}"]`).click();
  await page.getByRole('button', { name: 'Check clause', exact: true }).click();
  await page.locator(`[data-independence="${first.instruction.includes('main')}"]`).click();
  await page.getByRole('button', { name: 'Build bridge', exact: true }).click();
  await page.locator('[data-result="miss"]').waitFor();
  assert.equal(await page.getByRole('progressbar', { name: 'Bridge spans built' }).getAttribute('aria-valuenow'), '0');
  await page.waitForFunction(() => document.querySelector('.legend-hud-lives')?.getAttribute('aria-label')?.includes('2'));
  await page.waitForFunction(() => !document.querySelector('[data-result]'));
  assert.equal(await page.locator('[data-construction-id]').getAttribute('data-construction-id'), firstId);
  const count = createClauseConstructionRun().length;
  for (let round = 0; round < count; round++) {
    assert.ok(Math.abs((await page.locator('[data-testid="shared-top-hud"]').boundingBox())!.height - hudHeight) < 1, 'Streak and save feedback must not resize the HUD during play');
    const identity = await page.locator('[data-construction-id]').getAttribute('data-construction-id');
    const original = CLAUSE_ADVENTURES.find(question => question.id === identity);
    const choices = page.locator('[data-construction-token]');
    const answer = original ? original.answer : [await choices.allTextContents().then(labels => {
      const question = getGpsQuestionsForGame('clause_crusher').find(question => question.id === identity)!;
      return labels.indexOf(question.choices[question.answerIndex]);
    })];
    for (const token of answer) {
      const choice = original ? page.locator(`[data-construction-token="${token}"]`) : choices.nth(token);
      const tokenId = await choice.getAttribute('data-construction-token');
      const source = await choice.boundingBox();
      const target = await page.locator('.clause-plan-drop').boundingBox();
      assert.ok(source && target);
      await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
      await page.mouse.down();
      await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 8 });
      await page.mouse.up();
      await page.waitForFunction(tokenId => document.querySelector(`[data-construction-token="${tokenId}"]`)?.getAttribute('aria-pressed') === 'true', tokenId, { timeout: 3000 });
    }
    if (original) {
      await page.getByRole('button', { name: 'Check clause', exact: true }).click();
      await page.locator(`[data-independence="${original.instruction.includes('main')}"]`).click();
    }
    await page.getByRole('button', { name: 'Build bridge', exact: true }).click();
    await page.locator('[data-result="success"]').waitFor();
    assert.equal(await page.getByRole('progressbar', { name: 'Bridge spans built' }).getAttribute('aria-valuenow'), String(round + 1));
    assert.equal(await page.locator('.bridge-built-piece').count(), round + 1);
    await fit();
    if (round === 0 || round === count - 1) await page.screenshot({ path: `qa-artifacts/action-adventures/${engine}-bridge-${round === 0 ? 'building' : 'complete'}-${width}.png` });
    if (round < count - 1) await page.waitForFunction(previous => document.querySelector('[data-construction-id]')?.getAttribute('data-construction-id') !== previous, identity);
    else await page.getByRole('button', { name: 'Close results', exact: true }).waitFor();
  }
  console.log(`PASS all nine construction checkpoints and resolved states at ${width}px`);
  }
  assert.deepEqual(errors, []);
  console.log('PASS construction drag, life loss, same-checkpoint retry, all nine spans, curriculum keystones and completion; no runtime errors');
} catch (error) {
  const failed = browser.contexts().flatMap(context => context.pages()).at(-1);
  if (failed) {
    await failed.screenshot({ path: `qa-artifacts/action-adventures/${engine}-failure.png` });
    await writeFile(`qa-artifacts/action-adventures/${engine}-failure.txt`, await failed.locator('body').innerText());
  }
  throw error;
} finally { await browser.close(); }
