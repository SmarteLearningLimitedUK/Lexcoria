import Folio from '../../folio/Folio';
import ChoiceArtwork from '../../../variants/matharia-shell/src/ChoiceArtwork';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Feather, Link2 } from 'lucide-react';
import GameScreenLayout, { useLandscapePhone } from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import ReadingBookOverlay from '../../components/game-ui/ReadingBookOverlay';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
import { READING_MISSIONS, type ReadingMission, type ReadingMissionKind } from '../../systems/content/english/readingMissions';
import { recordRevisionAttempt } from '../../systems/content/english/revisionProgress';
import { shuffle } from '../../utils/questionShuffle';
import { useMissionDrag } from '../../components/game-ui/useMissionDrag';
import openBook from '../../assets/action/royal-scenes/writers-open-book.webp';
import './campaign-setpieces.css';
import SceneEnemy from '../../../variants/matharia-shell/src/SceneEnemy';

type Props = RevisionGameProps & { kind: ReadingMissionKind; title: string; blueprint: string; returnLabel?: string };
const CONFIG = {
  inference: { label: 'Investigation', first: 'Choose your theory', second: 'Find the clue', domain: '2d', icon: Compass },
  author: { label: 'Writer’s study', first: 'Test the effect', second: 'Find supporting language', domain: '2g', icon: Feather },
  compare: { label: 'Comparison bridge', first: 'Connect the difference', second: 'Find the matching detail', domain: '2h', icon: Link2 },
};

function AuthorBook({ mission, swapped, disabled, onSwap, children }: {
  mission: ReadingMission;
  swapped: boolean;
  disabled: boolean;
  onSwap: (value: boolean) => void;
  children: React.ReactNode;
}) {
  const words = mission.swap ? mission.passage.split(/\s+/) : [];
  const wordIndex = words.findIndex(word => word === mission.swap?.from);
  // Keep a short subject together, starting after an introductory phrase.
  const before = words.slice(0, Math.max(0, wordIndex)).join(' ').split(/,\s+/).at(-1) ?? '';
  const after = wordIndex >= 0 ? words.slice(wordIndex + 1, wordIndex + 4).join(' ').replace(/[,.;!?]$/, '') : '';
  return <div className="author-book">
    <img src={openBook} alt="" draggable={false} />
    {mission.swap ? <div className="author-book-pages" role="group" aria-label="Compare wording">
      <button type="button" data-button-skin="none" disabled={disabled} aria-pressed={!swapped} onClick={() => onSwap(false)}>
        <span className="author-book-ink">
          <small>Original</small>
          <span><span className="author-book-context" aria-hidden="true">{before} </span><strong>{mission.swap.from}</strong><span className="author-book-context" aria-hidden="true"> {after}…</span></span>
        </span>
      </button>
      <button type="button" data-button-skin="none" disabled={disabled} aria-pressed={swapped} onClick={() => onSwap(true)}>
        <span className="author-book-ink">
          <small>Try</small>
          <span><span className="author-book-context" aria-hidden="true">{before} </span><strong>{mission.swap.to}</strong><span className="author-book-context" aria-hidden="true"> {after}…</span></span>
        </span>
      </button>
    </div> : <div className="author-book-pages" aria-label="Passage sections">
      {mission.passage.split(/\n\n+/).slice(0, 2).map((section, index) => {
        const heading = section.split('\n')[0];
        return <p key={section}>
          <span className="author-book-ink">
            <small>Section {index + 1}</small>
            <strong>{heading.length <= 24 ? heading : index === 0 ? 'Opening' : 'Ending'}</strong>
          </span>
        </p>;
      })}
    </div>}
    {children}
  </div>;
}

