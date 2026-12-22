/** Repeat a short drag immediately after repairing a clock circuit. */
import { openFolio } from './folio-fixture';
import { readFile, writeFile } from 'node:fs/promises';
import { TENSE_TIMELINE_ROUNDS } from '../src/systems/content/english/tenseTimeline';
import assert from 'node:assert/strict';
import type { Locator } from 'playwright';

const { page, engine, dir, env, base, size, close, errors, saved } = await openFolio();
const hash = JSON.parse(await readFile(env.FOLIO_OUTPUT + '/assets.json', 'utf8')).hash;
const visits: object[] = [];
const board = page.locator('.tense-raid');
const centre = async (el: Locator) => {
  const box = await el.boundingBox();
  assert.ok(box);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const action = (name: string) => page.getByRole('button', { name, exact: true });
const touch = engine === 'chromium' ? await page.context().newCDPSession(page) : undefined;
try {
  for (const [width, height] of [[667,375], [320,568], [844,390], [390,844]]) {
    await size({ width, height });
    for (const input of touch ? ['mouse','quick','touch'] : ['mouse','quick']) {
      await page.goto(base + '/game/1/2', { waitUntil: 'domcontentloaded' });
      await board.waitFor();
      if (env.TRACE_PRESS) await page.evaluate(() => {
        const events: string[] = [];
        Object.assign(window, { eventTrace: events });
        for (const k of ['pointerdown','pointerup','pointercancel','click','touchend']) {
          document.addEventListener(k, event => events.push([Math.round(performance.now()),event.type,(event.target as Element)?.closest('button')?.innerText.slice(0,18)].join(' ')), true);
        }
      });
      await page.evaluate(() => document.fonts.ready);
      const id = await board.getAttribute('data-timeline-id');
      const round = TENSE_TIMELINE_ROUNDS.find(round => round.id === id);
      assert.ok(round);
      const socket = page.getByRole('button', { name: new RegExp('^' + round.point + ' socket', 'i') });
      const verb = action(round.forms[0]);
      await action(round.forms[1]).tap();
      await socket.tap();
      await action('Send pulse').tap();
      assert.equal(await board.getAttribute('data-phase'), 'shorted');
      await action('Rewire').tap();
      assert.equal(await board.getAttribute('data-timeline-id'), id);
      const start = await centre(verb), end = await centre(socket);
      // Compare the actual target at release as well as after React has
      // removed the floating word. A final screenshot misses a moving row.
      await socket.evaluate(el => {
        const first = el.getBoundingClientRect();
        let drift = 0;
        const measure = () => {
          const now = el.getBoundingClientRect();
          drift = Math.max(drift, Math.abs(first.left - now.left), Math.abs(first.top - now.top),
            Math.abs(first.width - now.width), Math.abs(first.height - now.height));
        };
        document.addEventListener('pointermove', measure, true);
        document.addEventListener('pointerup', () => {
          document.removeEventListener('pointermove', measure, true);
          measure();
          Object.assign(window, { socketDrift: drift });
        }, { capture: true, once: true });
      });
      if (input === 'touch' && touch) {
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
        await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] });
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
        if (input === 'quick') {
          // Emulate a browser that delivers press and release in one frame,
          // with no intermediate move reaching the game.
          await page.evaluate(() => {
            const skip = (event: PointerEvent) => event.stopImmediatePropagation();
            document.addEventListener('pointermove', skip, true);
            document.addEventListener('pointerup', () => document.removeEventListener('pointermove', skip, true), { capture: true, once: true });
          });
        }
        await page.mouse.move(end.x, end.y, { steps: input === 'quick' ? 1 : 12 });
        await page.mouse.up();
      }
      const drift = await page.evaluate(() => (window as Window & { socketDrift?: number }).socketDrift);
      assert.ok(typeof drift === 'number' && drift < 1, 'Socket moved by ' + drift + ' at ' + width);
      assert.equal(await socket.getAttribute('aria-pressed'), 'true', input + ' at ' + width);
      assert.equal(await verb.getAttribute('aria-pressed'), 'true');
      await action('Send pulse').tap();
      await page.locator('.tense-raid[data-phase="powered"]').waitFor({ timeout: 1500 });
      assert.equal(await board.getAttribute('data-phase'), 'powered');
      assert.equal(await board.locator('[data-lit="true"]').count(), 1);
      visits.push({ width, height, input, id, drift, repaired: true });
      await saved();
    }
  }
  assert.deepEqual(errors, []);
  console.log(engine, 'short, rewire, drag, power', visits.length);
  await writeFile(dir + '/control.json', JSON.stringify({ hash, engine, visits }, null, 2));
} catch (error) {
  if (env.TRACE_PRESS) console.log(await page.evaluate(() => (window as Window & {eventTrace?:string[]}).eventTrace?.slice(-12)));
  console.error(engine, visits.length, await board.getAttribute('data-timeline-id', { timeout: 2000 }).catch(() => '?'));
  await page.screenshot({ path: dir + '/issue.png' });
  throw error;
} finally { await close(); }
