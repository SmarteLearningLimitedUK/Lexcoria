import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, webkit, type Page } from 'playwright';
import { build, createServer, preview } from 'vite';
import { installIOSAccountFixture, QA_ACCOUNT_KEY, QA_ACCOUNT_ORIGIN, QA_AUTH_ORIGIN } from './fixtures/ios-account-fixture';

process.env.VITE_SUPABASE_URL = QA_ACCOUNT_ORIGIN;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = QA_ACCOUNT_KEY;
process.env.VITE_IOS_AUTH_ORIGIN = QA_AUTH_ORIGIN;
const output = 'qa-artifacts/ios-app';
const flowsOnly = process.argv.includes('--flows-only');
await mkdir(output, { recursive: true });
const catalogServer = await createServer({ mode: 'ios', server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, entries: [] } });
const { ISLANDS, AVATARS } = await catalogServer.ssrLoadModule('/src/constants.ts');
const { GRAMMAR_GAUNTLET_QUESTIONS } = await catalogServer.ssrLoadModule('/src/systems/content/english/satsSpec.ts');
await catalogServer.close();
const bundleDirectory = 'qa-artifacts/ios-browser-build';
if (!process.argv.includes('--reuse-build')) await build({ mode: 'ios', logLevel: 'warn', build: { outDir: bundleDirectory } });
const server = await preview({ mode: 'ios', build: { outDir: bundleDirectory }, preview: { port: 0, host: '127.0.0.1', open: false } });
const origin = server.resolvedUrls!.local[0].replace(/\/$/, '');
const routes: { title: string; route: string }[] = ISLANDS.flatMap(island => island.levels.map(level => ({ title: level.displayName, route: `/game/${island.id}/${level.id}` })));
const engine = process.env.LEXCORIA_IOS_QA_ENGINE === 'webkit' ? 'webkit' : 'chromium';
const browser = await (engine === 'webkit' ? webkit : chromium).launch();
const results: { name: string; passed: boolean }[] = [];

