import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const reference = process.env.MATHARIA_QA_URL || 'http://127.0.0.1:4182';
const directory = 'qa-artifacts/typography-comparison';
await mkdir(directory, { recursive: true });
const browser = await chromium.launch();
const measurements: unknown[] = [];
try {
  const page = await browser.newPage();
  await page.addInitScript('window.__name = value => value');
  const measure = async (selector: string) => page.locator(selector).filter({ visible: true }).first().evaluate(element => {
    const style = getComputedStyle(element);
    const stage = element.closest<HTMLElement>('.iphone-game-stage');
    const scale = stage ? stage.getBoundingClientRect().width / stage.offsetWidth : 1;
    return { family: style.fontFamily.split(',')[0].replaceAll('"', ''), weight: style.fontWeight, size: parseFloat(style.fontSize) * scale };
  });
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 1180, height: 820 }, { width: 667, height: 375 }]) {
    await page.setViewportSize(viewport);
    await page.goto(`${reference}/game/3/1`, { waitUntil: 'commit' });
    await page.locator('.iphone-game-stage').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
    const start = page.locator('[data-dialog-primary]:visible').first();
    if (await start.count()) await start.click();
    const expected = { question: await measure('.game-question-copy'), label: await measure('.legend-hud-label'), body: await measure('.legend-hud-title'), dock: await measure('.legend-dock-button span') };
    if ([390, 1180].includes(viewport.width)) await page.screenshot({ path: `${directory}/matharia-${viewport.width}.png` });
    await page.goto(`${origin}/game/3/5`, { waitUntil: 'commit' });
    await page.locator('[data-puzzle-id]').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
    const actual = { question: await measure('.game-question-copy'), label: await measure('.legend-hud-label'), body: await measure('.adventure-source-sentence, .adventure-landscape-source'), dock: await measure('.legend-dock-button span'), answer: await measure('.adventure-token') };
    for (const role of ['question', 'label', 'body', 'dock'] as const) {
      assert.equal(actual[role].family, expected[role].family, `${viewport.width} ${role} family`);
      assert.equal(actual[role].weight, expected[role].weight, `${viewport.width} ${role} weight`);
      assert.ok(Math.abs(actual[role].size - expected[role].size) < .2, `${viewport.width} ${role}: ${actual[role].size} vs Matharia ${expected[role].size}`);
    }
    assert.ok(Math.abs(actual.answer.size - expected.question.size) < .2, 'Answer uses Matharia 22px role');
    if ([390, 1180].includes(viewport.width)) await page.screenshot({ path: `${directory}/lexcoria-${viewport.width}.png` });
    measurements.push({ viewport, expected, actual });
    console.log(`PASS ${viewport.width}: Matharia font family, weight and rendered 17/19/22px roles match`);
  }
} finally { await browser.close(); }
await writeFile(`${directory}/measurements.json`, JSON.stringify(measurements, null, 2));
await writeFile(`${directory}/index.html`, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Matharia typography comparison</title><style>body{margin:0;background:#091b34;color:#fff4cc;font:16px system-ui}main{max-width:1600px;margin:auto;padding:24px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:20px}figure{margin:0}img{width:100%;height:auto}figcaption{padding:12px}a{color:#8cddff}@media(max-width:700px){.pair{grid-template-columns:1fr}}</style><main><h1>Matharia → Voice Switch Vault</h1><p>Actual running-game captures. Same Fredoka Variable 600; labels 17px, body 19px, questions and answer tiles 22px. Colours and gameplay are unchanged.</p>${[390, 1180].map(width => `<h2>${width === 390 ? 'Phone' : 'Desktop'}</h2><div class="pair"><figure><figcaption>Matharia reference</figcaption><img src="matharia-${width}.png" alt="Actual Matharia typography"></figure><figure><figcaption>Lexcoria — Voice Switch Vault</figcaption><img src="lexcoria-${width}.png" alt="Lexcoria matching typography"></figure></div>`).join('')}<p><a href="/game/3/5">Play Voice Switch Vault</a></p></main></html>`);
