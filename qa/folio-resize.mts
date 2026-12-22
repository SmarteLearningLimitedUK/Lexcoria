/** Regression check for a long paper taking the space reserved for scenery. */
import { openFolio } from './folio-fixture';
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const { page, engine, dir, env, base, size, close, errors } = await openFolio();
const hash = JSON.parse(await readFile(env.FOLIO_OUTPUT + '/assets.json', 'utf8')).hash;
const visits: object[] = [];
const paper = page.locator('[data-question-id]');
const node = page.locator('.folio-paper[data-folio="trial_of_reading"]');
const snapshot = () => node.evaluate(el => ({
  w: innerWidth, h: innerHeight,
  width: el.clientWidth, height: el.clientHeight,
  backend: el.getAttribute('data-backend'),
  ready: el.getAttribute('data-realm-ready') === 'true',
  renderers: el.querySelectorAll('canvas').length,
  question: document.querySelector('[data-question-id]')?.getAttribute('data-question-id'),
}));
try {
  await page.goto(base + '/game/4/1', { waitUntil: 'domcontentloaded' });
  await node.waitFor({ state: 'attached' });
  const question = await paper.getAttribute('data-question-id');
  assert.ok(question);
  for (const [width, height] of [[768,1024], [320,568], [768,1024], [568,320], [1024,1366], [667,375], [768,1024], [375,640], [768,1024]]) {
    await size({ width, height });
    const collapsed = height <= 650;
    await page.waitForFunction(small => {
      const surface = document.querySelector<HTMLElement>('.folio-paper');
      if (!surface) return false;
      return small ? surface.dataset.backend === 'poster' && surface.querySelectorAll('canvas').length === 0 :
        surface.dataset.realmReady === 'true' && surface.querySelectorAll('canvas').length === 1;
    }, collapsed, { timeout: 20000 });
    await page.waitForTimeout(155);
    const state = await snapshot();
    if (!collapsed && visits.length < 5) await page.screenshot({ path: dir + '/recovered-' + width + '.png' });
    visits.push(state);
    assert.equal(state.question, question);
    assert.equal(state.ready, !collapsed);
    assert.equal(state.renderers, collapsed ? 0 : 1);
    if (collapsed) {
      assert.equal(state.backend, 'poster');
      assert.equal(state.height, 0);
    } else {
      assert.ok(state.height >= 42 && state.width >= 44);
      assert.match(state.backend ?? '', /^web(gl2|gpu)$/);
    }
  }
  assert.deepEqual(errors, []);
  console.log(engine, 'paper, release and recover', visits.length);
  await writeFile(dir + '/control.json', JSON.stringify({ hash, engine, visits }, null, 2));
} catch (error) {
  console.error(await snapshot().catch(() => 'No scenery'));
  await page.screenshot({ path: dir + '/issue.png' });
  throw error;
} finally { await close(); }
