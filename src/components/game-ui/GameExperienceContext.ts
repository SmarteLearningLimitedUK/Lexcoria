import { createContext } from 'react';
import forest from '../../assets/action/battle-arena.webp';
import workshop from '../../assets/action/spell-workshop.webp';
import library from '../../assets/action/detective-study.webp';
import trials from '../../assets/action/construction-yard.webp';
import canyon from '../../assets/action/clause-canyon.webp';
import defenceGarden from '../../assets/action/defence-garden.webp';
import archivePortrait from '../../assets/production/royal-archive-portrait.webp';
import archiveLandscape from '../../assets/production/royal-archive-landscape.webp';
import dispatchRoom from '../../assets/legends/scriptorium.webp';
import readingRoom from '../../assets/legends/library.webp';
import phantomTerrace from '../../assets/legends/trials.webp';
import { ROYAL_SCENE_ART } from '../../design/royalSceneArt';
import type { AdventureMachineKind } from './AdventureStageMachine';
import { campaignFor } from '../../games/english/englishCampaign';

export type GameExperience = {
  avatarId?: string;
  streak?: number;
  peril?: boolean;
  kind: 'battle' | 'workshop' | 'reading' | 'runes' | 'chronicle' | 'paper';
  background: string;
  backgroundPortrait?: string;
  backgroundLandscape?: string;
  setPiece?: string;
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
  grammar_gauntlet: { ...craft, background: archivePortrait, backgroundLandscape: archiveLandscape, label: 'Repair the sentence wall' },
  tense_trials: { ...runes, background: trials, machine: 'vault', label: 'Restore the timeline' },
  punctuation_panic: { ...battle, background: phantomTerrace, backgroundLandscape: forest, label: 'Recover the missing punctuation' },
  sentence_surgery: { ...craft, machine: 'press', label: 'Repair the royal manuscript' },
  cohesion_connector: { ...craft, label: 'Restore the story pumps' },
  punctuation_mastery: { ...craft, background: workshop, machine: 'press', label: 'Inscribe the missing marks' },
  inference_island: { ...reading, background: canyon, label: 'Discover the hidden clue' },
  evidence_hunter: { ...reading, background: library, label: 'Gather the evidence' },
  word_meaning_woods: { ...reading, label: 'Decode the woodland words' },
  summit_summariser: { ...reading, background: canyon, label: 'Restore the chronicle' },
  author_intent_arena: { ...reading, background: library, label: 'Uncover the writer’s craft' },
  text_detective: { ...reading, background: library, label: 'Solve the story mystery' },
  clause_crusher: { ...battle, background: canyon, machine: 'bridge', label: 'Rebuild the clause bridge' },
  word_class_wars: { ...runes, background: defenceGarden, machine: 'chambers', label: 'Charge the word-class runes' },
  spellbound_forge: { ...craft, label: 'Forge the spellings' },
  noun_phrase_builder: { ...craft, background: archivePortrait, backgroundLandscape: archiveLandscape, machine: 'press', label: 'Build the storybook descriptions' },
  voice_switch_vault: { ...craft, background: archivePortrait, backgroundLandscape: archiveLandscape, machine: 'vault', label: 'Unlock the voice vault' },
  formal_fixer: { ...craft, background: dispatchRoom, machine: 'press', label: 'Deliver the royal letters' },
  trial_of_reading: { ...paper, background: readingRoom, backgroundLandscape: library, label: 'The reading trial' },
  trial_of_gps: { ...paper, background: archivePortrait, backgroundLandscape: archiveLandscape, label: 'The language trial' },
  story_sequencer: { kind: 'chronicle', background: archivePortrait, backgroundLandscape: archiveLandscape, label: 'Restore the story order' },
  fact_or_fiction_forge: { ...paper, background: workshop, label: 'Uncover fact and opinion' },
  compare_contrast_canyon: { ...reading, background: canyon, label: 'Compare the two tales' },
};

const GOALS: Record<string, string> = {
  grammar_gauntlet: 'Replace the wrong word bricks to repair the wall.',
  punctuation_panic: 'Recover the missing punctuation to restore the story.',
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
  formal_fixer: 'Choose formal language to deliver the royal letters.',
  story_sequencer: 'Put the events in order to restore the chronicle.',
  fact_or_fiction_forge: 'Separate facts from opinions to uncover the truth.',
  compare_contrast_canyon: 'Connect the two texts to recover the shared clues.',
  trial_of_reading: 'Complete the reading trials to earn your legend stars.',
  trial_of_gps: 'Complete the language trials to earn your legend stars.',
};

export const getGameExperience = (blueprintKey?: string): GameExperience => {
  const key = blueprintKey ?? '';
  const sceneArt = ROYAL_SCENE_ART[key];
  return {
    ...(EXPERIENCES[key] ?? battle),
    ...(sceneArt && { backgroundPortrait: undefined, backgroundLandscape: sceneArt.background, ...sceneArt }),
    blueprint: blueprintKey,
    goal: campaignFor(key)?.goal ?? GOALS[key],
  };
};
export const GameExperienceContext = createContext<GameExperience>(battle);
