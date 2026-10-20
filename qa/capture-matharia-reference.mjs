import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const browser = await chromium.launch();
const directory = 'qa-artifacts/matharia-comparison';
await mkdir(directory, { recursive: true });
const captures = [];
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(30000);
  page.setDefaultNavigationTimeout(60000);
  for (const viewport of [{ width: 1180, height: 820 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    for (const [name, route] of [['battle', '/game/1/1'], ['construction', '/game/3/3'], ['artillery', '/game/3/1'], ['defence', '/game/1/41']]) {
      await page.goto(`http://127.0.0.1:4182${route}`, { waitUntil: 'commit' });
      await page.bringToFront();
      await page.locator('.iphone-game-stage').waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(1200);
      const briefing = page.locator('[data-dialog-primary]:visible').first();
      if (await briefing.count()) await briefing.click();
      await page.waitForTimeout(800);
      const filename = `matharia-${name}-${viewport.width}.png`;
      await page.screenshot({ path: `${directory}/${filename}` });
      captures.push({ filename, route, viewport, title: (await page.locator('body').innerText()).slice(0, 600) });
      console.log(`Captured ${filename}`);
    }
    await page.goto('http://127.0.0.1:4175/game/3/1', { waitUntil: 'commit' });
    await page.locator('.game-screen-layout').waitFor();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${directory}/lexcoria-before-${viewport.width}.png` });
  }
  await writeFile(`${directory}/captures.json`, JSON.stringify(captures, null, 2));
} finally { await browser.close(); }
