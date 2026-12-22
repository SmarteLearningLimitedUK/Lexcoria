import { useState } from 'react';
import EnglishAssessmentGame from './EnglishAssessmentGame';
import { makeReadingQuestions, READING_TOPICS } from '../../systems/content/english/assessmentQuestions';
import { EXTRA_READING_PAPERS } from '../../systems/content/english/extraReadingPapers';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
import { shuffle } from '../../utils/questionShuffle';

export default function ReadingRescueGame(props: RevisionGameProps) {
  const [questions] = useState(makeReadingQuestions);
  const [repairPool] = useState(() => [...makeReadingQuestions(Object.keys(READING_TOPICS)), ...shuffle(EXTRA_READING_PAPERS.flat())]);
  return <EnglishAssessmentGame {...props} title="Trial of Reading" questions={questions} repairPool={repairPool} paper />;
}
