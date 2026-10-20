import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flag, Gem, Zap } from 'lucide-react';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import ReadingBookOverlay from '../../components/game-ui/ReadingBookOverlay';
import LegendActionHero from '../../components/game-ui/LegendActionHero';
import GroundedArtwork from '../../components/game-ui/GroundedArtwork';
import lectern from '../../assets/action/manuscript-lectern.webp';
import gate from '../../assets/action/voice-vault.webp';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import { recordRevisionAttempt } from '../../systems/content/english/revisionProgress';
import { shuffle } from '../../utils/questionShuffle';
import { CIRCUIT_MISSIONS, RUNE_MISSIONS, SUMMIT_MISSIONS, SURGERY_MISSIONS } from '../../systems/content/english/varietyMissions';
import type { CircuitMission, RuneMission, SummitMission, SurgeryMission, VarietyMode } from '../../systems/content/english/varietyMissions';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
import { RuneMatchBoard, SentenceWriteBoard, StoryCircuitBoard, SummitPackBoard } from './VarietyMissionBoards';
import { ClimbControl, CrankControl, MissionActionButton } from '../../components/game-ui/MissionGestures';
import type { MissionEvaluation } from './VarietyMissionBoards';

const modes = {
  surgery: { title: 'Sentence Surgery', action: 'Repair sentence', instruction: 'Write the repaired sentence using the clues.', success: 'Sentence stitched! The archive is being restored.' },
  circuit: { title: 'Cohesion Connector', action: 'Power circuit', instruction: 'Connect all three gaps to power the story circuit.', success: 'Circuit powered! Every link makes sense.' },
  runes: { title: 'Word Meaning Woods', action: 'Claim runes', instruction: 'Uncover word-and-meaning pairs. The story holds the clues.', success: 'Runes recovered! The woodland gate is opening.' },
  summit: { title: 'Summit Summariser', action: 'Climb', instruction: 'Pack exactly two essential story beats. Leave minor details.', success: 'A strong summary! Climb to the next camp.' },
};
const banks = { surgery: SURGERY_MISSIONS, circuit: CIRCUIT_MISSIONS, runes: RUNE_MISSIONS, summit: SUMMIT_MISSIONS };
type Mission = SurgeryMission | CircuitMission | RuneMission | SummitMission;

