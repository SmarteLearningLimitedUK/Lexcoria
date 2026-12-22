import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, webkit, type Page } from 'playwright';
import { build, createServer, preview } from 'vite';
import { installIOSAccountFixture, QA_ACCOUNT_KEY, QA_ACCOUNT_ORIGIN, QA_AUTH_ORIGIN } from './fixtures/ios-account-fixture';

process.env.VITE_SUPABASE_URL = QA_ACCOUNT_ORIGIN;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = QA_ACCOUNT_KEY;
process.env.VITE_IOS_AUTH_ORIGIN = QA_AUTH_ORIGIN;
const output = process.env.LEXCORIA_IOS_QA_OUTPUT || 'qa-artifacts/native-shell/ios-app';
const flowsOnly = process.argv.includes('--flows-only');
await mkdir(output, { recursive: true });
const catalogServer = await createServer({ mode: 'ios', server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, entries: [] } });
const { ISLANDS, AVATARS } = await catalogServer.ssrLoadModule('/src/constants.ts');
const { GRAMMAR_GAUNTLET_QUESTIONS } = await catalogServer.ssrLoadModule('/src/systems/content/english/satsSpec.ts');
await catalogServer.close();
const bundleDirectory = process.env.LEXCORIA_IOS_QA_BUNDLE || 'qa-artifacts/native-shell/ios-browser-build';
if (!process.argv.includes('--reuse-build')) await build({ mode: 'ios', logLevel: 'warn', build: { outDir: bundleDirectory } });
const server = await preview({ mode: 'ios', build: { outDir: bundleDirectory }, preview: { port: 0, host: '127.0.0.1', open: false } });
const origin = server.resolvedUrls!.local[0].replace(/\/$/, '');
const routes: { title: string; key: string; route: string }[] = ISLANDS.flatMap(island => island.levels.map(level => ({ title: level.displayName, key:level.blueprintKey, route: `/game/${island.id}/${level.id}` })));
const engine = process.env.LEXCORIA_IOS_QA_ENGINE === 'webkit' ? 'webkit' : 'chromium';
const browser = await (engine === 'webkit' ? webkit : chromium).launch();
const results: { name: string; passed: boolean }[] = [];