export default function ReadingMissionGame({ kind, title, returnLabel = 'Exit', ...props }: Props) {
  const run = useMemo(() => shuffle(READING_MISSIONS[kind]).map(mission => ({
    ...mission, claimOptions: shuffle(mission.claims), evidenceOptions: shuffle(mission.evidence), secondEvidenceOptions: mission.secondEvidence ? shuffle(mission.secondEvidence) : undefined,
  })), [kind]);
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState<'claim' | 'evidence' | 'comparison' | 'reject' | 'result'>('claim');
  const [claim, setClaim] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<string | null>(null);
  const [secondEvidence, setSecondEvidence] = useState<string | null>(null);
  const [rejected, setRejected] = useState<string | null>(null);
  const bookInDock = useLandscapePhone();
  const [passageDock, setPassageDock] = useState<HTMLDivElement | null>(null);
  const [book, setBook] = useState(false);
  const [swapped, setSwapped] = useState(false);
  const [correct, setCorrect] = useState(0);
  const [localLives, setLocalLives] = useState(3);
  const [lastCorrect, setLastCorrect] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const committed = useRef(false);
  const finished = useRef(false);
  const mission = run[index];
  const config = CONFIG[kind];
  const Icon = config.icon;
  const lives = props.sessionState?.lives ?? localLives;

  useEffect(() => {
    if (lives > 0 || finished.current) return;
    finished.current = true;
    emitMiniGameSessionEvent(props.sessionEvents, 'game_failed', { score: correct * 120, reason: 'lives' });
    props.onGameOver(correct * 120);
  }, [lives, correct, props.onGameOver, props.sessionEvents]);

  const submit = () => {
    if (step === 'claim') { if (claim) setStep('evidence'); return; }
    if (step === 'evidence' && mission.secondEvidence) { if (evidence) setStep('comparison'); return; }
    if (step === 'evidence' && kind === 'inference') { if (evidence) setStep('reject'); return; }
    if (step === 'evidence' || step === 'comparison' || step === 'reject') {
      if (!claim || !evidence || committed.current) return;
      if (mission.secondEvidence && !secondEvidence) return;
      if (kind === 'inference' && !rejected) return;
      committed.current = true;
      const success = claim === mission.claims[0] && evidence === mission.evidence[0] && (!mission.secondEvidence || secondEvidence === mission.secondEvidence[0]) && (kind !== 'inference' || rejected === mission.claims[1]);
      const nextCorrect = correct + Number(success);
      setLastCorrect(success); setCorrect(nextCorrect); setStep('result');
      if (!success && !props.sessionState) setLocalLives(previous => Math.max(0, previous - 1));
      recordRevisionAttempt(mission.domain ?? config.domain, success);
      const payload = { score: nextCorrect * 120, metadata: { questionId: mission.id, questionIndex: index, correct: success } };
      emitMiniGameSessionEvent(props.sessionEvents, success ? 'correct_answer' : 'incorrect_answer', payload);
      emitMiniGameSessionEvent(props.sessionEvents, 'puzzle_complete', payload);
      return;
    }
    if (index + 1 === run.length) {
      if (finished.current) return;
      finished.current = true;
      const stars = correct === run.length ? 3 : correct >= 2 ? 2 : 1;
      emitMiniGameSessionEvent(props.sessionEvents, 'game_complete', { score: correct * 120, stars });
      props.onVictory(stars, correct * 120);
      return;
    }
    setIndex(previous => previous + 1); setStep('claim'); setClaim(null); setEvidence(null); setSecondEvidence(null); setRejected(null); setSwapped(false); committed.current = false;
  };
  const options = step === 'claim' || step === 'reject' ? mission.claimOptions : step === 'comparison' ? mission.secondEvidenceOptions ?? [] : mission.evidenceOptions;
  const selected = step === 'claim' ? claim : step === 'reject' ? rejected : step === 'comparison' ? secondEvidence : evidence;
  const choose = step === 'claim' ? setClaim : step === 'reject' ? setRejected : step === 'comparison' ? setSecondEvidence : setEvidence;
  const resolved = step === 'result';
  const question = step === 'claim' ? mission.question : step === 'reject' ? mission.domain === '2e' ? 'Which prediction has less support?' : 'Which claim is not supported by the passage?' : step === 'comparison' ? mission.secondQuestion : mission.evidenceQuestion;
  const { bind, overlay } = useMissionDrag(root, book || resolved, (token, target) => { if (target === 0 && options[token]) choose(options[token]); });
  const confirmed = resolved && lastCorrect;
  const planks = Number(Boolean(evidence)) + Number(Boolean(secondEvidence));
  const passage = <ReadingBookOverlay launchDock={bookInDock ? passageDock : null} title={mission.title} isOpen={book} onOpen={() => setBook(true)} onClose={() => setBook(false)} launchLabel="Read the passage">
    {mission.swap ? <div className="reading-mission-variants" role="group" aria-label="Compare the writer’s word">
      <button type="button" aria-pressed={!swapped} onClick={() => setSwapped(false)}>Original</button>
      <button type="button" aria-pressed={swapped} onClick={() => setSwapped(true)}>Try “{mission.swap.to}”</button>
    </div> : null}
    <p className="reading-mission-passage">{swapped && mission.swap ? mission.passage.replace(mission.swap.from, mission.swap.to) : mission.passage}</p>
    {swapped ? <p className="reading-mission-experiment-note">Experiment only: the original text has not changed.</p> : null}
  </ReadingBookOverlay>;

  return <GameScreenLayout className="reading-mission-layout campaign-reading-layout" showEncounter={false} quest={{ current: index, total: run.length, correct }}
    top={<GameQuestionCard title={title} subtitle={`${config.label} · ${index + 1}/${run.length}`}><p>{resolved ? lastCorrect ? kind === 'inference' ? 'Trail cleared' : kind === 'compare' ? 'Crossing secured' : 'Explanation confirmed' : 'Check the recovered clue' : question}</p></GameQuestionCard>}
    main={<div ref={root} className="reading-mission-main campaign-reading-main" data-mission-id={mission.id} data-mission-step={step}>
      {kind !== 'author' ? passage : null}
      <div className="campaign-reading-field" data-placement-target="0" data-kind={kind} data-cleared={confirmed} data-miss={resolved && !lastCorrect} data-armed={Boolean(selected)} data-clue={Boolean(evidence)} data-planks={planks}>
        {kind === 'author' ? <div className="campaign-reader-hero"><Folio scene="reading" hero={props.avatarId}
          choice={Number(swapped)} load={Number(Boolean(selected))} paused={book} outcome={resolved ? lastCorrect : null} /></div>
          : <Folio action={Boolean(selected) && !resolved && !book && {label:kind==='compare'?'Set the bridge stone':'Open the trail gate',move:kind==='compare'?'strike':'lift',perform:submit}}
              hero={props.avatarId} load={Number(Boolean(selected))} paused={book}
            progress={kind === 'compare' ? confirmed ? 1 : planks / 3 : correct / run.length}
            sequence={index} outcome={resolved ? lastCorrect : null} />}
        {kind === 'author' ? <AuthorBook mission={mission} swapped={swapped} disabled={book || resolved} onSwap={setSwapped}>{passage}</AuthorBook> : null}
      </div>
      {resolved ? <div className="reading-mission-result" role="status" data-workbench><strong>{lastCorrect ? 'Success' : mission.claims[0]}</strong><p>{mission.explanation}</p></div>
        : <div className="reading-mission-board" data-workbench role="group" aria-label={step === 'claim' ? config.first : config.second}>
          <div className="reading-mission-heading"><Icon aria-hidden="true" /><span>{step === 'claim' ? mission.domain === '2e' ? 'Make a prediction' : mission.domain === '2f' ? 'Connect the sections' : config.first : step === 'reject' ? 'Reject unsupported idea' : step === 'comparison' ? 'Connect the other detail' : mission.domain === '2f' ? 'Find the link' : config.second}</span><small>{step === 'claim' ? 1 : step === 'comparison' || step === 'reject' ? 3 : 2} / {mission.secondEvidence || kind === 'inference' ? 3 : 2}</small></div>
          <div className="reading-mission-options">{options.map((option, token) => <button key={option} type="button" {...bind(token, option, () => choose(option))} disabled={book} aria-pressed={selected === option} className={`sats-answer-btn campaign-reading-token ${selected === option ? 'sats-answer-btn--selected' : ''}`}><ChoiceArtwork fit="contain"/>{option}</button>)}</div>
        </div>}
    {overlay}</div>}
    bottom={<div className="revision-footer"><div ref={setPassageDock} className="campaign-passage-dock" /><PrimaryActionButton disabled={book || (!resolved && !selected)} onClick={submit}>{resolved ? index + 1 === run.length ? 'Finish' : 'Next mission' : step === 'claim' ? 'Find evidence' : kind === 'compare' ? step === 'evidence' ? 'Set first span' : 'Test crossing' : kind === 'author' ? 'Check evidence' : step === 'reject' ? 'Clear the trail' : 'Pin clue'}</PrimaryActionButton>
      {(step === 'evidence' || step === 'comparison' || step === 'reject') ? <SecondaryActionButton disabled={book} onClick={() => setStep(step === 'evidence' ? 'claim' : 'evidence')}>{step === 'evidence' ? 'Change idea' : 'Change clue'}</SecondaryActionButton> : null}
      <SecondaryActionButton disabled={book} onClick={props.onBack}>{returnLabel}</SecondaryActionButton></div>} />;
}
