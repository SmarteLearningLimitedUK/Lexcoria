import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { basename, extname, resolve, sep } from 'node:path';
import { chromium, webkit, type Page } from 'playwright';
import { build, createServer } from 'vite';
import { installIOSAccountFixture, QA_ACCOUNT_KEY, QA_AUTH_ORIGIN } from './fixtures/ios-account-fixture';

const origin = 'https://lexcoria-setpieces.invalid';
process.env.VITE_SUPABASE_URL = origin;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = QA_ACCOUNT_KEY;
process.env.VITE_IOS_AUTH_ORIGIN = QA_AUTH_ORIGIN;
const output = process.argv.find(arg => arg.startsWith('--output='))?.slice('--output='.length) || 'qa-artifacts/live-setpieces';
const extendedProfiles = process.argv.includes('--ios-profiles');
const bundle = resolve(output, 'ios-browser-build');
const catalog = await createServer({ mode: 'ios', server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, entries: [] } });
const { ISLANDS } = await catalog.ssrLoadModule('/src/constants.ts') as typeof import('../src/constants');
const { ROYAL_SCENE_ART } = await catalog.ssrLoadModule('/src/design/royalSceneArt.ts') as typeof import('../src/design/royalSceneArt');
const { getGameOrientation } = await catalog.ssrLoadModule('/src/design/gameOrientation.ts') as typeof import('../src/design/gameOrientation');
const { SURGERY_MISSIONS } = await catalog.ssrLoadModule('/src/systems/content/english/varietyMissions.ts') as typeof import('../src/systems/content/english/varietyMissions');
const { WORD_DEFENCE_WAVES } = await catalog.ssrLoadModule('/src/systems/content/english/wordDefence.ts') as typeof import('../src/systems/content/english/wordDefence');
const { PUNCTUATION_MASTERY_QUESTIONS } = await catalog.ssrLoadModule('/src/systems/content/english/satsSpec.ts') as typeof import('../src/systems/content/english/satsSpec');
await catalog.close();
assert.deepEqual(Object.keys(ROYAL_SCENE_ART).sort(), ISLANDS.flatMap(island => island.levels)
  .map(level => level.blueprintKey)
  .filter(Boolean)
  .sort(), 'Every live game must have scene art');
await mkdir(output, { recursive: true });
if (!process.argv.includes('--reuse')) await build({ mode: 'ios', logLevel: 'warn', build: { outDir: bundle } });

const mime: Record<string, string> = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
};
const browser = await (process.argv.includes('--webkit') ? webkit : chromium).launch();
const context = await browser.newContext({ hasTouch: true, deviceScaleFactor: 2, reducedMotion: 'reduce' });
await context.route('**/*', route => {
  const request = new URL(route.request().url());
  if (request.origin !== origin) return route.abort();
  const file = resolve(bundle, extname(request.pathname) ? `.${decodeURIComponent(request.pathname)}` : 'index.html');
  if (!file.startsWith(bundle + sep)) return route.abort();
  return route.fulfill({ path: file, contentType: mime[extname(file)] });
});
await installIOSAccountFixture(context, 'mochi', { origin });
await context.addInitScript({ content: 'window.__name ??= value => value;' });
const page = await context.newPage();
const browserErrors: string[] = [];
page.on('pageerror', error => browserErrors.push(error.message));
page.setDefaultTimeout(12000);

async function openGame(key: string, path: string, viewport: { width: number; height: number }) {
  await page.setViewportSize(viewport);
  await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
  await page.locator(`.game-screen-layout[data-game="${key}"]`).waitFor();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
  await page.evaluate(() => document.fonts.ready);
  const art = ROYAL_SCENE_ART[key];
  if (art) {
    const scene = viewport.width > viewport.height ? art.backgroundLandscape ?? art.background : art.background;
    const stem = (path: string) => basename(path, extname(path));
    await page.evaluate(async ({ backdrop, prop }) => {
      const host = document.querySelector('.game-shell-host');
      if (!host) throw new Error('Missing gameplay shell');
      const style = getComputedStyle(host);
      for (const { css, expected } of [
        { css: style.backgroundImage, expected: backdrop },
        { css: style.getPropertyValue('--lexcoria-royal-setpiece'), expected: prop },
      ]) {
        if (!expected) continue;
        const source = /url\(["']?([^"')]+)["']?\)/.exec(css)?.[1];
        const file = source && new URL(source, location.href).pathname.split('/').at(-1);
        if (!file || file.replace(/-[\w-]{8}\.[^.]+$/, '') !== expected) {
          throw new Error(`Expected scene asset ${expected}, got ${css}`);
        }
        const raster = new Image();
        raster.src = source;
        await raster.decode();
      }
    }, { backdrop: stem(scene), prop: art.setPiece ? stem(art.setPiece) : undefined });
  }
  await settleLayout();
}

