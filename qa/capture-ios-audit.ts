import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium, webkit, type Page } from 'playwright';
import { build, createServer, preview } from 'vite';
import { installIOSAccountFixture, QA_ACCOUNT_KEY, QA_ACCOUNT_ORIGIN, QA_AUTH_ORIGIN } from './fixtures/ios-account-fixture';

process.env.VITE_SUPABASE_URL = QA_ACCOUNT_ORIGIN;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = QA_ACCOUNT_KEY;
process.env.VITE_IOS_AUTH_ORIGIN = QA_AUTH_ORIGIN;
const extrasOnly = process.argv.includes('--extras-only');
const output = process.env.LEXCORIA_IOS_AUDIT_OUTPUT || (extrasOnly ? 'qa-artifacts/ios-audit-extra' : 'qa-artifacts/ios-audit');
const bundleDirectory = 'qa-artifacts/ios-browser-build';
await mkdir(output, { recursive: true });
const catalog = await createServer({ mode: 'ios', server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, entries: [] } });
const { ISLANDS, AVATARS } = await catalog.ssrLoadModule('/src/constants.ts');
const { GRAMMAR_GAUNTLET_QUESTIONS } = await catalog.ssrLoadModule('/src/systems/content/english/satsSpec.ts');
const { getGpsQuestionsForGame } = await catalog.ssrLoadModule('/src/systems/content/english/gpsBank.ts');
const grammarChallenges = getGpsQuestionsForGame('grammar_gauntlet');
await catalog.close();
if (!process.argv.includes('--reuse-build')) await build({ mode: 'ios', logLevel: 'warn', build: { outDir: bundleDirectory } });
const server = await preview({ mode: 'ios', build: { outDir: bundleDirectory }, preview: { port: 0, host: '127.0.0.1', open: false } });
const origin = server.resolvedUrls!.local[0].replace(/\/$/, '');
const browser = await (process.env.LEXCORIA_QA_ENGINE === 'webkit' ? webkit : chromium).launch();
const records: any[] = process.argv.includes('--resume') ? JSON.parse(await readFile(`${output}/manifest.json`, 'utf8')).records : [];
const completed = new Set(records.map(record => record.name));
const errors: string[] = [];

async function ready(page: Page) {
  if (new URL(page.url()).pathname.startsWith('/game/')) await page.locator('.game-screen-layout, .english-access-gate').first().waitFor();
  await page.evaluate('window.__name ??= (target) => target');
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(image => image.decode().catch(() => undefined)));
  });
  await page.locator('[data-qa-root="screen"]').evaluateAll(async elements => {
    if (!elements.length) return;
    await Promise.all(elements.map(element => Promise.all(element.getAnimations().map(animation => animation.finished.catch(() => undefined)))));
  });
  await page.waitForTimeout(350);
}

