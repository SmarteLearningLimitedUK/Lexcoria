import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { setGameplayTimeout, clearGameplayTimeout } from '../../platform/gameplayTimeout';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import AnswerReviewDialog from '../../components/game-ui/AnswerReviewDialog';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { GameplaySessionEventHandlers, GameplaySessionState } from '../../app/gameplaySessionContract';
import { shuffle, shuffleOptionsWithAnswerIndex } from '../../utils/questionShuffle';
import { useDragCast } from '../../components/game-ui/useDragCast';
import { GameExperienceContext } from '../../components/game-ui/GameExperienceContext';
import { recordRevisionAttempt } from '../../systems/content/english/revisionProgress';

export type EnglishMcqQuestion = {
  id: string;
  prompt: string;
  stem: React.ReactNode;
  choices: string[];
  answerIndex: number;
  domain?: string;
  explanation?: string;
};

type EnglishGameShellProps = {
  title: string;
  levelId: number;
  questions: EnglishMcqQuestion[];
  onVictory: (stars: number, xpGained: number) => void;
  onGameOver: (xpGained: number) => void;
  onBack: () => void;
  sessionState?: GameplaySessionState;
  sessionEvents?: GameplaySessionEventHandlers;
  feedbackCorrect?: string;
  feedbackPrefixIncorrect?: string;
  playMode?: 'duel' | 'forge';
  alternateMode?: { label: string; onClick: () => void };
  extraAction?: { label: string; onClick: () => void };
};

const MAX_LIVES = 3;
const starsForAccuracy = (correct: number, total: number, lives: number) => {
  const accuracy = total > 0 ? correct / total : 0;
  if (accuracy >= 0.9 && lives >= 2) return 3;
  if (accuracy >= 0.7) return 2;
  return 1;
};

