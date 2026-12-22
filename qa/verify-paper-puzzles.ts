import assert from 'node:assert/strict';
import { chromium, webkit, type Page } from 'playwright';
import { STATEMENT_TABLE_ROUNDS, TENSE_MATCHING_ROUNDS } from '../src/systems/content/english/paperPuzzles';

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const browser = await (process.env.ENGLISH_QA_BROWSER === 'webkit' ? webkit : chromium).launch();
const connect = async (page: Page, sourceId: string, targetId = sourceId) => {
  await page.locator(`[data-source-id="${sourceId}"]`).click();
  await page.locator(`[data-match-target="${targetId}"]`).click();
};
const sourceIds = (page: Page) => page.locator('[data-source-id]').evaluateAll(buttons => buttons.map(button => (button as HTMLElement).dataset.sourceId!));
const open = async (page: Page, route: string) => {
  await page.goto(`${origin}${route}`);
  if (route === '/game/1/2') await page.getByRole('button', { name: 'Connections', exact: true }).click();
  if (route === '/game/4/4') await page.getByRole('button', { name: 'Fact or opinion', exact: true }).click();
  await page.locator('.lexcoria-paper-puzzle-main').waitFor();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
};

try {
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }, { width: 667, height: 375 }, { width: 844, height: 390 }]) {
    const page = await browser.newPage({ viewport });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const route of ['/game/1/2', '/game/4/4']) {
      await open(page, route);
      const layout = await page.evaluate(() => {
        const main = document.querySelector('.game-screen-main')!.getBoundingClientRect();
        const question = document.querySelector('.game-question-card')!;
        return {
          width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight,
          questionClipped: question.scrollHeight > question.clientHeight + 2,
          main: { top: main.top, bottom: main.bottom },
          panels: [...document.querySelectorAll('.lexcoria-connection-workspace, .lexcoria-statement-table, .lexcoria-paper-puzzle-status, .lexcoria-paper-puzzle-feedback')].filter(element => element.getClientRects().length).map(element => {
            const rect = element.getBoundingClientRect();
            return { top: rect.top, bottom: rect.bottom };
          }),
          controls: [...document.querySelectorAll('.lexcoria-paper-puzzle-main button')].map(button => {
            const rect = button.getBoundingClientRect();
            return { top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height, clipped: button.scrollHeight > button.clientHeight + 2 };
          }),
        };
      });
      assert.ok(layout.width <= viewport.width + 1 && layout.height <= viewport.height + 1, `${route}: page overflows`);
      assert.ok(!layout.questionClipped, `${route}: instructions clipped`);
      for (const control of layout.controls) {
        assert.ok(control.height >= 48 && control.width >= 48, `${route}: touch target too small`);
        assert.ok(control.top >= layout.main.top - 1 && control.bottom <= layout.main.bottom + 1 && !control.clipped, `${route}: answer clipped or outside playfield`);
      }
      for (const panel of layout.panels) assert.ok(panel.top >= layout.main.top - 1 && panel.bottom <= layout.main.bottom + 1, `${route} at ${viewport.width}: panel or feedback outside playfield ${JSON.stringify(layout)}`);
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`PASS paper puzzles fit ${viewport.width}×${viewport.height}`);
  }

  for (const viewport of [{ width: 320, height: 568 }, { width: 667, height: 375 }]) {
    for (const route of ['/game/1/2', '/game/4/4']) {
      const page = await browser.newPage({ viewport });
      await open(page, route);
      const count = route === '/game/1/2' ? TENSE_MATCHING_ROUNDS.length : STATEMENT_TABLE_ROUNDS.filter(round => round.options[0] === 'Fact').length;
      for (let roundIndex = 0; roundIndex < count; roundIndex += 1) {
        const roundId = await page.locator('.lexcoria-paper-puzzle-main').getAttribute('data-round-id');
        const checkFit = async () => {
          const fits = await page.evaluate(() => {
            const main = document.querySelector('.game-screen-main')!.getBoundingClientRect();
            return [...document.querySelectorAll('.lexcoria-connection-workspace, .lexcoria-statement-table, .lexcoria-paper-puzzle-status, .lexcoria-paper-puzzle-main button')].filter(element => element.getClientRects().length).every(element => {
              const rect = element.getBoundingClientRect();
              return rect.top >= main.top - 1 && rect.bottom <= main.bottom + 1 && element.scrollHeight <= element.clientHeight + 2;
            });
          });
          assert.ok(fits, `${roundId}: content or feedback clipped at ${viewport.width}×${viewport.height}`);
        };
        await checkFit();
        if (route === '/game/1/2') for (const id of await sourceIds(page)) await connect(page, id);
        else {
          const round = STATEMENT_TABLE_ROUNDS.find(item => item.id === roundId)!;
          for (const statement of round.statements) await page.getByRole('group', { name: statement.text, exact: true }).getByRole('button').nth(statement.correctAnswerIndex).click();
        }
        await page.getByRole('button', { name: 'Submit', exact: true }).click();
        assert.equal(await page.locator('.lexcoria-paper-puzzle-main').getAttribute('data-round-id'), roundId, 'The active puzzle must stay stable during feedback');
        await checkFit();
        if (roundIndex + 1 < count) await page.waitForFunction(previous => document.querySelector('.lexcoria-paper-puzzle-main')?.getAttribute('data-round-id') !== previous, roundId);
        else await page.getByRole('button', { name: 'Close results' }).waitFor();
      }
      await page.close();
    }
    console.log(`PASS every puzzle and resolved answer fits ${viewport.width}×${viewport.height}`);
  }

  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await open(page, '/game/1/2');
  assert.ok(await page.getByRole('button', { name: 'Submit', exact: true }).isDisabled());
  const ids = await sourceIds(page);
  await connect(page, ids[0]);
  await connect(page, ids[1], ids[0]);
  assert.equal(await page.locator('.lexcoria-connection-lines .is-linked').count(), 1, 'A target cannot have two links');
  for (const id of ids) await connect(page, id);
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  assert.equal(await page.locator('.lexcoria-connection-lines .is-correct').count(), 3);
  assert.match(await page.locator('.lexcoria-paper-puzzle-feedback').innerText(), /120 XP/);
  await page.waitForFunction(() => document.querySelectorAll('.lexcoria-connection-lines .is-correct').length === 0);
  const dragIds = await sourceIds(page);
  const source = (await page.locator(`[data-source-id="${dragIds[0]}"]`).boundingBox())!;
  const target = (await page.locator(`[data-match-target="${dragIds[0]}"]`).boundingBox())!;
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
  await page.mouse.up();
  assert.equal(await page.locator('.lexcoria-connection-lines .is-linked').count(), 1);
  await page.locator(`[data-source-id="${dragIds[1]}"]`).focus();
  await page.keyboard.press('Enter');
  await page.locator(`[data-match-target="${dragIds[1]}"]`).focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.lexcoria-connection-lines .is-linked').count(), 2);
  await connect(page, dragIds[2]);
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll('.lexcoria-connection-lines .is-correct').length === 0);
  for (let round = 2; round < 6; round += 1) {
    const roundId = await page.locator('.lexcoria-paper-puzzle-main').getAttribute('data-round-id');
    for (const id of await sourceIds(page)) await connect(page, id);
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    if (round < 5) await page.waitForFunction(previous => document.querySelector('.lexcoria-paper-puzzle-main')?.getAttribute('data-round-id') !== previous, roundId);
  }
  await page.getByRole('button', { name: 'Close results' }).waitFor();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('sats-legends-save')!).state);
  assert.equal(saved.levels['1-2'].bestStars, 3);
  await page.close();
  console.log('PASS tap, drag, keyboard, one-to-one links, round advancement and saved victory');

  const touchPage = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await open(touchPage, '/game/1/2');
  const wrongIds = await sourceIds(touchPage);
  for (let index = 0; index < wrongIds.length; index += 1) {
    await touchPage.locator(`[data-source-id="${wrongIds[index]}"]`).tap();
    await touchPage.locator(`[data-match-target="${wrongIds[(index + 1) % 3]}"]`).tap();
  }
  await touchPage.getByRole('button', { name: 'Submit', exact: true }).tap();
  assert.equal(await touchPage.locator('.lexcoria-connection-lines .is-correction').count(), 3);
  assert.equal(await touchPage.locator('.lexcoria-connection-source.sats-answer-btn--incorrect').count(), 3);
  assert.equal(await touchPage.locator('.legend-hud-lives').getAttribute('aria-label'), '2 of 3 lives remaining');
  await touchPage.getByRole('button', { name: 'Back', exact: true }).tap();
  await touchPage.locator('.lexcoria-island-root').waitFor();
  await touchPage.waitForTimeout(1400);
  assert.equal(await touchPage.getByRole('button', { name: 'Close results' }).count(), 0);
  await touchPage.close();
  console.log('PASS touch links, incorrect corrections, life loss and safe exit during feedback');

  const tablePage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await open(tablePage, '/game/4/4');
  const roundId = await tablePage.locator('.lexcoria-paper-puzzle-main').getAttribute('data-round-id');
  const round = STATEMENT_TABLE_ROUNDS.find(item => item.id === roundId)!;
  for (const [index, statement] of round.statements.entries()) {
    const row = tablePage.getByRole('group', { name: statement.text, exact: true });
    await row.getByRole('button').nth(statement.correctAnswerIndex).click();
    if (index === 0) {
      assert.ok(await tablePage.getByRole('button', { name: 'Submit', exact: true }).isDisabled());
      await row.getByRole('button').nth(1 - statement.correctAnswerIndex).click();
      assert.equal(await row.locator('[aria-pressed="true"]').count(), 1);
    }
  }
  await tablePage.getByRole('button', { name: 'Submit', exact: true }).click();
  assert.equal(await tablePage.locator('.lexcoria-statement-choice.sats-answer-btn--correct').count(), 3);
  assert.equal(await tablePage.locator('.lexcoria-statement-choice.sats-answer-btn--incorrect').count(), 1);
  assert.equal(await tablePage.locator('.legend-hud-lives').getAttribute('aria-label'), '2 of 3 lives remaining');
  await tablePage.close();

  const modePage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await open(modePage, '/game/1/2');
  await modePage.getByRole('button', { name: 'Verb quiz', exact: true }).click();
  assert.equal(await modePage.locator('.grid.grid-cols-2 > .sats-answer-btn').count(), 4);
  await modePage.getByRole('button', { name: 'Timeline', exact: true }).click();
  await modePage.locator('[data-timeline-step]').waitFor();
  await modePage.getByRole('button', { name: 'Connections', exact: true }).click();
  assert.equal(await modePage.locator('[data-source-id]').count(), 3);
  await modePage.close();
  console.log('PASS statement selections, correct-answer reveal and both Tense Trials modes');
} finally {
  await browser.close();
}
