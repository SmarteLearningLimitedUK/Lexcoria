import Folio from '../../folio/Folio';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { GameplaySessionEventHandlers, GameplaySessionState } from '../../app/gameplaySessionContract';
import { shuffle } from '../../utils/questionShuffle';
import { getEvidenceHighlightRun } from '../../systems/content/english/comprehension';
import LegendActionHero from '../../components/game-ui/LegendActionHero';
import CampaignSetPiece from '../../components/game-ui/CampaignSetPiece';
import { Bookmark, BookmarkCheck, BookOpen, ChevronDown } from 'lucide-react';
import './campaign-setpieces.css';

type EvidenceHighlightGameProps = {
  levelId: number;
  avatarId: string;
  useSharedTopHud?: boolean;
  isPractice?: boolean;
  gameTitle?: string;
  onVictory: (stars: number, xpGained: number) => void;
  onGameOver: (xpGained: number) => void;
  onBack: () => void;
  sessionState?: GameplaySessionState;
  sessionEvents?: GameplaySessionEventHandlers;
};

const MAX_LIVES = 3;

const starsForAccuracy = (correct: number, total: number, lives: number) => {
  const accuracy = total > 0 ? correct / total : 0;
  if (accuracy >= 0.9 && lives >= 2) return 3;
  if (accuracy >= 0.7) return 2;
  return 1;
};

const normalize = (values: number[]) => [...values].sort((a, b) => a - b).join(',');

