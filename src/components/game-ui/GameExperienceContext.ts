import { createContext } from 'react';
import forest from '../../assets/action/battle-arena.webp';
import workshop from '../../assets/action/spell-workshop.webp';
import library from '../../assets/action/detective-study.webp';
import trials from '../../assets/action/construction-yard.webp';
import scriptorium from '../../assets/action/detective-study.webp';
import canyon from '../../assets/action/clause-canyon.webp';
import defenceGarden from '../../assets/action/defence-garden.webp';
import type { AdventureMachineKind } from './AdventureStageMachine';

export type GameExperience = {
  avatarId?: string;
  kind: 'battle' | 'workshop' | 'reading' | 'runes' | 'chronicle' | 'paper';
  background: string;
  label: string;
  blueprint?: string;
  machine?: AdventureMachineKind;
  goal?: string;
};

const battle: GameExperience = { kind: 'battle', background: forest, label: 'Word quest' };
const craft: GameExperience = { kind: 'workshop', background: workshop, label: 'Word workshop' };
const reading: GameExperience = { kind: 'reading', background: forest, label: 'Reading quest' };
const runes: GameExperience = { kind: 'runes', background: library, label: 'Rune connections' };
const paper: GameExperience = { kind: 'paper', background: trials, label: 'SATs challenge' };

const EXPERIENCES: Record<string, GameExperience> = {
  grammar_gauntlet: { ...craft, background: scriptorium, label: 'Restore the royal storybook' },
  tense_trials: runes,
  punctuation_panic: { ...battle, background: scriptorium, label: 'Recover the missing punctuation' },
  sentence_surgery: { ...craft, background: scriptorium, machine: 'press' },
  cohesion_connector: { ...battle, machine: 'bridge' },
  punctuation_mastery: { ...craft, background: scriptorium, machine: 'press' },
  inference_island: reading,
  evidence_hunter: { ...reading, background: library },
  word_meaning_woods: reading,
  summit_summariser: { ...reading, background: trials },
  author_intent_arena: { ...reading, background: library },
  text_detective: reading,
  clause_crusher: { ...battle, background: canyon, machine: 'bridge' },
  word_class_wars: { ...runes, background: defenceGarden, machine: 'chambers' },
  spellbound_forge: craft,
  noun_phrase_builder: { ...craft, background: scriptorium, machine: 'press' },
  voice_switch_vault: { ...craft, background: trials, machine: 'vault' },
  formal_fixer: { ...craft, background: scriptorium, machine: 'press', label: 'Deliver the royal letters' },
  trial_of_reading: paper,
  trial_of_gps: paper,
  story_sequencer: { kind: 'chronicle', background: library, label: 'Story builder' },
  fact_or_fiction_forge: paper,
  compare_contrast_canyon: reading,
};

const GOALS: Record<string, string> = {
  tense_trials: 'Match the tense runes to restore the timeline.',
  sentence_surgery: 'Restore the broken sentences in the royal archive.',
  cohesion_connector: 'Connect the ideas to rebuild the bridge.',
  punctuation_mastery: 'Inscribe the missing marks to restore each scroll.',
  inference_island: 'Read between the lines to recover the hidden clues.',
  evidence_hunter: 'Mark the evidence that reveals the hidden truth.',
  word_meaning_woods: 'Decode the woodland words to recover the clues.',
  summit_summariser: 'Find the heart of each story to complete the chronicle.',
  author_intent_arena: 'Uncover the writer\u2019s choices to unlock the clues.',
  text_detective: 'Find the exact details that solve the story mystery.',
  clause_crusher: 'Join the clause stones to rebuild the bridge.',
  word_class_wars: 'Sort the word crystals to power the rune chambers.',
  spellbound_forge: 'Forge the correct spellings to restore the word collection.',
  noun_phrase_builder: 'Build richer descriptions for the royal storybook.',
  voice_switch_vault: 'Rebuild each sentence to unlock the voice vault.',
  story_sequencer: 'Put the events in order to restore the chronicle.',
  fact_or_fiction_forge: 'Separate facts from opinions to uncover the truth.',
  compare_contrast_canyon: 'Connect the two texts to recover the shared clues.',
  trial_of_reading: 'Complete the reading trials to earn your legend stars.',
  trial_of_gps: 'Complete the language trials to earn your legend stars.',
};

export const getGameExperience = (blueprintKey?: string): GameExperience => ({ ...(EXPERIENCES[blueprintKey ?? ''] ?? battle), blueprint: blueprintKey, goal: GOALS[blueprintKey ?? ''] });
export const GameExperienceContext = createContext<GameExperience>(battle);