async function settleLayout() {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
}

async function inspect(gamePage: Page) {
  return gamePage.evaluate(auditContent => {
    const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const top = rect('[data-testid="shared-top-hud"]');
    const playfield = rect('[data-gameplay-content-viewport]');
    const bottom = rect('[data-testid="shared-bottom-hud"]');
    const dialog = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');
    const problems: string[] = [];
    const rootStyle = getComputedStyle(document.documentElement);
    const safe = (side: string) => Number.parseFloat(rootStyle.getPropertyValue(`--shell-safe-${side}`)) || 0;
    const insideSafeArea = (bounds: DOMRect) => bounds.left >= safe('left') - 2 && bounds.right <= innerWidth - safe('right') + 2 && bounds.top >= safe('top') - 2 && bounds.bottom <= innerHeight - safe('bottom') + 2;
    if (top.top < -1 || bottom.bottom > innerHeight + 1 || playfield.top < top.bottom - 1 || playfield.bottom > bottom.top + 1) problems.push('Playfield crosses a shared HUD boundary');
    if (!insideSafeArea(top)) problems.push('Top HUD is outside the safe area');
    if (document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1) problems.push('Document scrolls');
    if (dialog) {
      const bounds = dialog.getBoundingClientRect();
      if (bounds.top < top.bottom - 1 || bounds.bottom > bottom.top + 1) problems.push('Dialog crosses a shared HUD boundary');
      for (const button of dialog.querySelectorAll('button')) {
        const control = button.getBoundingClientRect();
        if (control.width && (control.top < top.bottom - 1 || control.bottom > bottom.top + 1)) {
          problems.push(`Dialog control crosses a shared HUD boundary: ${button.getAttribute('aria-label') ?? button.textContent?.trim().slice(0, 48)}`);
        }
      }
    }
    for (const control of document.querySelectorAll<HTMLElement>('.game-screen-layout button, .game-screen-layout textarea, .game-screen-layout input, .legend-dock-button')) {
      if (!control.getClientRects().length || control.closest('[role="dialog"]')) continue;
      const bounds = control.getBoundingClientRect();
      const name = control.getAttribute('aria-label') ?? control.textContent?.trim().slice(0, 48);
      if (bounds.width < 1 || bounds.height < 1) continue;
      const zone = control.closest('[data-testid="shared-bottom-hud"]') ? bottom : playfield;
      if (bounds.left < zone.left - 2 || bounds.right > zone.right + 2 || bounds.top < zone.top - 2 || bounds.bottom > zone.bottom + 2) problems.push(`Control outside its zone: ${name}`);
      if (!insideSafeArea(bounds)) problems.push(`Control outside the safe area: ${name}`);
      if (control.tagName === 'BUTTON' && (control.scrollWidth > control.clientWidth + 7 || control.scrollHeight > control.clientHeight + 6)) problems.push(`Control text does not fit: ${name}`);
      if (control.matches(':not(:disabled)') && getComputedStyle(control).pointerEvents !== 'none' && !dialog) {
        const target = document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
        if (!control.contains(target)) problems.push(`Covered control: ${name}`);
      }
    }
    for (const scene of document.querySelectorAll('.setpiece-scenery, .surgery-stitch-tool')) {
      const bounds = scene.getBoundingClientRect();
      if (bounds.width > 0 && (bounds.top < playfield.top - 1 || bounds.bottom > playfield.bottom + 1)) problems.push('Set piece extends outside playfield');
    }
    if (auditContent && !dialog) {
      for (const region of document.querySelectorAll<HTMLElement>('.game-screen-layout, .game-screen-layout *')) {
        if (!region.getClientRects().length || region.closest('.sr-only') || region.matches('input, textarea, select')) continue;
        const style = getComputedStyle(region);
        if (style.visibility === 'hidden') continue;
        const vertical = /^(scroll|auto)$/.test(style.overflowY) && region.scrollHeight > region.clientHeight + 3;
        const horizontal = /^(scroll|auto)$/.test(style.overflowX) && region.scrollWidth > region.clientWidth + 3;
        if (vertical || horizontal) problems.push(`Playfield content scrolls: ${region.className || region.tagName}`);
      }
      const copy = '.game-question-copy, .question-title, .question-subtitle, .manuscript-instruction, .english-punctuation-line, .reading-mission-claim, .mission-clue-pieces, .mission-circuit-node, .adventure-source-sentence, .reading-mission-result';
      for (const container of document.querySelectorAll<HTMLElement>(copy)) {
        if (!container.getClientRects().length) continue;
        const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          const parent = node.parentElement;
          if (!node.textContent?.trim() || !parent?.getClientRects().length || parent.closest('.sr-only')) continue;
          const style = getComputedStyle(parent);
          if (style.visibility === 'hidden' || style.clipPath !== 'none' || style.textOverflow === 'ellipsis') continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const line of range.getClientRects()) {
            if (line.width <= 1 || line.height <= 1) continue;
            if (line.left < playfield.left - 3 || line.right > playfield.right + 3 || line.top < playfield.top - 3 || line.bottom > playfield.bottom + 3) {
              problems.push(`Text outside playfield: ${node.textContent.trim().slice(0, 64)}`);
            }
            for (let ancestor = parent as HTMLElement | null; ancestor && !ancestor.hasAttribute('data-gameplay-content-viewport'); ancestor = ancestor.parentElement) {
              const rectangle = ancestor.getBoundingClientRect();
              const ancestorStyle = getComputedStyle(ancestor);
              const clips = /^(hidden|clip|scroll|auto)$/;
              if ((clips.test(ancestorStyle.overflowX) && (line.right > rectangle.right + 3 || line.left < rectangle.left - 3))
                || (clips.test(ancestorStyle.overflowY) && (line.bottom > rectangle.bottom + 3 || line.top < rectangle.top - 3))) {
                problems.push(`Clipped game text: ${node.textContent.trim().slice(0, 64)}`);
              }
            }
          }
        }
      }
    }
    return [...new Set(problems)];
  }, extendedProfiles);
}

