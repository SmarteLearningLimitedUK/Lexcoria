import { GRAMMAR_GAUNTLET_QUESTIONS } from './satsSpec';
import { getGpsQuestionsForGame } from './gpsBank';
import { shuffle, shuffleOptionsWithAnswerIndex } from '../../../utils/questionShuffle';

export type GrammarAdventureRound = {
  id: string;
  kind: 'repair' | 'challenge';
  sentence: string;
  instruction: string;
  choices: string[];
  answerIndex: number;
  wrongWord?: string;
  domain: string;
  difficulty: 1 | 2 | 3;
  explanation: string;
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
  return [...repairs, ...shuffle(challenges)].map(question => {
    const options = shuffleOptionsWithAnswerIndex(question.choices, question.answerIndex);
    return { ...question, choices: options.options, answerIndex: options.answerIndex };
  });
};
