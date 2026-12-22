import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { SUMMIT_MISSIONS } from '../src/systems/content/english/varietyMissions';

const browser = await chromium.launch();
const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript('window.__name = value => value');
  page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(60000);
  await page.goto(`${origin}/game/2/4`, { waitUntil: 'commit' });
  const stage = page.locator('[data-mission-id]');
  const id = await stage.getAttribute('data-mission-id');
  const mission = SUMMIT_MISSIONS.find(item => item.id === id)!;
  const lives = await page.locator('.legend-hud-lives').getAttribute('aria-label');
  await page.getByRole('button', { name: 'Open passage' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  assert.equal(await dialog.locator('input, textarea, [contenteditable="true"]').count(), 0);
  assert.equal(await dialog.getByRole('button', { name: 'Practise writing a summary' }).count(), 0);
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 667, height: 375 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport); await page.waitForTimeout(150);
    const fits = await dialog.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth;
    });
    assert.ok(fits, `${viewport.width}x${viewport.height}: passage outside viewport`);
  }
  await dialog.getByRole('button', { name: 'Close passage' }).click();
  assert.equal(await stage.getAttribute('data-result'), 'playing');
  assert.equal(await page.locator('.legend-hud-lives').getAttribute('aria-label'), lives);
  for (const fact of mission.essential) await stage.locator(`[data-fact-id="${fact}"]`).click();
  await page.getByRole('button', { name: /Tap or swipe up to climb/ }).press('ArrowUp');
  assert.equal(await stage.getAttribute('data-result'), 'correct');
  console.log('PASS Summit passage, essential details and climb without free-text input');
} finally { await browser.close(); }
