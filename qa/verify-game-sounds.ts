import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { installIOSAccountFixture } from './fixtures/ios-account-fixture';
import { VOICE_ADVENTURES } from '../src/systems/content/english/adventurePuzzles';

type SoundTrace = { supported: boolean; starts: { file: string; loop: boolean; duration: number; peak: number }[]; active: number; maximum: number; decoded: number };
declare global { interface Window { sfxTrace: SoundTrace } }
const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const engine = process.env.ENGLISH_QA_BROWSER === 'webkit' ? 'webkit' : 'chromium';
const browser = await (engine === 'webkit' ? webkit : chromium).launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  if (process.env.ENGLISH_QA_NATIVE_ACCOUNT === 'true') {
    await page.context().route(url => url.origin !== new URL(origin).origin, route => route.abort());
    await installIOSAccountFixture(page.context(), 'barratt', { origin: process.env.LEXCORIA_IOS_QA_ACCOUNT_ORIGIN });
  }
  await page.addInitScript({ content: `(() => {
    window.__name = value => value;
    const trace = window.sfxTrace = { supported: true, starts: [], active: 0, maximum: 0, decoded: 0 };
    const inputs = new WeakMap(), outputs = new WeakMap();
    const nativeFetch = window.fetch;
    window.fetch = async (...args) => {
      const response = await nativeFetch(...args);
      const read = response.arrayBuffer.bind(response);
      response.arrayBuffer = async () => { const data = await read(); inputs.set(data, response.url); return data; };
      return response;
    };
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) { trace.supported = false; return; }
    const decode = Context.prototype.decodeAudioData;
    Context.prototype.decodeAudioData = function(data) {
      const url = inputs.get(data);
      return decode.call(this, data).then(buffer => { outputs.set(buffer, url); trace.decoded++; return buffer; });
    };
    const create = Context.prototype.createBufferSource;
    Context.prototype.createBufferSource = function() {
      const source = create.call(this), start = source.start.bind(source), stop = source.stop.bind(source);
      let running = false;
      const finish = () => { if (running) { running = false; trace.active--; } };
      source.addEventListener('ended', finish);
      source.stop = (...args) => { finish(); return stop(...args); };
      source.start = (when, offset, duration) => {
        const samples = source.buffer.getChannelData(0);
        let peak = 0;
        for (let index = 0; index < Math.min(samples.length, source.buffer.sampleRate * duration); index++) peak = Math.max(peak, Math.abs(samples[index]));
        trace.starts.push({ file: outputs.get(source.buffer) || '', loop: source.loop, duration, peak });
        running = true; trace.active++; trace.maximum = Math.max(trace.maximum, trace.active);
        return start(when, offset, duration);
      };
      return source;
    };
  })();` });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const open = async (route: string) => {
    await page.goto(origin + route, { waitUntil: 'commit' });
    await page.bringToFront();
    await page.locator('.game-screen-layout').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
  };
  const trace = () => page.evaluate(() => window.sfxTrace);
  const heard = async (file: string) => page.waitForFunction(name => window.sfxTrace.starts.some(sound => sound.file.includes(name)), file);
  await open('/game/3/5');
  if (!(await trace()).supported) {
    await page.locator('[data-token-id="0"]').click();
    assert.equal(await page.locator('[data-token-id="0"]').getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: 'Mute audio', exact: true }).click();
    await page.getByRole('button', { name: 'Unmute audio', exact: true }).click();
    assert.deepEqual(errors, []);
    console.log(`PASS ${engine} unsupported-Web-Audio graceful behaviour: gameplay and mute controls work without errors. Real playback NOT tested: this browser build has no AudioContext.`);
  } else {
  assert.equal((await trace()).starts.length, 0, 'No autoplay');
  await page.locator('[data-token-id="0"]').click();
  await heard('tap');
  await page.waitForFunction(() => window.sfxTrace.decoded === 8);
  await page.getByRole('button', { name: 'Mute audio', exact: true }).click();
  await page.waitForFunction(() => window.sfxTrace.active === 0);
  const mutedCount = (await trace()).starts.length;
  await page.locator('[data-token-id="1"]').click();
  await page.waitForTimeout(200);
  assert.equal((await trace()).starts.length, mutedCount, 'Muted actions stay silent');
  await page.getByRole('button', { name: 'Unmute audio', exact: true }).click();
  await page.getByRole('button', { name: 'Reset puzzle', exact: true }).click();
  for (let round = 0; round < VOICE_ADVENTURES.length; round++) {
    const identity = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
    const puzzle = VOICE_ADVENTURES.find(question => question.id === identity)!;
    for (const token of puzzle.answer) await page.locator(`[data-token-id="${token}"]`).click();
    await page.getByRole('button', { name: 'Check action', exact: true }).click();
    await page.getByRole('button', { name: puzzle.actorCheck![0], exact: true }).click();
    await page.getByRole('button', { name: 'Unlock vault', exact: true }).click();
    await heard('correct');
    if (round < VOICE_ADVENTURES.length - 1) await page.waitForFunction(previous => document.querySelector('[data-puzzle-id]')?.getAttribute('data-puzzle-id') !== previous, identity);
  }
  await heard('complete');
  assert.equal((await trace()).maximum, 1, 'Rapid actions do not stack clips');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('sats-mastery:mute-change', { detail: { muted: true } })));
  await page.waitForFunction(() => window.sfxTrace.active === 0);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('sats-mastery:mute-change', { detail: { muted: false } })));
  await open('/game/3/5');
  for (let mistake = 0; mistake < 3; mistake++) {
    const identity = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
    const puzzle = VOICE_ADVENTURES.find(question => question.id === identity)!;
    for (const token of [2, 1, 0]) await page.locator(`[data-token-id="${token}"]`).click();
    await page.getByRole('button', { name: 'Check action', exact: true }).click();
    await page.getByRole('button', { name: puzzle.actorCheck![0], exact: true }).click();
    await page.getByRole('button', { name: 'Unlock vault', exact: true }).click();
    await heard('incorrect');
    if (mistake < 2) await page.waitForFunction(previous => document.querySelector('[data-puzzle-id]')?.getAttribute('data-puzzle-id') !== previous, identity);
  }
  await heard('levelfail');
  for (const sound of (await trace()).starts) {
    assert.equal(sound.loop, false);
    assert.ok(sound.duration > 0 && sound.duration <= 3.5);
    assert.ok(sound.peak > .001, `Silent/truncated clip: ${sound.file}`);
  }
  await open('/game/3/2');
  const token = page.locator('.word-class-word-bank [data-token-id]').first();
  const source = await token.boundingBox(); const target = await page.locator('[data-sort-target="0"]').boundingBox();
  assert.ok(source && target);
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2); await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 }); await page.mouse.up();
  await heard('place');
  await open('/game/5/2');
  await page.getByRole('button', { name: 'Open passage', exact: true }).click();
  await heard('page');
  await page.getByRole('button', { name: 'Next page', exact: true }).click();
  await heard('page');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForFunction(() => window.sfxTrace.active === 0);
  assert.deepEqual(errors, []);
  console.log(`PASS ${engine}: eight real assets decode, no autoplay, tap/correct/incorrect/win/fail/drop/book effects, mute interrupts playback, silent muted actions, no stacking/loops and hidden-tab cleanup`);
  }
} finally { await browser.close(); }
