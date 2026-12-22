import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
import { preview } from 'vite';
import { installIOSAccountFixture } from './fixtures/ios-account-fixture';

const server = !process.env.ENGLISH_QA_URL && process.env.LEXCORIA_IOS_QA_BUNDLE ? await preview({
  mode: 'ios', build: { outDir: process.env.LEXCORIA_IOS_QA_BUNDLE }, preview: { port: 0, host: '127.0.0.1' },
}) : null;
const origin = server?.resolvedUrls?.local[0].replace(/\/$/, '') ?? process.env.ENGLISH_QA_URL ?? 'http://127.0.0.1:4175';
const browserName = process.env.ENGLISH_QA_BROWSER === 'webkit' ? 'webkit' : 'chromium';
const browser = await (browserName === 'webkit' ? webkit : chromium).launch();
const islands = ['GPS Grounds', 'Reading Realm', 'Wordcraft Stronghold', 'Practice SATs Papers', 'Archive Isle'];
const requestedWidths = process.env.ENGLISH_QA_SIZES?.split(',').map(Number);
await mkdir('qa-artifacts/world-map', { recursive: true });
try {
  const context = await browser.newContext({ hasTouch: true });
  const fixture = async (target: typeof context) => {
    await target.route(url => url.origin !== new URL(origin).origin, route => route.abort());
    await installIOSAccountFixture(target, 'barratt', { origin: process.env.LEXCORIA_IOS_QA_ACCOUNT_ORIGIN });
  };
  await fixture(context);
  let page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(30000);
  await page.addInitScript('window.__name = value => value');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${origin}/map`, { waitUntil: 'domcontentloaded' });
  await page.locator('.lexcoria-atlas').waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const viewport of [
    { width: 320, height: 568 }, { width: 390, height: 844 },
    { width: 768, height: 1024 }, { width: 1440, height: 900 },
    { width: 667, height: 375 }, { width: 844, height: 390 },
  ]) {
    if (requestedWidths && !requestedWidths.includes(viewport.width)) continue;
    await page.setViewportSize(viewport);
    await page.waitForTimeout(850);
    for (const notched of [false, true]) {
      await page.evaluate(useNotch => {
        const landscape = innerWidth > innerHeight;
        document.documentElement.style.setProperty('--shell-safe-top', useNotch && !landscape ? '44px' : '0px');
        document.documentElement.style.setProperty('--shell-safe-bottom', useNotch ? landscape ? '21px' : '34px' : '0px');
        document.documentElement.style.setProperty('--shell-safe-left', useNotch && landscape ? '44px' : '0px');
        document.documentElement.style.setProperty('--shell-safe-right', useNotch && landscape ? '44px' : '0px');
        dispatchEvent(new Event('resize'));
      }, notched);
      await page.waitForTimeout(300);
      // Verify the arrival motion as well as its final resting position.
      // Restart just the five entrances and seek them together so that the
      // fifth island's delayed arrival cannot be missed on a fast host.
      const minDockGap = await page.evaluate(() => {
        const islands = Array.from(document.querySelectorAll<HTMLElement>('.lexcoria-atlas-island'));
        const top = Math.min(...Array.from(document.querySelectorAll('.legend-map-dock-button'), b => b.getBoundingClientRect().top));
        const gap = () => top - Math.max(...islands.map(b => b.getBoundingClientRect().bottom));
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return gap();
        islands.forEach(el => { el.style.animation = 'none'; });
        void document.body.offsetHeight;
        islands.forEach(el => { el.style.removeProperty('animation'); });
        const arrivals = islands.flatMap(el => el.getAnimations()).filter(anim =>
          (anim as CSSAnimation).animationName === 'lexcoria-island-arrive');
        const end = Math.max(0, ...arrivals.map(a => Number(a.effect?.getComputedTiming().endTime ?? 0)));
        let margin = gap();
        for (let t = 0; t <= end; t += 16) {
          arrivals.forEach(a => { a.pause(); a.currentTime = t; });
          margin = Math.min(margin, gap());
        }
        arrivals.forEach(a => a.finish());
        return Math.min(margin, gap());
      });
      assert.ok(Number.isFinite(minDockGap) && minDockGap >= 6, `Island entrance comes within ${minDockGap}px of the map dock`);
      const violations = await page.evaluate(() => {
        const issues: string[] = [];
        const dock = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
        const heading = document.querySelector('.lexcoria-atlas-heading')!.getBoundingClientRect();
        const nodes = [...document.querySelectorAll<HTMLElement>('.lexcoria-atlas-island')];
        const bounds = nodes.map(node => node.getBoundingClientRect());
        if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight) issues.push('Page scrolls');
        nodes.forEach((node, index) => {
          const rect = bounds[index];
          if (rect.width < 48 || rect.height < 48) issues.push('Small island target');
          if (rect.left < 0 || rect.right > innerWidth || rect.top < heading.bottom - 1 || rect.bottom > dock.top - 2) issues.push(`Island ${index + 1} outside playfield`);
          const plate = node.querySelector<HTMLElement>('.lexcoria-atlas-nameplate')!;
          if (plate.scrollWidth > plate.clientWidth + 1 || plate.scrollHeight > plate.clientHeight + 1) issues.push(`Island ${index + 1} label clips`);
          const sprite = node.querySelector('.lexcoria-atlas-sprite')!.getBoundingClientRect();
          if (sprite.height < 48) issues.push(`Island ${index + 1} illustration too small`);
          bounds.slice(index + 1).forEach(other => {
            if (Math.min(rect.right, other.right) > Math.max(rect.left, other.left) && Math.min(rect.bottom, other.bottom) > Math.max(rect.top, other.top)) issues.push('Islands overlap');
          });
        });
        return issues;
      });
      if (violations.length) await page.screenshot({ path: `qa-artifacts/world-map/failure-${browserName}.png` });
      assert.deepEqual(violations, [], `${browserName} ${viewport.width}x${viewport.height}, notch=${notched}`);
      assert.equal(await page.locator('.lexcoria-island-label').count(), islands.length);
      assert.equal(await page.locator('.legend-map-dock-button').count(), 4);
      for (const name of islands) {
        const button = page.getByRole('button', { name: `Select ${name}`, exact: true });
        await button.click();
        const dialog = page.getByRole('dialog', { name, exact: true });
        await dialog.waitFor();
        await page.waitForTimeout(400);
        const details = await page.evaluate(() => {
          const dialog = document.querySelector<HTMLElement>('.lexcoria-atlas-detail')!;
          const bounds = dialog.getBoundingClientRect();
          const dock = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
          const controls = [...dialog.querySelectorAll('button')].map(button => {
            const control = button.getBoundingClientRect();
            return { width: control.width, height: control.height, top: control.top, bottom: control.bottom };
          });
          const controlsFit = controls.every(control => control.width >= 47.5 && control.height >= 47.5 && control.top >= bounds.top - 1 && control.bottom <= bounds.bottom + 1);
          return { fits: bounds.left >= -1 && bounds.right <= innerWidth + 1 && bounds.top >= -1 && bounds.bottom <= dock.top + 1 && controlsFit, horizontalClip: dialog.scrollWidth > dialog.clientWidth + 1, bounds: bounds.toJSON(), dockTop: dock.top, controls };
        });
        if (!details.fits || details.horizontalClip) await page.screenshot({ path: `qa-artifacts/world-map/failure-${browserName}.png` });
        assert.ok(details.fits && !details.horizontalClip, `Details bounds: ${name}, ${viewport.width}x${viewport.height}, notch=${notched}, ${JSON.stringify(details)}`);
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'detached' });
        await page.waitForFunction(label => document.activeElement?.getAttribute('aria-label') === label, `Select ${name}`, { timeout: 2000 });
      }
      if (!notched) {
        await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); });
        await page.screenshot({ path: `qa-artifacts/world-map/${browserName}-${viewport.width}x${viewport.height}.png` });
      }
      console.log(`PASS ${browserName} ${viewport.width}x${viewport.height} notch=${notched}`);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.lexcoria-atlas-route path').first().evaluate(node => getComputedStyle(node).animationName), 'none');
  await page.getByRole('button', { name: 'Select Reading Realm', exact: true }).tap();
  await page.getByRole('button', { name: 'Close island details', exact: true }).tap();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Select Reading Realm');
  for (const [index, name] of islands.entries()) {
    await page.getByRole('button', { name: `Select ${name}`, exact: true }).focus();
    await page.keyboard.press('Enter');
    const close = page.getByRole('button', { name: 'Close island details' });
    await close.waitFor();
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Close island details');
    await page.keyboard.press('Shift+Tab');
    assert.ok(await page.getByRole('button', { name: 'Explore Island', exact: true }).evaluate(node => node === document.activeElement), 'Dialog focus wraps');
    await page.getByRole('button', { name: 'Explore Island', exact: true }).click();
    await page.locator('[data-qa-screen="island_levels"]').waitFor();
    assert.equal(await page.locator('.lexcoria-island-group').count(), index === 4 ? 3 : 5);
    await page.getByRole('button', { name: 'Back to islands', exact: true }).click();
    await page.locator('.lexcoria-atlas').waitFor();
  }
  const legacyStars = { '1-1': 3, '1-2': 3, '1-3': 3, '1-4': 2, '2-6': 3, '3-6': 1 };
  const levels = Object.fromEntries(Object.entries(legacyStars).map(([levelId, bestStars], index) => [levelId, {
    levelId, bestStars, unlocked: true, completed: true, bestScore: 140 + index, bestAccuracy: 1,
    bestTimeMs: 15000, timesPlayed: 2, firstClearXpAwarded: true,
  }]));
  const childId = '00000000-0000-4000-8000-000000000002';
  await context.close();
  const migrationContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  await fixture(migrationContext);
  await migrationContext.addInitScript(({ childId, legacyStars, levels }) => {
    if (localStorage.getItem('lexcoria-archive-qa-seeded')) return;
    localStorage.setItem('lexcoria-archive-qa-seeded', 'true');
    localStorage.setItem(`legends-outbox:${childId}:english`, JSON.stringify({ revision: 0, attempt: null, latest: {
      player: { playerName: 'Map QA', avatarId: 'barratt', level: 4, xp: 91, coins: 345, gems: 17,
        completedLevels: { 1: [1, 2, 3, 4], 2: [6], 3: [6] }, levelStars: legacyStars,
        stats: { totalStars: 15, totalGamesPlayed: 12, totalCoinsEarned: 245 } },
      progression: { player: { avatarId: 'barratt', level: 4, currentXp: 91, totalXpEarned: 200 }, totalStars: 15, levels },
    } }));
  }, { childId, legacyStars, levels });
  page = await migrationContext.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${origin}/map`, { waitUntil: 'domcontentloaded' });
  await page.locator('.lexcoria-atlas').waitFor();
  assert.match(await page.locator('[data-map-island-id="1"]').innerText(), /9\/27/);
  assert.match(await page.locator('[data-map-island-id="5"]').innerText(), /6\/9/);

  const migrated = await page.evaluate(childId => ({
    player: JSON.parse(localStorage.getItem(`maths_quest_player_v2:english:${childId}`)!),
    progression: JSON.parse(localStorage.getItem(`sats-legends-save:english:${childId}`)!).state,
  }), childId);
  assert.deepEqual(migrated.player.completedLevels[5], [1, 2, 3]);
  assert.equal(migrated.player.coins, 345);
  assert.equal(migrated.player.gems, 17);
  assert.equal(migrated.progression.totalStars, 15);
  for (const [oldId, newId] of [['1-4', '5-1'], ['2-6', '5-2'], ['3-6', '5-3']]) {
    assert.equal(migrated.player.levelStars[oldId], undefined);
    assert.equal(migrated.progression.levels[oldId], undefined);
    assert.deepEqual(migrated.progression.levels[newId], { ...levels[oldId], levelId: newId });
  }

  const gpsGrounds = page.getByRole('button', { name: 'Select GPS Grounds', exact: true });
  await gpsGrounds.tap();
  await page.getByRole('button', { name: 'Explore Island', exact: true }).tap();
  await page.getByRole('button', { name: /Punctuation Panic.*5 levels/i }).tap();
  await page.getByRole('button', { name: 'Replay Level 1', exact: true }).waitFor();
  assert.ok(await page.getByRole('button', { name: /^(Start|Play) Level 2$/ }).isEnabled());
  assert.ok(await page.getByRole('button', { name: 'Locked Level 5', exact: true }).isDisabled());
  await page.getByRole('button', { name: /^(Start|Play) Level 2$/ }).tap();
  await page.waitForURL('**/game/1/7');
  await page.waitForFunction(() => document.querySelector('.legend-hud-title')?.textContent === 'Punctuation Panic');

  for (const [oldPath, path, title] of [
    ['/game/1/4', '/game/5/1', 'Sentence Surgery'],
    ['/game/2/6', '/game/5/2', 'Text Detective'],
    ['/game/3/6', '/game/5/3', 'Formal Fixer'],
  ]) {
    await page.goto(`${origin}${oldPath}`, { waitUntil: 'domcontentloaded' });
    await page.waitForURL(`**${path}`);
    await page.waitForFunction(title => document.querySelector('.legend-hud-title')?.textContent === title, title);
    await page.getByRole('button', { name: 'Back', exact: true }).tap();
    await page.waitForURL('**/island/5');
  }
  assert.deepEqual(errors, []);
  console.log('PASS five island routes, five-game limit, level picker, relocated links, migrated stars and bests, focus and input checks');
} finally {
  await browser.close();
  if (server) await new Promise<void>((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()));
}
