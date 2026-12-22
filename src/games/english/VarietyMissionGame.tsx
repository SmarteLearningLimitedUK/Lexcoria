import Folio from '../../folio/Folio';
import ChoiceArtwork from '../../../variants/matharia-shell/src/ChoiceArtwork';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { setGameplayTimeout, clearGameplayTimeout } from '../../platform/gameplayTimeout';
import { Crosshair, Flag, Gem, Pin, Zap } from 'lucide-react';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import ReadingBookOverlay from '../../components/game-ui/ReadingBookOverlay';
import LegendActionHero from '../../components/game-ui/LegendActionHero';
import GroundedArtwork from '../../components/game-ui/GroundedArtwork';
import SurgeryStitchTool from '../../components/game-ui/SurgeryStitchTool';
import gate from '../../assets/action/voice-vault.webp';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import { recordRevisionAttempt } from '../../systems/content/english/revisionProgress';
import { shuffle } from '../../utils/questionShuffle';
import { CIRCUIT_MISSIONS, RUNE_MISSIONS, SUMMIT_MISSIONS, SURGERY_MISSIONS, makeSurgeryRun } from '../../systems/content/english/varietyMissions';
import type { CircuitMission, RuneMission, SummitMission, SurgeryMission, VarietyMode } from '../../systems/content/english/varietyMissions';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
import { RuneMatchBoard, SentenceWriteBoard, StoryCircuitBoard, SummitPackBoard } from './VarietyMissionBoards';
import { ClimbControl, CrankControl, MissionActionButton, useCrank } from '../../components/game-ui/MissionGestures';
import type { MissionEvaluation } from './VarietyMissionBoards';
import CampaignSetPiece from '../../components/game-ui/CampaignSetPiece';
import { asset } from '../../../variants/matharia-shell/src/assets';

const modes = {
  surgery: { title: 'Sentence Surgery', action: 'Run press', instruction: 'Rebuild the sentence using the parts.', success: 'The press releases a restored dispatch.' },
  circuit: { title: 'Cohesion Connector', action: 'Power circuit', instruction: 'Link the three gaps.', success: 'Circuit powered!' },
  runes: { title: 'Word Meaning Woods', action: 'Claim runes', instruction: 'Uncover each word and match its meaning.', success: 'Runes recovered! The woodland gate is opening.' },
  summit: { title: 'Summit Summariser', action: 'Climb', instruction: 'Pack the two main events.', success: 'A strong summary! Climb to the next camp.' },
};
const banks = { surgery: SURGERY_MISSIONS, circuit: CIRCUIT_MISSIONS, runes: RUNE_MISSIONS, summit: SUMMIT_MISSIONS };
type Mission = SurgeryMission | CircuitMission | RuneMission | SummitMission;

