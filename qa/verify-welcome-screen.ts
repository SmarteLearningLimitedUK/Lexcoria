import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4199';
const path = process.env.ENGLISH_QA_HASH === 'true' ? '/#/' : '/';
const directory = 'qa-artifacts/start-screen';
const engines = process.env.ENGLISH_QA_BROWSER ? [process.env.ENGLISH_QA_BROWSER] : ['chromium', 'webkit'];
assert.ok(engines.every(engine => engine === 'chromium' || engine === 'webkit'));
const captures: { file: string; width: number; height: number; engine: string }[] = [];
await mkdir(directory, { recursive: true });
for (const engine of engines) {
  const browser = await (engine === 'webkit' ? webkit : chromium).launch();
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await page.addInitScript('window.__name = value => value');
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1024, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }, { width: 667, height: 375 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(viewport);
      await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
      await page.getByRole('button', { name: 'Start', exact: true }).waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      const audit = await page.evaluate(() => {
        const welcome = document.querySelector('.lexcoria-welcome')!.getBoundingClientRect();
        const stage = document.querySelector('.iphone-game-stage')!;
        const bounds = stage.getBoundingClientRect();
        const elements = [...document.querySelectorAll<HTMLElement>('.lexcoria-welcome-content > *')].filter(element => getComputedStyle(element).display !== 'none');
        const boxes = elements.map(element => ({ text: element.textContent, rect: element.getBoundingClientRect() }));
        const problems: string[] = [];
        if (Math.abs(bounds.width - innerWidth) > 1 || Math.abs(bounds.height - innerHeight) > 1) problems.push('Stage is still constrained to portrait dimensions');
        if (Math.abs(welcome.width - innerWidth) > 1 || Math.abs(welcome.height - innerHeight) > 1) problems.push('Welcome scene does not fill the viewport');
        for (const { text, rect } of boxes) if (rect.left < -1 || rect.top < -1 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1) problems.push(`Off-screen content: ${text}`);
        for (let index = 1; index < boxes.length; index++) if (boxes[index].rect.top < boxes[index - 1].rect.bottom - 1) problems.push(`Overlapping welcome blocks: ${boxes[index].text}`);
        const button = document.querySelector('.lexcoria-welcome-cta') as HTMLElement;
        if (button.offsetHeight < 48 || button.offsetWidth < 48) problems.push('Start target below 48px');
        if (button.scrollWidth > button.clientWidth + 1 || button.scrollHeight > button.clientHeight + 1) problems.push('Start text clipped');
        if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight) problems.push('Document scrolls');
        return { problems, responsive: stage.getAttribute('data-stage-layout'), broken: [...document.images].filter(image => image.complete && !image.naturalWidth).map(image => image.currentSrc) };
      });
      assert.equal(audit.responsive, 'responsive');
      assert.deepEqual(audit.problems, [], `${engine} ${viewport.width}×${viewport.height}`);
      assert.deepEqual(audit.broken, []);
      const file = `${engine}-${viewport.width}-${viewport.height}.png`;
      await page.screenshot({ path: `${directory}/${file}` });
      captures.push({ file, ...viewport, engine });
      await page.getByRole('button', { name: 'Start', exact: true }).click();
      await page.locator('.avatar-select-screen').waitFor();
      console.log(`PASS ${engine} ${viewport.width}×${viewport.height}: full viewport, no overlapping welcome blocks, Start → avatar selection`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(origin + path);
    await page.evaluate(() => localStorage.setItem('maths_quest_player_v2', JSON.stringify({ playerName: 'Alex' })));
    await page.reload();
    await page.getByRole('button', { name: 'Start', exact: true }).waitFor();
    assert.match(await page.locator('.lexcoria-welcome-copy').innerText(), /Welcome back, Alex/);
    assert.match(await page.locator('.lexcoria-welcome-cta').innerText(), /Continue adventure/);
    await page.getByRole('button', { name: 'Start', exact: true }).focus();
    await page.keyboard.press('Enter');
    await page.locator('.avatar-select-screen').waitFor();
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
}
await writeFile(`${directory}/index.html`, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lexcoria responsive welcome</title><style>body{background:#120b23;color:#fff;font:16px system-ui;padding:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:24px}figure{margin:0}img{max-width:100%;max-height:650px}a{color:#ffe178}</style><h1>Lexcoria · responsive welcome</h1><p>Matharia-format desktop welcome and compact phone layouts. <a href="/">Open the game</a></p><main>${captures.map(capture => `<figure><a href="${capture.file}"><img src="${capture.file}" loading="lazy" alt="${capture.engine} ${capture.width}×${capture.height}"></a><figcaption>${capture.engine} · ${capture.width}×${capture.height}</figcaption></figure>`).join('')}</main></html>`);
console.log(`PASS ${engines.join(', ')}: saved-name greeting and keyboard launch; no runtime errors`);
