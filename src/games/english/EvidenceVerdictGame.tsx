import Folio from '../../folio/Folio';
import ChoiceArtwork from '../../../variants/matharia-shell/src/ChoiceArtwork';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Scale } from 'lucide-react';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import ReadingBookOverlay from '../../components/game-ui/ReadingBookOverlay';
import LegendActionHero from '../../components/game-ui/LegendActionHero';
import { useMissionDrag } from '../../components/game-ui/useMissionDrag';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
import { FACT_FICTION_MISSIONS, type EvidenceVerdict } from '../../systems/content/english/factFictionMissions';
import { STATEMENT_TABLE_ROUNDS } from '../../systems/content/english/paperPuzzles';
import { recordRevisionAttempt } from '../../systems/content/english/revisionProgress';
import { shuffle } from '../../utils/questionShuffle';
import './campaign-setpieces.css';
import CampaignSetPiece from '../../components/game-ui/CampaignSetPiece';

type Verdict = EvidenceVerdict | 'fact' | 'opinion';
const VERDICTS: { value: Verdict; label: string }[] = [
  { value: 'supported', label: 'Supported' },
  { value: 'contradicted', label: 'Contradicted' },
  { value: 'not-stated', label: 'Not stated' },
];
const TESTIMONY: { value: Verdict; label: string }[] = [{ value: 'fact', label: 'Fact' }, { value: 'opinion', label: 'Opinion' }];
const FACT_CHECKS = STATEMENT_TABLE_ROUNDS.filter(round => round.options[0] === 'Fact').flatMap(round => round.statements.map(item => ({
  id: item.id, statement: item.text, verdict: item.correctAnswerIndex === 0 ? 'fact' as const : 'opinion' as const,
  title: 'Testimony', passage: '', explanation: item.correctAnswerIndex === 0 ? 'A factual claim is something you can check.' : 'An opinion expresses what someone thinks or prefers.',
})));

export default function EvidenceVerdictGame(props: RevisionGameProps) {
  const run = useMemo(() => [
    ...shuffle(VERDICTS.flatMap(({ value }) => shuffle(FACT_FICTION_MISSIONS.filter(mission => mission.verdict === value)).slice(0, 2))),
    ...shuffle(TESTIMONY.map(({ value }) => shuffle(FACT_CHECKS.filter(item => item.verdict === value))[0])),
  ], []);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<Verdict | null>(null);
  const [result, setResult] = useState<boolean | null>(null);
  const [book, setBook] = useState(false);
  const [correct, setCorrect] = useState(0);
  const [localLives, setLocalLives] = useState(3);
  const submitted = useRef(false);
  const finished = useRef(false);
  const mission = run[index];
  const destinations = mission.passage ? VERDICTS : TESTIMONY;
  const root = useRef<HTMLDivElement>(null);
  const { bind, overlay } = useMissionDrag(root, book || result !== null, (_token, target) => { if (destinations[target]) setSelected(destinations[target].value); });
  const lives = props.sessionState?.lives ?? localLives;
  useEffect(() => {
    if (lives > 0 || finished.current) return;
    finished.current = true;
    emitMiniGameSessionEvent(props.sessionEvents, 'game_failed', { score: correct * 120, reason: 'lives' });
    props.onGameOver(correct * 120);
  }, [lives, correct, props.onGameOver, props.sessionEvents]);

  const submit = () => {
    if (result !== null) {
      if (index + 1 < run.length) { setIndex(previous => previous + 1); setSelected(null); setResult(null); submitted.current = false; return; }
      if (finished.current) return;
      finished.current = true;
      const ratio = correct / run.length;
      const stars = ratio >= .8 ? 3 : ratio >= .6 ? 2 : ratio >= .4 ? 1 : 0;
      emitMiniGameSessionEvent(props.sessionEvents, 'game_complete', { score: correct * 120, stars });
      props.onVictory(stars, correct * 120);
      return;
    }
    if (!selected || submitted.current || finished.current) return;
    submitted.current = true;
    const success = selected === mission.verdict;
    const nextCorrect = correct + Number(success);
    setCorrect(nextCorrect); setResult(success);
    if (!success && !props.sessionState) setLocalLives(previous => Math.max(0, previous - 1));
    if (mission.passage) recordRevisionAttempt('2b', success);
    const payload = { score: nextCorrect * 120, metadata: { questionId: mission.id, questionIndex: index, correct: success } };
    emitMiniGameSessionEvent(props.sessionEvents, success ? 'correct_answer' : 'incorrect_answer', payload);
    emitMiniGameSessionEvent(props.sessionEvents, 'puzzle_complete', payload);
  };
  return <GameScreenLayout className="reading-mission-layout evidence-verdict-layout" showEncounter={false} quest={{ current: index, total: run.length, correct }}
    top={<GameQuestionCard title="Fact or Fiction Forge" subtitle={`Evidence ${index + 1}/${run.length}`}><p>{mission.statement}</p></GameQuestionCard>}
    main={<div ref={root} className="reading-mission-main campaign-reading-main verdict-foundry" data-verdict-id={mission.id} data-verdict-result={result === null ? 'playing' : result ? 'success' : 'miss'}>
      <div className="verdict-tools">
        {mission.passage ? <ReadingBookOverlay title={mission.title} isOpen={book} onOpen={() => setBook(true)} onClose={() => setBook(false)} launchLabel="Read the evidence"><p className="reading-mission-passage">{mission.passage}</p></ReadingBookOverlay> : null}
        <button type="button" className="verdict-ingot" data-button-skin="none" disabled={book || result !== null} {...bind(0, 'Claim', () => { root.current?.querySelector<HTMLButtonElement>('[data-placement-target="0"]')?.focus(); })}>Claim</button>
      </div>
      <div className="campaign-reading-field verdict-field" data-cleared={result === true}>
        <Folio action={Boolean(selected) && !book && result===null && {label:"Tip the scales",move:"pull",perform:submit}} choice={destinations.findIndex(item => item.value === selected)} load={Number(selected !== null)}
          progress={correct / run.length} outcome={result} paused={book} />
      </div>
      <div className="reading-mission-board evidence-verdict-board" data-workbench>
        <div className="reading-mission-heading"><Scale aria-hidden="true" /><span>Weigh the evidence</span></div>
        <p className="reading-mission-claim" role="status">{result === null ? mission.passage ? 'Drag the claim to a verdict, or tap a verdict.' : 'Can you check it, or is it someone’s view?' : mission.explanation}</p>
        <div className="evidence-verdict-options" role="group" aria-label="Evidence verdict" data-destinations={destinations.length}>{destinations.map(({ value, label }, target) => {
          const state = result === null ? selected === value ? 'selected' : '' : value === mission.verdict ? 'correct' : value === selected ? 'incorrect' : '';
          return <button key={value} type="button" data-placement-target={target} disabled={book || result !== null} aria-pressed={selected === value} className={`sats-answer-btn ${state ? `sats-answer-btn--${state}` : ''}`} onClick={() => setSelected(value)}><ChoiceArtwork/>{label}</button>;
        })}</div>
      </div>
    {overlay}</div>}
    bottom={<div className="revision-footer"><PrimaryActionButton disabled={book || (result === null && !selected)} onClick={submit}>{result === null ? 'Weigh evidence' : index + 1 === run.length ? 'Finish' : 'Next claim'}</PrimaryActionButton><SecondaryActionButton disabled={book} onClick={props.onBack}>Exit</SecondaryActionButton></div>} />;
}
