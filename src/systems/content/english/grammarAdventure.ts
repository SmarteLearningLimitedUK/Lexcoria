import { GRAMMAR_GAUNTLET_QUESTIONS } from './satsSpec';
import { getGpsQuestionsForGame } from './gpsBank';
import { shuffle, shuffleOptionsWithAnswerIndex } from '../../../utils/questionShuffle';

export type GrammarAdventureRound = {
  id: string;
  kind: 'repair' | 'challenge' | 'transfer';
  sentence: string;
  instruction: string;
  choices: string[];
  answerIndex: number;
  wrongWord?: string;
  domain: string;
  difficulty: 1 | 2 | 3;
  explanation: string;
};

export const GRAMMAR_TRANSFERS: Record<string, GrammarAdventureRound> = {
  'gg-001': { id: 'grammar-transfer-001', kind: 'transfer', sentence: 'Yesterday, Mina ___ to school.', instruction: 'Apply the past-tense rule to this new sentence.', choices: ['went', 'go', 'going', 'goes'], answerIndex: 0, domain: 'G7.1', difficulty: 1, explanation: 'Yesterday places the action in the past, so went is the correct form.' },
  'gg-002': { id: 'grammar-transfer-002', kind: 'transfer', sentence: 'The children ___ waiting.', instruction: 'Apply the agreement rule to this new sentence.', choices: ['were', 'was', 'is', 'been'], answerIndex: 0, domain: 'G7.1', difficulty: 1, explanation: 'Children is plural, so were agrees with the subject.' },
  'gg-003': { id: 'grammar-transfer-003', kind: 'transfer', sentence: 'She ___ enjoy rain.', instruction: 'Complete the negative sentence in the present tense.', choices: ["doesn't", "don't", "isn't", "aren't"], answerIndex: 0, domain: 'G7.1', difficulty: 2, explanation: 'She takes does not, contracted as doesn’t.' },
  'gg-004': { id: 'grammar-transfer-004', kind: 'transfer', sentence: 'The lanterns ___ bright.', instruction: 'Apply the agreement rule to this new sentence.', choices: ['are', 'is', 'am', 'be'], answerIndex: 0, domain: 'G7.1', difficulty: 2, explanation: 'Lanterns is plural, so are agrees with the subject.' },
  'gg-005': { id: 'grammar-transfer-005', kind: 'transfer', sentence: 'We ___ our work yesterday.', instruction: 'Apply the Standard English rule to this new sentence.', choices: ['did', 'done', 'does', 'doing'], answerIndex: 0, domain: 'G7.1', difficulty: 2, explanation: 'Did is the simple past form; done would need a helping verb such as have.' },
  'gg-006': { id: 'grammar-transfer-006', kind: 'transfer', sentence: 'They ___ leave now.', instruction: 'Apply the modal-verb rule to this new sentence.', choices: ['must', 'musted', 'musts', 'musting'], answerIndex: 0, domain: 'G4.1c', difficulty: 3, explanation: 'The modal verb must does not take an -ed or -s ending.' },
};

export const createGrammarAdventure = (): GrammarAdventureRound[] => {
  const repairs = shuffle(GRAMMAR_GAUNTLET_QUESTIONS).slice(0, 2).map(question => ({
    id: question.id,
    kind: 'repair' as const,
    sentence: question.sentence,
    instruction: 'Find the wrong word, then drag or choose its replacement.',
    choices: question.replacements,
    answerIndex: question.correctReplacementIndex,
    wrongWord: question.wrongWord,
    domain: 'G7.1',
    difficulty: question.difficulty,
    explanation: `Replace “${question.wrongWord}” with “${question.replacements[question.correctReplacementIndex]}”.`,
  }));
  const bank = getGpsQuestionsForGame('grammar_gauntlet');
  const domains = shuffle([...new Set(bank.map(question => question.domain))]);
  const challenges: GrammarAdventureRound[] = domains.map(domain => {
    const question = shuffle(bank.filter(candidate => candidate.domain === domain))[0];
    return {
      id: question.id,
      kind: 'challenge',
      sentence: question.question,
      instruction: 'Choose the answer that restores this page.',
      choices: question.choices,
      answerIndex: question.answerIndex,
      domain: question.domain,
      difficulty: question.difficulty,
      explanation: question.explanation,
    };
  });
  return [...repairs.flatMap(repair => [repair, GRAMMAR_TRANSFERS[repair.id]]), ...shuffle(challenges)].map(question => {
    const options = shuffleOptionsWithAnswerIndex(question.choices, question.answerIndex);
    return { ...question, choices: options.options, answerIndex: options.answerIndex };
  });
};
