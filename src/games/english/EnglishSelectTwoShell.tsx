import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { setGameplayTimeout } from '../../platform/gameplayTimeout';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard, FeedbackStrip } from '../../components/game-ui/GameUiKit';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { GameplaySessionEventHandlers, GameplaySessionState } from '../../app/gameplaySessionContract';
import { shuffle } from '../../utils/questionShuffle';

export type EnglishSelectTwoQuestion = {
  id: string;
  prompt: string;
  question: string;
  choices: string[];
  answerIndices: [number, number];
};

type EnglishSelectTwoShellProps = {
  title: string;
  levelId: number;
  questions: EnglishSelectTwoQuestion[];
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

const normalizePair = (pair: [number, number]): [number, number] => (pair[0] < pair[1] ? pair : [pair[1], pair[0]]);

const EnglishSelectTwoShell: React.FC<EnglishSelectTwoShellProps> = ({
  title,
  questions,
  onVictory,
  onGameOver,
  onBack,
  sessionState,
  sessionEvents,
}) => {
  const [status, setStatus] = useState<'playing' | 'resolved' | 'complete' | 'gameover'>('playing');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState<string>('');
  const [localLives, setLocalLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const sessionQuestions = useMemo(() => shuffle<EnglishSelectTwoQuestion>(questions).map(question => {
    const order = shuffle(question.choices.map((_, index) => index));
    return { ...question, choices: order.map(index => question.choices[index]), answerIndices: question.answerIndices.map(index => order.indexOf(index)) as [number, number] };
  }), [questions]);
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
    setSelected([]);
    setLocked(false);
    setFeedback('');
    setStatus('playing');
  }, []);

  const queueAdvance = useCallback((nextQuestionIndex: number, nextCorrect: number, nextScore: number, nextLives: number) => {
    setGameplayTimeout(() => {
      if (nextLives <= 0) return;

      if (nextQuestionIndex >= questions.length) {
        setStatus('complete');
        const earnedStars = starsForAccuracy(nextCorrect, questions.length, nextLives);
        emitMiniGameSessionEvent(sessionEvents, 'game_complete', {
          score: nextScore,
          stars: earnedStars,
          metadata: { correct: nextCorrect, total: questions.length },
        });
        onVictory(earnedStars, nextScore);
        return;
      }

      setQuestionIndex(nextQuestionIndex);
      resetForNext();
    }, 1200);
  }, [onVictory, questions.length, resetForNext, sessionEvents]);

  const canCheck = selected.length === 2 && !locked && status === 'playing';

  const handleCheck = useCallback(() => {
    if (!activeQuestion || !canCheck) return;
    setLocked(true);
    const normalizedSelected = normalizePair([selected[0], selected[1]]);
    const normalizedAnswer = normalizePair(activeQuestion.answerIndices);
    const isCorrect = normalizedSelected[0] === normalizedAnswer[0] && normalizedSelected[1] === normalizedAnswer[1];

    const nextScore = score + (isCorrect ? 180 : 0);
    setScore(nextScore);

    const nextCorrect = correctCount + (isCorrect ? 1 : 0);
    const nextLives = sessionState ? lives : Math.max(0, lives - (isCorrect ? 0 : 1));
    const nextQuestionIndex = questionIndex + 1;

    if (isCorrect) {
      setCorrectCount((prev) => prev + 1);
      setFeedback('Perfect two.');
      emitMiniGameSessionEvent(sessionEvents, 'correct_answer', {
        score: nextScore,
        metadata: { questionId: activeQuestion.id, questionIndex },
      });
    } else {
      setFeedback('Not quite — exactly two are correct.');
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
    queueAdvance(nextQuestionIndex, nextCorrect, nextScore, nextLives);
  }, [activeQuestion, canCheck, correctCount, lives, questionIndex, queueAdvance, score, selected, sessionEvents, sessionState]);

  const headerSubtitle = useMemo(() => (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="font-black text-white/90">
        Question {Math.min(questionIndex + 1, questions.length)}/{questions.length}
      </span>
      <span className="font-black text-white/80">
        Lives: {lives}
      </span>
    </div>
  ), [lives, questionIndex, questions.length]);

  const isResolved = status === 'resolved' || status === 'complete' || status === 'gameover';
  const canSubmit = status === 'playing' && canCheck;

  return (
    <GameScreenLayout
      quest={{ current: questionIndex, total: questions.length, correct: correctCount }}
      onCast={handleCheck}
      castReady={canSubmit}
      top={(
        <GameQuestionCard title={title} subtitle={headerSubtitle}>
          <div className="space-y-2">
            <div className="text-[10px] font-black uppercase tracking-[0.22em] text-cyan-100/75">{activeQuestion?.prompt}</div>
            <div className="text-base font-semibold text-white md:text-lg">{activeQuestion?.question}</div>
            <div className="text-xs font-black uppercase tracking-[0.18em] text-white/70">
              Selected: {selected.length}/2
            </div>
          </div>
        </GameQuestionCard>
      )}
      main={(
        <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden pb-1 md:gap-4">
          <div className="grid grid-cols-2 gap-2 md:gap-3">
            {(activeQuestion?.choices ?? []).map((choice, index) => {
              const isSelected = selected.includes(index);
              const isCorrect = activeQuestion ? activeQuestion.answerIndices.includes(index) : false;
              const showCorrect = isResolved && isCorrect;
              const showIncorrect = isResolved && isSelected && !isCorrect;

              const surfaceClass = showCorrect
                ? 'sats-answer-btn--correct'
                : showIncorrect
                  ? 'sats-answer-btn--incorrect'
                  : isSelected
                    ? 'sats-answer-btn--selected'
                    : '';

              return (
                <button
                  key={`${activeQuestion?.id ?? 'q'}-${choice}`}
                  type="button"
                  disabled={locked || status !== 'playing'}
                  onClick={() => {
                    if (locked || status !== 'playing') return;
                    setSelected((prev) => {
                      if (prev.includes(index)) return prev.filter((v) => v !== index);
                      if (prev.length >= 2) return prev;
                      return [...prev, index];
                    });
                  }}
                  className={[
                    'sats-answer-btn',
                    'transition-[transform,filter] duration-150',
                    'disabled:cursor-not-allowed disabled:opacity-70',
                    surfaceClass,
                  ].join(' ')}
                >
                  <div className="text-xs font-black uppercase tracking-[0.18em] text-cyan-100/70">
                    Option {index + 1}
                  </div>
                  <div className="mt-1 text-lg font-black text-white md:text-xl">
                    {choice}
                  </div>
                </button>
              );
            })}
          </div>

          {feedback ? (
            <FeedbackStrip tone={status === 'resolved' && feedback === 'Perfect two.' ? 'success' : 'neutral'}>
              {feedback}
            </FeedbackStrip>
          ) : null}
        </div>
      )}
      bottom={(
        <div className="flex w-full flex-col gap-2 md:flex-row md:gap-3">
          <PrimaryActionButton
            onClick={status === 'playing' ? handleCheck : undefined}
            disabled={!canSubmit}
            className="h-14 w-full rounded-2xl text-base md:h-16 md:flex-1 md:text-lg"
          >
            {status === 'playing' ? 'Submit (2)' : '...'}
          </PrimaryActionButton>
          <SecondaryActionButton
            onClick={status === 'playing' ? () => setSelected([]) : onBack}
            className="h-14 w-full rounded-2xl text-base md:h-16 md:w-auto md:px-8 md:text-lg"
          >
            {status === 'playing' ? 'Clear' : 'Exit'}
          </SecondaryActionButton>
        </div>
      )}
    />
  );
};

export default EnglishSelectTwoShell;