const EvidenceHighlightGame: React.FC<EvidenceHighlightGameProps> = ({
  levelId,
  onVictory,
  onGameOver,
  onBack,
  sessionState,
  sessionEvents,
}) => {
  const run = useMemo(() => getEvidenceHighlightRun(levelId), [levelId]);
  const sessionQuestions = useMemo(() => shuffle(run.questions), [run.questions]);

  const [status, setStatus] = useState<'playing' | 'resolved' | 'complete' | 'gameover'>('playing');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState<string>('');
  const [localLives, setLocalLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [moreSourceLines, setMoreSourceLines] = useState(false);
  const passageRef = useRef<HTMLDivElement>(null);

  const activeQuestion = sessionQuestions[Math.min(questionIndex, Math.max(0, sessionQuestions.length - 1))];
  const lives = sessionState?.lives ?? localLives;

  useEffect(() => {
    const passage = passageRef.current;
    if (!passage) return;
    // Keep the evidence in view when feedback adds line annotations.
    if (status === 'resolved') {
      const clue = passage.querySelector<HTMLElement>('[data-mark="proof"][aria-pressed="false"]')
        ?? passage.querySelector<HTMLElement>('[data-mark="miss"]')
        ?? passage.querySelector<HTMLElement>('[data-mark="proof"]');
      if (clue) {
        const line = clue.getBoundingClientRect(), list = passage.getBoundingClientRect();
        passage.scrollTop += line.top - list.top - Math.max(4, (list.height - line.height) / 2);
      }
    }
    const updateScrollHint = () => setMoreSourceLines(passage.scrollHeight - passage.scrollTop - passage.clientHeight > 2);
    const resize = new ResizeObserver(updateScrollHint);
    resize.observe(passage);
    updateScrollHint();
    passage.addEventListener('scroll', updateScrollHint, { passive: true });
    return () => {
      passage.removeEventListener('scroll', updateScrollHint);
      resize.disconnect();
    };
  }, [activeQuestion?.id, status]);

  useEffect(() => {
    if (sessionState) {
      if (sessionState.lives <= 0) {
        setStatus('gameover');
        emitMiniGameSessionEvent(sessionEvents, 'game_failed', {
          score,
          reason: 'lives',
          metadata: { questionId: activeQuestion?.id, questionIndex },
        });
        onGameOver(score);
      }
      return;
    }

    if (lives <= 0) {
      setStatus('gameover');
      emitMiniGameSessionEvent(sessionEvents, 'game_failed', {
        score,
        reason: 'lives',
        metadata: { questionId: activeQuestion?.id, questionIndex },
      });
      onGameOver(score);
    }
  }, [activeQuestion?.id, lives, onGameOver, questionIndex, score, sessionEvents, sessionState]);

  const canSubmit = status === 'playing' && selected.length > 0 && !locked;

  const handleSubmit = () => {
    if (!activeQuestion || !canSubmit) return;
    setLocked(true);

    const isCorrect = normalize(selected) === normalize(activeQuestion.answerIndices);
    const nextScore = score + (isCorrect ? 200 : 0);
    setScore(nextScore);

    if (isCorrect) {
      setCorrectCount((prev) => prev + 1);
      setFeedback('Clue sealed!');
      emitMiniGameSessionEvent(sessionEvents, 'correct_answer', {
        score: nextScore,
        metadata: { questionId: activeQuestion.id, questionIndex },
      });
    } else {
      setFeedback('Check the marked lines.');
      emitMiniGameSessionEvent(sessionEvents, 'incorrect_answer', {
        score: nextScore,
        metadata: { questionId: activeQuestion.id, questionIndex },
      });
      if (!sessionState) {
        setLocalLives((prev) => Math.max(0, prev - 1));
      }
    }

    emitMiniGameSessionEvent(sessionEvents, 'puzzle_complete', {
      score: nextScore,
      metadata: { questionId: activeQuestion.id, questionIndex, correct: isCorrect },
    });

    setStatus('resolved');
  };

  const isResolved = status !== 'playing';
  const isCorrect = normalize(selected) === normalize(activeQuestion?.answerIndices ?? []);
  const lastClue = questionIndex + 1 === sessionQuestions.length;
  const advance = () => {
    if (status !== 'resolved' || lives <= 0) return;
    if (lastClue) {
      const stars = starsForAccuracy(correctCount, sessionQuestions.length, lives);
      setStatus('complete');
      emitMiniGameSessionEvent(sessionEvents, 'game_complete', {
        score, stars, metadata: { correct: correctCount, total: sessionQuestions.length },
      });
      onVictory(stars, score);
      return;
    }
    setQuestionIndex(index => index + 1);
    setSelected([]);
    setLocked(false);
    setFeedback('');
    setStatus('playing');
    passageRef.current?.scrollTo(0, 0);
  };

  return (
    <GameScreenLayout showEncounter={false} className="evidence-hunter-layout"
      main={
        <div className="evidence-hunter-main" data-question-id={activeQuestion?.id} data-result={isResolved ? isCorrect ? 'correct' : 'incorrect' : 'playing'}>
          <GameQuestionCard title="Find the evidence" subtitle={`${questionIndex + 1} of ${sessionQuestions.length}`}>
            <p>{activeQuestion?.question}</p>
          </GameQuestionCard>
          <div className="evidence-hunter-stage">
            <Folio action={canSubmit && {label:'Seal the evidence chest',move:'pull',perform:handleSubmit}} load={selected.length / 3} choice={selected.at(-1)} progress={correctCount / sessionQuestions.length}
              outcome={isResolved ? isCorrect : null} />
          </div>
          <section className="evidence-dossier" aria-label={run.passage.title}>
            <h2><BookOpen aria-hidden="true" />{run.passage.title}</h2>
            <div ref={passageRef} className="evidence-source-lines" role="region" aria-label="Source lines" tabIndex={0}>
              {activeQuestion?.sentences.map((sentence, index) => {
                const pinned = selected.includes(index);
                const supportsClue = activeQuestion.answerIndices.includes(index);
                const mark = isResolved && supportsClue ? 'proof' : isResolved && pinned ? 'miss' : pinned ? 'pinned' : 'unmarked';
                return <button key={`${activeQuestion.id}-${index}`} type="button" data-button-skin="none" className="evidence-source-line" data-mark={mark}
                  aria-pressed={pinned} disabled={isResolved}
                  onClick={() => setSelected(lines => lines.includes(index) ? lines.filter(line => line !== index) : [...lines, index])}>
                  {pinned || mark === 'proof' ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
                  <span>{sentence}{mark === 'proof' && <small>{pinned ? 'Supporting evidence' : 'Missed evidence'}</small>}{mark === 'miss' && <small>Does not support this clue</small>}</span>
                </button>;
              })}
            </div>
            <div className="evidence-dossier-status">
              <p role="status">{feedback || (selected.length ? `${selected.length} ${selected.length === 1 ? 'line' : 'lines'} pinned` : 'Tap the supporting lines.')}</p>
              {moreSourceLines && <span>Scroll <ChevronDown aria-hidden="true" /></span>}
            </div>
          </section>
        </div>
      }
      bottom={
        <div className="revision-footer">
          <PrimaryActionButton onClick={status === 'resolved' ? advance : handleSubmit} disabled={status !== 'resolved' && !canSubmit}>
            {status === 'resolved' ? lastClue ? 'Close the case' : 'Next clue' : 'Seal evidence'}
          </PrimaryActionButton>
          <SecondaryActionButton onClick={onBack}>Exit</SecondaryActionButton>
        </div>
      }
    />
  );
};

export default EvidenceHighlightGame;
