import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { build, createServer, preview } from 'vite';
import { installIOSAccountFixture, QA_ACCOUNT_KEY, QA_ACCOUNT_ORIGIN, QA_AUTH_ORIGIN } from './fixtures/ios-account-fixture';
import { makeReadingQuestions } from '../src/systems/content/english/assessmentQuestions';
import { selectPassageQuote } from './fixtures/select-passage-quote';

process.env.VITE_SUPABASE_URL = QA_ACCOUNT_ORIGIN;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = QA_ACCOUNT_KEY;
process.env.VITE_IOS_AUTH_ORIGIN = QA_AUTH_ORIGIN;
const bundle = 'qa-artifacts/reading-review-build';
const catalog = await createServer({ mode: 'ios', server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, entries: [] } });
const { AVATARS } = await catalog.ssrLoadModule('/src/constants.ts');
await catalog.close();
if (!process.argv.includes('--reuse-build')) await build({ mode: 'ios', logLevel: 'warn', build: { outDir: bundle } });
const server = await preview({ mode: 'ios', build: { outDir: bundle }, preview: { port: 0, host: '127.0.0.1' } });
const origin = server.resolvedUrls!.local[0].replace(/\/$/, '');
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await installIOSAccountFixture(context, AVATARS[0].id);
  const page = await context.newPage();
  await page.goto(`${origin}/game/4/1`, { waitUntil: 'domcontentloaded' });
  const bank = makeReadingQuestions();
  let found = false;
  for (let round = 0; round < bank.length; round++) {
    const stage = page.locator('[data-question-id]');
    await stage.waitFor();
    const id = await stage.getAttribute('data-question-id');
    const question = bank.find(item => item.id === id);
    assert.ok(question);
    if (question.type === 'quote') await selectPassageQuote(stage.locator('.passage-quote-picker'), question.quote);
    else if (question.type === 'mcq') await stage.getByRole('button', { name: question.choices[question.answerIndex], exact: true }).click();
    else for (const answerIndex of id === 'paper-r-36' ? question.answerIndices.slice(0, 1) : question.answerIndices) {
      await stage.getByRole('button', { name: question.sentences[answerIndex], exact: true }).click();
    }
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    if (id === 'paper-r-36') {
      const advance = page.getByRole('button', { name: round === bank.length - 1 ? 'Results' : 'Next', exact: true });
      assert.ok(await advance.isEnabled());
      const marks = await page.locator('.revision-question-meta').innerText();
      assert.match(marks, /^1\/3 marks/);
      await page.getByRole('button', { name: 'Review', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Answer review' });
      assert.equal(await dialog.locator('select, textarea, input').count(), 0);
      assert.equal(await dialog.getByRole('button').count(), 1);
      await page.getByRole('button', { name: 'Back to question' }).click();
      assert.equal(await page.locator('.revision-question-meta').innerText(), marks);
      assert.ok(await advance.isEnabled());
      found = true;
      break;
    }
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.waitForFunction(previous => document.querySelector('[data-question-id]')?.getAttribute('data-question-id') !== previous, id);
  }
  assert.ok(found, 'Evidence review was exercised');
  await context.close();
  console.log('PASS Reading evidence is graded automatically and review cannot change the mark');
} finally {
  await browser.close();
  await new Promise<void>((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()));
}
