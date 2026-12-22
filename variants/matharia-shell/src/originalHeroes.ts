import barratt from '../assets/heroes/barratt-v2.png';
import bran from '../assets/heroes/bran-v2.png';
import mochi from '../assets/heroes/mochi-v2.png';
import vex from '../assets/heroes/vex-v2.png';

export const ORIGINAL_HEROES = { barratt, bran, mochi, vex } as const;
export type OriginalHeroId = keyof typeof ORIGINAL_HEROES;
export function originalHeroId(identity: unknown): OriginalHeroId {
  return typeof identity === 'string' && Object.hasOwn(ORIGINAL_HEROES, identity) ? identity as OriginalHeroId : 'barratt';
}
export function originalHeroSource(identity?: string) {
  return identity && Object.hasOwn(ORIGINAL_HEROES, identity) ? ORIGINAL_HEROES[identity as OriginalHeroId] : undefined;
}
