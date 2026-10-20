import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { WORD_DEFENCE_WAVES } from '../src/systems/content/english/wordDefence';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const directory = 'qa-artifacts/matharia-comparison';
await mkdir(directory, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.addInitScript('window.__name = value => value');
  const open = async (route: string) => {
    await page.goto(origin + route, { waitUntil: 'commit' });
    await page.bringToFront();
    await page.locator('.action-game-layout').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.locator('[data-hero-ready="true"]').waitFor();
    await page.waitForTimeout(1400);
  };
  for (const viewport of [{ width: 1180, height: 820 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    for (const [name, route] of [['clause', '/game/3/1'], ['defence', '/game/3/2']]) {
      await open(route);
      await page.screenshot({ path: `${directory}/lexcoria-${name}-${viewport.width}.png` });
    }
    const identity = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
    const puzzle = WORD_DEFENCE_WAVES.find(question => question.id === identity)!;
    for (const [token, category] of puzzle.answer.entries()) {
      const source = await page.locator(`[data-token-id="${token}"]`).boundingBox();
      const target = await page.locator(`[data-sort-target="${category}"]`).boundingBox();
      if (!source || !target) throw new Error('Missing live tower or word');
      await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2); await page.mouse.down();
      await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 8 }); await page.mouse.up();
    }
    await page.getByRole('button', { name: 'Fire towers', exact: true }).click();
    await page.locator('[data-outcome="firing"]').waitFor();
    await page.waitForTimeout(270);
    await page.screenshot({ path: `${directory}/lexcoria-barrage-${viewport.width}.png` });
  }
} finally { await browser.close(); }

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Matharia → Lexcoria • visual comparison</title><style>
*{box-sizing:border-box}body{margin:0;background:#071426;color:#edf6ff;font:16px/1.5 system-ui,sans-serif}main{max-width:1800px;margin:auto;padding:32px 24px}h1{font-size:clamp(26px,4vw,46px);margin:0 0 8px}h2{margin:36px 0 8px}p{color:#c4d5e9;max-width:900px}nav{display:flex;gap:12px;flex-wrap:wrap;margin:24px 0}button,a{font:inherit;color:#edf6ff;background:#145788;border:1px solid #7de2ff;border-radius:8px;padding:12px 18px;min-height:48px;cursor:pointer}button[aria-pressed=true]{background:#ffd659;color:#12213f;border-color:#fff0aa}.comparison{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.pair{grid-template-columns:repeat(2,minmax(0,1fr))}figure{margin:0;min-width:0}figcaption{padding:10px 0;color:#ffe39a;font-weight:650}figure img{display:block;width:100%;height:auto;border:1px solid #466986;border-radius:8px;background:#102744}body[data-size=390] figure img{max-width:390px;margin:auto}section>p{margin-top:0}footer{margin-top:40px;border-top:1px solid #34516c;padding-top:20px;color:#bcd1e4}@media(max-width:800px){.comparison,.pair{grid-template-columns:1fr}main{padding:20px 14px}}
</style></head><body data-size="1180"><main><h1>Matharia → Lexcoria</h1><p>Actual running-game captures, not mock-ups. The reference was inspected read-only. Desktop: 1180×820. Phone: 390×844.</p><nav><button data-width="1180" aria-pressed="true">Desktop comparison</button><button data-width="390" aria-pressed="false">iPhone comparison</button><a href="/game/3/1">Play bridge construction</a><a href="/game/3/2">Play tower defence</a></nav>
<section><h2>Construction: from floating prop to playable crossing</h2><p>Reference: material-rich scenery and an active construction workspace. Lexcoria: a canyon crossing, draggable clause stones, individually constructed spans and a grounded hero who advances only after a correct build.</p><div class="comparison"><figure><figcaption>Matharia — Area Architect</figcaption><img data-template="matharia-construction-SIZE.png" src="matharia-construction-1180.png" alt="Actual Matharia construction game"></figure><figure><figcaption>Lexcoria — before this pass</figcaption><img data-template="lexcoria-before-SIZE.png" src="lexcoria-before-1180.png" alt="Previous Lexcoria flat bridge prop and worksheet panel"></figure><figure><figcaption>Lexcoria — bridge construction now</figcaption><img data-template="lexcoria-clause-SIZE.png" src="lexcoria-clause-1180.png" alt="New Clause Crusher canyon construction game"></figure></div></section>
<section><h2>Defence: words become the tower loadout</h2><p>The same Matharia character artwork and current garden environment are used here. Words load physical quill towers; a correct loadout launches a barrage and defeats the wave. A wrong loadout causes a breach and costs a heart. Lexcoria remains untimed and turn-based.</p><div class="comparison"><figure><figcaption>Matharia — Maths vs Zombies</figcaption><img data-template="matharia-defence-SIZE.png" src="matharia-defence-1180.png" alt="Actual Matharia defence reference"></figure><figure><figcaption>Lexcoria — load the towers</figcaption><img data-template="lexcoria-defence-SIZE.png" src="lexcoria-defence-1180.png" alt="Lexcoria word-class tower loading"></figure><figure><figcaption>Lexcoria — live barrage frame</figcaption><img data-template="lexcoria-barrage-SIZE.png" src="lexcoria-barrage-1180.png" alt="Actual Lexcoria tower attack animation"></figure></div></section>
<section><h2>Battle and artillery references</h2><div class="comparison pair"><figure><figcaption>Matharia — Place Value Panic battle</figcaption><img data-template="matharia-battle-SIZE.png" src="matharia-battle-1180.png" alt="Matharia character scale and battle arena"></figure><figure><figcaption>Matharia — Angle Arena artillery</figcaption><img data-template="matharia-artillery-SIZE.png" src="matharia-artillery-1180.png" alt="Matharia artillery game reference"></figure></div></section>
<footer>Scope: two rebuilt action modes, five new English raster assets, shared machinery replacement and richer shared environments. This is not a claim that every mini-game is now a bespoke action game. Captured locally; nothing deployed. Existing curriculum, access gates and saves are preserved.</footer></main><script>document.querySelectorAll('[data-width]').forEach(button=>button.addEventListener('click',()=>{const width=button.dataset.width;document.body.dataset.size=width;document.querySelectorAll('[data-width]').forEach(option=>option.setAttribute('aria-pressed',String(option===button)));document.querySelectorAll('[data-template]').forEach(image=>image.src=image.dataset.template.replace('SIZE',width));}));</script></body></html>`;
await writeFile(`${directory}/index.html`, html);
console.log(`Comparison gallery ready at ${origin}/${directory}/index.html`);
