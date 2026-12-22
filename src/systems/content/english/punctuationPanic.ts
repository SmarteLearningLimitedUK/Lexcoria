import type { PunctuationBuildQuestion, PunctuationSlot } from './satsSpec';

export const PUNCTUATION_PANIC_LEVELS = [1, 2, 3, 4, 5] as const;
export type PunctuationPanicLevel = typeof PUNCTUATION_PANIC_LEVELS[number];

const slot = (id: string, correct: string, ...distractors: string[]): PunctuationSlot => ({
  id,
  correct,
  options: [correct, ...distractors],
});

const questionsByLevel: Record<PunctuationPanicLevel, PunctuationBuildQuestion[]> = {
  1: [
    {
      id: 'pp-001', prompt: 'Sentence boundaries', instruction: 'Ask someone their name.', difficulty: 1,
      parts: [slot('w', 'What', 'what'), ' is your name', slot('end', '?', '.', '!')],
    },
    {
      id: 'pp-002', prompt: 'Capital letters', instruction: 'Write a statement about this trip.', difficulty: 1,
      parts: [slot('i', 'I', 'i'), ' went to ', slot('london', 'London', 'london'), slot('end', '.', '?')],
    },
    {
      id: 'pp-009', prompt: 'Sentence boundaries', instruction: 'Ask which way to go.', difficulty: 1,
      parts: ['Which path leads to the mill', slot('end', '?', '.', '!')],
    },
    {
      id: 'pp-010', prompt: 'Exclamations', instruction: 'Write this as an exclamation.', difficulty: 1,
      parts: ['What a bright flash', slot('end', '!', '?', '.')],
    },
    {
      id: 'pp-011', prompt: 'Sentence boundaries', instruction: 'Write two separate statements.', difficulty: 1,
      parts: ['Rain fell', slot('end', '.', ';', '?'), ' ', slot('next', 'The', 'the'), ' paths flooded.'],
    },
  ],
  2: [
    {
      id: 'pp-006', prompt: 'Fronted adverbial', instruction: 'Set off the opening time phrase.', difficulty: 2,
      parts: ['After lunch', slot('comma', ',', '.', ''), ' we walked home.'],
    },
    {
      id: 'pp-007', prompt: 'Punctuation and meaning', instruction: 'Ask your friends to help.', difficulty: 2,
      parts: ['Help', slot('comma', ',', ''), ' friends.'],
    },
    {
      id: 'pp-008', prompt: 'Punctuation and meaning', instruction: 'Tell the crew to help their friends.', difficulty: 2,
      parts: ['Help', slot('comma', '', ','), ' friends.'],
    },
    {
      id: 'pp-012', prompt: 'Lists', instruction: 'Show three things the crew packed.', difficulty: 2,
      parts: ['We packed rope', slot('separator', ',', ';', ''), ' oil and maps.'],
    },
    {
      id: 'pp-013', prompt: 'Clause boundaries', instruction: 'Separate the opening words from the main clause.', difficulty: 2,
      parts: ['When the bell rang', slot('separator', ',', '.', ''), ' we set off.'],
    },
  ],
  3: [
    {
      id: 'pp-003', prompt: 'Contractions', instruction: 'Describe the weather in a neutral statement.', difficulty: 2,
      parts: [slot('its', 'It’s', 'Its', 'it’s'), ' raining', slot('end', '.', '!')],
    },
    {
      id: 'pp-004', prompt: 'Plural possession', instruction: 'The bowls belong to more than one dog.', difficulty: 3,
      parts: ['The ', slot('dogs', 'dogs’', 'dog’s', 'dogs'), ' bowls were empty.'],
    },
    {
      id: 'pp-014', prompt: 'Singular possession', instruction: 'The map belongs to one ranger.', difficulty: 2,
      parts: ['The ', slot('owner', 'ranger’s', 'rangers’', 'rangers'), ' map was missing.'],
    },
    {
      id: 'pp-015', prompt: 'Contractions', instruction: 'Use the short form of “they are”.', difficulty: 2,
      parts: [slot('subject', 'They’re', 'Their', 'There'), ' waiting by the river.'],
    },
    {
      id: 'pp-016', prompt: 'Irregular plural possession', instruction: 'The gloves belong to more than one child.', difficulty: 3,
      parts: ['The ', slot('owners', 'children’s', 'childrens’', 'child’s'), ' gloves were wet.'],
    },
  ],
  4: [
    {
      id: 'pp-005', prompt: 'Direct speech', instruction: 'Show exactly what Mum said.', difficulty: 2,
      parts: [slot('open', '“', '”', ''), 'Come here', slot('comma', ',', '.', ''), slot('close', '”', '“', ''), ' called Mum.'],
    },
    {
      id: 'pp-017', prompt: 'Direct speech', instruction: 'Report Ana’s question in one sentence.', difficulty: 3,
      parts: ['Ana asked', slot('separator', ',', '.', '?'), ' “Where is the bell', slot('end', '?', '!', '.'), slot('close', '”', '“', '')],
    },
    {
      id: 'pp-018', prompt: 'Reporting clauses', instruction: 'Show Mina’s reply as a calm statement.', difficulty: 3,
      parts: ['“The gate is locked', slot('separator', ',', '.', '?'), slot('close', '”', '“', ''), ' said Mina.'],
    },
    {
      id: 'pp-019', prompt: 'Direct speech', instruction: 'Show Jon’s urgent warning.', difficulty: 3,
      parts: [slot('open', '“', '”', ''), 'Keep back', slot('end', '!', '?', ';'), '” yelled Jon.'],
    },
    {
      id: 'pp-020', prompt: 'Contractions in speech', instruction: 'Report Noor’s reply in one sentence.', difficulty: 3,
      parts: ['Noor replied', slot('separator', ',', '.', '?'), ' “I don', slot('shortened', '’', ',', ''), 't know.”'],
    },
  ],
  5: [
    {
      id: 'pp-021', prompt: 'Introducing lists', instruction: 'Introduce the items as a single list.', difficulty: 3,
      parts: ['We packed three things', slot('separator', ':', ';', '.'), ' tea, bread and jam.'],
    },
    {
      id: 'pp-022', prompt: 'Independent clauses', instruction: 'Join the two statements as one sentence.', difficulty: 3,
      parts: ['The tide rose', slot('separator', ';', ',', '.'), ' we hurried inland.'],
    },
    {
      id: 'pp-023', prompt: 'Parenthesis', instruction: 'Set off the extra detail about the bridge.', difficulty: 3,
      parts: ['The bridge ', slot('open', '(', ')', ''), 'built in May', slot('close', ')', '(', ''), ' reopened today.'],
    },
    {
      id: 'pp-024', prompt: 'Hyphens and meaning', instruction: 'Show that the players will sign again.', difficulty: 3,
      parts: ['The players will re', slot('separator', '-', ':', ''), 'sign today.'],
    },
    {
      id: 'pp-025', prompt: 'Complex lists', instruction: 'Here are the winners and their cities. Separate the three pairs.', difficulty: 3,
      parts: ['Ava, Leeds', slot('first', ';', ',', '.'), ' Ben, York', slot('second', ';', ',', '.'), ' and Mia, Bath.'],
    },
  ],
};

export function resolvePunctuationPanicLevel(levelId: number): PunctuationPanicLevel {
  return PUNCTUATION_PANIC_LEVELS.find(level => level === levelId) ?? 1;
}

export function getPunctuationPanicQuestions(level: PunctuationPanicLevel) {
  return questionsByLevel[level];
}

export const PUNCTUATION_PANIC_QUESTIONS = PUNCTUATION_PANIC_LEVELS.flatMap(getPunctuationPanicQuestions);
