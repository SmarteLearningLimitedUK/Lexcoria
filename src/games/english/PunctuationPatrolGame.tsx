import Folio from '../../folio/Folio';
import ChoiceArtwork from '../../../variants/matharia-shell/src/ChoiceArtwork';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { clearGameplayTimeout, setGameplayTimeout } from '../../platform/gameplayTimeout';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { GameplaySessionEventHandlers, GameplaySessionState } from '../../app/gameplaySessionContract';
import { shuffle } from '../../utils/questionShuffle';
import type { PunctuationSlot } from '../../systems/content/english/satsSpec';
import { getPunctuationPanicQuestions, resolvePunctuationPanicLevel } from '../../systems/content/english/punctuationPanic';
import punctuationPhantom from '../../../variants/matharia-shell/assets/png/characters/enemy_zombie@2x.png';
import { useMissionDrag } from '../../components/game-ui/useMissionDrag';

type PunctuationPatrolGameProps = {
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
const COMBO_BONUS_AFTER = 2;

const starsForAccuracy = (correct: number, total: number, lives: number) => {
  const accuracy = total > 0 ? correct / total : 0;
  if (accuracy >= 0.9 && lives >= 2) return 3;
  if (accuracy >= 0.7) return 2;
  return 1;
};

const isSlot = (part: string | PunctuationSlot): part is PunctuationSlot => typeof part !== 'string';

const PunctuationPatrolGame: React.FC<PunctuationPatrolGameProps> = ({
  levelId,
  onVictory,
  onGameOver,
  onBack,
  sessionState,
  sessionEvents,
}) => {
  const level = resolvePunctuationPanicLevel(levelId);
  const sessionQuestions = useMemo(() => shuffle(getPunctuationPanicQuestions(level))
    .sort((left, right) => left.difficulty - right.difficulty)
    .map(question => ({
      ...question,
      parts: question.parts.map(part => isSlot(part) ? { ...part, options: shuffle(part.options) } : part),
    })), [level]);
  const fullRunDamage = sessionQuestions.reduce((total, question) => total + question.difficulty, 0);
  const maxEnemyHealth = fullRunDamage + Math.max(0, sessionQuestions.length - COMBO_BONUS_AFTER);

  const [status, setStatus] = useState<'playing' | 'resolved' | 'complete' | 'gameover'>('playing');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState<string>('');
  const [localLives, setLocalLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [enemyHealth, setEnemyHealth] = useState(maxEnemyHealth);
  const [combo, setCombo] = useState(0);
  const [impact, setImpact] = useState<'hit' | 'miss' | null>(null);
  const [showEnemyTip, setShowEnemyTip] = useState(false);
  const [activeSlot, setActiveSlot] = useState(0);
  const [slotValues, setSlotValues] = useState<Record<string, string>>({});
  const manuscriptRef = useRef<HTMLDivElement>(null);
  const advanceRef = useRef<number | null>(null);
  useEffect(() => () => clearGameplayTimeout(advanceRef.current), []);

  const activeQuestion = sessionQuestions[Math.min(questionIndex, Math.max(0, sessionQuestions.length - 1))];
  const lives = sessionState?.lives ?? localLives;

  const slots = activeQuestion.parts.filter(isSlot);
  const options = slots[activeSlot]?.options ?? [];
  const applyMark = (index: number, value: string) => {
    const slot = slots[index];
    if (!slot?.options.includes(value)) return;
    setSlotValues(values => ({ ...values, [slot.id]: value }));
    const next = slots.findIndex((other, position) => position !== index && slotValues[other.id] === undefined);
    setActiveSlot(next < 0 ? index : next);
  };
  const { bind, overlay } = useMissionDrag(manuscriptRef, locked || status !== 'playing', (choice, target) => {
    if (options[choice] !== undefined) applyMark(target, options[choice]);
  });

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
    setSlotValues({});
    setActiveSlot(0);
    setLocked(false);
    setFeedback('');
    setImpact(null);
    setStatus('playing');
  }, []);

  const queueAdvance = useCallback((nextQuestionIndex: number, nextCorrect: number, nextScore: number, nextLives: number) => {
    advanceRef.current = setGameplayTimeout(() => {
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

  const slotsCorrect = useMemo(() => {
    const parts = activeQuestion?.parts ?? [];
    return parts.every((part) => (
      !isSlot(part) || (slotValues[part.id] ?? '') === part.correct
    ));
  }, [activeQuestion?.parts, slotValues]);

  const canSubmit = status === 'playing' && !locked && slots.every(slot => slotValues[slot.id] !== undefined);

  const handleSubmit = useCallback(() => {
    if (!activeQuestion || !canSubmit) return;
    setLocked(true);

    const isCorrect = slotsCorrect;
    const damage = activeQuestion.difficulty + (combo >= COMBO_BONUS_AFTER ? 1 : 0);
    const nextScore = score + (isCorrect ? 160 + activeQuestion.difficulty * 20 + Math.min(combo, 4) * 20 : 0);
    setScore(nextScore);

    const nextCorrect = correctCount + (isCorrect ? 1 : 0);
    const nextLives = Math.max(0, lives - (isCorrect ? 0 : 1));
    const nextQuestionIndex = questionIndex + 1;

    if (isCorrect) {
      setCorrectCount((prev) => prev + 1);
      setEnemyHealth((prev) => Math.max(0, prev - damage));
      setCombo((previous) => previous + 1);
      setImpact('hit');
      setFeedback(`Punctuation fixed. ${damage} damage!`);
      emitMiniGameSessionEvent(sessionEvents, 'correct_answer', {
        score: nextScore,
        metadata: { questionId: activeQuestion.id, questionIndex },
      });
    } else {
      const correction = activeQuestion.parts.map((part) => isSlot(part) ? part.correct : part).join('');
      setCombo(0);
      setImpact('miss');
      setFeedback(`Not quite. Correct sentence: ${correction}`);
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
  }, [activeQuestion, canSubmit, combo, correctCount, lives, questionIndex, queueAdvance, score, sessionEvents, sessionState, slotsCorrect]);


  const isResolved = status === 'resolved' || status === 'complete' || status === 'gameover';
  const enemyHealthPct = useMemo(() => (
    maxEnemyHealth > 0 ? Math.max(0, Math.min(1, enemyHealth / maxEnemyHealth)) : 0
  ), [enemyHealth, maxEnemyHealth]);
  const restoredMarks = (activeQuestion?.parts ?? []).filter(isSlot).map(part => part.correct);
  const spellMark = restoredMarks.includes('?') ? '?' : restoredMarks.includes('!') ? '!' : restoredMarks.some(mark => ['“', '”', '"'].includes(mark)) ? '”' : restoredMarks.includes('.') ? '•' : '✦';

  return (
    <GameScreenLayout className="manuscript-game-layout punctuation-adventure-layout" showEncounter={false}
      top={(
        <GameQuestionCard title="The Stolen Punctuation" subtitle={`Level ${level} · Page ${questionIndex + 1}/${sessionQuestions.length}`}>
          <p className="manuscript-mission" role={feedback ? 'status' : undefined}>{feedback || activeQuestion?.instruction || 'Restore the sentence.'}</p>
        </GameQuestionCard>
      )}
      main={(
        <div className="english-punctuation-playfield flex h-full min-h-0 flex-col gap-3 overflow-hidden pb-1 md:gap-4" data-question-id={activeQuestion?.id}>
          <div className="punctuation-story-duel" data-impact={impact} data-ready={canSubmit} data-defeated={enemyHealth===0}>
          <Folio action={canSubmit && {label:'Launch spell from wand',move:'fire',perform:handleSubmit}} progress={1 - enemyHealthPct} load={Object.keys(slotValues).length / slots.length}
            outcome={impact === 'hit' ? true : impact === 'miss' ? false : null} />
          {impact === 'hit' ? <span key={questionIndex} className="punctuation-spell-projectile" aria-hidden="true">{spellMark}</span> : null}
          <div className={`english-phantom-encounter ${impact ? `english-phantom-encounter--${impact}` : ''}`}>
            <button
              type="button"
              data-button-skin="none"
              className="english-phantom-portrait"
              onClick={() => setShowEnemyTip((previous) => !previous)}
              aria-label="Inspect Punctuation Phantom"
              aria-description="From the third correct spell in a row, each hit deals one extra damage point."
              aria-expanded={showEnemyTip}
            >
              <img src={punctuationPhantom} alt="" draggable={false} />
            </button>
            <div className="english-phantom-details">
              <div className="english-phantom-heading">
                <span>Punctuation Phantom</span>
                <span>HP {enemyHealth}/{maxEnemyHealth}</span>
              </div>
              <div
                className="english-phantom-health"
                role="progressbar"
                aria-label="Punctuation Phantom health"
                aria-valuemin={0}
                aria-valuemax={maxEnemyHealth}
                aria-valuenow={enemyHealth}
              >
                <div style={{ width: `${enemyHealthPct * 100}%` }} />
              </div>
              <div className="english-phantom-caption" aria-live="polite">
                {showEnemyTip
                  ? '3 in a row = +1'
                  : impact === 'hit'
                    ? `${combo} hit chain`
                    : impact === 'miss'
                      ? 'Chain reset'
                      : null}
              </div>
            </div>
          </div>
          </div>

          <div ref={manuscriptRef} className="english-punctuation-sentence manuscript-book punctuation-spell-workbench" data-workbench>
            <div className="english-punctuation-instruction">{isResolved ? 'Spell cast' : `Fit a tile · Gap ${activeSlot + 1} of ${slots.length}`}</div>
            <div className="english-punctuation-line">
              {activeQuestion.parts.map((part, index) => {
                if (!isSlot(part)) return <span key={index}>{part}</span>;
                const slotIndex = slots.indexOf(part);
                const value = slotValues[part.id];
                const isCorrect = value === part.correct;
                const showCorrect = isResolved && isCorrect;
                const showIncorrect = isResolved && !isCorrect;

                return (
                  <button
                    key={part.id}
                    type="button"
                    data-punctuation-value={value}
                    data-placement-target={slotIndex}
                    aria-pressed={!isResolved && slotIndex === activeSlot}
                    aria-label={`Gap ${slotIndex + 1}: ${value === undefined ? 'empty' : value || 'no mark'}`}
                    disabled={locked || status !== 'playing'}
                    onClick={() => setActiveSlot(slotIndex)}
                    className={[
                      'sats-answer-btn mx-0.5 inline-flex !min-h-[48px] !w-auto items-center justify-center !rounded-xl !px-3 !py-2 !text-base !font-black !text-center',
                      isResolved
                        ? (showCorrect ? 'sats-answer-btn--correct' : (showIncorrect ? 'sats-answer-btn--incorrect' : ''))
                        : slotIndex === activeSlot ? 'sats-answer-btn--selected' : '',
                      'disabled:cursor-not-allowed disabled:opacity-70',
                    ].join(' ')}
                  ><ChoiceArtwork/>
                    {value === undefined ? '…' : value || '∅'}
                  </button>
                );
              })}
            </div>
            {!isResolved && <div className="punctuation-cast-tray" role="group" aria-label={`Choices for gap ${activeSlot + 1}`}>
              {options.map((value, choice) => (
                <button key={value} type="button" className="sats-answer-btn"
                  aria-label={value || 'No mark'} {...bind(choice, value || 'No mark', () => applyMark(activeSlot, value))}>
                  <ChoiceArtwork />{value || 'No mark'}
                </button>
              ))}
            </div>}
            {overlay}
          </div>

        </div>
      )}
      bottom={(
        <div className="flex w-full flex-col gap-2 md:flex-row md:gap-3">
          <PrimaryActionButton
            onClick={status === 'playing' ? handleSubmit : undefined}
            disabled={!canSubmit}
            className="h-14 w-full rounded-2xl text-base md:h-16 md:flex-1 md:text-lg"
          >
            {status === 'playing' ? 'Cast spell' : '...'}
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

export default PunctuationPatrolGame;