export default function VarietyMissionGame({ mode, ...props }: RevisionGameProps & { mode: VarietyMode }) {
  const run = useMemo(() => mode === 'surgery' ? makeSurgeryRun() : shuffle<Mission>(banks[mode]), [mode]);
  const [round, setRound] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [localLives, setLocalLives] = useState(3);
  const [result, setResult] = useState<boolean | null>(null);
  const [book, setBook] = useState(false);
  const [evaluation, setEvaluation] = useState<MissionEvaluation>({ ready: false, correct: false });
  const [diagnosis, setDiagnosis] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const submitted = useRef(false);
  const finished = useRef(false);
  const mistakes = useRef(0);
  const advance = useRef<number | undefined>(undefined);
  const mission = run[round];
  const diagnosisOptions = useMemo(() => mode === 'surgery' ? shuffle((mission as SurgeryMission).diagnosis) : [], [mission, mode]);
  const lives = props.sessionState?.lives ?? localLives;
  const resolved = result !== null;
  const config = modes[mode];
  const passage = 'passage' in mission ? mission : null;
  useEffect(() => () => clearGameplayTimeout(advance.current), []);
  useEffect(() => {
    if (lives > 0 || finished.current) return;
    finished.current = true;
    clearGameplayTimeout(advance.current);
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
    if (resolved || submitted.current || finished.current || book) return;
    if (mode === 'surgery' && !writing) { if (diagnosis) setWriting(true); return; }
    if (!evaluation.ready) return;
    submitted.current = true;
    const success = evaluation.correct && (mode !== 'surgery' || diagnosis === (mission as SurgeryMission).diagnosis[0]);
    const nextCorrect = correct + Number(success);
    const nextLives = lives - Number(!success);
    setResult(success); setCorrect(nextCorrect);
    if (!success) { mistakes.current += 1; if (!props.sessionState) setLocalLives(Math.max(0, nextLives)); }
    recordRevisionAttempt(mission.domain, success);
    const payload = { score: nextCorrect * 120, metadata: { questionId: mission.id, mechanic: mode, correct: success } };
    emitMiniGameSessionEvent(props.sessionEvents, success ? 'correct_answer' : 'incorrect_answer', payload);
    emitMiniGameSessionEvent(props.sessionEvents, 'puzzle_complete', payload);
    if (nextLives <= 0) return;
    advance.current = setGameplayTimeout(() => {
      if (finished.current) return;
      if (round + 1 === run.length) {
        finished.current = true;
        const ratio = nextCorrect / run.length;
        const stars = ratio >= .8 && mistakes.current === 0 ? 3 : ratio >= .6 ? 2 : ratio >= .4 ? 1 : 0;
        emitMiniGameSessionEvent(props.sessionEvents, 'game_complete', { score: nextCorrect * 120, stars });
        props.onVictory(stars, nextCorrect * 120);
      } else {
        setRound(previous => previous + 1); setResult(null); setEvaluation({ ready: false, correct: false }); setDiagnosis(null); setWriting(false); submitted.current = false;
      }
    }, 1200);
  };
  const shaft = useCrank(mission.id, mode !== 'circuit' || !evaluation.ready || resolved || book || lives <= 0, submit);
  const explanation = mode === 'surgery' && diagnosis !== (mission as SurgeryMission).diagnosis[0]
    ? `Diagnosis: ${(mission as SurgeryMission).diagnosis[0]}`
    : 'explanation' in mission ? mission.explanation : 'Use each word’s meaning in the story to match its rune.';
  return <GameScreenLayout className="variety-game-layout" showEncounter={false}
    top={<div className="mission-question-reader" role="region" aria-label="Mission instructions and story context. Scroll if needed." tabIndex={0}><GameQuestionCard title={config.title} subtitle={`Stage ${round + 1}/${run.length} · ${correct * 120} pts`}>
      <p className="variety-mission-copy" role={resolved ? 'status' : undefined}>{resolved ? result ? config.success : explanation : 'instruction' in mission ? mission.instruction : config.instruction}</p>
      {mode === 'circuit' ? <p className="variety-circuit-context">{(mission as CircuitMission).opening}</p> : null}
      {passage ? <ReadingBookOverlay title={passage.title} isOpen={book} onOpen={() => setBook(true)} onClose={() => setBook(false)}><p className="whitespace-pre-line">{passage.passage}</p></ReadingBookOverlay> : null}
    </GameQuestionCard></div>}
    main={<div className={`variety-main variety-main--${mode}`} data-mission-id={mission.id} data-mechanic={mode} data-result={resolved ? result ? 'correct' : 'incorrect' : 'playing'}>
      <div className="variety-scene" data-mode={mode} style={{ '--mission-progress': correct / run.length } as React.CSSProperties}>
        <Folio action={!resolved && !book && (mode==='surgery' && !writing
            ? Boolean(diagnosis) && {move:'pull',label:'Pull the pen to begin the repair',perform:submit}
            : (mode==='surgery' || mode==='runes') && evaluation.ready && {
                move:mode==='runes'?'lift':'pull',label:mode==='runes'?'Release the woodland runes':'Lower the pen',perform:submit})}
          progress={correct / run.length} load={evaluation.fill ?? (diagnosis ? .25 : 0)}
          sequence={round} choice={mode === 'circuit' ? shaft.turn / 360 : -1} paused={book} outcome={result} />
        {!shaft.actions.disabled && <button type="button" className="folio-drive folio-drive-pump"
          data-button-skin="none" aria-label={`Wind the pump wheel. ${shaft.percent}%`}
          style={{'--charge': shaft.turn + 'deg'} as React.CSSProperties} {...shaft.actions} />}
      </div>
      {mode === 'surgery' ? writing ? <SentenceWriteBoard key={mission.id} mission={mission as SurgeryMission} resolved={resolved} onEvaluate={setEvaluation} /> : <div className="mission-diagnosis-board" data-workbench role="group" aria-label="Diagnose the sentence"><p><Crosshair aria-hidden="true" />Which repair does this sentence need?</p>{diagnosisOptions.map(option => <button type="button" key={option} aria-pressed={diagnosis === option} className={`sats-answer-btn ${diagnosis === option ? 'sats-answer-btn--selected' : ''}`} onClick={() => setDiagnosis(option)}><ChoiceArtwork/>{option}</button>)}</div>
        : mode === 'circuit' ? <StoryCircuitBoard key={mission.id} mission={mission as CircuitMission} resolved={resolved} onEvaluate={setEvaluation} />
          : mode === 'summit' ? <SummitPackBoard key={mission.id} mission={mission as SummitMission} resolved={resolved} onEvaluate={setEvaluation} />
            : <RuneMatchBoard key={mission.id} mission={mission as RuneMission} resolved={resolved} onEvaluate={setEvaluation} onMistake={missRune} />}
    </div>}
    bottom={<div className="variety-actions">{mode === 'circuit' ? <CrankControl result={result} shaft={shaft} />
      : mode === 'summit' ? <ClimbControl key={mission.id} disabled={!evaluation.ready || resolved || book} onComplete={submit} />
        : <MissionActionButton onClick={submit} disabled={(mode === 'surgery' && !writing ? !diagnosis : !evaluation.ready) || resolved || book}>{resolved ? 'Next stage…' : mode === 'surgery' && !writing ? 'Confirm diagnosis' : config.action}</MissionActionButton>}</div>}
  />;
}
