import ChoiceArtwork from '../../../variants/matharia-shell/src/ChoiceArtwork';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { setGameplayTimeout, clearGameplayTimeout } from '../../platform/gameplayTimeout';
import { BookOpen, Check } from 'lucide-react';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import SentenceConnectionBoard from '../../components/game-ui/SentenceConnectionBoard';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { GameplaySessionEventHandlers, GameplaySessionState } from '../../app/gameplaySessionContract';
import type { PaperPuzzleRound } from '../../systems/content/english/paperPuzzles';
import { shuffle, shuffleMatchingColumns } from '../../utils/questionShuffle';

type EnglishPaperPuzzleGameProps = {
  title: string;
  rounds: PaperPuzzleRound[];
  onVictory: (stars: number, xpGained: number) => void;
  onGameOver: (xpGained: number) => void;
  onBack: () => void;
  sessionState?: GameplaySessionState;
  sessionEvents?: GameplaySessionEventHandlers;
  alternateMode?: { label: string; onClick: () => void };
};

const EnglishPaperPuzzleGame: React.FC<EnglishPaperPuzzleGameProps> = ({ title, rounds, onVictory, onGameOver, onBack, sessionState, sessionEvents, alternateMode }) => {
  const sessionRounds = useMemo(() => shuffle<PaperPuzzleRound>(rounds).map(round => {
    if (round.kind !== 'matching') return { ...round, statements: shuffle(round.statements) };
    const layout = shuffleMatchingColumns(round.pairs);
    return { ...round, pairs: layout.sources, targets: layout.targets };
  }), [rounds]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [resolved, setResolved] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [localLives, setLocalLives] = useState(3);
  const [score, setScore] = useState(0);
  const correctCountRef = useRef(0);
  const finishedRef = useRef(false);
  const submittedRef = useRef(false);
  const advanceRef = useRef<number | null>(null);
  const active = sessionRounds[roundIndex];
  const lives = sessionState?.lives ?? localLives;
  const itemCount = active.kind === 'matching' ? active.pairs.length : active.statements.length;
  const canSubmit = !resolved && Object.keys(answers).length === itemCount && lives > 0;

  useEffect(() => () => { if (advanceRef.current !== null) clearGameplayTimeout(advanceRef.current); }, []);
  useEffect(() => {
    if (lives > 0 || finishedRef.current) return;
    finishedRef.current = true;
    if (advanceRef.current !== null) clearGameplayTimeout(advanceRef.current);
    emitMiniGameSessionEvent(sessionEvents, 'game_failed', { score, reason: 'lives' });
    onGameOver(score);
  }, [lives, onGameOver, score, sessionEvents]);

  const submit = () => {
    if (!canSubmit || submittedRef.current || finishedRef.current) return;
    submittedRef.current = true;
    const allCorrect = active.kind === 'matching'
      ? active.pairs.every(pair => answers[pair.id] === pair.id)
      : active.statements.every(statement => answers[statement.id] === String(statement.correctAnswerIndex));
    const nextScore = score + (allCorrect ? 120 : 0);
    const nextLives = Math.max(0, lives - (allCorrect ? 0 : 1));
    if (allCorrect) correctCountRef.current += 1;
    if (!sessionState) setLocalLives(nextLives);
    setScore(nextScore);
    setResolved(true);
    setFeedback(allCorrect ? 'All correct! +120 XP' : 'Check the green answers.');
    const payload = { score: nextScore, metadata: { questionId: active.id, questionIndex: roundIndex, correct: allCorrect } };
    emitMiniGameSessionEvent(sessionEvents, allCorrect ? 'correct_answer' : 'incorrect_answer', payload);
    emitMiniGameSessionEvent(sessionEvents, 'puzzle_complete', payload);
    if (nextLives === 0) return;
    advanceRef.current = setGameplayTimeout(() => {
      if (finishedRef.current) return;
      if (roundIndex + 1 === sessionRounds.length) {
        finishedRef.current = true;
        const accuracy = correctCountRef.current / sessionRounds.length;
        const stars = accuracy >= .9 && nextLives >= 2 ? 3 : accuracy >= .7 ? 2 : 1;
        emitMiniGameSessionEvent(sessionEvents, 'game_complete', { score: nextScore, stars });
        onVictory(stars, nextScore);
      } else {
        setRoundIndex(index => index + 1);
        setAnswers({});
        setResolved(false);
        setFeedback('');
        submittedRef.current = false;
      }
    }, 1200);
  };

  return <GameScreenLayout className="english-paper-puzzle-layout"
    top={<GameQuestionCard title={title} subtitle={<span role={resolved ? 'status' : undefined}>{resolved ? feedback : `Round ${roundIndex + 1}/${sessionRounds.length} · Lives ${lives}`}</span>}>
      <div className="lexcoria-paper-puzzle-intro"><BookOpen aria-hidden="true" /><span>{active.instruction}</span></div>
      {active.kind === 'statements' && active.context ? <p className="lexcoria-statement-context">{active.context}</p> : null}
    </GameQuestionCard>}
    main={<div className="lexcoria-paper-puzzle-main" data-round-id={active.id}>
      {active.kind === 'matching' ? <SentenceConnectionBoard key={active.id} sources={active.pairs} targets={active.targets} answers={answers} onChange={setAnswers} resolved={resolved} feedback={feedback} /> : <>
        <div className="lexcoria-statement-table" role="group" aria-label="Choose one answer for each statement">
          <div className="lexcoria-statement-headings"><span>Statement</span>{active.options.map(option => <span key={option}>{option}</span>)}</div>
          {active.statements.map(statement => <div key={statement.id} className="lexcoria-statement-row" role="group" aria-label={statement.text}>
            <p>{statement.text}</p>
            {active.options.map((option, index) => {
              const selected = answers[statement.id] === String(index);
              const correct = index === statement.correctAnswerIndex;
              const state = resolved && correct ? 'sats-answer-btn--correct' : resolved && selected ? 'sats-answer-btn--incorrect' : selected ? 'sats-answer-btn--selected' : '';
              return <button key={option} type="button" data-button-skin="none" className={`sats-answer-btn lexcoria-statement-choice ${state}`} disabled={resolved} aria-pressed={selected} aria-label={`${option}: ${statement.text}`}
                onClick={() => setAnswers(previous => ({ ...previous, [statement.id]: String(index) }))}><ChoiceArtwork/><Check aria-hidden="true" /><span className="lexcoria-statement-label">{option}</span></button>;
            })}
          </div>)}
        </div>
        <p className={`lexcoria-paper-puzzle-status ${resolved ? 'lexcoria-paper-puzzle-feedback' : ''}`} role="status">{resolved ? feedback : `${Object.keys(answers).length} of ${itemCount} answered · Choose one per row`}</p>
      </>}
    </div>}
    bottom={<div className="lexcoria-paper-puzzle-actions">
      <PrimaryActionButton onClick={submit} disabled={!canSubmit}>Submit</PrimaryActionButton>
      {alternateMode ? <SecondaryActionButton onClick={alternateMode.onClick} disabled={resolved}>{alternateMode.label}</SecondaryActionButton> : null}
      <SecondaryActionButton onClick={onBack}>Exit</SecondaryActionButton>
    </div>} />;
};

export default EnglishPaperPuzzleGame;
