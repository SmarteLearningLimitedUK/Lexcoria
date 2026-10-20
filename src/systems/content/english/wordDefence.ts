import { WORD_CLASS_ADVENTURES } from './adventurePuzzles';
import type { AdventurePuzzle } from './adventurePuzzles';

export const WORD_DEFENCE_WAVES: AdventurePuzzle[] = [
  ...WORD_CLASS_ADVENTURES,
  { id: 'defence-possessive', kind: 'sort', instruction: 'Identify the words as they are used here.', sentence: 'Our shelter is ours.', tokens: ['Our', 'shelter', 'ours'], categories: ['Determiner', 'Noun', 'Possessive pronoun'], answer: [0, 1, 2], explanation: 'Our determines which shelter. Shelter is a noun. Ours is a possessive pronoun standing alone.' },
  { id: 'defence-relative', kind: 'sort', instruction: 'Identify the words as they are used here.', sentence: 'The fox, which was hungry, ran.', tokens: ['which', 'hungry', 'ran'], categories: ['Relative pronoun', 'Adjective', 'Verb'], answer: [0, 1, 2], explanation: 'Which introduces the relative clause. Hungry describes the fox. Ran is the main verb.' },
  { id: 'defence-role', kind: 'sort', instruction: 'Identify the roles of these phrases.', sentence: 'At dawn, Maya opened the gate.', tokens: ['At dawn', 'Maya', 'the gate'], categories: ['Adverbial', 'Subject', 'Object'], answer: [0, 1, 2], explanation: 'At dawn tells us when. Maya is the subject doing the opening. The gate is the object of opened.' },
];

export const WORD_DEFENCE_DOMAINS: Record<string, string> = {
  Noun: 'G1.1', Verb: 'G1.2', Adjective: 'G1.3', Conjunction: 'G1.4', Pronoun: 'G1.5',
  Adverb: 'G1.6', Preposition: 'G1.7', Determiner: 'G1.8',
  'Possessive pronoun': 'G1.5a', 'Relative pronoun': 'G1.5b', Adverbial: 'G1.6a', Subject: 'G1.9', Object: 'G1.9',
};
