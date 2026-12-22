import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { FACT_FICTION_MISSIONS } from '../src/systems/content/english/factFictionMissions';
import { STATEMENT_TABLE_ROUNDS } from '../src/systems/content/english/paperPuzzles';

for (const verdict of ['supported', 'contradicted', 'not-stated']) assert.equal(FACT_FICTION_MISSIONS.filter(mission => mission.verdict === verdict).length, 3);
assert.equal(new Set(FACT_FICTION_MISSIONS.map(mission => mission.id)).size, FACT_FICTION_MISSIONS.length);
const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript('window.__name = value => value');
  page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${origin}/game/4/4`, { waitUntil: 'commit' });
  await page.locator('[data-verdict-id]').waitFor();
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 667, height: 375 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport); await page.waitForTimeout(150);
    const issues = await page.evaluate(() => {
      const bounds = document.querySelector('.reading-mission-main')!.getBoundingClientRect();
      return [...document.querySelectorAll<HTMLElement>('.reading-mission-main > *, .evidence-verdict-options button')].flatMap(element => {
        const rect = element.getBoundingClientRect();
        return (rect.bottom > bounds.bottom + 1 || rect.top < bounds.top - 1 || rect.left < bounds.left - 1 || rect.right > bounds.right + 1 || (element.matches('button') && (rect.height < 48 || element.scrollHeight > element.clientHeight + 1))) ? [element.className] : [];
      });
    });
    assert.deepEqual(issues, [], `${viewport.width}x${viewport.height}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const verdicts = new Set<string>();
  for (let round = 0; round < 8; round++) {
    const id = await page.locator('[data-verdict-id]').getAttribute('data-verdict-id');
    const mission = FACT_FICTION_MISSIONS.find(item => item.id === id);
    let label: string;
    if (mission) {
      verdicts.add(mission.verdict);
      await page.getByRole('button', { name: 'Open passage' }).click();
      assert.equal(await page.locator('.reading-mission-passage').innerText(), mission.passage);
      await page.getByRole('button', { name: 'Close passage' }).click();
      label = mission.verdict === 'not-stated' ? 'Not stated' : mission.verdict === 'supported' ? 'Supported' : 'Contradicted';
    } else {
      const testimony = STATEMENT_TABLE_ROUNDS.find(table => table.options[0] === 'Fact' && table.statements.some(statement => statement.id === id));
      assert.ok(testimony, `Unknown claim ${id}`);
      label = testimony.options[testimony.statements.find(statement => statement.id === id)!.correctAnswerIndex];
      verdicts.add(label);
      assert.equal(await page.getByRole('button', { name: 'Open passage' }).count(), 0);
    }
    await page.getByRole('button', { name: label, exact: true }).click();
    await page.getByRole('button', { name: 'Weigh evidence' }).click();
    assert.equal(await page.locator('[data-verdict-result]').getAttribute('data-verdict-result'), 'success');
    if (mission) assert.ok((await page.locator('.evidence-verdict-board').innerText()).includes(mission.explanation));
    await page.getByRole('button', { name: round === 7 ? 'Finish' : 'Next claim', exact: true }).click();
  }
  assert.deepEqual([...verdicts].sort(), ['Fact', 'Opinion', 'contradicted', 'not-stated', 'supported']);
  await page.getByRole('button', { name: 'Close results', exact: true }).waitFor();
  await page.goto(`${origin}/game/4/4`, { waitUntil: 'commit' });
  await page.locator('[data-verdict-id]').waitFor();
  const retryId = await page.locator('[data-verdict-id]').getAttribute('data-verdict-id');
  const retryMission = FACT_FICTION_MISSIONS.find(mission => mission.id === retryId)!;
  const incorrectLabel = retryMission.verdict === 'supported' ? 'Contradicted' : 'Supported';
  await page.getByRole('button', { name: incorrectLabel, exact: true }).click();
  await page.getByRole('button', { name: 'Weigh evidence' }).click();
  assert.equal(await page.locator('[data-verdict-result]').getAttribute('data-verdict-result'), 'miss');
  assert.equal(await page.locator('.evidence-verdict-options .sats-answer-btn--correct').count(), 1);
  assert.equal(await page.locator('.evidence-verdict-options .sats-answer-btn--incorrect').count(), 1);
  assert.deepEqual(errors, []);
  console.log('PASS eight claims in one run, all five verdicts, passage access, error feedback, replay and four viewports');
} finally { await browser.close(); }
