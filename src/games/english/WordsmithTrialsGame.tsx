import React, { useMemo, useState } from 'react';
import EnglishAssessmentGame from './EnglishAssessmentGame';
import SpellingDictationGame from './SpellingDictationGame';
import { makeGpsQuestions } from '../../systems/content/english/assessmentQuestions';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
const WordsmithTrialsGame: React.FC<RevisionGameProps> = props => {
  const [spelling, setSpelling] = useState(false);
  const questions = useMemo(() => makeGpsQuestions(), []);
  return spelling ? <SpellingDictationGame {...props} paper alternateMode={{ label: 'Paper 1', onClick: () => setSpelling(false) }} />
    : <EnglishAssessmentGame {...props} title="GPS Paper 1 · Questions" questions={questions} paper alternateMode={{ label: 'Spelling', onClick: () => setSpelling(true) }} />;
};
export default WordsmithTrialsGame;
