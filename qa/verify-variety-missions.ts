import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium, webkit, type Page } from 'playwright';
import { CIRCUIT_MISSIONS, RUNE_MISSIONS, SUMMIT_MISSIONS, SURGERY_MISSIONS, SURGERY_RUN_LENGTH, makeSurgeryRun } from '../src/systems/content/english/varietyMissions';
import { shuffleAvoidingOrder } from '../src/utils/questionShuffle';
import { missionTextLayoutIssues } from './assert-mission-layout';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const engine = process.env.ENGLISH_QA_BROWSER === 'webkit' ? 'webkit' : 'chromium';
const missions = [...SURGERY_MISSIONS, ...CIRCUIT_MISSIONS, ...RUNE_MISSIONS, ...SUMMIT_MISSIONS];
for (let attempt = 0; attempt < 100; attempt++) {
  const run = makeSurgeryRun();
  assert.equal(run.length, SURGERY_RUN_LENGTH);
  for (const mission of run.slice(0, 3)) assert.ok(run.slice(3).some(later => later.transferOf === mission.id && later.pieces.join(' ') !== mission.pieces.join(' ')));
}
assert.equal(new Set(missions.map(mission => mission.id)).size, missions.length);
assert.ok(missions.length >= 20);
assert.ok(missions.every(mission => [1, 2, 3].includes(mission.difficulty)));
for (const mission of CIRCUIT_MISSIONS) { assert.equal(new Set(mission.answer).size, 3); assert.ok(mission.answer.every(answer => mission.tokens[answer])); }
for (const mission of SURGERY_MISSIONS) assert.equal(new Set(mission.diagnosis).size, 2);
for (const mission of SUMMIT_MISSIONS) { assert.equal(new Set(mission.essential).size, 2); assert.ok(mission.essential.every(answer => mission.facts[answer])); }
for (const mission of RUNE_MISSIONS) { assert.equal(new Set(mission.pairs.map(pair => pair.word)).size, 3); assert.ok(mission.pairs.every(pair => mission.passage.includes(pair.word))); }
for (let attempt = 0; attempt < 500; attempt++) for (const mission of SURGERY_MISSIONS) assert.notDeepEqual(shuffleAvoidingOrder(mission.pieces), mission.pieces);
const routes = ['/game/1/4', '/game/1/5', '/game/2/3', '/game/2/4'];
const banksForRoute = (route: string) => route === routes[0] ? SURGERY_RUN_LENGTH : route === routes[1] ? CIRCUIT_MISSIONS.length : route === routes[2] ? RUNE_MISSIONS.length : SUMMIT_MISSIONS.length;
const browser = await (engine === 'webkit' ? webkit : chromium).launch();
await mkdir('qa-artifacts/variety-missions', { recursive: true });
const errors: string[] = [];
const captures: { file: string; route: string; width: number }[] = [];
try {
  const page = await browser.newPage();
  page.setDefaultNavigationTimeout(90000);
  await page.addInitScript('window.__name = value => value');
  page.on('pageerror', error => errors.push(error.message));
  const open = async (route: string) => {
    if (page.url().startsWith(origin)) await page.waitForFunction(() => !document.querySelector('.legend-save-status'));
    await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-mission-id]').waitFor();
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(350);
  };
  const identity = () => page.locator('[data-mission-id]').getAttribute('data-mission-id');
  const fit = async (label: string) => {
    await page.waitForTimeout(100);
    const issues = await page.evaluate(() => {
      const problems: string[] = [];
      const game = document.querySelector('.variety-game-layout')!.getBoundingClientRect();
      const main = document.querySelector('.game-screen-main')!.getBoundingClientRect();
      const question = document.querySelector('.game-question-card')!.getBoundingClientRect();
      const reader = document.querySelector<HTMLElement>('.mission-question-reader');
      const scrollableQuestion = reader && getComputedStyle(reader).overflowY === 'auto' && reader.scrollHeight > reader.clientHeight;
      if (reader && scrollableQuestion && reader.getBoundingClientRect().bottom > main.bottom + 1) problems.push('Question reader escapes playfield');
      const beside = question.right <= main.left + 2;
      if (!scrollableQuestion && question.bottom > (beside ? main.bottom : main.top) + 1) problems.push('Question overlaps input/action region');
      const hud = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
      const dock = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
      if (game.top < hud.bottom - 1 || game.bottom > dock.top + 1) problems.push(`Playfield overlaps shared HUD: ${JSON.stringify({ game: game.toJSON(), hud: hud.toJSON(), dock: dock.toJSON() })}`);
      const board = document.querySelector('.variety-main > [data-workbench]')!.getBoundingClientRect();
      if (board.top < main.top - 1 || board.bottom > main.bottom + 1) problems.push(`Workbench ${JSON.stringify(board.toJSON())}, main ${JSON.stringify(main.toJSON())}`);
      if (document.documentElement.scrollWidth > innerWidth + 1 || document.documentElement.scrollHeight > innerHeight + 1) problems.push('Document scrolls');
      for (const element of document.querySelectorAll<HTMLElement>('.variety-game-layout button,.variety-game-layout [role="button"],.variety-game-layout textarea')) {
        if (!element.getClientRects().length || element.closest('.reading-book-overlay')) continue;
        if (scrollableQuestion && reader?.contains(element)) continue;
        const bounds = element.getBoundingClientRect();
        if (bounds.width < 47.5 || bounds.height < 47.5) problems.push(`Small target ${element.getAttribute('aria-label') || element.textContent}: ${bounds.width}×${bounds.height}`);
        if (bounds.top < game.top - 1 || bounds.bottom > game.bottom + 1 || bounds.left < game.left - 1 || bounds.right > game.right + 1) problems.push(`Escaped ${element.textContent}: ${JSON.stringify(bounds.toJSON())}`);
        if (element.scrollHeight > element.clientHeight + 4 || element.scrollWidth > element.clientWidth + 4) problems.push(`Clipped ${element.textContent}`);
      }
      return problems;
    });
    issues.push(...await missionTextLayoutIssues(page));
    assert.deepEqual(issues, [], label);
  };
  const rub = async (identity: number) => {
    const cover = page.locator(`[data-card-id="${identity}"] .mission-scratch-cover`);
    const bounds = (await cover.boundingBox())!;
    await page.mouse.move(bounds.x + bounds.width * .125, bounds.y + bounds.height * .125);
    await page.mouse.down();
    for (const vertical of [.125, .375, .625]) for (const horizontal of [.125, .375, .625, .875]) await page.mouse.move(bounds.x + bounds.width * horizontal, bounds.y + bounds.height * vertical, { steps: 2 });
    await page.mouse.up();
  };
  const crank = async () => {
    const wheel = (await page.locator('.mission-crank-wheel').boundingBox())!;
    const centre = { x: wheel.x + wheel.width / 2, y: wheel.y + wheel.height / 2 };
    await page.mouse.move(centre.x + 16, centre.y); await page.mouse.down();
    for (let step = 1; step <= 40; step++) await page.mouse.move(centre.x + 16 * Math.cos(step * Math.PI / 18), centre.y + 16 * Math.sin(step * Math.PI / 18));
    await page.mouse.up();
  };
  const climb = async () => {
    const hold = (await page.locator('.mission-climb-control').boundingBox())!;
    await page.mouse.move(hold.x + hold.width / 2, hold.y + hold.height * .7); await page.mouse.down();
    await page.mouse.move(hold.x + hold.width / 2, hold.y - 35, { steps: 12 }); await page.mouse.up();
  };
  const diagnose = async () => {
    const currentId = await identity();
    const mission = SURGERY_MISSIONS.find(item => item.id === currentId)!;
    await page.getByRole('button', { name: mission.diagnosis[0], exact: true }).click();
    await page.getByRole('button', { name: 'Confirm diagnosis', exact: true }).click();
  };
  const solve = async () => {
    const id = await identity();
    if (id!.startsWith('surgery')) {
      const mission = SURGERY_MISSIONS.find(item => item.id === id)!;
      await diagnose();
      await page.getByRole('textbox', { name: 'Repaired sentence' }).fill(mission.pieces.join(' '));
      await page.getByRole('button', { name: 'Repair sentence', exact: true }).click();
    } else if (id!.startsWith('circuit')) {
      const mission = CIRCUIT_MISSIONS.find(item => item.id === id)!;
      for (const [slot, token] of mission.answer.entries()) {
        await page.locator(`[data-rune-id="${token}"]`).click(); await page.getByRole('button', { name: `Socket ${slot + 1}`, exact: true }).click();
      }
      await page.locator('.mission-crank').click();
      assert.equal(await page.locator('[data-result="correct"]').count(), 0, 'Clicking the crank alone must not submit');
      await crank();
    } else if (id!.startsWith('summit')) {
      const mission = SUMMIT_MISSIONS.find(item => item.id === id)!;
      for (const token of mission.essential) await page.locator(`[data-fact-id="${token}"]`).click();
      await page.locator('.mission-climb-control').click();
      assert.equal(await page.locator('[data-result="correct"]').count(), 0, 'Clicking alone must not climb');
      await climb();
    } else {
      await page.locator('[data-card-id="0"] .mission-scratch-cover').click();
      assert.equal(await page.locator('[data-card-id="0"] .mission-revealed-rune').count(), 0, 'Clicking alone must not clear the fog');
      for (const pair of [0, 1, 2]) { await rub(pair * 2); await rub(pair * 2 + 1); await page.waitForTimeout(380); }
      await page.getByRole('button', { name: 'Claim runes', exact: true }).click();
    }
    await page.locator('[data-result="correct"]').waitFor();
  };
  const sizes = [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1180, height: 820 }, { width: 667, height: 375 }, { width: 844, height: 390 }];
  for (const viewport of sizes) {
    if (process.env.ENGLISH_QA_SIZES && !process.env.ENGLISH_QA_SIZES.split(',').map(Number).includes(viewport.width)) continue;
    await page.setViewportSize(viewport);
    for (const route of routes) {
      await open(route); await fit(`${route} at ${viewport.width} before play`);
      const file = `${engine}-${viewport.width}-${route.replaceAll('/', '-')}.png`;
      await page.screenshot({ path: `qa-artifacts/variety-missions/${file}` }); captures.push({ file, route, width: viewport.width });
      const stages = process.env.ENGLISH_QA_ALL_STAGES === 'true' ? banksForRoute(route) : 1;
      for (let stage = 0; stage < stages; stage++) {
        await fit(`${route} at ${viewport.width}, stage ${stage + 1} before play`);
        const previous = await identity();
        await solve(); await fit(`${route} at ${viewport.width}, stage ${stage + 1} feedback`);
        if (stage + 1 < stages) await page.waitForFunction(previous => document.querySelector('[data-mission-id]')?.getAttribute('data-mission-id') !== previous, previous);
      }
    }
    console.log(`PASS ${engine} ${viewport.width}×${viewport.height}: typing, real crank rotation, scratch reveal, swipe climb and feedback fit`);
  }
  for (const safe of [{ width: 390, height: 844, top: 44, bottom: 34, side: 0 }, { width: 667, height: 375, top: 0, bottom: 21, side: 44 }]) {
    await page.setViewportSize({ width: safe.width, height: safe.height });
    for (const route of routes) {
      await open(route);
      await page.addStyleTag({ content: `:root { --shell-safe-top: ${safe.top}px; --shell-safe-bottom: ${safe.bottom}px; --shell-safe-left: ${safe.side}px; --shell-safe-right: ${safe.side}px; }` });
      await page.waitForTimeout(500);
      await fit(`${route}: safe-area layout ${safe.width}`); await solve(); await fit(`${route}: safe-area feedback ${safe.width}`);
    }
    console.log(`PASS ${engine} ${safe.width}: all four activities with simulated notch/home-indicator insets`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await open(routes[0]);
  await diagnose();
  for (const inset of [44, 78, 0]) {
    await page.addStyleTag({ content: `:root { --shell-safe-top: ${inset}px; }` });
    await page.waitForTimeout(500);
    await fit(`Safe-area-only HUD movement: ${inset}px without resizing viewport`);
  }
  console.log('PASS safe-area changes remeasure the HUD without a viewport resize');
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of routes) {
    await open(route);
    await page.getByRole('button', { name: 'How to play', exact: true }).click();
    const help = await page.getByRole('dialog').innerText();
    assert.match(help, route === routes[0] ? /write the complete sentence/i : route === routes[1] ? /clockwise/i : route === routes[2] ? /rub across/i : /swipe upward/i);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Revision', exact: true }).click();
    await page.getByRole('button', { name: 'Adventure', exact: true }).click();
    await page.locator('[data-mission-id]').waitFor();
    const total = route === routes[0] ? SURGERY_RUN_LENGTH : route === routes[1] ? CIRCUIT_MISSIONS.length : route === routes[2] ? RUNE_MISSIONS.length : SUMMIT_MISSIONS.length;
    for (let round = 0; round < total; round++) {
      const previous = await identity(); await fit(`${route} stage ${round + 1} before play`); await solve(); await fit(`${route} stage ${round + 1} feedback`);
      if (round < total - 1) await page.waitForFunction(previous => document.querySelector('[data-mission-id]')?.getAttribute('data-mission-id') !== previous, previous);
    }
    await page.getByRole('button', { name: 'Close results', exact: true }).waitFor();
    console.log(`PASS ${route}: all ${total} missions, shuffled layouts, revision round-trip and completion`);
  }
  await open(routes[0]);
  await diagnose();
  await page.getByRole('textbox', { name: 'Repaired sentence' }).fill('wrong'); await page.getByRole('button', { name: 'Repair sentence', exact: true }).click();
  assert.equal(await page.locator('.legend-hud-lives').getAttribute('aria-label'), '2 of 3 lives remaining');
  assert.ok(await page.locator('textarea.sats-answer-btn--incorrect').count());
  await page.setViewportSize({ width: 320, height: 568 });
  await open(routes[3]);
  for (const token of [2, 3]) await page.locator(`[data-fact-id="${token}"]`).click();
  await climb(); await page.locator('[data-result="incorrect"]').waitFor(); await fit('Wrong summary and model reveal at 320');
  assert.equal(await page.locator('.mission-fact-bank .sats-answer-btn--correct').count(), 2);
  await page.setViewportSize({ width: 667, height: 375 });
  await open(routes[1]);
  for (const [slot, token] of [1, 2, 3].entries()) { await page.locator(`[data-rune-id="${token}"]`).click(); await page.getByRole('button', { name: `Socket ${slot + 1}`, exact: true }).click(); }
  await crank(); await page.locator('[data-result="incorrect"]').waitFor(); await fit('Shorted circuit and corrected links at 667');
  assert.equal(await page.locator('.mission-socket.sats-answer-btn--correct').count(), 3);
  await page.setViewportSize({ width: 390, height: 844 });
  await open(routes[2]); await rub(0); await rub(3);
  assert.equal(await page.locator('.legend-hud-lives').getAttribute('aria-label'), '2 of 3 lives remaining');
  assert.match(await page.locator('.mission-board-note').innerText(), /do not match/);
  await page.getByRole('button', { name: 'Open passage', exact: true }).click();
  await page.getByRole('dialog').waitFor(); await page.keyboard.press('Escape');
  assert.equal(await page.locator('.mission-revealed-rune').count(), 2, 'Opening the passage must not reveal other runes');
  await open(routes[0]); await page.setViewportSize({ width: 390, height: 450 });
  await diagnose();
  await page.getByRole('textbox', { name: 'Repaired sentence' }).fill('A typed repair.'); await fit('Keyboard-reduced writing area');
  await page.setViewportSize({ width: 390, height: 844 });
  await open(routes[1]);
  const circuitId = await identity(); const circuit = CIRCUIT_MISSIONS.find(item => item.id === circuitId)!;
  for (const [slot, token] of circuit.answer.entries()) {
    await page.locator(`[data-rune-id="${token}"]`).focus(); await page.keyboard.press('Enter');
    await page.getByRole('button', { name: `Socket ${slot + 1}`, exact: true }).focus(); await page.keyboard.press('Enter');
  }
  await page.waitForFunction(() => !(document.querySelector('.mission-crank') as HTMLButtonElement).disabled);
  await page.locator('.mission-crank').focus();
  for (let press = 0; press < 8; press++) await page.keyboard.press('ArrowRight');
  await page.locator('[data-result="correct"]').waitFor();
  await open(routes[3]);
  const summitId = await identity(); const summit = SUMMIT_MISSIONS.find(item => item.id === summitId)!;
  for (const token of summit.essential) {
    await page.locator(`[data-fact-id="${token}"]`).press('Enter');
    await page.waitForFunction(token => document.querySelector(`[data-fact-id="${token}"]`)?.getAttribute('aria-pressed') === 'true', token);
  }
  await page.waitForFunction(() => !(document.querySelector('.mission-climb-control') as HTMLButtonElement).disabled);
  await page.locator('.mission-climb-control').press('ArrowUp'); await page.locator('[data-result="correct"]').waitFor();
  await open(routes[2]);
  for (const token of [0, 1]) {
    await page.locator(`[data-card-id="${token}"] .mission-scratch-cover`).focus();
    for (let press = 0; press < 4; press++) await page.keyboard.press('Space');
  }
  assert.equal(await page.locator('.mission-memory-card.sats-answer-btn--correct').count(), 2);
  console.log('PASS keyboard equivalents: link placement, crank rotation, climbing and fog reveal');
  assert.deepEqual(errors, []);
  await writeFile(`qa-artifacts/variety-missions/${engine}-captures.json`, JSON.stringify(captures));
  const gallery: typeof captures = [];
  for (const source of ['chromium', 'webkit']) {
    try { gallery.push(...JSON.parse(await readFile(`qa-artifacts/variety-missions/${source}-captures.json`, 'utf8'))); } catch {}
  }
  await writeFile('qa-artifacts/variety-missions/index.html', `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lexcoria new play modes</title><style>body{background:#0b1e3b;color:#fff;font:16px system-ui;padding:20px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px}figure{margin:0}img{max-width:100%;max-height:740px}a{color:#b1ecff}</style><h1>Four distinct Lexcoria play modes</h1><p>Write repairs · Rotate a story crank · Rub away rune fog · Swipe to climb</p><main>${gallery.map(item => `<figure><a href="${item.file}"><img src="${item.file}" loading="lazy" alt="${item.route} at ${item.width}px"></a><figcaption><a href="${item.route}">Play this game</a> · ${item.route} · ${item.width}px · ${item.file.startsWith('webkit') ? 'WebKit' : 'Chromium'}</figcaption></figure>`).join('')}</main></html>`);
  console.log('PASS wrong-answer/mismatch hearts, passage safety, keyboard viewport and no runtime errors');
} finally { await browser.close(); }
