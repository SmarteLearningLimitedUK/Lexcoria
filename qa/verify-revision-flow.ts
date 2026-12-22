import assert from 'node:assert/strict';
import { installIOSAccountFixture } from './fixtures/ios-account-fixture';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, webkit, type Page } from 'playwright';
import { makeReadingQuestions } from '../src/systems/content/english/assessmentQuestions';
import { GPS_REVISION_QUESTIONS } from '../src/systems/content/english/gpsBank';
import { SPELLING_RULE_ENTRIES } from '../src/systems/content/english/spellingBank';
import { selectPassageQuote } from './fixtures/select-passage-quote';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const browser = await (process.env.ENGLISH_QA_BROWSER === 'webkit' ? webkit : chromium).launch();
const open = async (page: Page, route: string) => {
  if (page.url().startsWith(origin)) await page.waitForFunction(() => !document.querySelector('.legend-save-status'));
  await page.goto(`${origin}${route}`, { waitUntil: 'domcontentloaded' });
};
await mkdir('qa-artifacts/revision', { recursive: true });
const fit = async (page: Page, label: string) => {
  await page.waitForFunction(() => {
    const screen = document.querySelector('[data-qa-root="screen"]');
    return screen && getComputedStyle(screen).opacity === '1' && Boolean(screen.querySelector('.game-screen-main'));
  });
  const issues = await page.evaluate(() => {
    const mainRegion = document.querySelector('.game-screen-main')!;
    const main = (getComputedStyle(mainRegion).display === 'contents'
      ? document.querySelector('.revision-paper-options, .revision-writing-bench, .revision-results, .revision-topic-grid') ?? mainRegion
      : mainRegion).getBoundingClientRect();
    return [...document.querySelectorAll<HTMLElement>('.revision-paper-options button, .revision-dictation-bench, .revision-writing-bench, .revision-topic-grid button, .revision-results, .game-question-card')]
      .filter(element => element.getClientRects().length && !element.closest('.reading-book-overlay'))
      .filter(element => {
        const bank = element.closest<HTMLElement>('.revision-paper-options');
        if (bank && getComputedStyle(bank).overflowY === 'auto' && bank.scrollHeight > bank.clientHeight) return false;
        const reader = element.closest<HTMLElement>('.revision-question-reader');
        if (reader && getComputedStyle(reader).overflowY === 'auto' && reader.scrollHeight > reader.clientHeight) return false;
        const rect = element.getBoundingClientRect();
        const question = element.classList.contains('game-question-card');
        const questionBesidePlayfield = question && rect.right <= main.left + 2;
        return rect.left < -1 || rect.right > innerWidth + 1 || rect.bottom > (question && !questionBesidePlayfield ? main.top : main.bottom) + 2
          || (!question && rect.top < main.top - 2) || element.scrollHeight > element.clientHeight + 5;
      }).map(element => `${element.className}: ${JSON.stringify(element.getBoundingClientRect().toJSON())} scroll ${element.scrollHeight}/${element.clientHeight}`);
  });
  assert.deepEqual(issues, [], label);
};
try {
  for (const viewport of [{ width: 320, height: 568 }, { width: 667, height: 375 }]) {
    const page = await browser.newPage({ viewport });
    if (process.env.ENGLISH_QA_NATIVE_ACCOUNT === 'true') await installIOSAccountFixture(page.context(), 'mochi');
    await page.addInitScript('window.__name = value => value');
    page.setDefaultNavigationTimeout(60000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await open(page, '/game/4/1');
    let expected = 0;
    let wrong = 0;
    const seen = new Set<string>();
    for (let round = 0; round < 40; round++) {
      const stage = page.locator('[data-question-id]');
      await stage.waitFor();
      const id = await stage.getAttribute('data-question-id');
      const question = makeReadingQuestions().find(item => item.id === id)!;
      assert.ok(question); assert.ok(!seen.has(id!)); seen.add(id!);
      assert.match(await page.locator('.game-question-card').innerText(), new RegExp(`Question ${round + 1}/40`));
      await fit(page, `${id} before answering at ${viewport.width}`);
      if (round === 0) {
        await page.getByRole('button', { name: 'Open passage', exact: true }).click();
        assert.ok(await page.locator('.reading-scroll-panel').evaluate(element => element.clientHeight >= 80), 'The open book needs a usable reading area');
        await page.locator('.english-passage-line').first().click();
        await page.getByRole('button', { name: 'Next page', exact: true }).click();
        await page.waitForTimeout(280);
        await page.getByRole('button', { name: 'Previous page', exact: true }).click();
        await page.waitForTimeout(280);
        assert.equal(await page.locator('.english-passage-line').first().getAttribute('aria-pressed'), 'true');
        await page.getByRole('button', { name: 'Close passage' }).click();
      }
      assert.equal(await page.locator('textarea, input:not([type="hidden"]), [contenteditable="true"]').count(), 0);
      if (question.type === 'quote') {
        const picker = stage.locator('.passage-quote-picker');
        assert.ok(await picker.locator('[data-word-index]').evaluateAll(items => items.every(item => {
          const bounds = item.getBoundingClientRect();
          return bounds.width >= 47.5 && bounds.height >= 47.5;
        })), 'Passage quotation words retain 48px touch targets');
        if (id === 'paper-r-33') {
          await picker.locator('[data-word-index]').first().click();
        } else {
          await selectPassageQuote(picker, question.quote);
          expected += question.marks;
        }
      } else if (question.type === 'evidence') {
        const answers = question.answerIndices.length > 1 ? question.answerIndices.slice(0, 1) : question.answerIndices;
        for (const index of answers) await stage.getByRole('button', { name: question.sentences[index], exact: true }).click();
        expected += Math.min(answers.length, question.marks);
      } else {
        const incorrect = wrong++ < 4;
        const answer = question.choices[incorrect ? (question.answerIndex + 1) % 4 : question.answerIndex];
        await stage.getByRole('button', { name: answer, exact: true }).click({ timeout: 3000 });
        if (!incorrect) expected += question.marks;
      }
      await page.getByRole('button', { name: 'Submit', exact: true }).click();
      await fit(page, `${id} feedback at ${viewport.width}`);
      if (question.type === 'quote' || question.id === 'paper-r-36') {
        await page.getByRole('button', { name: 'Review', exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'Answer review' });
        assert.ok(await dialog.isVisible());
        assert.equal(await dialog.locator('select, input, textarea, [contenteditable="true"]').count(), 0);
        assert.equal(await dialog.getByRole('button').count(), 1, 'Review may only be closed');
        await page.keyboard.press('Escape');
      }
      await page.getByRole('button', { name: round === 39 ? 'Results' : 'Next', exact: true }).click();
      if (round < 39) await page.waitForFunction(previous => document.querySelector('[data-question-id]')?.getAttribute('data-question-id') !== previous, id);
    }
    assert.match(await page.locator('.game-question-card').innerText(), new RegExp(`${expected}/50 marks`));
    await fit(page, 'Reading results');
    await page.screenshot({ path: `qa-artifacts/revision/reading-results-${viewport.width}.png` });
    console.log(`PASS ${viewport.width}: full Reading paper, selected quotes, partial evidence credit, review without mark controls and ${expected}/50 result`);

    await open(page, '/game/4/2');
    expected = 0; wrong = 0; seen.clear();
    for (let round = 0; round < 50; round++) {
      const stage = page.locator('[data-question-id]'); await stage.waitFor();
      const id = await stage.getAttribute('data-question-id');
      const question = GPS_REVISION_QUESTIONS.find(item => item.id === id)!;
      assert.ok(question && !seen.has(id!)); seen.add(id!);
      assert.match(await page.locator('.game-question-card').innerText(), new RegExp(`Question ${round + 1}/50`));
      await fit(page, `${id} at ${viewport.width}`);
      assert.equal(await page.locator('textarea, input:not([type="hidden"]), [contenteditable="true"]').count(), 0);
      const incorrect = wrong++ < 4;
      await stage.getByRole('button', { name: question.choices[incorrect ? (question.answerIndex + 1) % 4 : question.answerIndex], exact: true }).click();
      if (!incorrect) expected++;
      await page.getByRole('button', { name: 'Submit', exact: true }).click();
      await fit(page, `${id} feedback at ${viewport.width}`);
      await page.getByRole('button', { name: round === 49 ? 'Results' : 'Next', exact: true }).click();
      if (round < 49) await page.waitForFunction(previous => document.querySelector('[data-question-id]')?.getAttribute('data-question-id') !== previous, id);
    }
    assert.match(await page.locator('.game-question-card').innerText(), new RegExp(`${expected}/50 marks`));
    console.log(`PASS ${viewport.width}: 50 GPS questions chosen by touch, uninterrupted after four mistakes, ${expected}/50 result`);

    await page.getByRole('button', { name: 'Begin spelling', exact: true }).click();
    for (let round = 0; round < 20; round++) {
      const id = await page.locator('[data-word-id]').getAttribute('data-word-id');
      const word = SPELLING_RULE_ENTRIES.find(entry => entry.id === id)!;
      assert.ok(word); await fit(page, `Spelling ${word.word} at ${viewport.width}`);
      assert.ok(!(await page.locator('.revision-dictation-bench').innerText()).includes(word.word), 'Spelling answer leaked before listening');
      if (round === 0) {
        await page.getByRole('button', { name: 'Adult reader', exact: true }).click();
        assert.match(await page.getByRole('dialog').innerText(), new RegExp(word.word, 'i'));
        await page.getByRole('button', { name: 'Back to question', exact: true }).click();
      }
      await page.getByRole('textbox', { name: 'Your spelling' }).fill(round < 4 ? 'wrong' : word.word.toUpperCase());
      await page.getByRole('button', { name: 'Submit', exact: true }).click();
      await fit(page, `Spelling ${word.word} feedback at ${viewport.width}`);
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      if (round < 19) await page.waitForFunction(previous => document.querySelector('[data-word-id]')?.getAttribute('data-word-id') !== previous, id);
    }
    assert.match(await page.locator('.game-question-card').innerText(), /16\/20 marks/);
    await fit(page, 'Spelling results');
    console.log(`PASS ${viewport.width}: 20 dictated words, hidden script, typed corrections, 16/20 results`);

    await open(page, '/game/3/3');
    for (let mistake = 0; mistake < 3; mistake++) {
      const stage = page.locator('[data-word-id]');
      const previous = await stage.getAttribute('data-word-id');
      await page.getByRole('textbox', { name: 'Your spelling' }).fill('incorrect spelling');
      await page.getByRole('button', { name: 'Strike anvil', exact: true }).click();
      if (mistake < 2) {
        await page.getByRole('button', { name: 'Next rune', exact: true }).click();
        await page.waitForFunction(id => document.querySelector('[data-word-id]')?.getAttribute('data-word-id') !== id, previous);
      }
    }
    await page.getByRole('button', { name: 'Close results', exact: true }).waitFor();
    assert.ok(await page.getByText('Try Again', { exact: true }).isVisible());
    console.log(`PASS ${viewport.width}: Forge ends at zero lives while full papers continue`);
    assert.deepEqual(errors, []);
    await page.close();
  }
} catch (error) {
  const failed = browser.contexts().flatMap(context => context.pages()).at(-1);
  if (failed) {
    await failed.screenshot({ path: 'qa-artifacts/revision/failure.png' });
    await writeFile('qa-artifacts/revision/failure.json', JSON.stringify(await failed.evaluate(() => {
      const bank = document.querySelector('.revision-paper-options');
      return { question: document.querySelector('[data-question-id]')?.getAttribute('data-question-id'), bank: bank?.getBoundingClientRect().toJSON(), scrollTop: bank?.scrollTop, choices: [...document.querySelectorAll('.revision-paper-options button')].map(element => { const bounds = element.getBoundingClientRect(); return { text: element.textContent, bounds: bounds.toJSON(), hit: document.elementFromPoint(bounds.x + bounds.width/2, bounds.y + bounds.height/2)?.textContent }; }) };
    }), null, 2));
  }
  throw error;
} finally { await browser.close(); }
