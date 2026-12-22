import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
import { preview } from 'vite';
import { installIOSAccountFixture, QA_ACCOUNT_ORIGIN } from './fixtures/ios-account-fixture';
import { GPS_REVISION_QUESTIONS } from '../src/systems/content/english/gpsBank';
import { makeReadingQuestions } from '../src/systems/content/english/assessmentQuestions';
import { selectPassageQuote } from './fixtures/select-passage-quote';

const bundle = process.env.LEXCORIA_IOS_QA_BUNDLE ?? 'qa-artifacts/native-shell/ios-browser-build';
const accountOrigin = process.env.LEXCORIA_IOS_QA_ACCOUNT_ORIGIN ?? QA_ACCOUNT_ORIGIN;
const output = process.env.LEXCORIA_IOS_QA_OUTPUT ?? 'qa-artifacts/paper-recovery';
await mkdir(output, { recursive: true });
const server = await preview({ mode: 'ios', build: { outDir: bundle }, preview: { host: '127.0.0.1', port: 0 } });
const origin = server.resolvedUrls!.local[0];
const results = [];
try {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
      for (const paper of ['Reading', 'GPS']) {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
        await context.route(url => url.origin !== new URL(origin).origin, route => route.abort());
        await installIOSAccountFixture(context, 'mochi', { native: true, origin: accountOrigin });
        let response: 'allowed' | 'outage' | 'denied' | 'expired' = 'allowed';
        let releaseFailure!: () => void;
        const hold = new Promise<void>(resolve => { releaseFailure = resolve; });
        let signalRequest!: () => void;
        const secondRequest = new Promise<void>(resolve => { signalRequest = resolve; });
        let attempts = 0;
        await context.route(accountOrigin + '/rest/v1/rpc/has_game_access', async route => {
          if (response === 'allowed' || route.request().method() === 'OPTIONS') return route.fallback();
          const reply = response;
          if (reply === 'outage' && ++attempts === 2 && paper === 'Reading') {
            signalRequest();
            await hold;
          }
          return route.fulfill({
            status: reply === 'outage' ? 503 : reply === 'expired' ? 401 : 200,
            json: reply === 'denied' ? false : { message: 'Fixture access check unavailable' },
            headers: { 'access-control-allow-origin': route.request().headers().origin },
          });
        });
        const page = await context.newPage();
        const slug = paper === 'Reading' ? 'game/4/1' : 'game/4/2';
        await page.goto(new URL(slug, origin).href, { waitUntil: 'domcontentloaded' });
        const stage = page.locator('.revision-assessment-main');
        const card = page.locator('.game-question-card');
        const submit = page.getByRole('button', { name: 'Submit', exact: true });
        const questionIds = new Set<string>();
        for (let index = 0; index < 4; index++) {
          const id = await stage.getAttribute('data-question-id');
          assert.ok(id && !questionIds.has(id));
          questionIds.add(id);
          if (paper === 'GPS') {
            const question = GPS_REVISION_QUESTIONS.find(item => item.id === id)!;
            await stage.getByRole('button', { name: question.choices[question.answerIndex], exact: true }).tap();
          } else {
            const question = makeReadingQuestions().find(item => item.id === id)!;
            if (question.type === 'quote') await selectPassageQuote(stage.locator('.passage-quote-picker'), question.quote);
            else await stage.locator('.revision-paper-options button').first().tap();
          }
          if (index < 3) {
            await submit.tap();
            await page.getByRole('button', { name: 'Next', exact: true }).tap();
            await page.waitForFunction(prior => document.querySelector('[data-question-id]')?.getAttribute('data-question-id') !== prior, id);
          }
        }
        const before = await card.innerText();
        assert.match(before, paper === 'GPS' ? /Question 4\/50 · 3\/50 marks/ : /Question 4\/40/);
        const id = await stage.getAttribute('data-question-id');
        const selection = stage.locator('[aria-pressed="true"]');
        const selected = await selection.allTextContents();
        assert.ok(await submit.isEnabled());
        response = 'outage';
        await page.evaluate(() => (window as any).__iosState({ isActive: false }));
        await page.evaluate(() => (window as any).__iosState({ isActive: true }));
        const retry = page.getByRole('button', { name: 'Try again' });
        await retry.waitFor();
        assert.ok(!(await stage.isVisible()));
        const failure = page.waitForResponse(reply => reply.url().endsWith('/rpc/has_game_access') && reply.status() === 503);
        if (paper === 'Reading') {
          // Reconnect during the outstanding retry. The stale failure must
          // trigger one fresh check without another manual interaction.
          await Promise.all([secondRequest, retry.tap()]);
          await page.evaluate(() => window.dispatchEvent(new Event('online')));
          response = 'allowed';
          releaseFailure();
          await failure;
        } else {
          await Promise.all([failure, retry.tap()]);
          response = 'allowed';
          await retry.tap();
        }
        await stage.waitFor();
        assert.equal(await stage.getAttribute('data-question-id'), id);
        assert.equal(await card.innerText(), before);
        assert.deepEqual(await selection.allTextContents(), selected);
        await submit.tap();
        await page.getByRole('button', { name: 'Next', exact: true }).tap();
        await page.waitForFunction(() => document.querySelector('.game-question-card')?.textContent?.includes('Question 5/'));
        const after = await card.innerText();
        if (paper === 'GPS') assert.match(after, /4\/50 marks/);
        response = paper === 'GPS' ? 'denied' : 'expired';
        await page.evaluate(() => window.dispatchEvent(new Event('lexcoria:account-refresh')));
        const title = response === 'denied' ? 'Choose your English adventure' : 'Parent login needed';
        await page.getByRole('heading', { name: title }).waitFor();
        assert.equal(await stage.count(), 0);
        results.push({ engine: engine.name(), paper, before, after, accessGate: title });
        console.log('PASS', engine.name(), paper, 'retains submitted answers and current choice through two failed refreshes; verified', title);
        await context.close();
      }
    } finally { await browser.close(); }
  }
  await writeFile(output + '/results.json', JSON.stringify(results, null, 2));
} finally { await server.close(); }
