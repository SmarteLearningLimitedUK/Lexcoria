import Folio from '../../folio/Folio';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ArrowRight, Zap } from 'lucide-react';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import LegendActionHero from '../../components/game-ui/LegendActionHero';
import GroundedArtwork from '../../components/game-ui/GroundedArtwork';
import { useMissionDrag } from '../../components/game-ui/useMissionDrag';
import { PrimaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
import { TENSE_TIMELINE_ROUNDS, type TimelinePoint } from '../../systems/content/english/tenseTimeline';
import { recordRevisionAttempt } from '../../systems/content/english/revisionProgress';
import { shuffle } from '../../utils/questionShuffle';
import chronometer from '../../assets/action/royal-scenes/chronometer.webp';
import guardian from '../../assets/legends/rhino.webp';
import './tense-trials.css';
import { asset } from '../../../variants/matharia-shell/src/assets';
import ArtworkFrame from '../../../variants/matharia-shell/src/ArtworkFrame';
import SceneEnemy from '../../../variants/matharia-shell/src/SceneEnemy';

const LANES: TimelinePoint[] = ['past', 'present', 'future'];
const ROUTES = ['M 50 3 C 50 56 16.67 37 16.67 100', 'M 50 3 V 100', 'M 50 3 C 50 56 83.33 37 83.33 100'];
const XP = 120;
type Phase = 'wiring' | 'shorted' | 'powered' | 'crossing';

export default function TenseTimelineGame({ avatarId, sessionState, sessionEvents, onVictory, onGameOver }: RevisionGameProps) {
  const [run] = useState(() => {
    const perfect = shuffle(TENSE_TIMELINE_ROUNDS.filter(item => item.domain === 'G4.1b'))[0];
    const opening = shuffle(TENSE_TIMELINE_ROUNDS.filter(item => item.domain !== 'G4.1b'));
    const circuits = LANES.flatMap(lane => opening.filter(item => item.point === lane).slice(0, lane === perfect.point ? 1 : 2));
    return [...shuffle(circuits), perfect].map(item => ({ ...item, tiles: shuffle(item.forms) }));
  });
  const [built, setBuilt] = useState(0);
  const [misses, setMisses] = useState(0);
  const [pickup, setPickup] = useState<number | null>(null);
  const [terminal, setTerminal] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>('wiring');
  const root = useRef<HTMLDivElement>(null);
  const locked = useRef(false);
  const finished = useRef(false);
  const lives = sessionState?.lives ?? Math.max(0, 3 - misses);
  const round = run[Math.min(built - Number(phase === 'powered' || phase === 'crossing'), run.length - 1)];
  const installed = useMemo(() => LANES.map(lane => run.slice(0, built).filter(item => item.point === lane).length), [run, built]);
  const canWire = phase === 'wiring' && lives > 0;
  const routeReady = pickup !== null && terminal !== null;
  const allPowered = built === run.length;
  const picked = pickup === null ? null : round.tiles[pickup];
  const connect = (tile: number, destination: number) => {
    if (!canWire || !LANES[destination]) return;
    setPickup(tile);
    setTerminal(destination);
  };
  const { bind, overlay } = useMissionDrag(root, !canWire, connect);

  useEffect(() => {
    if (lives > 0 || finished.current) return;
    finished.current = true;
    emitMiniGameSessionEvent(sessionEvents, 'game_failed', { score: built * XP, reason: 'lives' });
    onGameOver(built * XP);
  }, [lives, built, onGameOver, sessionEvents]);

  const runCurrent = () => {
    if (finished.current || lives <= 0) return;
    if (phase === 'crossing') {
      finished.current = true;
      const stars = misses === 0 ? 3 : misses === 1 ? 2 : 1;
      emitMiniGameSessionEvent(sessionEvents, 'game_complete', { score: built * XP, stars });
      onVictory(stars, built * XP);
      return;
    }
    if (phase === 'powered' && allPowered) { setPhase('crossing'); return; }
    if (phase !== 'wiring') {
      setPickup(null); setTerminal(null); setPhase('wiring'); locked.current = false;
      return;
    }
    if (!routeReady || locked.current) return;
    locked.current = true;
    const correct = picked === round.forms[0] && LANES[terminal!] === round.point;
    if (correct) setBuilt(previous => previous + 1);
    else setMisses(previous => previous + 1);
    setPhase(correct ? 'powered' : 'shorted');
    recordRevisionAttempt(round.domain, correct);
    const payload = { score: (built + Number(correct)) * XP, metadata: { questionId: round.id, questionIndex: built, correct } };
    emitMiniGameSessionEvent(sessionEvents, correct ? 'correct_answer' : 'incorrect_answer', payload);
    if (correct) emitMiniGameSessionEvent(sessionEvents, 'puzzle_complete', payload);
  };

  const sentence = round.sentence.split('___');
  const status = phase === 'shorted' ? `Shorted. Try “${round.forms[0]}” → ${round.point}.`
    : phase === 'crossing' ? 'You crossed the time gate.'
    : allPowered ? 'Gate open. The way is clear.'
    : phase === 'powered' ? 'Circuit locked. The clock turns.'
    : routeReady ? `${LANES[terminal!][0].toUpperCase()}${LANES[terminal!].slice(1)} selected. Turn or tap the clock.`
    : pickup !== null ? 'Now choose a time socket.' : 'Drag a verb to its time socket, or tap both.';
  const action = phase === 'shorted' ? 'Rewire' : phase === 'crossing' ? 'Finish' : phase === 'powered' ? allPowered ? 'Cross the gate' : 'Next circuit' : 'Send pulse';
  return <GameScreenLayout className="tense-raid-layout" showEncounter={false}
    main={<div className="tense-raid" ref={root} data-phase={phase} data-timeline-id={round.id} data-open={allPowered}
      style={{ '--hero-x': phase === 'crossing' ? '50%' : `${19 + built * 2.5}%`, '--guardian-x': `${77 + built * 2.4}%` } as CSSProperties}>
      <div className="tense-timepiece"><div className="tense-raid-mission"><GameQuestionCard title="Time gate" subtitle={`${built} / ${run.length} circuits locked`}>
        <p className="tense-raid-sentence">{sentence[0]}<strong>{picked ?? '____'}</strong>{sentence[1]}</p>
      </GameQuestionCard></div>
      <div className="tense-raid-field">
        <Folio hero={avatarId} action={phase === 'wiring' && routeReady && lives > 0 && {move:'clock', label:'Power the clock', perform:runCurrent}} choice={terminal ?? -1} load={routeReady ? 1 : picked ? .5 : 0}
          progress={built / run.length} outcome={phase === 'shorted' ? false : phase === 'wiring' ? null : true} />
        <div className="tense-raid-bolt" />
        <svg aria-hidden="true" className="tense-raid-wires" viewBox="0 0 100 100" preserveAspectRatio="none">
          {ROUTES.map((path, lane) => <path key={path} d={path} data-charged={installed[lane] > 0} data-routed={routeReady && terminal === lane} vectorEffect="non-scaling-stroke" />)}
          {terminal !== null && phase === 'powered' ? <path className="tense-raid-wire-pulse" d={ROUTES[terminal]} pathLength="100" vectorEffect="non-scaling-stroke" /> : null}
        </svg>
      </div></div>
      <div className="tense-raid-sockets" role="group" aria-label="Time sockets">
        {LANES.map((lane, destination) => <button key={lane} type="button" data-placement-target={destination} data-installed={installed[destination]}
          data-button-skin="none" aria-pressed={terminal === destination} aria-label={`${lane[0].toUpperCase() + lane.slice(1)} socket, ${installed[destination]} of 2 circuits`}
          disabled={!canWire || pickup === null} onClick={() => { if (pickup !== null) connect(pickup, destination); }}>
          <ArtworkFrame name={terminal === destination ? 'buttons/paper_gold_v3' : 'buttons/scale_key_v4'} corner={.105} fit="height"/>{lane}<span aria-hidden="true"><i data-lit={installed[destination] >= 1} /><i data-lit={installed[destination] === 2} /></span>
        </button>)}
      </div>
      <div className="tense-raid-runes" role="group" aria-label="Verb runes">
        {round.tiles.map((verb, tile) => <button key={verb} type="button" data-button-skin="none" aria-pressed={pickup === tile}
          disabled={!canWire} {...bind(tile, verb, () => setPickup(tile))}><ArtworkFrame name={pickup === tile ? 'buttons/paper_gold_v3' : 'buttons/scale_key_v4'} corner={.105} fit="height"/><Zap aria-hidden="true" />{verb}</button>)}
      </div>
      <p className="tense-raid-status" role="status">{status}</p>{overlay}
    </div>}
    bottom={<div className="revision-footer"><PrimaryActionButton className="tense-raid-action" disabled={lives <= 0 || (phase === 'wiring' && !routeReady)} onClick={runCurrent}>
      {action}<ArrowRight aria-hidden="true" />
    </PrimaryActionButton></div>} />;
}
