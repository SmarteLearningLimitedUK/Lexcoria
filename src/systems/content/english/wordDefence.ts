import { WORD_CLASS_ADVENTURES } from './adventurePuzzles';
import type { AdventurePuzzle } from './adventurePuzzles';

export const WORD_DEFENCE_WAVES: AdventurePuzzle[] = [
  ...WORD_CLASS_ADVENTURES,
  { id: 'defence-possessive', kind: 'sort', instruction: 'Identify the words as they are used here.', sentence: 'Our shelter is ours.', tokens: ['Our', 'shelter', 'ours'], categories: ['Determiner', 'Noun', 'Possessive pronoun'], answer: [0, 1, 2], explanation: 'Our determines which shelter. Shelter is a noun. Ours is a possessive pronoun standing alone.' },
  { id: 'defence-relative', kind: 'sort', instruction: 'Identify the words as they are used here.', sentence: 'The fox, which was hungry, ran.', tokens: ['which', 'hungry', 'ran'], categories: ['Relative pronoun', 'Adjective', 'Verb'], answer: [0, 1, 2], explanation: 'Which introduces the relative clause. Hungry describes the fox. Ran is the main verb.' },
  { id: 'defence-role', kind: 'sort', instruction: 'Identify the roles of these phrases.', sentence: 'At dawn, Maya opened the gate.', tokens: ['At dawn', 'Maya', 'the gate'], categories: ['Adverbial', 'Subject', 'Object'], answer: [0, 1, 2], explanation: 'At dawn tells us when. Maya is the subject doing the opening. The gate is the object of opened.' },
  { id: 'defence-light-noun', kind: 'sort', instruction: 'Sort each word as it is used in this sentence.', sentence: 'The light shone brightly.', tokens: ['light', 'shone', 'brightly'], categories: ['Noun', 'Verb', 'Adverb'], answer: [0, 1, 2], explanation: 'Light names the source here, so it is a noun. Shone is a verb; brightly describes how it shone.' },
  { id: 'defence-light-adjective', kind: 'sort', instruction: 'Sort each word as it is used in this sentence.', sentence: 'The light bag fell.', tokens: ['light', 'bag', 'fell'], categories: ['Adjective', 'Noun', 'Verb'], answer: [0, 1, 2], explanation: 'Light describes the bag here, so it is an adjective. Bag is a noun; fell is a verb.' },
  { id: 'defence-watch-noun', kind: 'sort', instruction: 'Sort each word as it is used in this sentence.', sentence: 'Her watch ticked quietly.', tokens: ['watch', 'ticked', 'quietly'], categories: ['Noun', 'Verb', 'Adverb'], answer: [0, 1, 2], explanation: 'Watch names an object here, so it is a noun. Ticked is a verb; quietly is an adverb.' },
  { id: 'defence-watch-verb', kind: 'sort', instruction: 'Sort each word as it is used in this sentence.', sentence: 'They watch birds carefully.', tokens: ['watch', 'birds', 'carefully'], categories: ['Verb', 'Noun', 'Adverb'], answer: [0, 1, 2], explanation: 'Watch is the action here, so it is a verb. Birds is a noun; carefully is an adverb.' },
];

export const WORD_DEFENCE_DOMAINS: Record<string, string> = {
  Noun: 'G1.1', Verb: 'G1.2', Adjective: 'G1.3', Conjunction: 'G1.4', Pronoun: 'G1.5',
  Adverb: 'G1.6', Preposition: 'G1.7', Determiner: 'G1.8',
  'Possessive pronoun': 'G1.5a', 'Relative pronoun': 'G1.5b', Adverbial: 'G1.6a', Subject: 'G1.9', Object: 'G1.9',
};

export function makeWordDefenceRun(random = Math.random): AdventurePuzzle[] {
  const contextualIds = random() < .5
    ? ['defence-light-noun', 'defence-light-adjective']
    : ['defence-watch-noun', 'defence-watch-verb'];
  return WORD_DEFENCE_WAVES.filter(wave => !/^defence-(light|watch)-/.test(wave.id) || contextualIds.includes(wave.id));
}