async function capture(page: Page, name: string, title: string) {
  if (completed.has(name)) return;
  await ready(page);
  const metrics = await page.evaluate(() => {
    const visible = (element: Element) => {
      const bounds = element.getBoundingClientRect();
      return bounds.width > 0 && bounds.height > 0 && getComputedStyle(element).visibility !== 'hidden';
    };
    const rect = (selector: string) => document.querySelector(selector)?.getBoundingClientRect().toJSON() ?? null;
    const controls = [...document.querySelectorAll<HTMLElement>('button, input, textarea, a[href], summary')].filter(visible).map(element => {
      const bounds = element.getBoundingClientRect();
      const hit = document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      return {
        label: (element.getAttribute('aria-label') || element.textContent || element.getAttribute('name') || '').trim().slice(0, 130),
        className: element.className,
        bounds: bounds.toJSON(),
        disabled: element.matches(':disabled') || Boolean(element.closest('[inert]')),
        centerReceivesPointer: Boolean(hit && (element === hit || element.contains(hit))),
        small: bounds.width < 43.5 || bounds.height < 43.5,
        outsideWindow: bounds.left < -1 || bounds.top < -1 || bounds.right > innerWidth + 1 || bounds.bottom > innerHeight + 1,
        scrollableAnswerBank: Boolean(element.closest('.revision-paper-options')),
        scrollableQuestionReader: Boolean(element.closest('.revision-question-reader, .mission-question-reader')),
      };
    });
    const typography = [...document.querySelectorAll<HTMLElement>('.game-question-card-copy, .question-title, .sats-answer-btn, .legend-hud-label, .legend-hud-title, .legend-dock-button span, .lexcoria-book-text, .manuscript-word, .lexcoria-word-stone, .adventure-phrase-tile, .lexcoria-connection-node, .lexcoria-statement-choice')].filter(visible).map(element => {
      const style = getComputedStyle(element);
      const bounds = element.getBoundingClientRect();
      return {
        text: element.textContent?.trim().slice(0, 140), className: element.className,
        cssFont: style.fontSize, renderedFontEstimate: parseFloat(style.fontSize) * bounds.width / Math.max(1, element.offsetWidth),
        lineHeight: style.lineHeight, color: style.color, bounds: bounds.toJSON(),
        internalOverflowX: element.scrollWidth > element.clientWidth + 1, internalOverflowY: element.scrollHeight > element.clientHeight + 1,
      };
    });
    return {
      url: location.pathname, layoutProfile: document.documentElement.dataset.layoutProfile, questionIds: [...document.querySelectorAll('[data-question-id], [data-round-id], [data-mission-id], [data-construction-id]')].map(element => ({ ...((element as HTMLElement).dataset) })), viewport: { width: innerWidth, height: innerHeight, visualWidth: visualViewport?.width, visualHeight: visualViewport?.height },
      stage: rect('.iphone-game-stage'), top: rect('[data-testid="shared-top-hud"]'), bottom: rect('[data-testid="shared-bottom-hud"]'),
      playfield: rect('[data-gameplay-content-viewport]'), game: rect('.game-screen-layout'),
      contentTransform: document.querySelector('[data-gameplay-content-stage]')?.getAttribute('style'),
      safe: ['top', 'right', 'bottom', 'left'].map(side => getComputedStyle(document.documentElement).getPropertyValue(`--shell-safe-${side}`)),
      scroll: { document: { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight }, body: { width: document.body.scrollWidth, height: document.body.scrollHeight } },
      controls, typography,
      actors: [...document.querySelectorAll<HTMLElement>('.legend-action-hero, .grounded-artwork, .lexcoria-encounter-scene, .lexcoria-reading-book, .clause-bridge-scene, .rune-defence-arena')].filter(visible).map(element => ({ className: element.className, bounds: element.getBoundingClientRect().toJSON() })),
      brokenImages: [...document.images].filter(image => image.complete && image.naturalWidth === 0).map(image => image.getAttribute('src')),
      headings: [...document.querySelectorAll('h1,h2,h3,[role="alert"],[role="status"]')].filter(visible).map(element => element.textContent?.trim()).filter(Boolean),
    };
  });
  await page.screenshot({ path: `${output}/${name}.png` });
  records.push({ name, title, screenshot: `${output}/${name}.png`, ...metrics });
  console.log(`CAPTURE ${name} ${title}`);
}

