import type { Champion, Game } from './direction';
import sentinel from '../../variants/matharia-shell/assets/png/characters/factor_sentinel_v3@2x.webp';

const poses = import.meta.glob<string>('../../variants/matharia-shell/assets/png/heroes/*.webp',
  { eager: true, query: '?url', import: 'default' });
const role = {
  grammar_gauntlet:'mining_ready', tense_trials:'wizard', punctuation_panic:'wizard',
  cohesion_connector:'miner', punctuation_mastery:'reader', inference_island:'detective',
  evidence_hunter:'detective', word_meaning_woods:'wizard', summit_summariser:'runner',
  author_intent_arena:'reader', clause_crusher:'runner', word_class_wars:'wizard',
  spellbound_forge:'mining_ready', noun_phrase_builder:'miner', voice_switch_vault:'detective',
  formal_fixer:'host', trial_of_reading:'reader', trial_of_gps:'wizard', story_sequencer:'host',
  fact_or_fiction_forge:'detective', compare_contrast_canyon:'runner', sentence_surgery:'reader',
  text_detective:'detective',
} as const satisfies Record<Game,string>;
export type Role = typeof role[Game] | 'mining_contact' | 'victory';
export const roleFor = (scene:string): Role => scene==='reading' ? 'reader' : role[scene as Game] ?? 'host';
export function portrait(id:Champion, pose:Role) {
  const key = pose === 'runner' ? 'runner_'+id+'_v3'
    : 'hero_'+id+'_'+pose+(pose === 'victory' ? '_v1' : pose.startsWith('mining_') ? '_v4' : '_v3');
  return poses['../../variants/matharia-shell/assets/png/heroes/'+key+'@2x.webp'];
}
// The two pickaxe frames and the victory portrait include canvas under
// the soles. Place the boots (not the transparent image edge) on the deck.
const soles = {
  barratt:[.042,.041,.040], bran:[.050,.049,.035], mochi:[.073,.088,.047], vex:[.039,.076,.033],
};
export function groundInset(id:Champion,pose:Role) {
  const [ready,strike,victory] = soles[id];
  return pose === 'mining_ready' ? ready : pose === 'mining_contact' ? strike : pose === 'victory' ? victory : 0;
}
export {sentinel};
