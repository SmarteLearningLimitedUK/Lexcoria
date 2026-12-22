import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { READING_MISSIONS } from '../src/systems/content/english/readingMissions';

const browser = await chromium.launch();
const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript('window.__name = value => value');
  page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(60000);
  await page.goto(`${origin}/game/2/2`, { waitUntil: 'commit' });
  const link = page.getByRole('button', { name: 'Link clues', exact: true });
  await link.waitFor();
  await page.getByRole('button', { name: 'Open passage' }).click();
  assert.equal(await link.isDisabled(), true);
  await page.getByRole('button', { name: 'Close passage' }).click();
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 667, height: 375 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport); await page.waitForTimeout(150);
    const buttons = await page.locator('.game-screen-bottom button:visible').evaluateAll(elements => elements.map(element => {
      const rect = element.getBoundingClientRect(); return { left: rect.left, right: rect.right, width: rect.width, height: rect.height };
    }));
    for (let index = 0; index < buttons.length; index++) {
      assert.ok(buttons[index].width >= 48 && buttons[index].height >= 48, `${viewport.width}: small target`);
      if (index) assert.ok(buttons[index].left >= buttons[index - 1].right - 1, `${viewport.width}: overlapping actions`);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await link.click();
  const id = await page.locator('[data-mission-id]').getAttribute('data-mission-id');
  const mission = READING_MISSIONS.inference.find(item => item.id === id)!;
  await page.getByRole('button', { name: mission.claims[0], exact: true }).click();
  await page.getByRole('button', { name: 'Find evidence' }).click();
  await page.getByRole('button', { name: mission.evidence[0], exact: true }).click();
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  await page.getByRole('button', { name: mission.claims[1], exact: true }).click();
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  assert.equal(await page.locator('.reading-mission-scene').getAttribute('data-outcome'), 'success');
  await page.getByRole('button', { name: 'Highlight', exact: true }).click();
  await page.getByRole('button', { name: 'Link clues', exact: true }).waitFor();
  console.log('PASS evidence highlighting, clue-linking, mode return and four responsive action layouts');
} finally { await browser.close(); }
