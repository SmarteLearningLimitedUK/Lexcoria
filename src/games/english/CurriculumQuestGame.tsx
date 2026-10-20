import React, { useMemo } from 'react';
import EnglishGameShell from './EnglishGameShell';
import { getGpsQuestionsForGame } from '../../systems/content/english/gpsBank';
import { shuffle } from '../../utils/questionShuffle';
import type { RevisionGameProps } from '../../systems/content/english/assessment';

type Props = RevisionGameProps & { blueprint: string; title: string; alternateMode?: { label: string; onClick: () => void } };

const CurriculumQuestGame: React.FC<Props> = ({ blueprint, title, levelId, onVictory, onGameOver, onBack, sessionState, sessionEvents, alternateMode }) => {
  const questions = useMemo(() => {
    const bank = getGpsQuestionsForGame(blueprint);
    const domains = shuffle([...new Set(bank.map(question => question.domain))]);
    const first = domains.map(domain => shuffle(bank.filter(question => question.domain === domain))[0]);
    return [...first, ...shuffle(bank.filter(question => !first.includes(question)))].slice(0, 10)
      .map(question => ({ ...question, stem: question.question }));
  }, [blueprint]);
  return <EnglishGameShell title={title} levelId={levelId} questions={questions}
    onVictory={onVictory} onGameOver={onGameOver} onBack={onBack} sessionState={sessionState} sessionEvents={sessionEvents} alternateMode={alternateMode} />;
};

export default CurriculumQuestGame;
