import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
import { createServer } from 'vite';
import { installIOSAccountFixture } from './fixtures/ios-account-fixture';
import { GAME_ORIENTATIONS } from '../src/design/gameOrientation';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:3017';
const engine = process.env.LEXCORIA_QA_ENGINE === 'webkit' ? 'webkit' : 'chromium';
const output = `qa-artifacts/visual-rebuild/interaction-${engine}`;
await mkdir(output, { recursive: true });
const catalog = await createServer({ server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, entries: [] } });
const { ISLANDS, AVATARS } = await catalog.ssrLoadModule('/src/constants.ts');
await catalog.close();
assert.equal(Object.keys(GAME_ORIENTATIONS).length, 23);
const browser = await (engine === 'webkit' ? webkit : chromium).launch();
const checks: string[] = [];
const errors: string[] = [];
const gameplayText = async (page: import('playwright').Page) => page.locator('.game-screen-layout').evaluate(element => {
  const gameplay = element.cloneNode(true) as HTMLElement;
  gameplay.querySelectorAll('.lexcoria-encounter-scene').forEach(scene => scene.remove());
  return JSON.stringify({ text: gameplay.textContent, pressed: [...gameplay.querySelectorAll('button[aria-pressed]')].map(button => ({ label: button.getAttribute('aria-label') ?? button.textContent, pressed: button.getAttribute('aria-pressed') })) });
});
try {
  for (const island of ISLANDS) for (const level of island.levels) {
    assert.ok(GAME_ORIENTATIONS[level.blueprintKey]);
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await installIOSAccountFixture(context, AVATARS[0].id);
    await context.addInitScript({ content: 'window.__name ??= target => target; window.__orientationRequests=[]; window.webkit={messageHandlers:{gameOrientation:{postMessage:payload=>window.__orientationRequests.push(payload)}}};' });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${origin}/game/${island.id}/${level.id}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.locator('.game-screen-layout').waitFor();
    const input = page.locator('.mission-writing-input, textarea, input[aria-label="Your spelling"]').first();
    if (await input.isVisible()) await input.fill('Visual rotation check');
    else {
      const choice = page.locator('.revision-paper-options button, .manuscript-sentence button, .adventure-token, .lexcoria-connection-choice, .lexcoria-draggable-choice, .clause-stone').first();
      if (await choice.isVisible() && await choice.isEnabled()) await choice.click();
    }
    const state = await gameplayText(page);
    const value = await input.isVisible() ? await input.inputValue() : null;
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(300);
    assert.equal(await gameplayText(page), state, `${level.displayName}: rotation changed game state`);
    if (value !== null) assert.equal(await input.inputValue(), value);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    assert.equal(await gameplayText(page), state);
    const preference = await page.evaluate(() => document.documentElement.dataset.preferredOrientation);
    assert.equal(preference, GAME_ORIENTATIONS[level.blueprintKey].preferred);
    const requests = await page.evaluate('window.__orientationRequests') as { orientation: string }[];
    assert.ok(requests.some((request: { orientation: string }) => request.orientation === preference));
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('lexcoria:orientation-result', { detail: { status: 'denied' } })));
    assert.equal(await page.evaluate(() => document.documentElement.dataset.orientationRequest), 'denied');
    assert.equal(await gameplayText(page), state);
    checks.push(`${level.displayName}: orientation preference, 2 browser resizes, state retained, native-denial fallback`);
    await context.close();
  }
  const scene = await readFile('native/ios/App/App/SceneDelegate.swift', 'utf8');
  assert.match(scene, /requestGeometryUpdate\(\.iOS\(interfaceOrientations:/);
  assert.match(scene, /UIDevice\.current\.userInterfaceIdiom != \.pad/);
  assert.match(scene, /private weak var controller/);
  assert.ok(!scene.includes('setValue('));
  assert.match(scene, /\["portrait", "landscape", "adaptive"\]\.contains/);
  checks.push('Native source: supported UIKit request, adaptive iPad, weak handler reference, bounded input; NOT compiled or device-verified');
  assert.deepEqual(errors, []);
  console.log(`PASS ${checks.length} visual/orientation checks in ${engine}`);
} finally {
  await writeFile(`${output}/results.json`, JSON.stringify({ engine, nativeVerified: false, checks, errors }, null, 2));
  await browser.close();
}
