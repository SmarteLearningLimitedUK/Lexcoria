/** Exercise quick and deliberately delayed compatibility clicks on both
 * the source tile and its destination. Run against the iOS web build. */
import { openFolio } from './folio-fixture';
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const { env, engine, dir, page, base, size, errors, saved, close } = await openFolio();
const { hash } = JSON.parse(await readFile(env.FOLIO_OUTPUT + '/assets.json', 'utf8'));
const trials: object[] = [];
const tokens = page.locator('.story-dispatch-event');
const slots = page.locator('.lexcoria-sequence-slot');

async function delayNextClick() {
  await page.evaluate(() => {
    window.addEventListener('click', () => {
      // Only the automated browser is stalled. A busy frame formerly let
      // the follow-up click undo the selection committed on pointer-up.
      const end = performance.now() + 580;
      while (performance.now() < end) { /* Simulate a blocked main thread. */ }
    }, { capture: true, once: true });
  });
}

try {
  for (const [width, height] of [[667,375], [375,667], [568,320], [390,844]]) {
    await size({ width, height });
    await page.goto(base + '/game/4/3', { waitUntil: 'domcontentloaded' });
    await slots.first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');

    for (let index = 0; index < 24; index++) {
      const source = tokens.nth(index % 4);
      const position = Math.floor(index / 4) % 4;
      const slot = slots.nth(position);
      const label = (await source.textContent())!.trim();
      const pointer = index === 23 ? 'keyboard' : index === 22 ? 'mouse' : 'touch';
      const activate = (control: typeof slot) => pointer === 'keyboard' ? control.press('Enter')
        : pointer === 'mouse' ? control.click() : control.tap();
      if (index === 0) await delayNextClick();
      await activate(source);
      assert.equal(await source.getAttribute('aria-pressed'), 'true', 'Event stayed selected');
      await activate(slot);
      assert.equal(await tokens.count(), 3);
      assert.equal(await slot.getAttribute('aria-label'), 'Position ' + (position + 1) + ': ' + label);
      if (index === 1) await delayNextClick();
      await activate(slot);
      assert.equal(await slot.getAttribute('aria-pressed'), 'true', 'Placed event stayed selected');
      await activate(slot);
      assert.equal(await tokens.count(), 4);
      assert.equal(await slot.getAttribute('aria-label'), 'Position ' + (position + 1) + ': empty');
      assert.equal(await tokens.filter({ hasText: label }).count(), 1);
      trials.push({ width, height, index, position, label, pointer, delayed: index < 2 });
    }
    await saved();
    console.log(engine, width, height, trials.length, 'transactions');
  }
  assert.deepEqual(errors, []);
  assert.equal(trials.length, 96);
  await writeFile(dir + '/control.json', JSON.stringify({ hash, engine, trials, errors }, null, 2));
} finally { await close(); }
