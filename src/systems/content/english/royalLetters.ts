import { FORMAL_ADVENTURES } from './adventurePuzzles';
import type { AdventurePuzzle } from './adventurePuzzles';

export const ROYAL_LETTERS: AdventurePuzzle[] = [
  ...FORMAL_ADVENTURES.map(puzzle => ({ ...puzzle, domain: 'G7.2' })),
  { id: 'royal-standard-1', kind: 'repair', domain: 'G7.1', instruction: 'Use Standard English in the royal report.', sentence: 'The guards was waiting at the gate.', target: 'was', tokens: ['were', 'is', 'be', 'been'], answer: [0], explanation: 'The plural subject guards needs were in the past tense.' },
  { id: 'royal-standard-2', kind: 'repair', domain: 'G7.1', instruction: 'Correct the verb in this witness statement.', sentence: 'I seen the messenger yesterday.', target: 'seen', tokens: ['saw', 'see', 'seeing', 'sees'], answer: [0], explanation: 'Saw is the simple past form. Seen needs an auxiliary such as have.' },
  { id: 'royal-structure', kind: 'repair', domain: 'G7.3', instruction: 'Remove the contraction for a formal letter.', sentence: 'We\u2019re writing to request your help.', target: 'We\u2019re', tokens: ['We are', 'We was', 'We has', 'We be'], answer: [0], explanation: 'We are is the full form of we\u2019re and suits a formal letter.' },
  { id: 'royal-request', kind: 'repair', domain: 'G7.4', instruction: 'Use the formal subjunctive in this request.', sentence: 'The king requests that every guest is respectful.', target: 'is', tokens: ['be', 'was', 'been', 'being'], answer: [0], explanation: 'Requests that takes the base verb be in the formal subjunctive.' },
  { id: 'royal-subjunctive', kind: 'repair', domain: 'G4.3', instruction: 'Use the subjunctive for an imagined situation.', sentence: 'If I was the captain, I would check the map.', target: 'was', tokens: ['were', 'am', 'be', 'been'], answer: [0], explanation: 'If I were describes an imagined situation, not a fact.' },
];
