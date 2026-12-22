import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, webkit, type Page } from 'playwright';
import { createServer, preview } from 'vite';
import { installIOSAccountFixture, QA_ACCOUNT_KEY, QA_ACCOUNT_ORIGIN, QA_AUTH_ORIGIN } from './fixtures/ios-account-fixture';

process.env.VITE_SUPABASE_URL = QA_ACCOUNT_ORIGIN;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = QA_ACCOUNT_KEY;
process.env.VITE_IOS_AUTH_ORIGIN = QA_AUTH_ORIGIN;
const engine = process.env.LEXCORIA_QA_ENGINE === 'webkit' ? 'webkit' : 'chromium';
const output = `qa-artifacts/ios-remediation-checks-${engine}`;
await mkdir(output, { recursive: true });
const catalog = await createServer({ mode: 'ios', server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, entries: [] } });
const { AVATARS } = await catalog.ssrLoadModule('/src/constants.ts');
await catalog.close();
const server = await preview({ mode: 'ios', build: { outDir: process.env.VISUAL_QA_BUNDLE || 'qa-artifacts/ios-browser-build' }, preview: { port: 0, host: '127.0.0.1' } });
const origin = server.resolvedUrls!.local[0].replace(/\/$/, '');
const browser = await (engine === 'webkit' ? webkit : chromium).launch();
const results: string[] = [];
const errors: string[] = [];
const pass = (name: string) => { results.push(name); console.log(`PASS ${engine} ${name}`); };

async function open(page: Page, path: string) {
  if (page.url().startsWith(origin)) await page.waitForFunction(() => !document.querySelector('.legend-save-status'), undefined, { timeout: 10000 });
  await page.goto(`${origin}${path}`, { waitUntil: 'networkidle', timeout: 90000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
}

async function dialogContract(page: Page) {
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  await page.waitForTimeout(150);
  const geometry = await dialog.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    const top = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
    const bottom = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
    return { contained: bounds.top >= top.bottom - 1 && bounds.bottom <= bottom.top + 1, focused: element.contains(document.activeElement), hudInert: Boolean(document.querySelector('[data-testid="shared-bottom-hud"]')?.closest('[inert]')) };
  });
  assert.ok(geometry.contained, 'Dialog stays inside playfield');
  assert.ok(geometry.focused, 'Dialog receives focus');
  assert.ok(geometry.hudInert, 'Visible HUD is inert behind dialog');
  for (let index = 0; index < 12; index++) {
    await page.keyboard.press(index % 3 ? 'Tab' : 'Shift+Tab');
    assert.ok(await dialog.evaluate(element => element.contains(document.activeElement)), 'Tab remains in dialog');
  }
}

async function activity(page: Page, title: string) {
  await open(page, '/wellbeing');
  await page.getByRole('button').filter({ hasText: title }).click();
  await page.locator('.wellbeing-panel').waitFor();
  await page.waitForTimeout(600);
  const bounds = await page.locator('.wellbeing-panel').boundingBox();
  const top = await page.locator('[data-testid="shared-top-hud"]').boundingBox();
  const bottom = await page.locator('[data-testid="shared-bottom-hud"]').boundingBox();
  assert.ok(bounds && top && bottom && bounds.y >= top.y + top.height - 1 && bounds.y + bounds.height <= bottom.y + 1);
}

