import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { setGameplayTimeout, clearGameplayTimeout } from '../../platform/gameplayTimeout';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import { PrimaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { GameplaySessionEventHandlers, GameplaySessionState } from '../../app/gameplaySessionContract';
import { useDragCast } from '../../components/game-ui/useDragCast';
import { createGrammarAdventure } from '../../systems/content/english/grammarAdventure';
import { recordRevisionAttempt } from '../../systems/content/english/revisionProgress';
import { playGameSound } from '../../audio/gameAudio';
import { triggerHaptic } from '../../haptics';
import GrammarWall from './GrammarWall';
import '../../design/grammar-wall.css';

type Props = {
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

const GrammarGauntletGame: React.FC<Props> = ({ onVictory, onGameOver, sessionState, sessionEvents }) => {
  const questions = useMemo(createGrammarAdventure, []);
  const [round, setRound] = useState(0);
  const [selectedWord, setSelectedWord] = useState<number | null>(null);
  const [replacement, setReplacement] = useState<number | null>(null);
  const [strike, setStrike] = useState(0);
  const [outcome, setOutcome] = useState<boolean | null>(null);
  const [localLives, setLocalLives] = useState(3);
  const [correct, setCorrect] = useState(0);
  const [score, setScore] = useState(0);
  const submitted = useRef(false);
  const finished = useRef(false);
  const advance = useRef<number | null>(null);
  const question = questions[round];
  const words = question.sentence.split(/\s+/);
  const wrongWordIndex = words.findIndex(word => word.replace(/[.,!?;:]/g, '') === question.wrongWord);
  const lives = sessionState?.lives ?? localLives;
  const resolved = outcome !== null;
  const ready = !resolved && replacement !== null && (question.kind !== 'repair' || selectedWord !== null);
  useEffect(() => () => { if (advance.current !== null) clearGameplayTimeout(advance.current); }, []);
  useEffect(() => {
    if (lives > 0 || finished.current) return;
    finished.current = true;
    emitMiniGameSessionEvent(sessionEvents, 'game_failed', { score, reason: 'lives' });
    onGameOver(score);
  }, [lives, onGameOver, score, sessionEvents]);

  const submit = useCallback(() => {
    if (!ready || submitted.current || finished.current) return;
    submitted.current = true;
    const success = replacement === question.answerIndex && (question.kind !== 'repair' || selectedWord === wrongWordIndex);
    const nextCorrect = correct + Number(success);
    const nextScore = score + (success ? 160 : 0);
    setOutcome(success);
    setCorrect(nextCorrect);
    setScore(nextScore);
    if (!success && !sessionState) setLocalLives(previous => Math.max(0, previous - 1));
    recordRevisionAttempt(question.domain, success);
    const payload = { score: nextScore, metadata: { questionId: question.id, questionIndex: round, correct: success } };
    emitMiniGameSessionEvent(sessionEvents, success ? 'correct_answer' : 'incorrect_answer', payload);
    emitMiniGameSessionEvent(sessionEvents, 'puzzle_complete', payload);
    if (!success && lives <= 1) return;
    advance.current = setGameplayTimeout(() => {
      if (finished.current) return;
      if (round + 1 === questions.length) {
        finished.current = true;
        const accuracy = nextCorrect / questions.length;
        const stars = accuracy >= .9 && lives >= 2 ? 3 : accuracy >= .7 ? 2 : 1;
        emitMiniGameSessionEvent(sessionEvents, 'game_complete', { score: nextScore, stars });
        onVictory(stars, nextScore);
      } else {
        setRound(previous => previous + 1);
        setSelectedWord(null);
        setReplacement(null);
        setOutcome(null);
        submitted.current = false;
      }
    }, 1200);
  }, [correct, lives, onVictory, question, questions.length, ready, replacement, round, score, selectedWord, sessionEvents, sessionState, wrongWordIndex]);

  const chooseReplacement = useCallback((index: number) => {
    setReplacement(index);
    triggerHaptic('light');
  }, []);
  const smashWord = (index: number) => {
    if (resolved) return;
    setSelectedWord(index);
    setReplacement(null);
    setStrike(previous => previous + 1);
    playGameSound('place');
    triggerHaptic('medium');
  };
  const { bindChoice, dragToken } = useDragCast({
    targetSelector: question.kind === 'challenge' ? '.grammar-wall-scene' : '[data-repair-slot]',
    disabled: resolved || (question.kind === 'repair' && selectedWord === null),
    onSelect: chooseReplacement,
    onCast: chooseReplacement,
    selectOnDrag: false,
  });

  return <GameScreenLayout className="grammar-adventure-layout grammar-wall-layout" showEncounter={false}
    top={<GameQuestionCard title="" subtitle={`Round ${round + 1} / ${questions.length}`}>
      <p className="grammar-wall-prompt">{question.kind === 'repair' ? selectedWord === null ? 'Smash the wrong word.' : 'Fit a replacement brick.' : question.kind === 'transfer' ? 'Fit the missing word brick.' : <><span className="grammar-wall-large-question">Choose the correct answer brick.</span><span className="grammar-wall-small-question">{question.sentence}</span></>}</p>
    </GameQuestionCard>}
    main={<div className="grammar-adventure-main grammar-wall-main" data-drag-stage data-round-id={question.id} data-round-kind={question.kind} data-result={resolved ? outcome ? 'success' : 'miss' : undefined}>
      <GrammarWall question={question} selectedWord={selectedWord} replacement={replacement} outcome={outcome} strike={strike} onSmash={smashWord} onRepair={ready && lives>0 ? submit : undefined} />
      <div className="grammar-wall-controls">
        <div className="grammar-wall-status" role="status" data-result={resolved ? outcome ? 'success' : 'miss' : undefined}>
          {resolved ? outcome ? 'Wall repaired! +160 points' : question.explanation
            : replacement !== null ? 'Swipe the hammer or tap Submit.'
            : question.kind === 'repair' && selectedWord === null ? 'Replacement bricks' : question.kind === 'challenge' ? 'Tap a brick or drag it to the wall.' : 'Drag or tap a replacement.'}
        </div>
        <div className="grid grid-cols-2 manuscript-choices grammar-wall-choices" role="group" aria-label="Replacement bricks">
          {question.choices.map((choice, index) => {
            const state = resolved ? index === question.answerIndex ? 'correct' : index === replacement ? 'incorrect' : '' : index === replacement ? 'selected' : '';
            return <button key={`${question.id}-${index}`} type="button" {...bindChoice(index, choice)}
              disabled={resolved || (question.kind === 'repair' && selectedWord === null)}
              className={`sats-answer-btn lexcoria-draggable-choice grammar-wall-choice ${state ? `sats-answer-btn--${state}` : ''}`}><span>{choice}</span></button>;
          })}
        </div>
        <div className="grammar-wall-actions"><PrimaryActionButton onClick={submit} disabled={!ready}>{resolved ? 'Repair checked…' : 'Submit'}</PrimaryActionButton></div>
      </div>
      {dragToken}
    </div>}
  />;
};

export default GrammarGauntletGame;
