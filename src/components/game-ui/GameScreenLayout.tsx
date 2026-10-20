import React, { useContext, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import GameEncounterScene from './GameEncounterScene';
import GameInteractionEffects from './GameInteractionEffects';
import { GameExperienceContext } from './GameExperienceContext';
import { useArenaPlacement } from './useArenaPlacement';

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
  showEncounter = true,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const experience = useContext(GameExperienceContext);
  const arena = useArenaPlacement(mainRef);

  return <div
    ref={stageRef}
    className={cn('game-screen-layout', className)}
    data-preserve-shell-zones="true"
    data-experience={experience.kind}
    data-game={experience.blueprint}
    data-arena-size={arena.height >= 240 ? 'full' : 'compact'}
  >
    {top ? (
      <div className={cn('game-screen-region game-screen-top game-shell-zone-hud', topClassName)}>
        {top}
        {quest ? <div className="adventure-quest-progress" role="progressbar" aria-label="Quest progress" aria-valuemin={0} aria-valuemax={quest.total} aria-valuenow={quest.current} aria-valuetext={`${quest.current} of ${quest.total} challenges complete, ${quest.correct} correct`}>
          <span style={{ width: `${Math.min(100, quest.current / Math.max(1, quest.total) * 100)}%` }} />
          <i aria-hidden="true" />
        </div> : null}
      </div>
    ) : null}
    <div ref={mainRef} className={cn('game-screen-region game-screen-main game-shell-zone-playfield', mainClassName)} style={{ '--arena-top': `${arena.top}px`, '--arena-height': `${arena.height}px` } as React.CSSProperties}>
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
  </div>;
};

export default GameScreenLayout;
