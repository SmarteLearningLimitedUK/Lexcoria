import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, Feather } from 'lucide-react';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { GameplaySessionEventHandlers, GameplaySessionState } from '../../app/gameplaySessionContract';
import { useDragCast } from '../../components/game-ui/useDragCast';
import { createGrammarAdventure } from '../../systems/content/english/grammarAdventure';
import { recordRevisionAttempt } from '../../systems/content/english/revisionProgress';
import inkImp from '../../assets/english/ink-imp.png';
import LegendActionHero from '../../components/game-ui/LegendActionHero';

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

const GrammarGauntletGame: React.FC<Props> = ({ onVictory, onGameOver, onBack, sessionState, sessionEvents }) => {
  const questions = useMemo(createGrammarAdventure, []);
  const [round, setRound] = useState(0);
  const [selectedWord, setSelectedWord] = useState<number | null>(null);
  const [replacement, setReplacement] = useState<number | null>(null);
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
  const ready = !resolved && replacement !== null && (question.kind === 'challenge' || selectedWord !== null);
  useEffect(() => () => { if (advance.current !== null) window.clearTimeout(advance.current); }, []);
  useEffect(() => {
    if (lives > 0 || finished.current) return;
    finished.current = true;
    emitMiniGameSessionEvent(sessionEvents, 'game_failed', { score, reason: 'lives' });
    onGameOver(score);
  }, [lives, onGameOver, score, sessionEvents]);

  const submit = useCallback(() => {
    if (!ready || submitted.current || finished.current) return;
    submitted.current = true;
    const success = replacement === question.answerIndex && (question.kind === 'challenge' || selectedWord === wrongWordIndex);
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
    advance.current = window.setTimeout(() => {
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

  const { bindChoice, dragToken } = useDragCast({
    targetSelector: '[data-repair-slot]',
    disabled: resolved || (question.kind === 'repair' && selectedWord === null),
    onSelect: setReplacement,
    onCast: setReplacement,
    selectOnDrag: false,
  });

  return <GameScreenLayout className="manuscript-game-layout grammar-adventure-layout" showEncounter={false}
    top={<GameQuestionCard title="The Royal Storybook" subtitle={`Page ${round + 1}/${questions.length}`}>
      <p className="manuscript-mission" role={resolved ? 'status' : undefined}>{resolved ? outcome ? 'Page restored! +160 XP' : question.explanation : 'The Ink Imp scrambled the royal storybook. Restore its missing words and rules.'}</p>
    </GameQuestionCard>}
    main={<div className="grammar-adventure-main" data-drag-stage data-round-id={question.id} data-round-kind={question.kind} data-result={resolved ? outcome ? 'success' : 'miss' : undefined}>
      <div className="manuscript-story-stage">
        <div className="manuscript-guide" aria-hidden="true"><LegendActionHero /></div>
        <div key={question.id} className="manuscript-book" data-workbench data-outcome={resolved ? outcome ? 'success' : 'miss' : 'playing'} data-repair-slot={question.kind === 'challenge' ? '' : undefined}>
          <div className="manuscript-book-heading"><BookOpen /><span>Royal archive · Page {round + 1}</span><Feather /></div>
          <p className="manuscript-instruction">{question.instruction}</p>
          {question.kind === 'repair' ? <div className="lexcoria-sentence-bench manuscript-sentence" role="group" aria-label="Sentence repair workbench">
            {words.map((word, index) => {
              const selected = selectedWord === index;
              const corrected = resolved && index === wrongWordIndex;
              const state = resolved ? corrected ? 'correct' : selected ? 'incorrect' : '' : selected ? 'selected' : '';
              const punctuation = word.match(/[.,!?;:]+$/)?.[0] ?? '';
              return <button key={`${question.id}-${index}`} type="button" data-button-skin="none" data-repair-slot={selected ? '' : undefined}
                aria-label={`Select word ${word}`} aria-pressed={selected} disabled={resolved}
                onClick={() => { setSelectedWord(index); setReplacement(null); }}
                className={`lexcoria-word-stone ${state ? `sats-answer-btn--${state}` : ''}`}>
                {corrected ? question.choices[question.answerIndex] + punctuation : selected && replacement !== null ? question.choices[replacement] + punctuation : word}
              </button>;
            })}
          </div> : <p className="manuscript-challenge">{question.sentence}</p>}
          <div className="manuscript-feedback" role="status">{resolved ? outcome ? <><Check /> Page restored! +160 XP</> : question.explanation : replacement !== null ? <><Feather /> Ready to inscribe: {question.choices[replacement]}</> : 'Choose the missing piece to restore the page.'}</div>
        </div>
        <div className="manuscript-ink-imp" data-scattered={Boolean(outcome)} aria-hidden="true" style={{ opacity: outcome ? 1 : Math.max(.2, 1 - correct / questions.length) }}>{outcome ? <span className="manuscript-earned-seal"><Check /></span> : <img src={inkImp} alt="" draggable={false} />}</div>
      </div>
      <div className="manuscript-page-collection" role="progressbar" aria-label="Pages restored" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={correct}>
        <span>{correct}/{questions.length} pages restored</span><div>{questions.map((page, index) => <i key={page.id} data-restored={index < correct} aria-hidden="true" />)}</div>
      </div>
      <div className="grid grid-cols-2 manuscript-choices">
        {question.choices.map((choice, index) => {
          const state = resolved ? index === question.answerIndex ? 'correct' : index === replacement ? 'incorrect' : '' : index === replacement ? 'selected' : '';
          return <button key={`${question.id}-${index}`} type="button" {...bindChoice(index, choice)}
            disabled={resolved || (question.kind === 'repair' && selectedWord === null)}
            className={`sats-answer-btn lexcoria-draggable-choice ${state ? `sats-answer-btn--${state}` : ''}`}><span>{choice}</span></button>;
        })}
      </div>
      {dragToken}
    </div>}
    bottom={<div className="manuscript-actions"><PrimaryActionButton onClick={submit} disabled={!ready}>{resolved ? 'Turning the page…' : 'Submit'}</PrimaryActionButton><SecondaryActionButton onClick={onBack}>Exit</SecondaryActionButton></div>}
  />;
};

export default GrammarGauntletGame;
