import ChoiceArtwork from '../../../variants/matharia-shell/src/ChoiceArtwork';
import { useEffect, useMemo, useRef, useState } from 'react';
import { setGameplayTimeout, clearGameplayTimeout } from '../../platform/gameplayTimeout';
import { Hammer, RotateCcw } from 'lucide-react';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import ClauseBridgeScene from '../../components/game-ui/ClauseBridgeScene';
import { PrimaryActionButton } from '../../layout/ScreenPrimitives';
import { useDragCast } from '../../components/game-ui/useDragCast';
import { createClauseConstructionRun, isClauseConstructionCorrect } from '../../systems/content/english/clauseConstruction';
import { recordRevisionAttempt } from '../../systems/content/english/revisionProgress';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';

export default function ClauseConstructionGame(props: RevisionGameProps) {
  const run = useMemo(createClauseConstructionRun, []);
  const [checkpoint, setCheckpoint] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [classifying, setClassifying] = useState(false);
  const [independent, setIndependent] = useState<boolean | null>(null);
  const [outcome, setOutcome] = useState<boolean | null>(null);
  const [localLives, setLocalLives] = useState(3);
  const [mistakes, setMistakes] = useState(0);
  const [built, setBuilt] = useState(0);
  const pending = useRef<number | null>(null);
  const submitted = useRef(false);
  const finished = useRef(false);
  const question = run[checkpoint];
  const lives = props.sessionState?.lives ?? localLives;
  const resolved = outcome !== null;
  useEffect(() => () => { if (pending.current !== null) clearGameplayTimeout(pending.current); }, []);
  useEffect(() => {
    if (lives > 0 || finished.current) return;
    finished.current = true;
    if (pending.current !== null) clearGameplayTimeout(pending.current);
    emitMiniGameSessionEvent(props.sessionEvents, 'game_failed', { score: built * 160, reason: 'lives' });
    props.onGameOver(built * 160);
  }, [lives, built, props.onGameOver, props.sessionEvents]);
  const place = (token: number, toggle = false) => {
    if (submitted.current || finished.current) return;
    setSelected(previous => question.kind === 'rune' ? [token] : previous.includes(token)
      ? toggle ? previous.filter(value => value !== token) : previous : [...previous, token]);
  };
  const { bindChoice, dragToken } = useDragCast({ targetSelector: '.clause-plan-drop, .clause-bridge-scene', disabled: resolved || classifying,
    onSelect: token => place(token, true), onCast: token => place(token), selectOnDrag: false });
  const submit = () => {
    if (!selected.length || submitted.current || finished.current) return;
    if (question.kind === 'stones' && !classifying) { setClassifying(true); return; }
    if (question.kind === 'stones' && independent === null) return;
    submitted.current = true;
    const success = isClauseConstructionCorrect(selected, question.answer) && (question.kind !== 'stones' || independent === (question.domain === 'G3.1'));
    const nextBuilt = built + Number(success);
    const nextMistakes = mistakes + Number(!success);
    const score = nextBuilt * 160;
    setOutcome(success); setBuilt(nextBuilt); setMistakes(nextMistakes);
    if (!success && !props.sessionState) setLocalLives(previous => Math.max(0, previous - 1));
    recordRevisionAttempt(question.domain, success);
    const payload = { score, metadata: { questionId: question.id, questionIndex: checkpoint, correct: success } };
    emitMiniGameSessionEvent(props.sessionEvents, success ? 'correct_answer' : 'incorrect_answer', payload);
    if (success) emitMiniGameSessionEvent(props.sessionEvents, 'puzzle_complete', payload);
    if (!success && lives <= 1) return;
    pending.current = setGameplayTimeout(() => {
      if (finished.current) return;
      if (success && checkpoint + 1 === run.length) {
        finished.current = true;
        const accuracy = nextBuilt / (nextBuilt + nextMistakes);
        const stars = accuracy >= .8 ? 3 : accuracy >= .6 ? 2 : 1;
        emitMiniGameSessionEvent(props.sessionEvents, 'game_complete', { score, stars });
        props.onVictory(stars, score);
      } else {
        if (success) setCheckpoint(previous => previous + 1);
        setSelected([]); setClassifying(false); setIndependent(null); setOutcome(null); submitted.current = false;
      }
    }, success ? 1200 : 1800);
  };
  const preview = (resolved && !outcome ? question.answer : selected).slice().sort((first, second) => first - second).map(token => question.tokens[token]).join(' ');
  return <GameScreenLayout className="action-game-layout clause-construction-layout" showEncounter={false}
    top={<GameQuestionCard subtitle={`Crossing ${checkpoint + 1}/${run.length}`}>
      <p className="action-mission" role={resolved ? 'status' : undefined}>{resolved ? outcome ? 'Bridge secured! +160 points' : question.explanation : classifying ? 'Can this clause stand alone as a complete sentence?' : question.instruction}</p>
      {!resolved ? <p className="action-source-sentence">{question.sentence}</p> : null}
    </GameQuestionCard>}
    main={<div className="clause-construction-main" data-drag-stage data-construction-id={question.id} data-construction-kind={question.kind} data-construction-phase={classifying ? 'classify' : 'select'} data-result={resolved ? outcome ? 'success' : 'miss' : undefined}>
      <ClauseBridgeScene onBuild={!resolved && selected.length && classifying && independent !== null ? submit : undefined} built={built} total={run.length} outcome={outcome} avatarId={props.avatarId} planned={selected.length > 0} />
      <div className="clause-building-controls">
        <div className="clause-plan-drop" data-filled={selected.length > 0} data-outcome={resolved ? outcome ? 'correct' : 'incorrect' : 'waiting'} aria-label="Bridge construction plan" role="group">
          <Hammer aria-hidden="true" /><span>{preview || (question.kind === 'stones' ? 'Tap or drag stones' : 'Fit a keystone')}</span>
        </div>
        <div className={`clause-stone-bank ${question.kind === 'rune' || classifying ? 'clause-rune-bank' : ''}`} role="group" aria-label={classifying ? 'Clause independence' : 'Construction stones'}>
          {classifying ? [true, false].map(value => <button key={String(value)} type="button" data-independence={String(value)} aria-pressed={independent === value} disabled={resolved} onClick={() => setIndependent(value)} className={`sats-answer-btn clause-stone ${resolved ? value === (question.domain === 'G3.1') ? 'sats-answer-btn--correct' : independent === value ? 'sats-answer-btn--incorrect' : '' : independent === value ? 'sats-answer-btn--selected' : ''}`}><ChoiceArtwork/>{value ? 'Can stand alone' : 'Needs a main clause'}</button>) : question.tokenOrder.map(index => {
            const token = question.tokens[index];
            const state = resolved ? question.answer.includes(index) ? 'correct' : selected.includes(index) ? 'incorrect' : '' : selected.includes(index) ? 'selected' : '';
            return <button key={`${question.id}-${index}`} type="button" {...bindChoice(index, token)} data-construction-token={index}
              aria-pressed={selected.includes(index)} disabled={resolved} className={`sats-answer-btn clause-stone ${state ? `sats-answer-btn--${state}` : ''}`}><ChoiceArtwork/>{token}</button>;
          })}
        </div>
      </div>
      {dragToken}
    </div>}
    bottom={<div className="action-game-actions"><PrimaryActionButton onClick={submit} disabled={resolved || !selected.length || (classifying && independent === null)}>{resolved ? outcome ? 'Building…' : 'Repairing the plan…' : question.kind === 'stones' && !classifying ? 'Check clause' : 'Build bridge'}</PrimaryActionButton>
      <button type="button" className="action-reset" aria-label="Clear construction plan" onClick={() => { setSelected([]); setClassifying(false); setIndependent(null); }} disabled={resolved || !selected.length}><ChoiceArtwork/><RotateCcw /></button></div>} />;
}