export default function VarietyMissionGame({ mode, onRevision, ...props }: RevisionGameProps & { mode: VarietyMode; onRevision: () => void }) {
  const run = useMemo(() => shuffle<Mission>(banks[mode]), [mode]);
  const [round, setRound] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [localLives, setLocalLives] = useState(3);
  const [result, setResult] = useState<boolean | null>(null);
  const [book, setBook] = useState(false);
  const [evaluation, setEvaluation] = useState<MissionEvaluation>({ ready: false, correct: false });
  const submitted = useRef(false);
  const finished = useRef(false);
  const mistakes = useRef(0);
  const advance = useRef<number | undefined>(undefined);
  const mission = run[round];
  const lives = props.sessionState?.lives ?? localLives;
  const resolved = result !== null;
  const config = modes[mode];
  const passage = 'passage' in mission ? mission : null;
  useEffect(() => () => window.clearTimeout(advance.current), []);
  useEffect(() => {
    if (lives > 0 || finished.current) return;
    finished.current = true;
    window.clearTimeout(advance.current);
    emitMiniGameSessionEvent(props.sessionEvents, 'game_failed', { score: correct * 120, reason: 'lives' });
    props.onGameOver(correct * 120);
  }, [lives, correct, props.onGameOver, props.sessionEvents]);
  const missRune = useCallback(() => {
    if (finished.current || submitted.current || lives <= 0) return;
    mistakes.current += 1;
    if (!props.sessionState) setLocalLives(previous => Math.max(0, previous - 1));
    recordRevisionAttempt(mission.domain, false);
    emitMiniGameSessionEvent(props.sessionEvents, 'incorrect_answer', { score: correct * 120, metadata: { questionId: mission.id, mechanic: mode, mismatch: true } });
  }, [lives, mission, correct, mode, props.sessionState, props.sessionEvents]);
  const submit = () => {
    if (!evaluation.ready || resolved || submitted.current || finished.current || book) return;
    submitted.current = true;
    const success = evaluation.correct;
    const nextCorrect = correct + Number(success);
    const nextLives = lives - Number(!success);
    setResult(success); setCorrect(nextCorrect);
    if (!success) { mistakes.current += 1; if (!props.sessionState) setLocalLives(Math.max(0, nextLives)); }
    recordRevisionAttempt(mission.domain, success);
    const payload = { score: nextCorrect * 120, metadata: { questionId: mission.id, mechanic: mode, correct: success } };
    emitMiniGameSessionEvent(props.sessionEvents, success ? 'correct_answer' : 'incorrect_answer', payload);
    emitMiniGameSessionEvent(props.sessionEvents, 'puzzle_complete', payload);
    if (nextLives <= 0) return;
    advance.current = window.setTimeout(() => {
      if (finished.current) return;
      if (round + 1 === run.length) {
        finished.current = true;
        const ratio = nextCorrect / run.length;
        const stars = ratio >= .8 && mistakes.current === 0 ? 3 : ratio >= .6 ? 2 : ratio >= .4 ? 1 : 0;
        emitMiniGameSessionEvent(props.sessionEvents, 'game_complete', { score: nextCorrect * 120, stars });
        props.onVictory(stars, nextCorrect * 120);
      } else {
        setRound(previous => previous + 1); setResult(null); setEvaluation({ ready: false, correct: false }); submitted.current = false;
      }
    }, 1200);
  };
  const explanation = 'explanation' in mission ? mission.explanation : 'Use each word’s meaning in the story to match its rune.';
  return <GameScreenLayout className="variety-game-layout" showEncounter={false}
    top={<GameQuestionCard title={config.title} subtitle={`Stage ${round + 1}/${run.length} · ${correct * 120} XP`}>
      <p className="variety-mission-copy" role={resolved ? 'status' : undefined}>{resolved ? result ? config.success : explanation : 'instruction' in mission ? mission.instruction : config.instruction}</p>
      {mode === 'circuit' ? <p className="variety-circuit-context">{(mission as CircuitMission).opening}</p> : null}
      {passage ? <ReadingBookOverlay title={passage.title} isOpen={book} onOpen={() => setBook(true)} onClose={() => setBook(false)}><p>{passage.passage}</p></ReadingBookOverlay> : null}
    </GameQuestionCard>}
    main={<div className={`variety-main variety-main--${mode}`} data-mission-id={mission.id} data-mechanic={mode} data-result={resolved ? result ? 'correct' : 'incorrect' : 'playing'}>
      <div className="variety-scene" aria-hidden="true" data-mode={mode} style={{ '--mission-progress': correct / run.length } as React.CSSProperties}>
        {mode === 'summit' ? <div className="variety-mountain"><Flag />{Array.from({ length: run.length + 1 }, (_, camp) => <i key={camp} className="variety-ledge" style={{ left: `${5 + camp / run.length * 60}%`, bottom: `calc(${camp / run.length * 65}% - 8px)` }} />)}<div className="variety-climber"><LegendActionHero reaction={result ? 'walk' : 'idle'} /></div></div> : <>
          <div className="variety-guide"><LegendActionHero reaction={result ? 'attack' : 'idle'} /></div>
          <div className="variety-objective">{mode === 'surgery' ? <GroundedArtwork source={lectern} className="variety-prop-art" /> : mode === 'circuit' ? <Zap /> : <GroundedArtwork source={gate} className="variety-prop-art" />}<span>{mode === 'surgery' ? 'ROYAL REPAIR LINE' : mode === 'circuit' ? 'STORY POWER GRID' : 'WOODLAND RUNE GATE'}</span>
            <div className="variety-relics">{run.map((item, index) => <i key={item.id} data-earned={index < correct}><Gem /></i>)}</div>
          </div>
        </>}
        <div className="variety-ground" />
      </div>
      {mode === 'surgery' ? <SentenceWriteBoard key={mission.id} mission={mission as SurgeryMission} resolved={resolved} onEvaluate={setEvaluation} />
        : mode === 'circuit' ? <StoryCircuitBoard key={mission.id} mission={mission as CircuitMission} resolved={resolved} onEvaluate={setEvaluation} />
          : mode === 'summit' ? <SummitPackBoard key={mission.id} mission={mission as SummitMission} resolved={resolved} onEvaluate={setEvaluation} />
            : <RuneMatchBoard key={mission.id} mission={mission as RuneMission} resolved={resolved} onEvaluate={setEvaluation} onMistake={missRune} />}
    </div>}
    bottom={<div className="variety-actions">{mode === 'circuit' ? <CrankControl key={mission.id} disabled={!evaluation.ready || resolved || book} onComplete={submit} />
      : mode === 'summit' ? <ClimbControl key={mission.id} disabled={!evaluation.ready || resolved || book} onComplete={submit} />
        : <MissionActionButton onClick={submit} disabled={!evaluation.ready || resolved || book}>{resolved ? 'Next stage…' : config.action}</MissionActionButton>}<MissionActionButton secondary onClick={onRevision} disabled={resolved || book}>Revision</MissionActionButton></div>} />;
}