try {
  const viewports = extrasOnly ? [] : [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 320, height: 568 }, { width: 1024, height: 768 }];
  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport, hasTouch: true, reducedMotion: 'reduce' });
    await installIOSAccountFixture(context, AVATARS[0].id);
    await context.addInitScript({ content: 'let auditSeed = 1307; Math.random = () => ((auditSeed = (auditSeed * 16807) % 2147483647) - 1) / 2147483646;' });
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(90000);
    page.on('pageerror', error => errors.push(`${viewport.width}: ${error.message}`));
    page.setDefaultTimeout(20000);
    for (const island of ISLANDS) for (const level of island.levels) {
      if (completed.has(`game-${island.id}-${level.id}-${viewport.width}`)) continue;
      await page.goto(`${origin}/game/${island.id}/${level.id}`, { waitUntil: 'domcontentloaded' });
      await page.locator('.game-screen-layout').waitFor();
      await capture(page, `game-${island.id}-${level.id}-${viewport.width}`, level.displayName);
    }
    if (viewport.width === 390 || viewport.width === 844) {
      for (const [name, route] of Object.entries({ welcome: '/', avatar: '/avatar', map: '/map', island1: '/island/1', island2: '/island/2', island3: '/island/3', island4: '/island/4', profile: '/profile', settings: '/settings', parent: '/parent', shop: '/shop', achievements: '/achievements', wellbeing: '/wellbeing', family: '/account' })) {
        await page.goto(`${origin}${route}`, { waitUntil: 'networkidle' });
        await capture(page, `${name}-${viewport.width}`, name);
      }
      await page.goto(`${origin}/game/1/1`, { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: 'How to play', exact: true }).click();
      await capture(page, `help-${viewport.width}`, 'Help');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Open on-screen working board', exact: true }).click();
      await capture(page, `board-${viewport.width}`, 'Working board');
      await page.keyboard.press('Escape');
      for (const alternate of [
        { route: '/game/1/2', button: 'Verb quiz', name: 'tense-verbs' },
        { route: '/game/1/6', button: 'Topics', name: 'punctuation-topics' },
        { route: '/game/3/3', button: 'Word Lab', name: 'spelling-wordlab' },
        { route: '/game/3/5', button: 'Skills', name: 'voice-skills' },
        { route: '/game/4/2', button: 'Spelling', name: 'gps-spelling' },
      ]) {
        await page.goto(`${origin}${alternate.route}`, { waitUntil: 'networkidle' });
        const button = page.getByRole('button', { name: alternate.button, exact: true });
        if (await button.count()) { await button.click(); await capture(page, `${alternate.name}-${viewport.width}`, alternate.name); }
        else records.push({ name: alternate.name, viewport, notCaptured: 'Alternate button not found' });
      }
      await page.goto(`${origin}/game/2/1`, { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: 'Open passage', exact: true }).click();
      await capture(page, `passage-${viewport.width}`, 'Reading passage');
      await page.goto(`${origin}/game/1/1`, { waitUntil: 'networkidle' });
      for (let round = 0; round < GRAMMAR_GAUNTLET_QUESTIONS.length; round++) {
        await ready(page);
        if (await page.getByRole('button', { name: /Retry|Try again/, exact: false }).count()) break;
        const sentence = (await page.locator('.lexcoria-word-stone').allTextContents()).join(' ');
        const question = GRAMMAR_GAUNTLET_QUESTIONS.find(question => question.sentence === sentence);
        if (!question) break;
        await page.getByRole('button', { name: `Select word ${question.wrongWord}`, exact: true }).click();
        await page.locator('.manuscript-choices').getByRole('button', { name: question.replacements[question.correctReplacementIndex], exact: true }).click();
        await page.getByRole('button', { name: 'Submit', exact: true }).click();
        if (round === 0) await capture(page, `grammar-feedback-${viewport.width}`, 'Correct feedback');
        await page.waitForTimeout(1400);
      }
      await capture(page, `grammar-after-run-${viewport.width}`, 'Grammar partial run; stops at non-repair question');
    }
    await context.close();
  }
  for (const signedIn of [false, true]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await installIOSAccountFixture(context, AVATARS[0].id, { signedIn, access: !signedIn });
    const page = await context.newPage();
    for (const route of signedIn ? ['/game/1/1'] : ['/account/login', '/account/signup', '/account/forgot-password']) {
      await page.goto(`${origin}${route}`, { waitUntil: 'networkidle' });
      await capture(page, `${signedIn ? 'access-denied' : route.split('/').at(-1)}-390`, route);
    }
    await context.close();
  }
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, reducedMotion: 'reduce' });
  await installIOSAccountFixture(context, AVATARS[0].id);
  const page = await context.newPage();
  const session = await context.newCDPSession(page);
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 47, right: 47, top: 0, bottom: 21 } });
  await page.goto(`${origin}/game/1/1`, { waitUntil: 'networkidle' });
  await capture(page, 'safe-landscape-844', 'Simulated safe-area landscape');
  await context.close();
  if (extrasOnly) {
    const activities = ['Bubble Breath', 'Peaceful Pond', 'Sleepy Room', 'Star Path', 'Leaf Drift', 'Worry Balloon'];
    for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
      const extra = await browser.newContext({ viewport, hasTouch: true, reducedMotion: 'reduce' });
      await installIOSAccountFixture(extra, AVATARS[0].id);
      const screen = await extra.newPage();
      for (const title of activities) {
        await screen.goto(`${origin}/wellbeing`, { waitUntil: 'networkidle' });
        await screen.getByRole('button').filter({ hasText: title }).click();
        await capture(screen, `calm-${title.replaceAll(' ', '-').toLowerCase()}-${viewport.width}`, title);
      }
      await screen.goto(`${origin}/account`, { waitUntil: 'networkidle' });
      await screen.locator('summary').click();
      await capture(screen, `family-expanded-${viewport.width}`, 'Expanded parent settings');
      for (const game of ['1/4', '1/5', '2/3', '2/4']) {
        await screen.goto(`${origin}/game/${game}`, { waitUntil: 'networkidle' });
        await screen.getByRole('button', { name: 'Revision', exact: true }).click();
        await capture(screen, `revision-${game.replace('/', '-')}-${viewport.width}`, 'Revision variant');
      }
      await extra.close();
      const loggedOut = await browser.newContext({ viewport, reducedMotion: 'reduce' });
      await installIOSAccountFixture(loggedOut, AVATARS[0].id, { signedIn: false });
      const form = await loggedOut.newPage();
      for (const route of ['login', 'signup', 'forgot-password']) {
        await form.goto(`${origin}/account/${route}`, { waitUntil: 'networkidle' });
        await capture(form, `${route}-${viewport.width}`, `Parent ${route}`);
      }
      await loggedOut.close();
      const outcomes = await browser.newContext({ viewport, reducedMotion: 'reduce' });
      await installIOSAccountFixture(outcomes, AVATARS[0].id);
      const game = await outcomes.newPage();
      game.setDefaultTimeout(60000);
      await game.goto(`${origin}/game/1/1`, { waitUntil: 'domcontentloaded' });
      for (let round = 0; round < 20; round++) {
        if (await game.getByRole('button', { name: 'Close results', exact: true }).count()) break;
        await game.locator('[data-round-id]').waitFor();
        const roundId = await game.locator('[data-round-id]').getAttribute('data-round-id');
        const repair = GRAMMAR_GAUNTLET_QUESTIONS.find(question => question.id === roundId);
        const challenge = grammarChallenges.find(question => question.id === roundId);
        if (repair) await game.getByRole('button', { name: `Select word ${repair.wrongWord}`, exact: true }).click();
        const answer = repair ? repair.replacements[repair.correctReplacementIndex] : challenge?.choices[challenge.answerIndex];
        if (!answer) throw new Error(`Audit cannot resolve grammar round ${roundId}`);
        await game.locator('.manuscript-choices').getByRole('button', { name: answer, exact: true }).click();
        await game.getByRole('button', { name: 'Submit', exact: true }).click();
        await game.waitForTimeout(1500);
      }
      await game.getByRole('button', { name: 'Close results', exact: true }).waitFor();
      await capture(game, `victory-${viewport.width}`, 'Victory result after real grammar completion');
      const tabTargets: string[] = [];
      for (let press = 0; press < 9; press++) {
        await game.keyboard.press('Tab');
        tabTargets.push(await game.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent?.trim().slice(0, 70) || 'none'));
      }
      records.push({ name: `victory-tab-order-${viewport.width}`, tabTargets });
      await outcomes.close();
      const reviewContext = await browser.newContext({ viewport, reducedMotion: 'reduce' });
      await installIOSAccountFixture(reviewContext, AVATARS[0].id);
      const reviewPage = await reviewContext.newPage();
      await reviewPage.goto(`${origin}/game/4/2`, { waitUntil: 'domcontentloaded' });
      await reviewPage.locator('.revision-paper-options button').first().click();
      await reviewPage.getByRole('button', { name: 'Submit', exact: true }).click();
      await reviewPage.getByRole('button', { name: 'Review', exact: true }).click();
      await capture(reviewPage, `review-${viewport.width}`, 'Answer review dialog');
      await reviewContext.close();
    }
  }
} finally {
  await writeFile(`${output}/manifest.json`, JSON.stringify({ capturedAt: new Date().toISOString(), engine: process.env.LEXCORIA_QA_ENGINE || 'chromium', seed: 1307, nativeVerified: false, errors, records }, null, 2));
  await browser.close();
  await new Promise<void>((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()));
}
