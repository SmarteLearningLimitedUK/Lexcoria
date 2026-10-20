export type MatchingRound = {
  id: string;
  kind: 'matching';
  instruction: string;
  difficulty: 1 | 2 | 3;
  pairs: { id: string; sentence: string; description: string }[];
};

export type StatementRound = {
  id: string;
  kind: 'statements';
  instruction: string;
  context?: string;
  difficulty: 1 | 2 | 3;
  options: [string, string];
  statements: { id: string; text: string; correctAnswerIndex: 0 | 1 }[];
};

export type PaperPuzzleRound = MatchingRound | StatementRound;

export const TENSE_MATCHING_ROUNDS: MatchingRound[] = [
  { id: 'match-tense-01', kind: 'matching', instruction: 'Connect each sentence to its tense.', difficulty: 1, pairs: [
    { id: 'cycle-past', sentence: 'Jack cycled.', description: 'A completed action in the past.' },
    { id: 'cycle-present', sentence: 'Jack is cycling.', description: 'An action happening now.' },
    { id: 'cycle-progressive', sentence: 'Jack was cycling.', description: 'An action in progress in the past.' },
  ] },
  { id: 'match-tense-02', kind: 'matching', instruction: 'Match the verbs to their tense names.', difficulty: 1, pairs: [
    { id: 'walk-present', sentence: 'Asha walks to school.', description: 'Simple present' },
    { id: 'walk-past', sentence: 'Asha walked to school.', description: 'Simple past' },
    { id: 'walk-progressive', sentence: 'Asha is walking to school.', description: 'Present progressive' },
  ] },
  { id: 'match-tense-03', kind: 'matching', instruction: 'Connect each sentence to its tense.', difficulty: 2, pairs: [
    { id: 'read-past', sentence: 'We read the book yesterday.', description: 'Simple past' },
    { id: 'read-progressive', sentence: 'We were reading the book.', description: 'Past progressive' },
    { id: 'read-perfect', sentence: 'We have read the book.', description: 'Present perfect' },
  ] },
  { id: 'match-tense-04', kind: 'matching', instruction: 'Match each sentence to its verb form.', difficulty: 2, pairs: [
    { id: 'build-present', sentence: 'They build a shelter.', description: 'Simple present' },
    { id: 'build-progressive', sentence: 'They were building a shelter.', description: 'Past progressive' },
    { id: 'build-perfect', sentence: 'They had built a shelter.', description: 'Past perfect' },
  ] },
  { id: 'match-tense-05', kind: 'matching', instruction: 'Match the sentences to their tense names.', difficulty: 3, pairs: [
    { id: 'finish-past', sentence: 'Mia finished her work.', description: 'Simple past' },
    { id: 'finish-present-perfect', sentence: 'Mia has finished her work.', description: 'Present perfect' },
    { id: 'finish-past-perfect', sentence: 'Mia had finished her work.', description: 'Past perfect' },
  ] },
  { id: 'match-tense-06', kind: 'matching', instruction: 'Connect each sentence to its verb form.', difficulty: 3, pairs: [
    { id: 'wait-present', sentence: 'Leo is waiting at the gate.', description: 'Present progressive' },
    { id: 'wait-past', sentence: 'Leo was waiting at the gate.', description: 'Past progressive' },
    { id: 'wait-perfect', sentence: 'Leo has waited at the gate.', description: 'Present perfect' },
  ] },
];

export const STATEMENT_TABLE_ROUNDS: StatementRound[] = [
  { id: 'table-fact-01', kind: 'statements', instruction: 'Choose Fact or Opinion for each statement.', difficulty: 1, options: ['Fact', 'Opinion'], statements: [
    { id: 'castle-date', text: 'The castle was built in 1850.', correctAnswerIndex: 0 },
    { id: 'castle-best', text: 'The castle is the best building in town.', correctAnswerIndex: 1 },
    { id: 'castle-towers', text: 'The castle has four towers.', correctAnswerIndex: 0 },
  ] },
  { id: 'table-fact-02', kind: 'statements', instruction: 'Choose Fact or Opinion for each statement.', difficulty: 2, options: ['Fact', 'Opinion'], statements: [
    { id: 'library-time', text: 'The library closes at five o’clock.', correctAnswerIndex: 0 },
    { id: 'library-stories', text: 'Adventure stories are the most exciting books.', correctAnswerIndex: 1 },
    { id: 'library-reading', text: 'Reading is the best way to spend a rainy day.', correctAnswerIndex: 1 },
  ] },
  { id: 'table-truth-01', kind: 'statements', instruction: 'Use the text to choose True or False.', context: 'On Monday, Zara returned a map to the town library at nine o’clock.', difficulty: 1, options: ['True', 'False'], statements: [
    { id: 'zara-day', text: 'Zara visited the library on Monday.', correctAnswerIndex: 0 },
    { id: 'zara-object', text: 'Zara returned a storybook.', correctAnswerIndex: 1 },
    { id: 'zara-time', text: 'Zara returned the map at nine o’clock.', correctAnswerIndex: 0 },
  ] },
  { id: 'table-truth-02', kind: 'statements', instruction: 'Use the text to choose True or False.', context: 'Tom heard a noise, picked up a key, then walked upstairs and opened the door.', difficulty: 2, options: ['True', 'False'], statements: [
    { id: 'tom-first', text: 'Tom opened the door first.', correctAnswerIndex: 1 },
    { id: 'tom-key', text: 'Tom picked up a key before going upstairs.', correctAnswerIndex: 0 },
    { id: 'tom-noise', text: 'Tom heard the noise after opening the door.', correctAnswerIndex: 1 },
  ] },
];
