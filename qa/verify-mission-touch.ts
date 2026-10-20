import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { CIRCUIT_MISSIONS, SUMMIT_MISSIONS } from '../src/systems/content/english/varietyMissions';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 844 } });
  const session = await page.context().newCDPSession(page);
  const stroke = async (points: { x: number; y: number }[]) => {
    for (const [index, point] of points.entries()) await session.send('Input.dispatchTouchEvent', { type: index === 0 ? 'touchStart' : 'touchMove', touchPoints: [{ ...point, id: 1 }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const open = async (route: string) => {
    await page.goto(origin + route); await page.locator('[data-mission-id]').waitFor();
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(450);
  };
  await open('/game/1/5');
  const circuitId = await page.locator('[data-mission-id]').getAttribute('data-mission-id');
  const circuit = CIRCUIT_MISSIONS.find(mission => mission.id === circuitId)!;
  for (const [slot, token] of circuit.answer.entries()) {
    await page.locator(`[data-rune-id="${token}"]`).tap(); await page.getByRole('button', { name: `Socket ${slot + 1}`, exact: true }).tap();
  }
  const wheel = (await page.locator('.mission-crank-wheel').boundingBox())!;
  await page.waitForFunction(() => !(document.querySelector('.mission-crank') as HTMLButtonElement).disabled);
  await stroke(Array.from({ length: 41 }, (_, step) => ({ x: wheel.x + wheel.width / 2 + 16 * Math.cos(step * Math.PI / 18), y: wheel.y + wheel.height / 2 + 16 * Math.sin(step * Math.PI / 18) })));
  await page.locator('[data-result="correct"]').waitFor();
  await open('/game/2/4');
  await page.evaluate(() => {
    (window as unknown as { missionTouchEvents: unknown[] }).missionTouchEvents = [];
    for (const type of ['pointerdown', 'pointerup', 'click', 'pointercancel']) document.addEventListener(type, event => {
      (window as unknown as { missionTouchEvents: unknown[] }).missionTouchEvents.push({ type, target: (event.target as Element).closest('[data-fact-id]')?.getAttribute('data-fact-id'), prevented: event.defaultPrevented });
    }, true);
  });
  const summitId = await page.locator('[data-mission-id]').getAttribute('data-mission-id');
  const summit = SUMMIT_MISSIONS.find(mission => mission.id === summitId)!;
  for (const token of summit.essential) {
    await page.locator(`[data-fact-id="${token}"]`).tap();
    await page.waitForFunction(token => document.querySelector(`[data-fact-id="${token}"]`)?.getAttribute('aria-pressed') === 'true', token, { timeout: 5000 }).catch(async error => {
      console.log('Touch placement diagnostic', await page.evaluate(token => {
        const element = document.querySelector(`[data-fact-id="${token}"]`)!;
        const bounds = element.getBoundingClientRect();
        return { token, mission: document.querySelector('[data-mission-id]')?.getAttribute('data-mission-id'), target: element.outerHTML, hit: document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2)?.outerHTML, pack: document.querySelector('.mission-backpack')?.textContent, events: (window as unknown as { missionTouchEvents: unknown[] }).missionTouchEvents };
      }, token));
      await page.screenshot({ path: 'qa-artifacts/variety-touch-failure.png' }); throw error;
    });
  }
  await page.waitForFunction(() => !(document.querySelector('.mission-climb-control') as HTMLButtonElement).disabled);
  const grip = (await page.locator('.mission-climb-control').boundingBox())!;
  await stroke(Array.from({ length: 12 }, (_, step) => ({ x: grip.x + grip.width / 2, y: grip.y + grip.height * .7 - step * 6 })));
  await page.locator('[data-result="correct"]').waitFor();
  await open('/game/2/3');
  for (const token of [0, 1]) {
    const cover = (await page.locator(`[data-card-id="${token}"] .mission-scratch-cover`).boundingBox())!;
    await stroke([.125, .375, .625].flatMap(vertical => [.125, .375, .625, .875].map(horizontal => ({ x: cover.x + cover.width * horizontal, y: cover.y + cover.height * vertical }))));
  }
  assert.equal(await page.locator('.mission-memory-card.sats-answer-btn--correct').count(), 2);
  await page.waitForTimeout(400);
  for (const token of [2, 3, 4, 5]) {
    const cover = (await page.locator(`[data-card-id="${token}"] .mission-scratch-cover`).boundingBox())!;
    await stroke([.125, .375, .625].flatMap(vertical => [.125, .375, .625, .875].map(horizontal => ({ x: cover.x + cover.width * horizontal, y: cover.y + cover.height * vertical }))));
    if (token === 3 || token === 5) await page.waitForTimeout(400);
  }
  await page.getByRole('button', { name: 'Claim runes', exact: true }).tap();
  await page.locator('[data-result="correct"]').waitFor();
  await page.waitForTimeout(1400);
  await page.getByRole('button', { name: 'Back', exact: true }).tap();
  await page.waitForURL('**/island/2');
  console.log('PASS native browser touch: clockwise crank, upward climb, all three scratch-to-uncover pairs, claiming runes and leaving the game');
} finally { await browser.close(); }
