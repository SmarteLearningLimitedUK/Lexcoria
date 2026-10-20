import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { chromium } from 'playwright';

await mkdir('src/assets/action', { recursive: true });
const originals = 'C:/Users/samva/.codex/generated_images/019dde52-9597-72c2-994f-b5c7702463f3';
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const [source, name, edge, alpha] of [
    ['exec-649b5a07-2b90-4734-bc29-fd46002271d9.png', 'quill-tower', 800, true],
    ['exec-0aa1b393-d245-4737-a173-a9135c3dfa0b.png', 'clause-bridge', 1600, true],
    ['exec-cdaef842-49a4-4757-be16-80dab4cdaea5.png', 'clause-canyon', 1672, false],
    ['exec-0e747ffc-021c-4045-bb6b-578f24ae64c8.png', 'manuscript-lectern', 800, true],
    ['exec-83fb21b3-19bc-40cb-85d5-0d7c36a79994.png', 'voice-vault', 800, true],
    ['D:/BrainZilla/GitHub/SATsLegends/src/assets/maps/premium/zombies-garden-wide-v2.png', 'defence-garden', 1672, false],
  ]) {
    const data = (await readFile(source.includes(':') ? source : `${originals}/${source}`)).toString('base64');
    const result = await page.evaluate(async ({ data, edge, alpha }) => {
      const asset = new Image(); asset.src = `data:image/png;base64,${data}`; await asset.decode();
      const canvas = document.createElement('canvas');
      const ratio = Math.min(1, edge / Math.max(asset.width, asset.height));
      canvas.width = Math.round(asset.width * ratio); canvas.height = Math.round(asset.height * ratio);
      const context = canvas.getContext('2d'); context.drawImage(asset, 0, 0, canvas.width, canvas.height);
      if (alpha && context.getImageData(0, 0, 1, 1).data[3] !== 0) throw new Error('Missing sprite alpha');
      return canvas.toDataURL('image/webp', .92).split(',')[1];
    }, { data, edge, alpha });
    await writeFile(`src/assets/action/${name}.webp`, Buffer.from(result, 'base64'));
  }
} finally { await browser.close(); }
const reference = 'D:/BrainZilla/GitHub/SATsLegends/src/assets/maps';
for (const [source, name] of [
  ['scenes/place_value_panic.webp', 'battle-arena'],
  ['scenes/area_architect.webp', 'construction-yard'],
  ['scenes/data_detective.webp', 'detective-study'],
  ['scenes/formula_forge.webp', 'spell-workshop'],
]) await copyFile(`${reference}/${source}`, `src/assets/action/${name}.webp`);
console.log('Prepared five original English assets and five Matharia reference environments, including WebP conversion of the current defence garden.');