const EnglishGameShell: React.FC<EnglishGameShellProps> = ({
  title,
  questions,
  onVictory,
  onGameOver,
  onBack,
  sessionState,
  sessionEvents,
  feedbackCorrect = 'Cleared.',
  feedbackPrefixIncorrect = 'Not quite.',
  playMode: requestedPlayMode,
  alternateMode,
  extraAction,
}) => {
  const experience = useContext(GameExperienceContext);
  const playMode = requestedPlayMode ?? (experience.kind === 'workshop' ? 'forge' : 'duel');
  const [status, setStatus] = useState<'playing' | 'resolved' | 'complete' | 'gameover'>('playing');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState<string>('');
  const [localLives, setLocalLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [review, setReview] = useState(false);
  const advanceRef = useRef<number | null>(null);
  useEffect(() => () => { if (advanceRef.current !== null) clearGameplayTimeout(advanceRef.current); }, []);

  const sessionQuestions = useMemo(() => {
    const randomized = shuffle<EnglishMcqQuestion>(questions);
    return randomized.map((question) => {
      const shuffled = shuffleOptionsWithAnswerIndex(question.choices, question.answerIndex);
      return { ...question, choices: shuffled.options, answerIndex: shuffled.answerIndex };
    });
  }, [questions]);

  const activeQuestion = sessionQuestions[Math.min(questionIndex, Math.max(0, sessionQuestions.length - 1))];
  const lives = sessionState?.lives ?? localLives;
  const timeLeft = sessionState?.timeLeft;

  useEffect(() => {
    if (!sessionState) return;
    if (sessionState.lives <= 0) {
      setStatus('gameover');
      emitMiniGameSessionEvent(sessionEvents, 'game_failed', {
        score,
        reason: 'lives',
        metadata: { questionId: activeQuestion?.id, questionIndex },
      });
      onGameOver(score);
    }
  }, [activeQuestion?.id, onGameOver, questionIndex, score, sessionEvents, sessionState]);

  useEffect(() => {
    if (sessionState) return;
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
    setSelectedIndex(null);
    setLocked(false);
    setFeedback('');
    setStatus('playing');
  }, []);

  const queueAdvance = useCallback((nextQuestionIndex: number, nextCorrect: number, nextScore: number, nextLives: number, delay = 1200) => {
    if (advanceRef.current !== null) clearGameplayTimeout(advanceRef.current);
    advanceRef.current = setGameplayTimeout(() => {
      advanceRef.current = null;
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
    }, delay);
  }, [onVictory, questions.length, resetForNext, sessionEvents]);

  const handleSubmit = useCallback((submittedIndex?: number) => {
    const answerIndex = submittedIndex ?? selectedIndex;
    if (!activeQuestion || locked || answerIndex === null) return;
    setLocked(true);

    const isCorrect = answerIndex === activeQuestion.answerIndex;
    if (activeQuestion.domain) recordRevisionAttempt(activeQuestion.domain, isCorrect);
    const nextScore = score + (isCorrect ? 120 : 0);
    setScore(nextScore);

    const nextCorrect = correctCount + (isCorrect ? 1 : 0);
    const nextLives = sessionState ? lives : Math.max(0, lives - (isCorrect ? 0 : 1));
    const nextQuestionIndex = questionIndex + 1;

    if (isCorrect) {
      setCorrectCount((prev) => prev + 1);
      setFeedback(feedbackCorrect);
      emitMiniGameSessionEvent(sessionEvents, 'correct_answer', {
        score: nextScore,
        metadata: { questionId: activeQuestion.id, questionIndex },
      });
    } else {
      const correct = activeQuestion.choices[activeQuestion.answerIndex];
      setFeedback(activeQuestion.explanation ? `${feedbackPrefixIncorrect} Check the green answer.` : `${feedbackPrefixIncorrect} ${correct}.`);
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
    if (!activeQuestion.explanation) queueAdvance(nextQuestionIndex, nextCorrect, nextScore, nextLives);
  }, [activeQuestion, correctCount, feedbackCorrect, feedbackPrefixIncorrect, lives, locked, questionIndex, queueAdvance, score, selectedIndex, sessionEvents, sessionState]);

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

  const isResolved = status === 'resolved' || status === 'complete' || status === 'gameover';
  const canSubmit = status === 'playing' && selectedIndex !== null && !locked;
  const { bindChoice, dragToken } = useDragCast({
    targetSelector: playMode === 'forge' ? '.lexcoria-forge-prop' : '.lexcoria-encounter-foe',
    disabled: status !== 'playing' || locked,
    onSelect: setSelectedIndex,
    onCast: (index) => {
      setSelectedIndex(index);
      handleSubmit(index);
    },
  });

  return (
    <GameScreenLayout
      className="english-game-layout"
      quest={{ current: questionIndex, total: sessionQuestions.length, correct: correctCount }}
      sceneSelection={selectedIndex === null ? undefined : activeQuestion?.choices[selectedIndex]}
      onCast={() => handleSubmit()}
      castReady={canSubmit}
      sceneMode={playMode}
      castLabel={playMode === 'forge' ? 'Forge' : 'Cast'}
      top={(
        <GameQuestionCard title={title} subtitle={headerSubtitle}>
          <div className="space-y-2">
            <div className="text-sm font-black text-cyan-100/85">{activeQuestion?.prompt}</div>
            <div className="text-base font-semibold text-white md:text-lg">
              {feedback || activeQuestion?.stem}
            </div>
          </div>
        </GameQuestionCard>
      )}
      main={(
        <div data-drag-stage data-play-mode={playMode} className="relative flex h-full min-h-0 flex-col gap-3 overflow-hidden pb-1 md:gap-4">
          <div className="lexcoria-gesture-hint" aria-hidden="true">
            {experience.machine ? `Drag a choice to the ${experience.machine === 'press' ? 'scroll' : experience.machine} · or tap and Submit` : playMode === 'forge' ? 'Drag a word to the forge · or tap and Submit' : 'Drag a choice to the foe · or tap and Submit'}
          </div>
          <div className="grid grid-cols-2 gap-2 md:gap-3">
            {(activeQuestion?.choices ?? []).map((choice, index) => {
              const isSelected = selectedIndex === index;
              const isCorrect = activeQuestion ? index === activeQuestion.answerIndex : false;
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
                  {...bindChoice(index, choice)}
                  className={[
                    'sats-answer-btn',
                    'lexcoria-draggable-choice',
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
          {dragToken}

        </div>
      )}
      bottom={(
        <div className="flex w-full flex-col gap-2 md:flex-row md:gap-3">
          <PrimaryActionButton
            onClick={status === 'playing' ? handleSubmit : () => queueAdvance(questionIndex + 1, correctCount, score, lives, 0)}
            disabled={status === 'playing' ? !canSubmit : !activeQuestion?.explanation}
            className="h-14 w-full rounded-2xl text-base md:h-16 md:flex-1 md:text-lg"
          >
            {status === 'playing' ? 'Submit' : activeQuestion?.explanation ? 'Next' : '...'}
          </PrimaryActionButton>
          {isResolved && activeQuestion?.explanation ? <SecondaryActionButton onClick={() => setReview(true)}>Review</SecondaryActionButton> : alternateMode ? <SecondaryActionButton onClick={alternateMode.onClick} disabled={locked}>{alternateMode.label}</SecondaryActionButton> : null}
          {extraAction ? <SecondaryActionButton onClick={extraAction.onClick} disabled={locked}>{extraAction.label}</SecondaryActionButton> : null}
          <SecondaryActionButton
            onClick={onBack}
            className="h-14 w-full rounded-2xl text-base md:h-16 md:w-auto md:px-8 md:text-lg"
          >
            Exit
          </SecondaryActionButton>
        </div>
      )}
      overlay={review ? <AnswerReviewDialog title="Rule explained" onClose={() => setReview(false)}>{activeQuestion?.explanation}</AnswerReviewDialog> : null}
    />
  );
};

export default EnglishGameShell;