async function openGame(page: Page, route: string) {
  if (page.url().startsWith(origin)) {
    await page.evaluate(route => { history.pushState({}, '', route); window.dispatchEvent(new PopStateEvent('popstate')); }, route);
  } else await page.goto(`${origin}${route}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  try { await page.locator('.game-screen-layout').waitFor(); }
  catch (error) {
    console.error((await page.locator('body').innerText()).slice(0, 1500));
    await page.screenshot({ path: `${output}/failed-startup.png` });
    throw error;
  }
  const title = routes.find(game => game.route === route)?.title;
  await page.waitForFunction(title => document.querySelector('.legend-hud-title')?.textContent === title, title);
  await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].filter(image => image.getClientRects().length).every(image => image.complete));
}

try {
  for (const viewport of flowsOnly ? [] : [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 768, height: 1024 }]) {
    const context = await browser.newContext({ viewport, hasTouch: true, reducedMotion: 'reduce' });
    await installIOSAccountFixture(context, AVATARS[0].id);
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    page.setDefaultNavigationTimeout(90000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const game of routes) {
      await openGame(page, game.route);
      assert.equal(await page.locator('html').getAttribute('data-app-target'), 'ios');
      const geometry = await page.evaluate(() => {
        const top = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
        const bottom = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
        const playfield = document.querySelector('[data-gameplay-content-viewport="true"]')!.getBoundingClientRect();
        return { top: top.toJSON(), bottom: bottom.toJSON(), playfield: playfield.toJSON(), pageOverflow: document.documentElement.scrollWidth > innerWidth + 1 || document.documentElement.scrollHeight > innerHeight + 1 };
      });
      assert.equal(geometry.pageOverflow, false, `${game.title}: page must not scroll`);
      assert.ok(geometry.top.y >= -1 && geometry.top.bottom < viewport.height, `${game.title}: top HUD must fit`);
      assert.ok(geometry.bottom.y > geometry.top.bottom && geometry.bottom.bottom <= viewport.height + 1, `${game.title}: bottom HUD must fit`);
      assert.ok(geometry.playfield.top >= geometry.top.bottom - 1 && geometry.playfield.bottom <= geometry.bottom.top + 1, `${game.title}: playfield must stay between HUDs`);
      assert.equal(await page.locator('.english-site-return').count(), 0);
      assert.deepEqual(errors, []);
      const name = `${game.route.replaceAll('/', '-')}-${viewport.width}`;
      await page.screenshot({ path: `${output}/${name}.png` });
      results.push({ name, passed: true });
      console.log(`PASS ${viewport.width}x${viewport.height} ${game.title}`);
    }
    await context.close();
  }

  const accountContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const accountRequests = await installIOSAccountFixture(accountContext, AVATARS[0].id, { signedIn: false });
  const account = await accountContext.newPage();
  await account.goto(`${origin}/`);
  await account.getByRole('heading', { name: 'Welcome back', exact: true }).waitFor();
  assert.equal(new URL(account.url()).pathname, '/account', 'A cold iOS launch opens the parent account');
  await account.evaluate(() => document.fonts.ready);
  await account.screenshot({ path: `${output}/parent-first-login.png` });
  await account.setViewportSize({ width: 320, height: 568 });
  assert.ok(await account.locator('.ios-account').evaluate(element => element.scrollWidth <= element.clientWidth + 1), 'Small-phone account has no horizontal overflow');
  assert.ok(await account.locator('.ios-account input').evaluateAll(elements => elements.every(element => element.getBoundingClientRect().height >= 48)), 'Account fields remain touch friendly');
  await account.screenshot({ path: `${output}/parent-first-login-small-phone.png` });
  await account.setViewportSize({ width: 390, height: 844 });
  await account.getByLabel('Parent email address').fill('parent@example.test');
  await account.getByLabel('Password', { exact: true }).fill('Isolated-test-password');
  await account.getByRole('button', { name: 'Sign in', exact: true }).click();
  await account.getByRole('heading', { name: 'Who’s playing?' }).waitFor();
  await account.screenshot({ path: `${output}/parent-learner-selection.png` });
  await account.getByRole('button', { name: /Rowan/ }).click();
  await account.locator('[data-qa-screen="splash"]').waitFor();
  assert.ok(accountRequests.some(request => request.path === '/auth/v1/token'));
  await account.waitForFunction(() => !Object.keys(localStorage).some(key => key.startsWith('legends-outbox:') && key.endsWith(':english')));
  await account.goto(`${origin}/map`);
  await account.locator('[data-qa-screen="world_map"]').waitFor();
  await account.getByRole('button', { name: 'Open parent portal' }).click();
  await account.getByRole('heading', { name: 'Who’s playing?' }).waitFor();
  assert.equal(await account.getByRole('button', { name: 'Request account deletion', exact: true }).count(), 0);
  assert.equal(await account.getByText('parent@example.test', { exact: true }).count(), 0);
  await account.getByRole('button', { name: 'Parent settings', exact: true }).click();
  await account.getByLabel('Parent password').fill('Incorrect-test-password');
  await account.getByRole('button', { name: 'Verify parent password', exact: true }).click();
  await account.getByRole('alert').filter({ hasText: 'Unable to verify the parent password' }).waitFor();
  assert.equal(await account.getByRole('button', { name: 'Request account deletion', exact: true }).count(), 0);
  await account.getByLabel('Parent password').fill('Isolated-test-password');
  await account.getByRole('button', { name: 'Verify parent password', exact: true }).click();
  await account.getByRole('button', { name: 'Request account deletion', exact: true }).click();
  await account.getByRole('button', { name: 'Keep my account', exact: true }).click();
  assert.ok(!accountRequests.some(request => request.path === '/rest/v1/rpc/request_account_deletion'));
  await account.getByRole('button', { name: 'Sign out', exact: true }).click();
  await account.getByRole('heading', { name: 'Welcome back' }).waitFor();
  await account.getByRole('link', { name: 'Forgot password?' }).click();
  // Both panels have an email input. Wait for the reset form before filling it.
  await account.getByRole('heading', { name: 'Reset your password', exact: true }).waitFor();
  await account.getByLabel('Parent email address').fill('parent@example.test');
  await account.getByRole('button', { name: 'Send reset email' }).click();
  await account.getByRole('status').filter({ hasText: 'If an account exists' }).waitFor();
  assert.ok(accountRequests.some(request => request.path === '/auth/v1/recover'));
  results.push({ name: 'native-parent-login-select-signout-recovery', passed: true });
  console.log('PASS parent sign-in, learner selection, sign-out and recovery');
  await accountContext.close();

  const deniedContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await installIOSAccountFixture(deniedContext, AVATARS[0].id, { access: false });
  const denied = await deniedContext.newPage();
  await denied.goto(`${origin}/game/1/1`);
  await denied.getByRole('link', { name: 'Check English access' }).waitFor();
  assert.equal(await denied.locator('.game-screen-layout').count(), 0);
  results.push({ name: 'english-entitlement-required', passed: true });
  console.log('PASS English entitlement required');
  await deniedContext.close();

  const nativeContext = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await installIOSAccountFixture(nativeContext, AVATARS[0].id, { native: true });
  const native = await nativeContext.newPage();
  const nativeErrors: string[] = [];
  native.on('console', message => { if (message.type() === 'error') nativeErrors.push(message.text()); });
  native.on('pageerror', error => nativeErrors.push(error.message));
  await openGame(native, '/game/1/1');
  try { await native.waitForFunction(() => typeof (window as any).__iosState === 'function', undefined, { timeout: 5000 }); }
  catch (error) {
    console.error(nativeErrors, await native.evaluate(() => ({ platform: (window as any).Capacitor?.getPlatform?.(), headers: (window as any).Capacitor?.PluginHeaders, callback: typeof (window as any).Capacitor?.nativeCallback })));
    throw error;
  }
  const wall = native.locator('.grammar-wall-main');
  const round = await wall.getAttribute('data-round-id');
  const question = GRAMMAR_GAUNTLET_QUESTIONS.find(item => item.id === round);
  assert.ok(question, 'The native gameplay test must use a real grammar question');
  assert.equal((await wall.locator('[data-word-index]').allTextContents()).join(' '), question.sentence);
  const wrong = question.sentence.split(/\s+/).find(token => token.replace(/[.,!?;:]/g, '') === question.wrongWord);
  assert.ok(wrong, 'The broken word must be present on a brick');
  await native.getByRole('button', { name: `Select word ${wrong}`, exact: true }).click();
  await wall.locator('.grammar-wall-choices').getByRole('button', { name: question.replacements[question.correctReplacementIndex], exact: true }).click();
  await native.getByRole('button', { name: 'Submit', exact: true }).click();
  await native.locator('.grammar-wall-main[data-result="success"]').waitFor();
  await native.evaluate(() => (window as any).__iosState({ isActive: false }));
  await native.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await native.waitForTimeout(1600);
  assert.equal(await wall.getAttribute('data-round-id'), round);
  assert.match(await wall.locator('.grammar-wall-status').innerText(), /Wall repaired/);
  assert.equal(await native.locator('[data-qa-root="screen"]').getAttribute('inert'), '');
  await native.evaluate(() => (window as any).__iosState({ isActive: true }));
  await native.getByRole('button', { name: 'Submit', exact: true }).waitFor();
  await native.waitForFunction(last => {
    const next = document.querySelector('.grammar-wall-main')?.getAttribute('data-round-id');
    return next && next !== last;
  }, round);
  assert.equal(await wall.getAttribute('data-result'), null);
  assert.equal(await native.locator('[data-qa-root="screen"]').getAttribute('inert'), null);
  results.push({ name: 'native-background-resume-preserves-delays', passed: true });
  assert.deepEqual(nativeErrors, []);
  console.log('PASS native background/resume preserves the actual grammar round');
  await nativeContext.close();

  if (engine === 'chromium') {
    for (const safeCase of [
      { name: 'landscape', width: 844, height: 390, insets: { left: 47, right: 47, top: 0, bottom: 21 } },
      { name: 'portrait', width: 390, height: 844, insets: { left: 0, right: 0, top: 59, bottom: 34 } },
    ]) {
    const safeContext = await browser.newContext({ viewport: { width: safeCase.width, height: safeCase.height }, reducedMotion: 'reduce' });
    await installIOSAccountFixture(safeContext, AVATARS[0].id);
    const safe = await safeContext.newPage();
    const session = await safeContext.newCDPSession(safe);
    await session.send('Emulation.setSafeAreaInsetsOverride', { insets: safeCase.insets });
    await openGame(safe, '/game/1/1');
    const bounds = await safe.locator('[data-gameplay-content-viewport]').boundingBox();
    assert.ok(bounds && bounds.x >= safeCase.insets.left - 1 && bounds.x <= safeCase.insets.left + 16 && bounds.x + bounds.width <= safeCase.width - safeCase.insets.right + 1);
    assert.ok(bounds && bounds.width >= safeCase.width - safeCase.insets.left - safeCase.insets.right - 32, 'Safe area must be subtracted once, not twice');
    const top = await safe.locator('[data-testid="shared-top-hud"]').boundingBox();
    const bottom = await safe.locator('[data-testid="shared-bottom-hud"] .legend-dock-surface').boundingBox();
    assert.ok(top && top.y >= safeCase.insets.top - 1);
    assert.ok(bottom && bottom.y + bottom.height <= safeCase.height - safeCase.insets.bottom + 1);
    await safe.screenshot({ path: `${output}/${safeCase.name}-safe-areas.png` });
    results.push({ name: `${safeCase.name}-camera-home-indicator-insets`, passed: true });
    await safeContext.close();
    }
  }
} finally {
  await browser.close();
  await new Promise<void>((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()));
  await writeFile(`${output}/${flowsOnly ? 'verification-flows' : 'verification'}.json`, JSON.stringify({ engine, results }, null, 2));
}
console.log(`PASS ${results.length} Lexcoria iOS browser checks; native device testing is separate.`);
