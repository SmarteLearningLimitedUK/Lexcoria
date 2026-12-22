import { useState } from 'react';
import EnglishAssessmentGame from './EnglishAssessmentGame';
import SpellingDictationGame from './SpellingDictationGame';
import { gpsQuestionToAssessment, makeGpsQuestions } from '../../systems/content/english/assessmentQuestions';
import { GPS_REVISION_QUESTIONS } from '../../systems/content/english/gpsBank';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { RevisionGameProps } from '../../systems/content/english/assessment';

export default function WordsmithTrialsGame(props: RevisionGameProps) {
  const [questions] = useState(makeGpsQuestions);
  const [repairPool] = useState(() => GPS_REVISION_QUESTIONS.map(gpsQuestionToAssessment));
  const [firstPaper, setFirstPaper] = useState<{ marks: number; maximum: number } | null>(null);
  if (!firstPaper) return <EnglishAssessmentGame {...props} title="GPS Paper 1 · Questions" questions={questions} repairPool={repairPool} paper
    onSectionComplete={(marks, maximum) => setFirstPaper({ marks, maximum })} />;
  return <SpellingDictationGame {...props} paper previousPaper={firstPaper} onSectionComplete={(marks, maximum) => {
    const total = firstPaper.marks + marks;
    const available = firstPaper.maximum + maximum;
    const score = total * 120;
    const ratio = total / available;
    const stars = ratio >= .8 ? 3 : ratio >= .6 ? 2 : ratio >= .4 ? 1 : 0;
    emitMiniGameSessionEvent(props.sessionEvents, 'game_complete', { score, stars, metadata: { marks: total, maximum: available, paper: true } });
    props.onVictory(stars, score);
  }} />;
}
