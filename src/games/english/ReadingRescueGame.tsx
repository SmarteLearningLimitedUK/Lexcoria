import React, { useMemo } from 'react';
import EnglishAssessmentGame from './EnglishAssessmentGame';
import { makeReadingQuestions } from '../../systems/content/english/assessmentQuestions';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
const ReadingRescueGame: React.FC<RevisionGameProps> = props => {
  const questions = useMemo(() => makeReadingQuestions(), []);
  return <EnglishAssessmentGame {...props} title="Trial of Reading" questions={questions} paper />;
};
export default ReadingRescueGame;
