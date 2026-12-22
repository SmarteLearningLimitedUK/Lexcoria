import Folio from '../../folio/Folio';
import ChoiceArtwork from '../../../variants/matharia-shell/src/ChoiceArtwork';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { setGameplayTimeout, clearGameplayTimeout } from '../../platform/gameplayTimeout';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { GameplaySessionEventHandlers, GameplaySessionState } from '../../app/gameplaySessionContract';
import { shuffle } from '../../utils/questionShuffle';
import { NOUN_PHRASE_BUILDER_QUESTIONS } from '../../systems/content/english/satsSpec';
import { buildExpandedNounPhrase, shuffleNounChoices } from '../../systems/content/english/nounPhrase';
import { useDragCast } from '../../components/game-ui/useDragCast';
import { ArrowUpFromLine, Crosshair } from 'lucide-react';
import './campaign-setpieces.css';

type NounPhraseBuilderGameProps = {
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

const NounPhraseBuilderGame: React.FC<NounPhraseBuilderGameProps> = ({
  onVictory,
  onGameOver,
  onBack,
  sessionState,
  sessionEvents,
}) => {
  const sessionQuestions = useMemo(() => shuffle(NOUN_PHRASE_BUILDER_QUESTIONS), []);

  const [status, setStatus] = useState<'playing' | 'resolved' | 'complete' | 'gameover'>('playing');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState<string>('');
  const [localLives, setLocalLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const advanceRef = useRef<number | null>(null);
  useEffect(() => () => { if (advanceRef.current !== null) clearGameplayTimeout(advanceRef.current); }, []);

  const activeQuestion = sessionQuestions[Math.min(questionIndex, Math.max(0, sessionQuestions.length - 1))];
  const lives = sessionState?.lives ?? localLives;

  const shuffledModifiers = useMemo(() => (
    activeQuestion ? shuffleNounChoices(activeQuestion.modifiers, activeQuestion.correctSequence) : []
  ), [activeQuestion]);

  useEffect(() => {
    setSelected([]);
    setLocked(false);
    setFeedback('');
    setStatus('playing');
  }, [activeQuestion?.id]);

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

  const canSubmit = status === 'playing' && selected.length === (activeQuestion?.correctSequence.length ?? 0) && !locked;

  const resetForNext = useCallback(() => {
    setSelected([]);
    setLocked(false);
    setFeedback('');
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

  const handleAdd = useCallback((token: string) => {
    if (locked || status !== 'playing') return;
    setSelected((prev) => {
      if (prev.includes(token)) return prev;
      if (activeQuestion && prev.length >= activeQuestion.correctSequence.length) return prev;
      return [...prev, token];
    });
  }, [activeQuestion, locked, status]);

  const handleRemove = useCallback((token: string) => {
    if (locked || status !== 'playing') return;
    setSelected((prev) => prev.filter((t) => t !== token));
  }, [locked, status]);

  const handleSubmit = useCallback(() => {
    if (!activeQuestion || !canSubmit) return;
    setLocked(true);

    const isCorrect = selected.length === activeQuestion.correctSequence.length && activeQuestion.correctSequence.every(token => selected.includes(token));

    const nextScore = score + (isCorrect ? 170 : 0);
    setScore(nextScore);

    const nextCorrect = correctCount + (isCorrect ? 1 : 0);
    setCorrectCount(nextCorrect);

    const nextLives = sessionState ? lives : Math.max(0, lives - (isCorrect ? 0 : 1));
    if (!sessionState && !isCorrect) setLocalLives(nextLives);

    setFeedback(isCorrect ? 'Correct!' : 'Incorrect. Correct phrase:');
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
  }, [activeQuestion, canSubmit, correctCount, lives, questionIndex, queueAdvance, score, selected, sessionEvents, sessionState]);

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

  const builtPhrase = useMemo(() => {
    if (!activeQuestion) return '';
    // Slots accept a set. Show the model phrase in natural order on either outcome.
    if (status === 'resolved') return buildExpandedNounPhrase(activeQuestion.base, activeQuestion.correctSequence);
    const inPhraseOrder = activeQuestion.modifiers.filter(token => selected.includes(token));
    return selected.length > 0 ? buildExpandedNounPhrase(activeQuestion.base, inPhraseOrder) : activeQuestion.base;
  }, [activeQuestion, selected, status]);
  const isResolved = status !== 'playing';
  const { bindChoice, dragToken } = useDragCast({
    targetSelector: '.lexcoria-phrase-slots',
    disabled: locked || status !== 'playing',
    onSelect: index => handleAdd(shuffledModifiers[index]),
    onCast: index => handleAdd(shuffledModifiers[index]),
    selectOnDrag: false,
  });

  return (
    <GameScreenLayout
      showEncounter={false}
      quest={{ current: questionIndex, total: sessionQuestions.length, correct: correctCount }}
      main={(
        <div data-drag-stage data-question-id={activeQuestion.id} className="noun-atelier relative flex h-full min-h-0 flex-col gap-3 overflow-hidden pb-1 md:gap-4">
          <div className="noun-commission"><GameQuestionCard title="Noun Phrase Builder">
            <div className="space-y-2">
              <div className="text-[10px] font-black uppercase tracking-[0.22em] text-cyan-100/75">
                {activeQuestion?.prompt}
              </div>
              <div role={feedback ? 'status' : undefined} className={`text-base font-semibold text-white md:text-lg ${feedback ? 'lexcoria-workbench-feedback' : ''}`}>
                {feedback || activeQuestion?.goal}
              </div>
              <div className="lexcoria-phrase-preview noun-target-scope" data-lock={selected.length}>
                <Crosshair aria-hidden="true" />
                {builtPhrase}
              </div>
            </div>
          </GameQuestionCard>
          <Folio action={canSubmit && {label:'Set the keystone',move:'strike',perform:handleSubmit}} className="folio-flex" load={selected.length / activeQuestion.correctSequence.length}
            progress={correctCount / sessionQuestions.length} sequence={questionIndex} /></div>

          <div data-workbench className="lexcoria-phrase-slots" role="group" aria-label="Phrase building slots">
              {activeQuestion.correctSequence.map((_, index) => {
                const token = selected[index];
                return (
                <button
                  key={index}
                  type="button"
                  data-button-skin="none"
                  disabled={!token || locked || status !== 'playing'}
                  onClick={() => handleRemove(token)}
                  data-word-size={token ? token.includes(' ') ? 'phrase' : 'word' : 'empty'}
                  aria-label={token ? `Remove ${token}` : `Modifier slot ${index + 1} empty`}
                  className={`lexcoria-phrase-slot ${token ? isResolved ? activeQuestion.correctSequence.includes(token) ? 'sats-answer-btn--correct' : 'sats-answer-btn--incorrect' : 'sats-answer-btn--selected' : ''}`}
                ><ChoiceArtwork/>
                  {!token && <span>{index + 1}</span>}<strong>{token ?? 'Word'}</strong>
                </button>
              ); })}
          </div>

          <div className="grid grid-cols-2 gap-2 md:gap-3">
            {shuffledModifiers.map((token, index) => {
              const isUsed = selected.includes(token);
              return (
                <button
                  key={`mod-${token}`}
                  type="button"
                  disabled={isUsed || locked || status !== 'playing'}
                  {...bindChoice(index, token)}
                  className="sats-answer-btn lexcoria-draggable-choice disabled:cursor-not-allowed"
                  data-placed={isUsed || undefined}
                  aria-description={isUsed ? 'In the phrase' : undefined}
                ><ChoiceArtwork/>
                  <div className="text-base font-black md:text-lg">
                    {isUsed && <ArrowUpFromLine aria-hidden="true" />}
                    {token}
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
            disabled={!canSubmit}
            className="h-14 w-full rounded-2xl text-base md:h-16 md:flex-1 md:text-lg"
          >
            {status === 'playing' ? 'Lock target' : 'Target checked'}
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

export default NounPhraseBuilderGame;
