/** Keep whole rows tappable with five answers, through selection and rotation. */
import { openFolio } from './folio-fixture';
import { inspectPlayfield } from './folio-layout';
import { makeReadingQuestions } from '../src/systems/content/english/assessmentQuestions';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import type { Locator } from 'playwright';

const { env, engine, dir, page, base, size, errors, saved, close } = await openFolio();
const { hash } = JSON.parse(await readFile(env.FOLIO_OUTPUT + '/assets.json', 'utf8'));
const visits: object[] = [];
const tray = page.locator('.revision-paper-options');
const answers = tray.locator('.sats-answer-btn');
const field = page.locator('[data-question-id]');
const button = (name: string) => page.getByRole('button', { name, exact: true });
const dimensions = [[1366,1024], [1024,1366], [1024,768], [768,1024], [700,900], [720,960],
  [900,1024], [820,1180], [1180,820], [900,900], [700,700]];

async function reach(item: Locator) {
  for (let turn = 0; turn < 5; turn++) {
    const hidden = await item.evaluate(el => {
      const b = el.closest('.revision-paper-options')!.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return r.top < b.top - 1 ? -1 : r.bottom > b.bottom + 1 ? 1 : 0;
    });
    if (!hidden) return;
    const arrow = button(hidden > 0 ? 'Next choices' : 'Previous choices');
    assert(await arrow.isEnabled());
    await arrow.tap();
    await page.waitForTimeout(100);
  }
  assert.fail('Choice was unreachable');
}

async function samples() {
  const box = document.querySelector<HTMLElement>('.revision-paper-options')!;
  const stage = document.querySelector<HTMLElement>('.folio-paper')!;
  const items = [...box.querySelectorAll<HTMLButtonElement>('.sats-answer-btn')];
  const observations = [];
  for (let i = 0; i < 14; i++) {
    await new Promise(resolve => requestAnimationFrame(resolve));
    const bounds = box.getBoundingClientRect();
    const paged = box.dataset.paged === 'true';
    const visible = items.filter(el => {
      const r = el.getBoundingClientRect();
      return !paged || (r.bottom > bounds.top + 1 && r.top < bounds.bottom - 1);
    });
    const stable = visible.length > 0 && visible.every(el => {
      const r = el.getBoundingClientRect();
      return r.height >= 43.95 && r.width >= 43.95 && r.top >= bounds.top - 1 && r.bottom <= bounds.bottom + 1
        && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
    observations.push({ sheet: box.clientHeight, content: box.scrollHeight, book: stage.clientHeight,
      stable, visible: visible.length, paged, choiceCount: items.length });
  }
  return observations;
}

try {
  await page.addInitScript(() => {
    let seed = Number(new URL(location.href).searchParams.get('seed')) || 1;
    Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  });
  for (const id of ['paper-r-38', 'paper-r-36']) {
    const question = makeReadingQuestions().find(q => q.id === id);
    assert.ok(question?.type === 'evidence');
    const correct = question.answerIndices.map(i => question.sentences[i]);
    // Renderers consume different amounts of randomness during launch.
    // Use the real shuffle and confirm the question identity before testing.
    const seeds = id === 'paper-r-38' ? [238,61,222] : [59,201,203];
    await size({ width: 1366, height: 1024 });
    for (const seed of [...seeds, ...Array.from({ length: 160 }, (_, i) => i + 1)]) {
      await page.goto(base + '/game/4/1?seed=' + seed, { waitUntil: 'domcontentloaded' });
      await field.waitFor();
      if (await field.getAttribute('data-question-id') === id) break;
      await saved();
    }
    assert.equal(await field.getAttribute('data-question-id'), id);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    for (const [width, height] of dimensions) {
      await size({ width, height });
      await page.waitForTimeout(370);
      const frames = await page.evaluate(samples);
      const state = frames.at(-1)!;
      const checked = await page.evaluate(inspectPlayfield);
      const issues = [...checked.violations, ...checked.notes, ...errors];
      const layouts = new Set(frames.map(x => [x.paged, x.sheet, x.content].join('/')));
      const faults = frames.filter(x => (!x.paged && x.content > x.sheet + 1) || !x.stable || x.choiceCount !== 5);
      console.log(id, width, height, state.visible, 'visible');
      if (faults.length || issues.length || width === 1366 || width === 768 || width === 700 || height === 768) {
        await page.screenshot({ path: dir + '/' + id + '-' + width + 'x' + height + '.png' });
      }
      assert.deepEqual(issues, []);
      assert.deepEqual(faults, []);
      assert.equal(layouts.size, 1, 'Choice area changed between animation frames');
      if (width >= 768 && height >= 768) assert.equal(state.visible, 5);
      for (let index = 0; index < 5; index++) {
        const item = answers.nth(index);
        await reach(item);
        await item.tap();
        assert.equal(await item.getAttribute('aria-pressed'), 'true');
        await item.tap();
        assert.equal(await item.getAttribute('aria-pressed'), 'false');
      }
      await reach(answers.first());
      visits.push({ id, width, height, frames: frames.length, state, issues, taps: 10 });
    }
    for (const [index, label] of correct.entries()) {
      const [width, height] = dimensions[index];
      await size({ width, height });
      await page.waitForTimeout(400);
      await reach(button(label));
      await button(label).tap();
      assert.equal(await tray.locator('[aria-pressed=true]').count(), index + 1);
    }
    await button('Submit').tap();
    await page.locator('.revision-question-meta').filter({ hasText: /Correct!/ }).waitFor();
    assert.equal(await tray.locator('[aria-pressed=true]').count(), correct.length);
    assert.deepEqual(errors, []);
    await saved();
  }
  await writeFile(dir + '/control.json', JSON.stringify({ hash, engine, visits, errors }, null, 2));
} finally { await close(); }
