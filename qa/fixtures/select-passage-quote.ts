import assert from 'node:assert/strict';
import type { Locator } from 'playwright';
import { normalizePassageQuote } from '../../src/utils/exactPassageQuote';

export async function selectPassageQuote(picker: Locator, quote: string) {
  const tiles = picker.locator('[data-word-index]');
  await tiles.first().waitFor();
  const words = await tiles.allTextContents();
  const count = quote.trim().split(/\s+/).length;
  const start = words.findIndex((_, index) =>
    normalizePassageQuote(words.slice(index, index + count).join(' ')) === normalizePassageQuote(quote),
  );
  assert.ok(start >= 0, `Quote must be available in the passage picker: ${quote}`);
  await tiles.nth(start).click();
  if (count > 1) await tiles.nth(start + count - 1).click();
}
