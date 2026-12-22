import type { Game } from '../folio/direction';
import chronometer from '../assets/action/royal-scenes/chronometer.webp';
import gate from '../assets/action/royal-scenes/forest-gate.webp';

// Source plates from the iOS game. Let the same continuous scene show
// through openings in the wall and under the live stage in either orientation.
const plates = import.meta.glob<string>('../../variants/matharia-shell/assets/realms/plates/*.webp',
  {eager:true, query:'?url', import:'default'});
function plate(name:string) {
  const url = plates['../../variants/matharia-shell/assets/realms/plates/' + name + '.webp'];
  if (!url) throw new Error('Missing Matharia scene ' + name);
  return url;
}

type SceneArt = {
  background: string;
  backgroundLandscape?: string;
  setPiece?: string;
};

export const ROYAL_SCENE_ART: Readonly<Partial<Record<string, SceneArt>>> = {
  grammar_gauntlet: { background: plate('terraces') },
  tense_trials: { background: plate('palace'), setPiece: chronometer },
  punctuation_panic: { background: plate('gate') },
  cohesion_connector: { background: plate('engine') },
  punctuation_mastery: { background: plate('inn') },
  inference_island: { background: plate('forest') },
  evidence_hunter: { background: plate('desert') },
  word_meaning_woods: { background: plate('leaves'), setPiece: gate },
  summit_summariser: { background: plate('steps') },
  author_intent_arena: { background: plate('apothecary') },
  clause_crusher: { background: plate('glacier') },
  word_class_wars: { background: plate('acropolis') },
  spellbound_forge: { background: plate('foundry') },
  noun_phrase_builder: { background: plate('mine') },
  voice_switch_vault: { background: plate('portal') },
  formal_fixer: { background: plate('outpost') },
  trial_of_reading: { background: plate('desk') },
  trial_of_gps: { background: plate('core') },
  story_sequencer: { background: plate('rapids') },
  fact_or_fiction_forge: { background: plate('caldera') },
  compare_contrast_canyon: { background: plate('pass') },
  sentence_surgery: { background: plate('grove') },
  text_detective: { background: plate('bazaar') },
} satisfies Record<Game, SceneArt>;
