import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const browserName = process.env.ENGLISH_QA_BROWSER === 'webkit' ? 'webkit' : 'chromium';
const browser = await (browserName === 'webkit' ? webkit : chromium).launch();
const islands = ['GPS Grounds', 'Reading Realm', 'Wordcraft Stronghold', 'Practice SATs Papers'];
const requestedWidths = process.env.ENGLISH_QA_SIZES?.split(',').map(Number);
await mkdir('qa-artifacts/world-map', { recursive: true });
try {
  const page = await browser.newPage({ hasTouch: true });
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
      assert.deepEqual(violations, [], `${browserName} ${viewport.width}x${viewport.height}, notch=${notched}`);
      assert.equal(await page.locator('.lexcoria-island-label').count(), 4);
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
    assert.equal(await page.locator('.lexcoria-island-group').count(), index === 3 ? 5 : 6);
    await page.getByRole('button', { name: 'Back to islands', exact: true }).click();
    await page.locator('.lexcoria-atlas').waitFor();
  }
  await page.evaluate(() => {
    const player = JSON.parse(localStorage.getItem('maths_quest_player_v2') || '{}');
    player.playerName = 'Map QA';
    player.completedLevels = { 1: [1, 2, 3, 4, 5, 6], 2: [1] };
    player.levelStars = Object.fromEntries([1, 2, 3, 4, 5, 6].map(level => [`1-${level}`, 3]));
    player.levelStars['2-1'] = 2;
    localStorage.setItem('maths_quest_player_v2', JSON.stringify(player));
    localStorage.setItem('sats-legends-save', JSON.stringify({
      version: 3,
      state: {
        player: { avatarId: player.avatarId, level: player.level, currentXp: player.xp, totalXpEarned: player.xp },
        totalStars: 20,
        levels: Object.fromEntries(Object.entries(player.levelStars).map(([levelId, bestStars]) => [levelId, {
          levelId, bestStars, unlocked: true, completed: true, bestScore: 100, bestAccuracy: 1,
          bestTimeMs: null, timesPlayed: 1, firstClearXpAwarded: true,
        }])),
      },
    }));
  });
  await page.reload({ waitUntil: 'commit' });
  await page.locator('.lexcoria-atlas').waitFor();
  await page.waitForFunction(() => document.querySelector('[data-map-island-id="1"]')?.textContent?.includes('18/18'));
  assert.match(await page.locator('[data-map-island-id="1"]').innerText(), /Complete/);
  assert.match(await page.locator('[data-map-island-id="1"]').innerText(), /18\/18/);
  assert.equal(await page.locator('[data-island-recommended="true"]').getAttribute('data-map-island-id'), '2');
  await page.getByRole('button', { name: 'Select Reading Realm', exact: true }).tap();
  assert.equal(await page.getByRole('progressbar', { name: 'Island completion' }).getAttribute('aria-valuenow'), '11');
  await page.getByRole('button', { name: 'Close island details', exact: true }).tap();
  assert.deepEqual(errors, []);
  console.log('PASS all four island routes, six-game limit, touch, keyboard, focus trap, reduced motion, saved progress, next-island recommendation, no runtime errors');
} finally {
  await browser.close();
}