async function openGame(page: Page, route: string) {
  if (page.url().startsWith(origin)) {
    await page.evaluate(route => { history.pushState({}, '', route); window.dispatchEvent(new PopStateEvent('popstate')); }, route);
  } else await page.goto(`${origin}${route}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  const game=routes.find(game => game.route === route)!;
  try { await page.locator(`.game-screen-layout[data-game="${game.key}"]`).waitFor(); }
  catch (error) {
    console.error((await page.locator('body').innerText()).slice(0, 1500));
    await page.screenshot({ path: `${output}/failed-startup.png` });
    throw error;
  }
  const title = routes.find(game => game.route === route)?.title;
  await page.waitForFunction(title => document.querySelector('.legend-hud-title')?.textContent === title, title);
  await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].filter(image=>image.getClientRects().length).every(image=>image.complete));
  await page.waitForTimeout(350);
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

  const saveContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await installIOSAccountFixture(saveContext, 'mochi');
  await saveContext.addInitScript({content:`
    if(!localStorage.getItem('native-shell-save-fixture')) {
      localStorage.setItem('native-shell-save-fixture','seeded');
      localStorage.setItem('legends-outbox:00000000-0000-4000-8000-000000000002:english',JSON.stringify({revision:0,attempt:null,latest:{
        player:{playerName:'Pepper',avatarId:'mochi',level:4,xp:23,coins:345,gems:17,completedLevels:{1:[1]},levelStars:{'1-1':3},stats:{totalStars:3,totalGamesPlayed:9,totalCoinsEarned:245}},
        progression:{player:{avatarId:'mochi',level:4,currentXp:23,totalXpEarned:623},levels:{'1-1':{levelId:'1-1',unlocked:true,completed:true,bestStars:3,bestScore:1900,bestAccuracy:1,bestTimeMs:65000,timesPlayed:2,firstClearXpAwarded:true}},totalStars:3}
      }}));
    }`});
  const savedPage=await saveContext.newPage();
  await openGame(savedPage,'/game/1/1');
  const snapshot=()=>savedPage.evaluate(()=>{
    const player=JSON.parse(localStorage.getItem('maths_quest_player_v2:english:00000000-0000-4000-8000-000000000002')!);
    const progression=JSON.parse(localStorage.getItem('sats-legends-save:english:00000000-0000-4000-8000-000000000002')!).state;
    return {playerName:player.playerName,avatarId:player.avatarId,level:player.level,xp:player.xp,coins:player.coins,gems:player.gems,completed:player.completedLevels,stars:player.levelStars,best:progression.levels['1-1']};
  });
  const before=await snapshot();
  assert.equal(before.playerName,'Pepper','The saved adventurer name takes precedence over the account nickname');
  assert.equal(before.avatarId,'mochi');assert.equal(before.coins,345);assert.equal(before.best.bestStars,3);
  const roundId=await savedPage.locator('.grammar-wall-main').getAttribute('data-round-id');
  await savedPage.setViewportSize({width:844,height:390});
  await savedPage.waitForTimeout(350);
  assert.equal(await savedPage.locator('.grammar-wall-main').getAttribute('data-round-id'),roundId,'Rotation must retain the active round');
  assert.deepEqual(await snapshot(),before,'Rotation preserves the existing save');
  await savedPage.setViewportSize({width:390,height:844});
  await savedPage.waitForTimeout(1600);
  await savedPage.reload();await savedPage.locator('.grammar-wall-main').waitFor();
  assert.deepEqual(await snapshot(),before,'Reload restores completed levels, best scores, avatar and currency without duplicate rewards');
  results.push({name:'copied-existing-save-rotation-and-reload',passed:true});
  console.log('PASS copied existing save, rotation, active-round retention and reload');
  await saveContext.close();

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
  await account.setViewportSize({ width: 320, height: 568 });
  await account.getByRole('button', { name: 'Start', exact: true }).click();
  const nextHero = account.getByRole('button', { name: 'Next hero' });
  await nextHero.click();
  const nextHeroBounds = await nextHero.boundingBox();
  assert.ok(nextHeroBounds && nextHeroBounds.width >= 44 && nextHeroBounds.height >= 44, 'Hero navigation fits the minimum touch target');
  const heroFigure = account.locator('.lexcoria-hero-select-art svg');
  await heroFigure.waitFor({ state: 'visible' });
  await account.waitForFunction(() => getComputedStyle(document.querySelector('.lexcoria-hero-select-art')!).opacity === '1');
  const heroBounds = await heroFigure.boundingBox();
  const nameField = await account.getByRole('textbox', { name: 'Your adventurer name' }).boundingBox();
  assert.ok(heroBounds && nameField && heroBounds.y >= nameField.y + nameField.height, 'The name panel leaves the hero visible');
  await account.screenshot({ path: `${output}/compact-hero-selection.png` });
  await account.getByRole('button', { name: 'Begin adventure', exact: true }).click();
  await account.locator('[data-qa-screen="world_map"]').waitFor();
  assert.equal(await account.locator('.legend-map-dock-button').count(), 4, 'Only the native map dock should render');
  await account.getByRole('button', { name: 'Select GPS Grounds', exact: true }).click();
  await account.getByRole('button', { name: 'Explore Island', exact: true }).click();
  await account.getByRole('button', { name: 'Back to islands', exact: true }).click();
  await account.locator('[data-qa-screen="world_map"]').waitFor();
  await account.getByRole('button', { name: 'Open parent portal' }).click();
  await account.getByRole('heading', { name: 'Who’s playing?' }).waitFor();
  assert.equal(await account.getByRole('button', { name: 'Add learner', exact: true }).count(), 0);
  await account.getByRole('button', { name: 'Parent settings', exact: true }).click();
  await account.getByLabel('Parent password').fill('Isolated-test-password');
  await account.getByRole('button', { name: 'Verify parent password', exact: true }).click();
  await account.getByRole('button', { name: 'Add learner', exact: true }).waitFor();
  await account.getByRole('button', { name: 'Sign out', exact: true }).click();
  await account.getByRole('heading', { name: 'Welcome back' }).waitFor();
  await account.getByRole('link', { name: 'Forgot password?' }).click();
  await account.getByRole('heading', {name:'Reset your password',exact:true}).waitFor();
  await account.getByLabel('Parent email address').fill('parent@example.test');
  await account.getByRole('button', { name: 'Send reset email' }).click();
  try { await account.getByRole('status').filter({ hasText: 'If an account exists' }).waitFor(); } catch(error) {console.log('RECOVERY',await account.locator('body').innerText(),accountRequests.map(r=>r.path));await account.screenshot({path:output+'/recovery-failure.png'});throw error;}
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
  const sentence = (await native.locator('.lexcoria-word-stone').allTextContents()).join(' ');
  const question = GRAMMAR_GAUNTLET_QUESTIONS.find(question => question.sentence === sentence);
  assert.ok(question, 'The native gameplay test must use a real grammar question');
  const wrongToken=question.sentence.split(/\s+/).find(token=>token.replace(/[.,!?;:]/g,'')===question.wrongWord)!;
  await native.getByRole('button', {name:`Select word ${wrongToken}`,exact:true}).click();
  await native.locator('.manuscript-choices').getByRole('button', { name: question.replacements[question.correctReplacementIndex], exact: true }).click();
  await native.getByRole('button', { name: 'Submit', exact: true }).click();
  await native.evaluate(() => (window as any).__iosState({ isActive: false }));
  await native.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await native.waitForTimeout(1600);
  assert.match(await native.locator('.grammar-wall-status').innerText(), /Wall repaired/);
  assert.equal(await native.locator('[data-qa-root="screen"]').getAttribute('inert'), '');
  await native.evaluate(() => (window as any).__iosState({ isActive: true }));
  await native.getByRole('button', { name: 'Submit', exact: true }).waitFor();
  await native.waitForFunction(() => !document.querySelector('.grammar-wall-status')?.textContent?.includes('Wall repaired'));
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
    console.log('SAFE',safeCase.name,bounds);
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
