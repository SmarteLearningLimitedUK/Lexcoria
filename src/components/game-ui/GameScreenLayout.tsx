import React, { useContext, useRef } from 'react';
import { flushSync } from 'react-dom';
import { Sparkles } from 'lucide-react';
import GameEncounterScene from './GameEncounterScene';
import GameInteractionEffects from './GameInteractionEffects';
import { GameExperienceContext } from './GameExperienceContext';
import { useArenaPlacement } from './useArenaPlacement';
import { useGameOrientation } from '../../platform/useGameOrientation';
import SetPieceScenery from './SetPieceScenery';
import { VisionSceneContext, useScenePerformance } from '../../../variants/matharia-shell/src/ScenePerformance';
import { campaignFor } from '../../games/english/englishCampaign';
const shortLandscape = '(orientation: landscape) and (max-height: 520px)';
function listenForOrientation(refresh: () => void) {
  const query = window.matchMedia(shortLandscape);
  let previous = query.matches;
  // A viewport change may reach layout before the media query event.
  // Move the single passage control before that layout is painted.
  const onLayout = () => {
    if (query.matches === previous) return;
    previous = query.matches;
    flushSync(refresh);
  };
  const observer = new ResizeObserver(onLayout);
  observer.observe(document.documentElement);
  window.addEventListener('resize', onLayout);
  query.addEventListener('change', onLayout);
  return () => {
    observer.disconnect();
    window.removeEventListener('resize', onLayout);
    query.removeEventListener('change', onLayout);
  };
}
const columnMatches = () => window.matchMedia(shortLandscape).matches;
export function useLandscapePhone() {
  return React.useSyncExternalStore(listenForOrientation, columnMatches, () => false);
}

type GameScreenLayoutProps = {
  top?: React.ReactNode;
  main: React.ReactNode;
  bottom?: React.ReactNode;
  overlay?: React.ReactNode;
  className?: string;
  topClassName?: string;
  mainClassName?: string;
  bottomClassName?: string;
  onCast?: () => void;
  castReady?: boolean;
  sceneMode?: 'duel' | 'forge';
  castLabel?: string;
  quest?: { current: number; total: number; correct: number };
  sceneSelection?: string;
  /** The scene gets only the space left after the question and targets fit. */
  production?: React.ReactNode;
  showEncounter?: boolean;
};

const cn = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

const GameScreenLayout: React.FC<GameScreenLayoutProps> = ({
  top,
  main,
  bottom,
  overlay,
  className,
  topClassName,
  mainClassName,
  bottomClassName,
  onCast,
  castReady = false,
  sceneMode = 'duel',
  castLabel = 'Cast',
  quest,
  sceneSelection,
  production,
  showEncounter: requestedEncounter = true,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const experience = useContext(GameExperienceContext);
  const performance = useScenePerformance(stageRef, experience.blueprint);
  const campaign = campaignFor(experience.blueprint);
  const orientation = useGameOrientation(experience.blueprint);
  const showEncounter = !production && requestedEncounter && experience.kind !== 'paper';
  const columnScene = experience.blueprint === 'voice_switch_vault' && Boolean(production);
  const placed = !columnScene && Boolean(production);
  const arena = useArenaPlacement(mainRef, showEncounter || placed);

  return <VisionSceneContext.Provider value={performance}><div
    ref={stageRef}
    className={cn('game-screen-layout', className)}
    data-preserve-shell-zones="true"
    data-experience={experience.kind}
    data-game={experience.blueprint}
    data-campaign-chapter={campaign?.chapter}
    data-campaign-effect={campaign?.effect}
    data-campaign-cue={performance.cue}
    data-orientation-preference={orientation.preferred}
    data-arena-size={arena.height >= 240 ? 'full' : 'compact'}
  >
    {top ? (
      <div className={cn('game-screen-region game-screen-top game-shell-zone-hud', topClassName)}>
        {top}
        {columnScene ? <div className="campaign-column-scene">{production}</div> : null}
        {quest ? <div className="adventure-quest-progress" role="progressbar" aria-label="Quest progress" aria-valuemin={0} aria-valuemax={quest.total} aria-valuenow={quest.current} aria-valuetext={`${quest.current} of ${quest.total} challenges complete, ${quest.correct} correct`}>
          <span style={{ width: `${Math.min(100, quest.current / Math.max(1, quest.total) * 100)}%` }} />
          <i aria-hidden="true" />
        </div> : null}
      </div>
    ) : null}
    <div ref={mainRef} className={cn('game-screen-region game-screen-main game-shell-zone-playfield', mainClassName)} style={{ '--arena-top': `${arena.top}px`, '--arena-height': `${arena.height}px` } as React.CSSProperties}>
      {placed ? <SetPieceScenery arena={arena}>{production}</SetPieceScenery> : null}
      {showEncounter ? <GameEncounterScene stageRef={stageRef} mode={sceneMode} arena={arena} experience={experience} quest={quest} selection={sceneSelection} onRead={() => mainRef.current?.querySelector<HTMLButtonElement>('button[aria-label="Open passage"]')?.click()} /> : null}
      {main}
      <GameInteractionEffects />
      {onCast ? (
        <button
          type="button"
          onClick={onCast}
          disabled={!castReady}
          className="lexcoria-cast-button"
          aria-label={castLabel === 'Forge' ? 'Forge selected word' : 'Cast selected answer'}
        >
          <Sparkles aria-hidden="true" /> {castLabel}
        </button>
      ) : null}
    </div>
    {bottom ? (
      <div className={cn('game-screen-region game-screen-bottom game-shell-zone-actions', bottomClassName)}>
        {bottom}
      </div>
    ) : null}
    {overlay}
  </div></VisionSceneContext.Provider>;
};

export default GameScreenLayout;
