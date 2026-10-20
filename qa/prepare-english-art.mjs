import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const source = 'C:/Users/samva/.codex/generated_images/019dde52-9597-72c2-994f-b5c7702463f3';
const assets = [
  ['exec-8640e57c-ba3a-4747-87af-76b77bd5a69c.png', 'src/assets/maps/english-gps-island.webp', 896, true],
  ['exec-f32ebfa9-4257-404e-931b-cc04855d8417.png', 'src/assets/maps/english-reading-island.webp', 896, true],
  ['exec-fc5e176c-1749-4c56-8b80-b29ab657e8df.png', 'src/assets/maps/english-wordcraft-island.webp', 896, true],
  ['exec-11f50b4b-20fc-4f11-bee5-4b2081d17cd0.png', 'src/assets/maps/english-trials-island.webp', 896, true],
  ['exec-853704e5-7145-4605-8398-872f9b0fa265.png', 'src/assets/legends/scriptorium.webp', 1536, false],
  ['exec-2bdc104d-607c-4104-b27b-a029cec8742d.png', 'src/assets/english/royal-outbox.webp', 640, true],
];
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const [filename, destination, maxEdge, transparent] of assets) {
    const data = (await readFile(`${source}/${filename}`)).toString('base64');
    const result = await page.evaluate(async ({ data, maxEdge, transparent }) => {
      const original = new Image();
      original.src = `data:image/png;base64,${data}`;
      await original.decode();
      const scale = Math.min(1, maxEdge / Math.max(original.width, original.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(original.width * scale);
      canvas.height = Math.round(original.height * scale);
      const context = canvas.getContext('2d');
      context.drawImage(original, 0, 0, canvas.width, canvas.height);
      if (transparent && context.getImageData(0, 0, 1, 1).data[3] !== 0) throw new Error('Sprite background is not transparent');
      return { encoded: canvas.toDataURL('image/webp', .92).split(',')[1], width: canvas.width, height: canvas.height };
    }, { data, maxEdge, transparent });
    const bytes = Buffer.from(result.encoded, 'base64');
    await writeFile(destination, bytes);
    console.log(`${destination}: ${result.width}x${result.height}, ${Math.round(bytes.length / 1024)} KiB, transparent=${transparent}`);
  }
} finally { await browser.close(); }
