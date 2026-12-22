import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { READING_MISSIONS } from '../src/systems/content/english/readingMissions';
import { shuffle } from '../src/utils/questionShuffle';

for (const missions of Object.values(READING_MISSIONS)) {
  assert.ok(missions.length >= 3);
  assert.equal(new Set(missions.map(mission => mission.id)).size, missions.length);
  for (const mission of missions) {
    assert.equal(new Set(mission.claims).size, 2);
    assert.equal(new Set(mission.evidence).size, 2);
    assert.ok(mission.passage && mission.explanation && mission.question && mission.evidenceQuestion);
    for (let repeat = 0; repeat < 50; repeat++) {
      assert.ok(shuffle(mission.claims).includes(mission.claims[0]));
      assert.ok(shuffle(mission.evidence).includes(mission.evidence[0]));
    }
  }
}

const origin = process.env.ENGLISH_QA_URL || 'http://127.0.0.1:4175';
const browser = await (process.env.ENGLISH_QA_BROWSER === 'webkit' ? webkit : chromium).launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await page.addInitScript('window.__name = value => value');
  page.setDefaultTimeout(30000);
  page.setDefaultNavigationTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const assertFits = async (label: string) => {
    const issues = await page.evaluate(() => {
      const issues: string[] = [];
      const root = document.querySelector('.reading-mission-main')!.getBoundingClientRect();
      for (const element of document.querySelectorAll<HTMLElement>('.reading-mission-main > *, .reading-mission-options button')) {
        const rect = element.getBoundingClientRect();
        if (rect.width && rect.height && (rect.left < root.left - 1 || rect.right > root.right + 1 || rect.top < root.top - 1 || rect.bottom > root.bottom + 1)) issues.push(`${element.className} escapes playfield`);
        if (element.matches('button') && rect.height < 48) issues.push(`${element.className} below 48px`);
        if (element.matches('.reading-mission-options button')) {
          const label = [...element.childNodes].find(node => node.nodeType === Node.TEXT_NODE)!;
          const range = document.createRange();
          range.selectNode(label);
          const text = range.getBoundingClientRect();
          if (text.left - rect.left < 14 || rect.right - text.right < 14 || text.top - rect.top < 10 || rect.bottom - text.bottom < 10) {
            issues.push(`Answer text too close to the frame: ${label.textContent}`);
          }
        }
        if ((element.matches('button') || element.matches('.reading-mission-result')) && element.scrollHeight > element.clientHeight + 1) issues.push(`${element.className} clips content`);
      }
      return issues;
    });
    assert.deepEqual(issues, [], label);
  };
  for (const [route, kind] of [['/game/2/1', 'inference'], ['/game/2/5', 'author'], ['/game/4/5', 'compare']] as const) {
    const missions = READING_MISSIONS[kind];
    const seen = new Set<string>();
    await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-mission-id]').waitFor();
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity === '1');
    for (let round = 0; round < missions.length; round++) {
      const missionId = await page.locator('[data-mission-id]').getAttribute('data-mission-id');
      const mission = missions.find(item => item.id === missionId);
      assert.ok(mission && !seen.has(mission.id));
      seen.add(mission.id);
      for (const size of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 667, height: 375 }, { width: 768, height: 1024 }]) {
        await page.setViewportSize(size);
        await page.waitForTimeout(400);
        await assertFits(`${mission.id} ${size.width}x${size.height}`);
        if (kind === 'author') {
          const book = page.locator('.author-book');
          await page.waitForFunction(() => {
            const image = document.querySelector<HTMLImageElement>('.author-book img');
            return image?.complete && image.naturalWidth > 0;
          });
          const field = (await page.locator('.campaign-reading-field').boundingBox())!;
          const spread = (await book.boundingBox())!;
          assert.ok(spread.y >= field.y - 1 && spread.y + spread.height <= field.y + field.height + 1);
          const openPassage = (await book.getByRole('button', { name: 'Open passage' }).boundingBox())!;
          for (const control of await book.locator('.author-book-pages button').all()) {
            const target = (await control.boundingBox())!;
            assert.ok(target.width >= 44 && target.height >= 44, `${mission.id} ${size.width}: book touch target`);
            assert.ok(target.y + target.height <= openPassage.y + 1, `${mission.id} ${size.width}: book controls overlap`);
          }
        }
      }
      await page.setViewportSize({ width: 320, height: 568 });
      if (mission.swap) {
        const spread = page.getByRole('group', { name: 'Compare wording' });
        const tryWord = spread.getByRole('button', { name: `Try ${mission.swap.to}`, exact: true });
        await tryWord.click();
        assert.equal(await tryWord.getAttribute('aria-pressed'), 'true');
        await page.getByRole('button', { name: 'Open passage' }).click();
        assert.equal(await page.locator('.reading-mission-passage').innerText(), mission.passage.replace(mission.swap.from, mission.swap.to));
        await page.getByRole('button', { name: 'Original', exact: true }).click();
        await page.getByRole('button', { name: 'Close passage' }).click();
        assert.equal(await spread.getByRole('button', { name: `Original ${mission.swap.from}`, exact: true }).getAttribute('aria-pressed'), 'true');
      }
      await page.getByRole('button', { name: 'Open passage' }).click();
      assert.equal((await page.locator('.reading-mission-passage').innerText()).replace(/\s+/g, ' '), mission.passage.replace(/\s+/g, ' '));
      if (mission.swap) {
        await page.getByRole('button', { name: `Try “${mission.swap.to}”`, exact: true }).click();
        assert.equal(await page.locator('.reading-mission-passage').innerText(), mission.passage.replace(mission.swap.from, mission.swap.to));
        await page.getByRole('button', { name: 'Original', exact: true }).click();
      } else if (kind === 'author') {
        assert.equal(await page.locator('.author-book-pages p').count(), 2);
      }
      await page.getByRole('button', { name: 'Close passage' }).click();
      const correct = round !== 1;
      await page.getByRole('button', { name: mission.claims[correct ? 0 : 1], exact: true }).click();
      await page.getByRole('button', { name: 'Find evidence' }).click();
      await page.getByRole('button', { name: 'Change idea' }).click();
      assert.equal(await page.getByRole('button', { name: mission.claims[correct ? 0 : 1], exact: true }).getAttribute('aria-pressed'), 'true');
      await page.getByRole('button', { name: 'Find evidence' }).click();
      await assertFits(`${mission.id} compact evidence choices`);
      await page.getByRole('button', { name: mission.evidence[0], exact: true }).click();
      await page.getByRole('button', { name: kind === 'inference' ? 'Pin clue' : kind === 'author' ? 'Check evidence' : 'Set first span', exact: true }).click();
      if (kind === 'compare') {
        await page.getByRole('button', { name: mission.secondEvidence![0], exact: true }).click();
        await page.getByRole('button', { name: 'Test crossing', exact: true }).click();
      }
      if (kind === 'inference') {
        await page.getByRole('button', { name: mission.claims[1], exact: true }).click();
        await page.getByRole('button', { name: 'Clear the trail', exact: true }).click();
      }
      assert.equal(await page.locator('[data-mission-step]').getAttribute('data-mission-step'), 'result');
      assert.equal(await page.locator('.campaign-reading-field').getAttribute('data-cleared'), String(correct));
      assert.match(await page.locator('.reading-mission-result').innerText(), correct ? /^Success/ : new RegExp(mission.claims[0].slice(0, 12)));
      await assertFits(`${mission.id} compact feedback`);
      await page.getByRole('button', { name: round + 1 === missions.length ? 'Finish' : 'Next mission', exact: true }).click();
    }
    await page.getByRole('button', { name: 'Close results', exact: true }).waitFor();
    console.log(`PASS ${route}: all ${seen.size} missions, passage, reasoning, feedback and four viewports`);
  }
  const recorded = await page.evaluate(() => JSON.parse(localStorage.getItem('lexcoria-english-revision-v1') || '{}'));
  assert.equal(recorded['2e'].attempts, 2);
  assert.equal(recorded['2f'].attempts, 2);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
