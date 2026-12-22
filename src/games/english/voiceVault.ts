/** Slot numbers carry meaning. Taking out the first phrase must not move the other two. */
export function turnVault(slots: number[], phrase: number, count: number, target?: number): number[] {
  if (phrase < 0 || phrase >= count || (target !== undefined && (target < 0 || target >= count))) return slots;
  const next = Array.from({ length: count }, (_, i) => slots[i] ?? -1);
  const found = next.indexOf(phrase);
  if (target === undefined && found >= 0) {
    next[found] = -1;
  } else {
    const position = target ?? next.indexOf(-1);
    if (position < 0 || position === found) return slots;
    // An occupied slot trades places with a loaded phrase. A displaced
    // phrase goes back to the tray when the incoming phrase was loose.
    if (found >= 0) next[found] = next[position];
    next[position] = phrase;
  }
  return next.some(value => value >= 0) ? next : [];
}

/** Capital and final stop belong to the rebuilt sentence. Keep proper names intact. */
export const vaultPhrase = (word: string) => word.replace(/^The /, 'the ').replace(/\.$/, '');
export function vaultSlot(word: string, index: number, length: number) {
  const phrase = vaultPhrase(word);
  const text = index ? phrase : phrase.charAt(0).toUpperCase() + phrase.slice(1);
  return index === length - 1 ? text + '.' : text;
}
