export const normalizePassageQuote = (value: string) => value.normalize('NFKC').toLowerCase()
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim()
  .replace(/^["'.,!?;:]+|["'.,!?;:]+$/g, '').trim();

export function containsPassageQuote(passage: string, quote: string): boolean {
  const target = normalizePassageQuote(quote);
  if (!target) return false;
  const words = passage.trim().split(/\s+/);
  const count = target.split(' ').length;
  return words.some((_, index) => normalizePassageQuote(words.slice(index, index + count).join(' ')) === target);
}
