import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { GameplaySessionEventHandlers, GameplaySessionState } from '../../app/gameplaySessionContract';
import { shuffle, shuffleAvoidingOrder } from '../../utils/questionShuffle';
import { STORY_SEQUENCER_QUESTIONS } from '../../systems/content/english/satsSpec';
import ReadingBookOverlay from '../../components/game-ui/ReadingBookOverlay';
import { paginatePassage } from '../../utils/paginatePassage';
import { useDragCast } from '../../components/game-ui/useDragCast';

type StorySequencerGameProps = {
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

type SessionSequencerQuestion = {
  id: string;
  passageTitle: string;
  passageText: string;
  prompt: string;
  questionText: string;
  events: string[];
  correctOrderByEventId: number[];
  difficulty: number;
};

const StorySequencerGame: React.FC<StorySequencerGameProps> = ({
  onVictory,
  onGameOver,
  onBack,
  sessionState,
  sessionEvents,
}) => {
  const sessionQuestions = useMemo<SessionSequencerQuestion[]>(() => (
    shuffle(STORY_SEQUENCER_QUESTIONS).map((q) => {
      const ids = [0, 1, 2, 3];
      const shuffledIds = shuffleAvoidingOrder(ids, q.correctOrder);
      const events = shuffledIds.map((id) => q.events[id]);
      const correctOrderByEventId = q.correctOrder.map((id) => shuffledIds.indexOf(id));
      return {
        id: q.id,
        passageTitle: q.passageTitle,
        passageText: q.passageText,
        prompt: q.prompt,
        questionText: q.questionText,
        events,
        correctOrderByEventId,
        difficulty: q.difficulty,
      };
    })
  ), []);

  const [status, setStatus] = useState<'playing' | 'resolved' | 'complete' | 'gameover'>('playing');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOrder, setSelectedOrder] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState<string>('');
  const [localLives, setLocalLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [isBookOpen, setIsBookOpen] = useState(false);
  const advanceRef = useRef<number | null>(null);
  useEffect(() => () => { if (advanceRef.current !== null) window.clearTimeout(advanceRef.current); }, []);

  const activeQuestion = sessionQuestions[Math.min(questionIndex, Math.max(0, sessionQuestions.length - 1))];
  const lives = sessionState?.lives ?? localLives;
  const timeLeft = sessionState?.timeLeft;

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

  const resetForNext = useCallback(() => {
    setSelectedOrder([]);
    setLocked(false);
    setFeedback('');
    setStatus('playing');
  }, []);

  const queueAdvance = useCallback((nextQuestionIndex: number, nextCorrect: number, nextScore: number, nextLives: number) => {
    advanceRef.current = window.setTimeout(() => {
      if (nextLives <= 0) return;

      if (nextQuestionIndex >= sessionQuestions.length) {
        setStatus('complete');
        const earnedStars = starsForAccuracy(nextCorrect, sessionQuestions.length, nextLives);
        emitMiniGameSessionEvent(sessionEvents, 'game_complete', {
          score: nextScore,
          stars: earnedStars,
          metadata: { correct: nextCorrect, total: sessionQuestions.length },
        });
        onVictory(earnedStars, nextScore);
        return;
      }

      setQuestionIndex(nextQuestionIndex);
      resetForNext();
    }, 1200);
  }, [onVictory, resetForNext, sessionEvents, sessionQuestions.length]);

  const isResolved = status === 'resolved' || status === 'complete' || status === 'gameover';
  const canSubmit = status === 'playing' && selectedOrder.length === 4 && !locked;

  const handleToggleEvent = useCallback((eventIndex: number) => {
    if (locked || status !== 'playing') return;
    setSelectedOrder((prev) => {
      if (prev.includes(eventIndex)) return prev.filter((id) => id !== eventIndex);
      if (prev.length >= 4) return prev;
      return [...prev, eventIndex];
    });
  }, [locked, status]);

  const handleSubmit = useCallback(() => {
    if (!activeQuestion || !canSubmit) return;
    setLocked(true);

    const expected = activeQuestion.correctOrderByEventId.join(',');
    const actual = selectedOrder.join(',');
    const isCorrect = expected === actual;

    const nextScore = score + (isCorrect ? 200 : 0);
    setScore(nextScore);
    const nextCorrect = correctCount + (isCorrect ? 1 : 0);
    setCorrectCount(nextCorrect);

    const nextLives = sessionState ? lives : Math.max(0, lives - (isCorrect ? 0 : 1));
    if (!sessionState && !isCorrect) setLocalLives(nextLives);

    setFeedback(isCorrect ? 'Correct order!' : 'Not quite. See the correct positions on the cards.');
    setStatus('resolved');

    emitMiniGameSessionEvent(sessionEvents, isCorrect ? 'correct_answer' : 'incorrect_answer', {
      score: nextScore,
      metadata: { questionId: activeQuestion.id, questionIndex },
    });
    emitMiniGameSessionEvent(sessionEvents, 'puzzle_complete', {
      score: nextScore,
      metadata: { questionId: activeQuestion.id, questionIndex, correct: isCorrect },
    });

    queueAdvance(questionIndex + 1, nextCorrect, nextScore, nextLives);
  }, [activeQuestion, canSubmit, correctCount, lives, questionIndex, queueAdvance, score, selectedOrder, sessionEvents, sessionState]);

  const headerSubtitle = useMemo(() => (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="font-black text-white/90">
        Question {Math.min(questionIndex + 1, sessionQuestions.length)}/{sessionQuestions.length}
      </span>
      <span className="font-black text-white/80">
        Lives: {lives}
      </span>
    </div>
  ), [lives, questionIndex, sessionQuestions.length]);
  const { bindChoice, dragToken } = useDragCast({
    targetSelector: '.lexcoria-sequence-rail',
    disabled: locked || status !== 'playing' || isBookOpen,
    onSelect: handleToggleEvent,
    onCast: index => {
      if (!selectedOrder.includes(index)) handleToggleEvent(index);
    },
    selectOnDrag: false,
  });

  return (
    <GameScreenLayout
      quest={{ current: questionIndex, total: sessionQuestions.length, correct: correctCount }}
      mainClassName="h-full"
      main={(
        <div data-drag-stage className="relative flex h-full min-h-0 flex-col gap-3 overflow-hidden pb-1 md:gap-4">
          <ReadingBookOverlay
            title={activeQuestion?.passageTitle ?? 'Passage'}
            isOpen={isBookOpen}
            onOpen={() => setIsBookOpen(true)}
            onClose={() => setIsBookOpen(false)}
            pages={paginatePassage(activeQuestion?.passageText ?? '', 45).map((page, index) => (
              <p key={index} className="whitespace-pre-line">{page}</p>
            ))}
          />

          <GameQuestionCard title="Story Sequencer" subtitle={headerSubtitle}>
            <div className="space-y-2">
              <div className="text-[10px] font-black uppercase tracking-[0.22em] text-cyan-100/75">
                {activeQuestion?.prompt}
              </div>
              <div role={feedback ? 'status' : undefined} className={`text-base font-semibold text-white md:text-lg ${feedback ? 'lexcoria-workbench-feedback' : ''}`}>
                {feedback || activeQuestion?.questionText}
              </div>
            </div>
          </GameQuestionCard>

          <div data-workbench className="lexcoria-sequence-rail" role="group" aria-label="Story timeline">
            {Array.from({ length: 4 }, (_, position) => {
              const eventIndex = selectedOrder[position];
              const event = isResolved ? activeQuestion?.events[activeQuestion.correctOrderByEventId[position]] : eventIndex === undefined ? null : activeQuestion?.events[eventIndex];
              return (
                <button
                  key={position}
                  type="button"
                  data-button-skin="none"
                  disabled={!event || locked || status !== 'playing'}
                  onClick={() => handleToggleEvent(eventIndex)}
                  className={`lexcoria-sequence-slot ${event ? isResolved ? 'sats-answer-btn--correct' : 'lexcoria-sequence-slot--filled' : ''}`}
                  aria-label={event ? `Remove ${event} from position ${position + 1}` : `Position ${position + 1} empty`}
                >
                  <span>{position + 1}</span>
                  <small>{event ?? 'Next'}</small>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2 md:gap-3">
            {(activeQuestion?.events ?? []).map((event, index) => {
              const position = selectedOrder.indexOf(index);
              const isSelected = position >= 0;
              const showCorrect = isResolved && activeQuestion.correctOrderByEventId[position] === index && isSelected;
              const showIncorrect = isResolved && isSelected && !showCorrect;

              const surfaceClass = showCorrect
                ? 'sats-answer-btn--correct'
                : showIncorrect
                  ? 'sats-answer-btn--incorrect'
                  : isSelected
                    ? 'sats-answer-btn--selected'
                    : '';

              return (
                <button
                  key={`${activeQuestion?.id ?? 'q'}-${event}`}
                  type="button"
                  disabled={locked || status !== 'playing'}
                  {...bindChoice(index, event)}
                  className={[
                    'sats-answer-btn lexcoria-draggable-choice',
                    'min-h-[64px]',
                    'transition-[transform,filter] duration-150',
                    'disabled:cursor-not-allowed disabled:opacity-70',
                    surfaceClass,
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-black uppercase tracking-[0.18em] text-cyan-100/70">
                      {isResolved ? `Correct #${activeQuestion.correctOrderByEventId.indexOf(index) + 1}` : isSelected ? `Position ${position + 1}` : 'Drag or tap'}
                    </div>
                    <div className="text-xs font-black text-amber-100/80">
                      {isSelected ? `#${position + 1}` : ''}
                    </div>
                  </div>
                  <div className="mt-1 text-base font-black text-white md:text-lg">
                    {event}
                  </div>
                </button>
              );
            })}
          </div>
          {dragToken}

        </div>
      )}
      bottom={(
        <div className="flex w-full flex-col gap-2 md:flex-row md:gap-3">
          <PrimaryActionButton
            onClick={status === 'playing' ? handleSubmit : undefined}
            disabled={!canSubmit || isBookOpen}
            className="h-14 w-full rounded-2xl text-base md:h-16 md:flex-1 md:text-lg"
          >
            {status === 'playing' ? 'Submit' : '...'}
          </PrimaryActionButton>
          <SecondaryActionButton
            onClick={onBack}
            className="h-14 w-full rounded-2xl text-base md:h-16 md:w-auto md:px-8 md:text-lg"
          >
            Exit
          </SecondaryActionButton>
        </div>
      )}
    />
  );
};

export default StorySequencerGame;
