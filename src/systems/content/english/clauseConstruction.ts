import { CLAUSE_ADVENTURES } from './adventurePuzzles';
import { getGpsQuestionsForGame } from './gpsBank';
import { shuffle, shuffleAvoidingOrder, shuffleOptionsWithAnswerIndex } from '../../../utils/questionShuffle';

export type ClauseConstructionRound = {
  id: string;
  kind: 'stones' | 'rune';
  instruction: string;
  sentence: string;
  tokens: string[];
  tokenOrder: number[];
  answer: number[];
  domain: string;
  explanation: string;
};

export function createClauseConstructionRun(): ClauseConstructionRound[] {
  const foundations: ClauseConstructionRound[] = shuffle(CLAUSE_ADVENTURES).map(puzzle => ({
    id: puzzle.id,
    kind: 'stones',
    instruction: puzzle.instruction.replace('Tap every word', 'Build with every word'),
    sentence: puzzle.sentence,
    tokens: puzzle.tokens,
    tokenOrder: shuffleAvoidingOrder(puzzle.tokens.map((_, index) => index)),
    answer: puzzle.answer,
    domain: puzzle.instruction.includes('relative') ? 'G3.1a' : puzzle.instruction.includes('main') ? 'G3.1' : 'G3.4',
    explanation: puzzle.explanation,
  }));
  const covered = new Set(foundations.map(round => round.domain));
  const bank = getGpsQuestionsForGame('clause_crusher');
  const locks: ClauseConstructionRound[] = shuffle([...new Set(bank.map(question => question.domain))])
    .filter(domain => !covered.has(domain)).map(domain => {
      const question = shuffle(bank.filter(candidate => candidate.domain === domain))[0];
      const options = shuffleOptionsWithAnswerIndex(question.choices, question.answerIndex);
      return { id: question.id, kind: 'rune', instruction: 'Choose the keystone that unlocks this span.', sentence: question.question,
        tokens: options.options, tokenOrder: options.options.map((_, index) => index), answer: [options.answerIndex], domain, explanation: question.explanation };
    });
  return [...foundations, ...locks];
}

export const isClauseConstructionCorrect = (selected: number[], answer: number[]) =>
  selected.length === answer.length && new Set(selected).size === selected.length && answer.every(token => selected.includes(token));
