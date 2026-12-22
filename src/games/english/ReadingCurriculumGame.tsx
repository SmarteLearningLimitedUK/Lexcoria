import ChoiceArtwork from '../../../variants/matharia-shell/src/ChoiceArtwork';
import React, { useMemo, useState } from 'react';
import EnglishAssessmentGame from './EnglishAssessmentGame';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import { SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { READING_GAME_DOMAINS, READING_TOPICS, makeReadingQuest } from '../../systems/content/english/assessmentQuestions';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
import { readRevisionProgress } from '../../systems/content/english/revisionProgress';

const ReadingCurriculumGame: React.FC<RevisionGameProps & { blueprint: string; title: string; onAdventure?: () => void }> = ({ blueprint, title, onAdventure, ...props }) => {
  const [menu, setMenu] = useState(false);
  const [domain, setDomain] = useState<string | undefined>();
  const [run, setRun] = useState(0);
  const questions = useMemo(() => makeReadingQuest(blueprint, domain), [blueprint, domain, run]);
  const progress = readRevisionProgress();
  if (menu) return <GameScreenLayout className="english-game-layout english-topic-layout"
    top={<GameQuestionCard title={`${title} · Trails`}><p>Choose your reading skill. The book is always available.</p></GameQuestionCard>}
    main={<div className="revision-topic-grid grid grid-cols-2 gap-2">{READING_GAME_DOMAINS[blueprint].map(topic => <button type="button" className="sats-answer-btn" key={topic} onClick={() => { setDomain(topic); setRun(previous => previous + 1); setMenu(false); }}><ChoiceArtwork/><small>{topic}</small><strong>{READING_TOPICS[topic]}</strong><span>{progress[topic]?.attempts ? `${progress[topic].correct}/${progress[topic].attempts} correct` : 'New trail'}</span></button>)}</div>}
    bottom={<div className="revision-footer"><SecondaryActionButton onClick={() => { setDomain(undefined); setRun(previous => previous + 1); setMenu(false); }}>Mixed</SecondaryActionButton><SecondaryActionButton onClick={() => setMenu(false)}>Back</SecondaryActionButton>{onAdventure ? <SecondaryActionButton onClick={onAdventure}>Adventure</SecondaryActionButton> : null}</div>} />;
  return <EnglishAssessmentGame key={`${domain}-${run}`} {...props} title={title} questions={questions} alternateMode={{ label: 'Trails', onClick: () => setMenu(true) }} extraAction={onAdventure ? { label: 'Adventure', onClick: onAdventure } : undefined} />;
};
export default ReadingCurriculumGame;
