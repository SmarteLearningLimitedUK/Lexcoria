import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, type Page } from 'playwright';
import { TENSE_TIMELINE_ROUNDS } from '../src/systems/content/english/tenseTimeline';
import { installIOSAccountFixture } from './fixtures/ios-account-fixture';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const browser = await chromium.launch();
const folder = process.env.ENGLISH_QA_TENSE_CAPTURES;
const viewports = [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 667, height: 375 }, { width: 844, height: 390 }, { width: 1440, height: 900 }];
const fit = async (page: Page) => {
  const issues = await page.evaluate(() => {
    const top = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
    const bottom = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
    return [...document.querySelectorAll<HTMLElement>('.tense-raid-layout :is(button, .tense-raid-status, .tense-raid-sentence, .tense-raid-relay)')].flatMap(item => {
      const bounds = item.getBoundingClientRect();
      return bounds.top < top.bottom - 1 || bounds.bottom > bottom.top + 1 || bounds.left < 0 || bounds.right > innerWidth + 1
        || item.scrollWidth > item.clientWidth + 2 || item.scrollHeight > item.clientHeight + 2
        || (item.tagName === 'BUTTON' && (bounds.height < 47.5 || bounds.width < 47.5)) ? [item.innerText || item.className] : [];
    });
  });
  assert.deepEqual(issues, [], JSON.stringify(page.viewportSize()));
};

try {
  if (folder) await mkdir(folder, { recursive: true });
  for (const viewport of viewports) {
    const touch = viewport.width === 390;
    const page = await browser.newPage({ viewport, hasTouch: touch, reducedMotion: viewport.width === 320 ? 'reduce' : 'no-preference' });
    if (process.env.ENGLISH_QA_NATIVE_ACCOUNT === 'true') await installIOSAccountFixture(page.context(), 'mochi');
    await page.addInitScript('window.__name = value => value');
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${origin}/game/1/2`, { waitUntil: 'domcontentloaded' });
    const board = page.locator('.tense-raid');
    await board.waitFor();
    await page.evaluate(() => document.fonts.ready);
    // The clock and guide share a single hardware surface. Reduced motion
    // deliberately uses the corresponding offline Blender pose.
    const stage = board.locator('.tense-raid-field [data-folio="tense_trials"]');
    await stage.waitFor();
    if (viewport.width === 320) {
      await stage.locator('.folio-relief').evaluate((img: HTMLImageElement) => img.decode());
    } else {
      await stage.locator('canvas').waitFor({timeout: 18000});
      await page.waitForFunction(() => document.querySelector('[data-folio="tense_trials"]')?.getAttribute('data-realm-ready') === 'true');
    }
    await fit(page);
    const capture = async (state: string, delay = 850) => {
      if (!folder) return;
      await page.waitForTimeout(delay);
      await page.screenshot({ path: `${folder}/${viewport.width}-${state}.png` });
    };
    const pulse = page.getByRole('button', { name: 'Send pulse', exact: true });
    assert.ok(await pulse.isDisabled());
    await capture('opening');
    const seen = new Set<string>();
    for (let index = 0; index < 6; index++) {
      const id = await board.getAttribute('data-timeline-id');
      const round = TENSE_TIMELINE_ROUNDS.find(item => item.id === id);
      assert.ok(round && !seen.has(round.id));
      seen.add(round.id);
      const socket = page.getByRole('button', { name: new RegExp(`^${round.point} socket`, 'i') });
      const verb = page.getByRole('button', { name: round.forms[0], exact: true });
      if (index === 0) {
        const mismatch = viewport.width >= 667;
        const wrong = page.getByRole('button', { name: round.forms[mismatch ? 0 : 1], exact: true });
        const wrongSocket = mismatch ? page.getByRole('group', { name: 'Time sockets' }).getByRole('button').filter({ hasNotText: round.point }).first() : socket;
        await wrong.focus();
        await page.keyboard.press('Enter');
        await wrongSocket.focus();
        await page.keyboard.press('Enter');
        assert.equal(await board.locator('[data-routed="true"]').count(), 1);
        await pulse.click();
        assert.equal(await board.getAttribute('data-phase'), 'shorted');
        assert.equal(await board.locator('[data-lit="true"]').count(), 0);
        assert.equal(await page.locator('.legend-hud-lives').getAttribute('aria-label'), '2 of 3 lives remaining');
        await fit(page);
        assert.equal(await board.locator('.tense-raid-bolt').evaluate(item => getComputedStyle(item).animationName), viewport.width === 320 ? 'none' : 'tense-counterstrike');
        await capture('counterstrike', 230);
        await page.getByRole('button', { name: 'Rewire', exact: true }).click();
        assert.equal(await board.getAttribute('data-timeline-id'), id);

        const from = (await verb.boundingBox())!;
        const to = (await socket.boundingBox())!;
        const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
        const end = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
        if (touch) {
          const client = await page.context().newCDPSession(page);
          await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
          await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] });
          await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await client.detach();
        } else {
          await page.mouse.move(start.x, start.y);
          await page.mouse.down();
          await page.mouse.move(end.x, end.y, { steps: 12 });
          await page.mouse.up();
        }
        assert.equal(await socket.getAttribute('aria-pressed'), 'true');
        assert.equal(await verb.getAttribute('aria-pressed'), 'true');
        await capture('armed');
      } else {
        if (touch) { await verb.tap(); await socket.tap(); }
        else { await verb.click(); await socket.click(); }
      }
      assert.equal(await board.locator('[data-routed="true"]').count(), 1);
      assert.ok((await page.locator('.tense-raid-sentence').innerText()).includes(round.forms[0]));
      await pulse.click();
      assert.equal(await board.getAttribute('data-phase'), 'powered');
      assert.equal(await board.locator('[data-lit="true"]').count(), index + 1);
      await fit(page);
      if (index === 2) await capture('powered', 330);
      if (index < 5) await page.getByRole('button', { name: 'Next circuit', exact: true }).click();
    }
    assert.equal(await board.getAttribute('data-open'), 'true');
    assert.equal(await board.locator('[data-installed="2"]').count(), 3);
    await capture('gate-open');
    await page.getByRole('button', { name: 'Cross the gate', exact: true }).click();
    assert.equal(await board.getAttribute('data-phase'), 'crossing');
    await fit(page);
    await capture('crossing', 400);
    await page.getByRole('button', { name: 'Finish', exact: true }).click();
    await page.getByRole('button', { name: 'Close results', exact: true }).waitFor();
    assert.deepEqual(errors, []);
    console.log(`PASS ${viewport.width}×${viewport.height}: keyboard, drag, retry, six circuits, portal and results`);
    await page.close();
  }
} finally { await browser.close(); }