try {
  const signedOut = await browser.newContext({ viewport: { width: 844, height: 390 }, reducedMotion: 'reduce' });
  await installIOSAccountFixture(signedOut, AVATARS[0].id, { signedIn: false });
  await signedOut.addInitScript({ content: 'window.__name ??= target => target;' });
  const form = await signedOut.newPage();
  form.on('pageerror', error => { errors.push(error.message); console.error('Account startup:', error.message); });
  for (const path of ['login', 'signup', 'forgot-password']) {
    await open(form, `/account/${path}`);
    const scroll = form.locator('.ios-account');
    assert.ok(await scroll.evaluate(element => element.scrollHeight > element.clientHeight));
    await form.mouse.move(700, 220);
    await form.mouse.wheel(0, 2000);
    await form.waitForTimeout(250);
    assert.ok(await scroll.evaluate(element => element.scrollTop > 0), 'Real user wheel scrolls account');
    const submit = await form.locator('button[type="submit"]').boundingBox();
    assert.ok(submit && submit.y >= 0 && submit.y + submit.height <= 390, `${path}: submit reachable without locator auto-scroll`);
    await form.screenshot({ path: `${output}/account-${path}-scrolled.png` });
  }
  await signedOut.close();
  pass('Landscape account forms scroll to submit and recovery');

  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, reducedMotion: 'reduce' });
  await installIOSAccountFixture(context, AVATARS[0].id);
  await context.addInitScript({ content: 'window.__name ??= target => target;' });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: () => Promise.reject(new DOMException('Denied in isolated QA', 'NotAllowedError')) } });
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await open(page, '/game/4/4');
  const labels = await page.locator('.lexcoria-statement-label').evaluateAll(elements => elements.map(element => ({ clip: getComputedStyle(element).clipPath, size: parseFloat(getComputedStyle(element).fontSize), width: element.getBoundingClientRect().width })));
  assert.ok(labels.length && labels.every(label => label.clip === 'none' && label.size >= 16 && label.width > 10));
  pass('Compact statement choices have visible labels');

  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, '/game/4/1');
  const choices = page.locator('.revision-paper-options');
  for (let attempt = 0; attempt < 4 && !await choices.count(); attempt++) await open(page, '/game/4/1');
  assert.equal(await choices.count(), 1, 'Exercise a real paper answer bank rather than skip the check');
  if (await choices.count()) {
    assert.ok(await choices.locator('button').evaluateAll(elements => elements.every(element => parseFloat(getComputedStyle(element).fontSize) >= 17)));
    assert.ok(await choices.locator('button').evaluateAll(elements => {
      const bounds = elements.map(element => element.getBoundingClientRect());
      return bounds.every((first, index) => bounds.slice(index + 1).every(second => Math.min(first.right, second.right) - Math.max(first.left, second.left) < 1 || Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top) < 1));
    }), 'Answer rows must not overlap');
    assert.ok(await choices.evaluate(element => element.scrollHeight <= element.clientHeight + 1), 'No answer-bank scrolling');
    const field = (await page.locator('[data-gameplay-content-viewport]').boundingBox())!;
    const last = (await choices.locator('button').last().boundingBox())!;
    assert.ok(last.y >= field.y && last.y + last.height <= field.y + field.height + 1, 'Last answer visible inside the playfield without scrolling');
    await page.screenshot({ path: `${output}/reading-small-fit.png` });
  }
  await page.setViewportSize({ width: 844, height: 390 });
  pass('Small-phone paper choices retain readable type and fit without scrolling');

  await open(page, '/game/1/1');
  for (const name of ['How to play', 'Open on-screen working board']) {
    await page.getByRole('button', { name, exact: true }).click();
    await dialogContract(page);
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), name);
  }
  pass('Help and Board: playfield-only, inert HUD, focus containment and restoration');

  await open(page, '/game/2/1');
  await page.getByRole('button', { name: 'Open passage', exact: true }).click();
  await dialogContract(page);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  pass('Passage: playfield-only and accessible focus');

  await open(page, '/game/3/1');
  const token = page.locator('[data-construction-token]').first();
  const tokenBounds = (await token.boundingBox())!;
  await page.mouse.move(tokenBounds.x + 20, tokenBounds.y + 20);
  await page.mouse.down();
  await page.mouse.move(tokenBounds.x + 60, tokenBounds.y + 30);
  await page.locator('.lexcoria-drag-rune').waitFor({ timeout: 5000 });
  assert.equal(await page.locator('.lexcoria-drag-rune').count(), 1);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.mouse.up();
  assert.equal(await page.locator('.lexcoria-drag-rune').count(), 0);
  assert.equal(await page.locator('[data-construction-token][aria-pressed="true"]').count(), 0);
  await token.click();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => document.querySelectorAll('[data-construction-token][aria-pressed="true"]').length === 1);
  assert.equal(await page.locator('[data-construction-token][aria-pressed="true"]').count(), 1);
  pass('Rotation cancels active drag without committing; selected answer survives');

  await activity(page, 'Worry Balloon');
  for (const word of ['worried', 'calm']) await page.getByRole('button', { name: word, exact: true }).click();
  await page.getByRole('button', { name: 'Turn on microphone', exact: true }).click();
  await page.getByRole('status').filter({ hasText: /blocked/i }).waitFor();
  assert.ok(await page.getByRole('button', { name: 'Release balloon', exact: true }).isEnabled());
  await page.getByRole('button', { name: 'Release balloon', exact: true }).click();
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(1600);
  assert.equal(await page.getByRole('dialog').count(), 0, 'Completion must pause in background');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.getByRole('dialog', { name: 'Calm activity complete' }).waitFor();
  await dialogContract(page);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(100);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await dialogContract(page);
  await page.screenshot({ path: `${output}/worry-manual-complete.png` });
  pass('Denied microphone still permits manual completion; background pauses reward');

  await activity(page, 'Star Path');
  for (let index = 1; index <= 5; index++) { await page.getByRole('button', { name: `Star ${index} of 5`, exact: true }).focus(); await page.keyboard.press('Enter'); }
  await page.getByRole('dialog', { name: 'Calm activity complete' }).waitFor();
  await dialogContract(page);
  pass('All five star targets are keyboard accessible');

  await activity(page, 'Leaf Drift');
  for (let index = 1; index <= 3; index++) { await page.getByRole('button', { name: `Guide leaf ${index} into the glow` }).focus(); await page.keyboard.press('Enter'); }
  await page.getByRole('dialog', { name: 'Calm activity complete' }).waitFor();
  pass('All leaves have names and keyboard completion');

  await activity(page, 'Peaceful Pond');
  for (let index = 1; index <= 4; index++) { await page.getByRole('button', { name: `Lily pad ${index}` }).press('Enter'); await page.getByRole('button', { name: `Ring ${index}` }).press('Enter'); }
  await page.getByRole('dialog', { name: 'Calm activity complete' }).waitFor();
  pass('All pond pads have keyboard placement');

  await activity(page, 'Sleepy Room');
  for (const item of ['Toy bear', 'Book', 'Slipper', 'Cup', 'Blocks', 'Tablet']) await page.getByRole('button', { name: `Put away ${item}`, exact: true }).click();
  await page.getByRole('button', { name: 'Tuck in the baby monster' }).click();
  await page.getByRole('dialog', { name: 'Calm activity complete' }).waitFor();
  pass('Sleepy Room clears clutter and completes without a hidden target');

  await activity(page, 'Star Path');
  for (let index = 1; index <= 5; index++) await page.getByRole('button', { name: `Star ${index} of 5`, exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.waitForTimeout(2500);
  assert.equal(await page.getByRole('dialog').count(), 0);
  pass('Exit cancels delayed calm completion');

  await activity(page, 'Worry Balloon');
  await page.evaluate(() => {
    const state = window as typeof window & { qaMicStops: number; qaResolveMic: () => void };
    state.qaMicStops = 0;
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: () => new Promise(resolve => {
      state.qaResolveMic = () => resolve({ getTracks: () => [{ stop: () => { state.qaMicStops++; } }] });
    }) } });
  });
  for (const word of ['worried', 'calm']) await page.getByRole('button', { name: word, exact: true }).click();
  await page.getByRole('button', { name: 'Turn on microphone', exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.evaluate(() => (window as typeof window & { qaResolveMic: () => void }).qaResolveMic());
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(() => (window as typeof window & { qaMicStops: number }).qaMicStops), 1);
  assert.equal(await page.getByRole('dialog').count(), 0);
  pass('Late microphone response after exit stops every returned track');

  await open(page, '/settings');
  const sound = page.getByRole('button', { name: /^Sound:/ });
  const before = await sound.getAttribute('aria-pressed');
  await sound.click();
  assert.notEqual(await sound.getAttribute('aria-pressed'), before);
  await page.waitForFunction(() => !document.querySelector('.legend-save-status'), undefined, { timeout: 10000 });
  await page.reload({ waitUntil: 'networkidle' });
  assert.notEqual(await page.getByRole('button', { name: /^Sound:/ }).getAttribute('aria-pressed'), before);
  await page.getByRole('link', { name: 'Parent account', exact: true }).click();
  await page.getByRole('link', { name: 'Back to adventure', exact: true }).click();
  await page.waitForURL('**/map');
  pass('Settings persist existing audio preference and parent return works');
  await page.clock.install();
  await activity(page, 'Bubble Breath');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  for (let phase = 0; phase < 12; phase++) {
    const previous = Number(await page.locator('.wellbeing-heading progress').getAttribute('value'));
    await page.clock.runFor(phase % 3 === 1 ? 1401 : 2801);
    if (phase < 11) await page.waitForFunction(previous => Number(document.querySelector('progress')?.getAttribute('value')) > previous, previous);
    else await page.locator('.wellbeing-scene').getByText('Well done', { exact: true }).waitFor();
  }
  await page.clock.runFor(1801);
  await page.getByRole('dialog', { name: 'Calm activity complete' }).waitFor();
  await page.clock.runFor(1300);
  await page.waitForFunction(() => !document.querySelector('.legend-save-status'), undefined, { timeout: 10000 });
  assert.equal(await page.getByRole('dialog', { name: 'Calm activity complete' }).count(), 1);
  pass('Breathing completes all original cycles and one delayed reward');
  assert.deepEqual(errors, []);
  await context.close();
} finally {
  await browser.close();
  await new Promise<void>((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()));
  await writeFile(`${output}/results.json`, JSON.stringify({ engine, results, errors }, null, 2));
}