const results: { game: string; view: string; problems: string[] }[] = [];
async function record(game: string, view: string) {
  const problems = await inspect(page);
  results.push({ game, view, problems });
  await page.screenshot({ path: `${output}/${game}-${view}.png`, animations: 'disabled' });
  console.log(`${problems.length ? 'CHECK' : 'PASS'} ${game} ${view} ${problems.join('; ')}`);
}

async function writeGallery() {
  const byGame = new Map<string, typeof results>();
  for (const result of results) {
    const captures = byGame.get(result.game);
    if (captures) captures.push(result);
    else byGame.set(result.game, [result]);
  }
  const headings = ISLANDS.map(island => `<a href="#island-${island.id}">${island.name}</a>`).join(' · ');
  const sections = ISLANDS.map(island => {
    const games = island.levels.map(level => {
      const game = level.blueprintKey!;
      const captures = byGame.get(game);
      if (!captures) return '';
      return `<section id="${game}"><h3>${level.displayName}</h3><div>${captures.map(capture => {
        const file = `${game}-${capture.view}.png`;
        return `<figure><a href="${file}"><img src="${file}" alt="${level.displayName} ${capture.view}" loading="lazy"></a><figcaption>${capture.view}${capture.problems.length ? ' · Review needed' : ''}</figcaption></figure>`;
      }).join('')}</div></section>`;
    }).join('');
    return `<article id="island-${island.id}"><h2>${island.name}</h2>${games}</article>`;
  }).join('');
  await writeFile(`${output}/index.html`, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lexcoria · iOS-target browser QA</title><style>body{font:16px/1.45 system-ui;background:#082733;color:#ffedc5;margin:24px auto;max-width:1160px;padding:0 14px}a{color:#ffe193}article{margin-top:44px}section{border-top:1px solid #94794c;margin-top:24px}section div{display:flex;flex-wrap:wrap;gap:14px}figure{margin:0;max-width:100%}img{display:block;max-width:100%;max-height:540px;width:auto;height:auto}figcaption{text-transform:capitalize}</style><h1>Lexcoria · live game art</h1><p>Scene artwork for all 23 games. Rendered from the iOS-target build with an isolated account. These are browser screenshots, not a native iOS run. Select any image to open the full-resolution PNG.</p><nav>${headings}</nav><main>${sections}</main></html>`);
}

async function withSafeArea(insets: { top?: number; bottom?: number; left?: number; right?: number }, action: () => Promise<void>) {
  const style = await page.addStyleTag({ content: `:root { --shell-safe-top: ${insets.top ?? 0}px; --shell-safe-bottom: ${insets.bottom ?? 0}px; --shell-safe-left: ${insets.left ?? 0}px; --shell-safe-right: ${insets.right ?? 0}px; }` });
  try {
    await settleLayout();
    await action();
  } finally {
    await style.evaluate(element => element.parentNode?.removeChild(element));
    await settleLayout();
  }
}

async function moveWord(token: number, category: number) {
  const source = await page.locator(`.word-class-word-bank [data-token-id="${token}"]`).boundingBox();
  const target = await page.locator(`[data-sort-target="${category}"]`).boundingBox();
  assert.ok(source && target);
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
  await page.mouse.up();
  assert.equal(await page.locator(`[data-sort-target="${category}"] [data-token-id="${token}"]`).count(), 1);
}

try {
  const filters = process.argv.slice(2).filter(arg => !arg.startsWith('--'));
  const games = ISLANDS.flatMap(island => island.levels.map(level => ({ key: level.blueprintKey!, path: `/game/${island.id}/${level.id}` })));
  assert.equal(games.length, 23);
  for (const game of games.filter(game => !filters.length || filters.includes(game.key))) {
    const wide = getGameOrientation(game.key).preferred === 'landscape';
    for (const compact of [false, true]) {
      const size = wide ? compact ? { width: 667, height: 375 } : { width: 844, height: 390 }
        : compact ? { width: 320, height: 568 } : { width: 390, height: 844 };
      await openGame(game.key, game.path, size);
      assert.equal(await page.locator('html').getAttribute('data-app-target'), 'ios');
      await record(game.key, compact ? 'compact' : 'standard');
      if (!extendedProfiles && !compact && ['sentence_surgery', 'word_class_wars', 'trial_of_reading'].includes(game.key)) {
        await withSafeArea(wide ? { bottom: 21, left: 44, right: 44 } : { top: 44, bottom: 34 }, async () => {
          assert.deepEqual(await inspect(page), [], 'Simulated safe areas keep HUDs and controls separated');
        });
      }
      if (!compact && game.key === 'word_class_wars') {
        const waveId = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
        const wave = WORD_DEFENCE_WAVES.find(item => item.id === waveId)!;
        assert.equal(await page.locator('.adventure-source-sentence').innerText(), wave.sentence);
        assert.ok(await page.locator('.adventure-source-sentence').isVisible());
        for (const [token, category] of wave.answer.entries()) await moveWord(token, category);
        await record(game.key, 'loaded');
        await page.getByRole('button', { name: 'Fire towers', exact: true }).click();
        assert.equal(await page.locator('[data-puzzle-id]').getAttribute('data-result'), 'success');
      }
      if (extendedProfiles && compact && game.key === 'word_class_wars') {
        const stage = page.locator('[data-puzzle-id]');
        for (let waveIndex = 0; waveIndex < WORD_DEFENCE_WAVES.length; waveIndex++) {
          const waveId = await stage.getAttribute('data-puzzle-id');
          if (waveId === 'defence-possessive') break;
          const wave = WORD_DEFENCE_WAVES.find(item => item.id === waveId)!;
          for (const [token, category] of wave.answer.entries()) await moveWord(token, category);
          await page.getByRole('button', { name: 'Fire towers', exact: true }).click();
          await page.waitForFunction(previous => document.querySelector('[data-puzzle-id]')?.getAttribute('data-puzzle-id') !== previous, waveId);
          await settleLayout();
        }
        assert.equal(await stage.getAttribute('data-puzzle-id'), 'defence-possessive');
        await record(game.key, 'long-tower-labels');
      }
      if (!compact && game.key === 'evidence_hunter') {
        await page.getByRole('button', { name: 'Open passage', exact: true }).click();
        const passage = page.getByRole('dialog');
        await passage.waitFor();
        await passage.locator('.reading-scroll-panel button').first().click();
        await passage.getByRole('button', { name: 'Next page' }).click();
        await page.getByText('Page 2 of', { exact: false }).waitFor();
        await record(game.key, 'passage');
        await passage.getByRole('button', { name: 'Close passage' }).click();
        assert.match(await page.locator('.game-question-copy').innerText(), /Selected: 1/i);
      }
      if (!compact && game.key === 'punctuation_mastery') {
        const questionId = await page.locator('[data-question-id]').getAttribute('data-question-id');
        const question = PUNCTUATION_MASTERY_QUESTIONS.find(item => item.id === questionId)!;
        await page.getByRole('button', { name: 'Write instead' }).click();
        await page.getByRole('textbox', { name: 'Your punctuated sentence' }).fill(question.parts.map(part => typeof part === 'string' ? part : part.correct).join(''));
        await record(game.key, 'writing');
        await page.getByRole('button', { name: 'Submit', exact: true }).click();
        await page.getByText('Correct!', { exact: true }).first().waitFor();
      }
      if (extendedProfiles && compact && game.key === 'fact_or_fiction_forge') {
        for (const label of ['Supported', 'Contradicted']) {
          const lines = await page.getByRole('button', { name: label, exact: true }).evaluate(button => {
            const range = document.createRange();
            range.selectNodeContents(button);
            return range.getClientRects().length;
          });
          assert.equal(lines, 1, `Compact evidence verdict must not split the word ${label}`);
        }
        await page.getByRole('button', { name: 'Fact or opinion', exact: true }).click();
        await page.locator('.lexcoria-statement-table').waitFor();
        await settleLayout();
        await record(game.key, 'statement-table-compact');
      }
      if (game.key !== 'sentence_surgery') continue;
      const missionStage = page.locator('[data-mission-id]');
      const firstId = await missionStage.getAttribute('data-mission-id');
      const first = SURGERY_MISSIONS.find(item => item.id === firstId)!;
      await page.getByRole('button', { name: compact ? first.diagnosis[0] : first.diagnosis[1], exact: true }).click();
      await page.getByRole('button', { name: 'Confirm diagnosis' }).click();
      const answer = page.getByRole('textbox', { name: 'Repaired sentence' });
      await record(game.key, compact ? 'draft-compact' : 'draft-standard');
      await answer.fill(first.pieces.join(' '));
      if (!compact) {
        await page.setViewportSize({ width: 844, height: 390 });
        await settleLayout();
        assert.equal(await answer.inputValue(), first.pieces.join(' '));
        await record(game.key, 'rotated-draft');
        await page.setViewportSize(size);
        await settleLayout();
      }
      await page.getByRole('button', { name: 'Repair sentence' }).click();
      assert.equal(await missionStage.getAttribute('data-result'), compact ? 'correct' : 'incorrect');
      assert.ok(await page.locator('.surgery-stitch-tool').count());
      if (!compact) await record(game.key, 'incorrect-feedback');
      if (compact && extendedProfiles) await record(game.key, 'correct-feedback');
      if (!compact && extendedProfiles) {
        await page.waitForFunction(previous => document.querySelector('[data-mission-id]')?.getAttribute('data-mission-id') !== previous, firstId);
        const missionId = await missionStage.getAttribute('data-mission-id');
        const mission = SURGERY_MISSIONS.find(item => item.id === missionId)!;
        await page.getByRole('button', { name: mission.diagnosis[0], exact: true }).click();
        await page.getByRole('button', { name: 'Confirm diagnosis' }).click();
        await answer.fill(mission.pieces.join(' '));
        await answer.blur();
        await record(game.key, 'ready-to-stitch');
      }
    }
    if (extendedProfiles) {
      const profiles = [
        { name: 'notch', viewport: wide ? { width: 844, height: 390 } : { width: 390, height: 844 }, insets: wide ? { left: 47, right: 47, bottom: 21 } : { top: 47, bottom: 34 } },
        { name: 'large', viewport: wide ? { width: 932, height: 430 } : { width: 430, height: 932 }, insets: wide ? { left: 59, right: 59, bottom: 21 } : { top: 59, bottom: 34 } },
        { name: 'tablet', viewport: { width: 768, height: 1024 }, insets: { top: 24, bottom: 20 } },
      ];
      if (getGameOrientation(game.key).preferred === 'adaptive') {
        profiles.push({ name: 'adaptive-landscape', viewport: { width: 844, height: 390 }, insets: { left: 47, right: 47, bottom: 21 } });
      }
      for (const profile of profiles) {
        await openGame(game.key, game.path, profile.viewport);
        await withSafeArea(profile.insets, () => record(game.key, profile.name));
      }
    }
  }
  assert.deepEqual(browserErrors, []);
  assert.deepEqual(results.filter(result => result.problems.length), []);
} finally {
  await writeFile(`${output}/layout-report${process.argv.includes('--webkit') ? '-webkit' : ''}.json`, JSON.stringify({ results, browserErrors }, null, 2));
  if (!process.argv.slice(2).some(arg => !arg.startsWith('--'))) await writeGallery();
  await browser.close();
}
