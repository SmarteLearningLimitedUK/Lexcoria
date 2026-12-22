import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch();
const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
try {
  const page = await browser.newPage({ viewport: { width: 667, height: 375 } });
  await page.addInitScript('window.__name = value => value');
  page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(60000);
  for (let attempt = 0; attempt < 100; attempt++) {
    await page.goto(`${origin}/game/2/6`, { waitUntil: 'commit' });
    await page.locator('.game-question-card').waitFor();
    const layout = await page.evaluate(() => {
      const shell = document.querySelector('.game-screen-layout')!.getBoundingClientRect();
      const mainElement = document.querySelector<HTMLElement>('.game-screen-main')!;
      const bottom = document.querySelector('.game-screen-bottom')!.getBoundingClientRect();
      const main = getComputedStyle(mainElement).display === 'contents' ? DOMRect.fromRect({ x: shell.x, y: shell.y, width: shell.width, height: Math.max(0, bottom.top - shell.top) }) : mainElement.getBoundingClientRect();
      const card = document.querySelector<HTMLElement>('.game-question-card')!;
      const question = card.getBoundingClientRect();
      return { shell: shell.toJSON(), main: main.toJSON(), question: question.toJSON(), text: card.innerText, clipped: card.scrollHeight > card.clientHeight + 6 };
    });
    if (!(layout.question.top >= layout.shell.top - 1 && layout.question.bottom <= layout.main.bottom + 1 && !layout.clipped)) {
      await page.screenshot({ path: 'qa-artifacts/detective-overflow.png' });
      assert.fail(JSON.stringify(layout));
    }
  }
  console.log('PASS 100 random Text Detective questions fit short landscape');
} finally { await browser.close(); }
