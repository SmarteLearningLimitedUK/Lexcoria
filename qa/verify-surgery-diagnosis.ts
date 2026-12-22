import assert from 'node:assert/strict';
import { chromium, type Page } from 'playwright';
import { SURGERY_MISSIONS } from '../src/systems/content/english/varietyMissions';

const browser = await chromium.launch();
const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
async function assemble(page: Page, pieces: string[]) {
  assert.equal(await page.locator('textarea, input:not([type="hidden"])').count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Type answer' }).count(), 0);
  for (const [index, piece] of pieces.entries()) {
    await page.getByRole('group', { name: 'Scrambled sentence parts' }).getByRole('button', { name: piece, exact: true }).click();
    await page.locator(`.campaign-sentence-sockets [data-placement-target="${index}"]`).click();
  }
  await page.getByRole('button', { name: 'Run press' }).click();
}
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript('window.__name = value => value');
  page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(60000);
  await page.goto(`${origin}/game/1/4`, { waitUntil: 'commit' });
  const stage = page.locator('[data-mission-id]');
  await stage.waitFor();
  const firstId = await stage.getAttribute('data-mission-id');
  const first = SURGERY_MISSIONS.find(item => item.id === firstId)!;
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 667, height: 375 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport); await page.waitForTimeout(150);
    const issues = await page.evaluate(() => {
      const top = document.querySelector('[data-testid="shared-top-hud"]')!.getBoundingClientRect();
      const bottom = document.querySelector('[data-testid="shared-bottom-hud"]')!.getBoundingClientRect();
      return [...document.querySelectorAll<HTMLElement>('.mission-diagnosis-board button')].flatMap(button => {
        const rect = button.getBoundingClientRect();
        return rect.width < 48 || rect.height < 48 || rect.top < top.bottom - 1 || rect.bottom > bottom.top + 1 || button.scrollHeight > button.clientHeight + 1 ? [button.innerText] : [];
      });
    });
    assert.deepEqual(issues, [], `${viewport.width}x${viewport.height}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: first.diagnosis[1], exact: true }).click();
  await page.getByRole('button', { name: 'Confirm diagnosis' }).click();
  await assemble(page, first.pieces);
  assert.equal(await stage.getAttribute('data-result'), 'incorrect');
  await page.waitForFunction(previous => document.querySelector('[data-mission-id]')?.getAttribute('data-mission-id') !== previous, firstId);
  const nextId = await stage.getAttribute('data-mission-id');
  const next = SURGERY_MISSIONS.find(item => item.id === nextId)!;
  await page.getByRole('button', { name: next.diagnosis[0], exact: true }).click();
  await page.getByRole('button', { name: 'Confirm diagnosis' }).click();
  await assemble(page, next.pieces);
  assert.equal(await stage.getAttribute('data-result'), 'correct');
  console.log('PASS diagnosis and tile assembly scored together, no text entry, incorrect feedback and four layouts');
} finally { await browser.close(); }
