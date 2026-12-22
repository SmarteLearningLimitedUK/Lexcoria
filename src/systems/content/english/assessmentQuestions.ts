import type { AssessmentQuestion } from './assessment';
import { READING_PAPER_PASSAGES, READING_PAPER_QUESTIONS, getReadingDomain } from './readingPaper';
import { makeGpsPaper } from './gpsBank';
import type { GpsQuestion } from './gpsBank';
import { shuffle } from '../../../utils/questionShuffle';
import { READING_REVISION_QUESTIONS } from './readingRevision';
import { makeReadingResponse } from './readingResponses';

export const READING_TOPICS = {
  '2a': 'Vocabulary in context', '2b': 'Retrieval and sequence', '2c': 'Summarising',
  '2d': 'Inference with evidence', '2e': 'Prediction', '2f': 'Text structure',
  '2g': 'Author choices and language', '2h': 'Comparing within a text',
} as const;
export const READING_GAME_DOMAINS: Record<string, (keyof typeof READING_TOPICS)[]> = {
  inference_island: ['2d', '2e'], evidence_hunter: ['2b', '2d'], word_meaning_woods: ['2a'],
  summit_summariser: ['2c'], author_intent_arena: ['2f', '2g'], text_detective: ['2b'],
  compare_contrast_canyon: ['2h'],
};
export function makeReadingQuestions(domains?: string[]): AssessmentQuestion[] {
  const bank = domains ? [...READING_PAPER_QUESTIONS, ...READING_REVISION_QUESTIONS] : READING_PAPER_QUESTIONS;
  return bank.filter(question => !domains || domains.includes(getReadingDomain(question))).map(question => {
    const base = { ...question, domain: getReadingDomain(question), passage: READING_PAPER_PASSAGES[question.passageIndex] };
    return base.type === 'short' ? makeReadingResponse(base, base.domain, base.passage) : base;
  });
}
export function makeGpsQuestions(): AssessmentQuestion[] {
  return makeGpsPaper().map(question => ({ ...gpsQuestionToAssessment(question), prompt: 'Choose an answer' }));
}
export function gpsQuestionToAssessment(question: GpsQuestion): AssessmentQuestion {
    const prompt = question.written
      ? question.question.replace(/^Rewrite (.+) in the (passive|active)\.$/, 'Which option rewrites $1 in the $2 voice?').replace(/^Write /, 'Choose ')
      : question.question;
    const base = { id: question.id, domain: question.domain, prompt: question.prompt, question: prompt, marks: 1 };
    return { ...base, type: 'mcq', choices: question.choices, answerIndex: question.answerIndex, explanation: question.explanation };
}
export function makeReadingQuest(blueprint: string, domain?: string) {
  return shuffle(makeReadingQuestions(domain ? [domain] : READING_GAME_DOMAINS[blueprint])).slice(0, 8);
}
