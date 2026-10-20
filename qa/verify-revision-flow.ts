import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit, type Page } from 'playwright';
import { makeReadingQuestions } from '../src/systems/content/english/assessmentQuestions';
import { GPS_REVISION_QUESTIONS } from '../src/systems/content/english/gpsBank';
import { SPELLING_RULE_ENTRIES } from '../src/systems/content/english/spellingBank';
import { markWrittenAnswer } from '../src/systems/content/english/assessment';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const browser = await (process.env.ENGLISH_QA_BROWSER === 'webkit' ? webkit : chromium).launch();
await mkdir('qa-artifacts/revision', { recursive: true });
const fit = async (page: Page, label: string) => {
  const issues = await page.evaluate(() => {
    const main = document.querySelector('.game-screen-main')!.getBoundingClientRect();
    return [...document.querySelectorAll<HTMLElement>('.revision-paper-options button, .revision-dictation-bench, .revision-writing-bench, .revision-topic-grid button, .revision-results, .game-question-card')]
      .filter(element => element.getClientRects().length && !element.closest('.reading-book-overlay'))
      .filter(element => {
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
    page.setDefaultNavigationTimeout(60000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${origin}/game/4/1`, { waitUntil: 'domcontentloaded' });
    let expected = 0;
    let wrong = 0;
    const seen = new Set<string>();
    for (let round = 0; round < 40; round++) {
      const stage = page.locator('[data-question-id]');
      await stage.waitFor();
      const id = await stage.getAttribute('data-question-id');
      const question = makeReadingQuestions().find(item => item.id === id)!;
      assert.ok(question); assert.ok(!seen.has(id!)); seen.add(id!);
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
      if (question.type === 'short') {
        const answer = id === 'paper-r-36' ? 'She fetched the oil.' : question.marking.model;
        await page.getByRole('textbox', { name: 'Your answer' }).fill(answer);
        expected += markWrittenAnswer(answer, question.marking, question.marks).marks;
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
      if (question.type === 'short') {
        await page.getByRole('button', { name: 'Review', exact: true }).click();
        assert.ok(await page.getByRole('dialog', { name: 'Answer review' }).isVisible());
        await page.keyboard.press('Escape');
      }
      await page.getByRole('button', { name: round === 39 ? 'Results' : 'Next', exact: true }).click();
      if (round < 39) await page.waitForFunction(previous => document.querySelector('[data-question-id]')?.getAttribute('data-question-id') !== previous, id);
    }
    assert.match(await page.locator('.game-question-card').innerText(), new RegExp(`${expected}/50 marks`));
    await fit(page, 'Reading results');
    await page.screenshot({ path: `qa-artifacts/revision/reading-results-${viewport.width}.png` });
    console.log(`PASS ${viewport.width}: full reading paper, partial evidence/written credit, 4 mistakes, model review and raw ${expected}/50 result`);

    await page.goto(`${origin}/game/4/2`, { waitUntil: 'domcontentloaded' });
    expected = 0; wrong = 0; seen.clear();
    for (let round = 0; round < 50; round++) {
      const stage = page.locator('[data-question-id]'); await stage.waitFor();
      const id = await stage.getAttribute('data-question-id');
      const question = GPS_REVISION_QUESTIONS.find(item => item.id === id)!;
      assert.ok(question && !seen.has(id!)); seen.add(id!);
      await fit(page, `${id} at ${viewport.width}`);
      if (question.written) {
        await page.getByRole('textbox', { name: 'Your answer' }).fill(question.written.model); expected++;
      } else {
        const incorrect = wrong++ < 4;
        await stage.getByRole('button', { name: question.choices[incorrect ? (question.answerIndex + 1) % 4 : question.answerIndex], exact: true }).click();
        if (!incorrect) expected++;
      }
      await page.getByRole('button', { name: 'Submit', exact: true }).click();
      await fit(page, `${id} feedback at ${viewport.width}`);
      await page.getByRole('button', { name: round === 49 ? 'Results' : 'Next', exact: true }).click();
      if (round < 49) await page.waitForFunction(previous => document.querySelector('[data-question-id]')?.getAttribute('data-question-id') !== previous, id);
    }
    assert.match(await page.locator('.game-question-card').innerText(), new RegExp(`${expected}/50 marks`));
    console.log(`PASS ${viewport.width}: 50 GPS questions including written transformations, uninterrupted after four mistakes, raw ${expected}/50 result`);

    await page.goto(`${origin}/game/4/2`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Spelling', exact: true }).click();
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

    await page.goto(`${origin}/game/3/5`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Skills', exact: true }).click();
    await page.getByRole('button', { name: 'Vault', exact: true }).click();
    await page.locator('.adventure-workbench').waitFor();
    await page.getByRole('button', { name: 'Skills', exact: true }).click();
    const attemptsBefore = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('lexcoria-english-revision-v1') || '{}')).reduce<number>((total, item: { attempts: number }) => total + item.attempts, 0));
    await page.locator('.grid.grid-cols-2 .sats-answer-btn').first().click();
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    await page.getByRole('button', { name: 'Review', exact: true }).click();
    assert.ok(await page.getByRole('dialog', { name: 'Rule explained' }).isVisible());
    await page.getByRole('button', { name: 'Back to question', exact: true }).click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('lexcoria-english-revision-v1') || '{}'));
    assert.ok(Object.values(saved).reduce<number>((total, item: { attempts: number }) => total + item.attempts, 0) > attemptsBefore);
    for (const route of ['/game/2/3', '/game/3/3']) {
      await page.goto(`${origin}${route}`, { waitUntil: 'domcontentloaded' });
      if (route === '/game/2/3') await page.getByRole('button', { name: 'Revision', exact: true }).click();
      for (let mistake = 0; mistake < 3; mistake++) {
        const selector = route === '/game/3/3' ? '[data-word-id]' : '[data-question-id]';
        const attribute = route === '/game/3/3' ? 'data-word-id' : 'data-question-id';
        await page.locator(selector).waitFor();
        const previous = await page.locator(selector).getAttribute(attribute);
        if (route === '/game/3/3') await page.getByRole('textbox', { name: 'Your spelling' }).fill('wrong');
        else {
          const id = await page.locator('[data-question-id]').getAttribute('data-question-id');
          const question = makeReadingQuestions(['2a']).find(item => item.id === id)!;
          assert.ok(question.type === 'mcq');
          await page.locator('[data-question-id]').getByRole('button', { name: question.choices[(question.answerIndex + 1) % 4], exact: true }).click();
        }
        await page.getByRole('button', { name: 'Submit', exact: true }).click();
        if (mistake < 2) {
          await page.getByRole('button', { name: 'Next', exact: true }).click();
          await page.waitForFunction(({ selector, attribute, previous }) => document.querySelector(selector)?.getAttribute(attribute) !== previous, { selector, attribute, previous });
        }
      }
      await page.getByRole('button', { name: 'Close results', exact: true }).waitFor();
      assert.ok(await page.getByText('Try Again', { exact: true }).isVisible());
    }
    console.log(`PASS ${viewport.width}: normal reading and spelling challenges end at zero lives, while full papers continue`);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally { await browser.close(); }
