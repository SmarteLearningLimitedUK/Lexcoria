import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Compass, Feather, Search, Sparkles } from 'lucide-react';
import rhino from '../../assets/legends/rhino.webp';
import goblin from '../../assets/legends/goblin.webp';
import forgeAnvil from '../../assets/english/spell-forge-anvil.png';
import emberAnvil from '../../assets/action/royal-scenes/ember-anvil.webp';
import type { ArenaBounds } from './useArenaPlacement';
import type { GameExperience } from './GameExperienceContext';
import AdventureStageMachine from './AdventureStageMachine';
import LegendActionHero from './LegendActionHero';
import GroundedArtwork from './GroundedArtwork';
import CampaignSetPiece from './CampaignSetPiece';
import { campaignFor } from '../../games/english/englishCampaign';
import SceneEnemy from '../../../variants/matharia-shell/src/SceneEnemy';

type Reaction = 'idle' | 'aim' | 'success' | 'miss';

type GameEncounterSceneProps = {
  stageRef: React.RefObject<HTMLDivElement | null>;
  mode: 'duel' | 'forge';
  arena: ArenaBounds;
  experience: GameExperience;
  onRead: () => void;
  quest?: { total: number; correct: number };
  selection?: string;
};

const GameEncounterScene: React.FC<GameEncounterSceneProps> = ({ stageRef, mode, arena, experience, onRead, quest, selection }) => {
  const [reaction, setReaction] = useState<Reaction>('idle');
  const [hasBook, setHasBook] = useState(false);
  const [hits, setHits] = useState(0);
  const [pulse, setPulse] = useState(0);
  const campaign = campaignFor(experience.blueprint);
  const previousOutcome = useRef<Reaction>('idle');

  const sceneMode = experience.kind === 'workshop' ? 'forge' : mode;
  const foe = experience.kind === 'paper' ? 'goblin' : 'rhino';
  const maximumHealth = Math.max(1, quest?.total ?? 5);
  const remainingHealth = Math.max(0, maximumHealth - (quest?.correct ?? hits));
  const collected = maximumHealth - remainingHealth;
  const milestoneCount = Math.min(6, maximumHealth);
  const earnedMilestones = Math.max(collected > 0 ? 1 : 0, Math.floor(collected / maximumHealth * milestoneCount));
  const rewardLabel = hasBook ? 'Clue solved!' : experience.machine === 'press' ? 'Scroll restored!' : experience.machine === 'bridge' ? 'Path rebuilt!' : experience.machine === 'vault' ? 'Vault unlocked!' : experience.machine === 'chambers' ? 'Runes charged!' : sceneMode === 'forge' ? 'Word forged!' : 'Brilliant!';

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const update = () => {
      const answerArea = stage.querySelector('.game-screen-main');
      if (!answerArea) return;
      setHasBook(Boolean(answerArea.querySelector('button[aria-label="Open passage"]')));

      const explicitOutcome = answerArea.querySelector('[data-result]')?.getAttribute('data-result');
      const outcome: Reaction = explicitOutcome === 'success' || explicitOutcome === 'miss' ? explicitOutcome : answerArea.querySelector('.sats-answer-btn--incorrect')
        ? 'miss'
        : answerArea.querySelector('.sats-answer-btn--correct')
          ? 'success'
          : answerArea.querySelector('.sats-answer-btn--selected')
            ? 'aim'
            : 'idle';

      if (outcome === previousOutcome.current) return;
      previousOutcome.current = outcome;
      setReaction(outcome);
      if (outcome === 'success') setHits((value) => Math.min(maximumHealth, value + 1));
      if (outcome === 'success' || outcome === 'miss') setPulse((value) => value + 1);
    };

    const observer = new MutationObserver(update);
    observer.observe(stage, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'data-result'] });
    update();
    return () => observer.disconnect();
  }, [stageRef, sceneMode, maximumHealth]);

  return (
    <div className="lexcoria-encounter-scene" data-reaction={reaction} data-scene={hasBook ? 'book' : sceneMode} data-side-scene={Boolean(arena.left&&arena.left>4)||arena.width<350} data-foe={foe} data-visible={arena.height > 0} data-has-objective={Boolean(experience.goal) && Boolean(quest) && arena.height >= 190} data-cleared={remainingHealth === 0} data-game={experience.blueprint} style={{ top: arena.top, height: arena.height, left:arena.left??0,width:arena.width }}>
      <div className="lexcoria-encounter-actors">
      <div className="adventure-stage-floor" aria-hidden="true"><span /><i /><i /><i /></div>
      <div className="lexcoria-encounter-glow" aria-hidden="true" />
      <div className="lexcoria-encounter-motes" aria-hidden="true">
        {Array.from({ length: 7 }, (_, index) => <i key={index} />)}
      </div>
      <div className="lexcoria-encounter-character" aria-hidden="true"><LegendActionHero reaction={reaction === 'success' ? 'attack' : reaction === 'miss' ? 'hit' : 'idle'} /></div>
      {hasBook ? (
        <button type="button" className="lexcoria-scene-book" onClick={onRead} aria-label="Read the passage book" data-button-skin="none">
          <CampaignSetPiece effect={campaign?.effect ?? 'evidence'} progress={collected / maximumHealth}/>
          <span className="lexcoria-scene-book-label">Open your story</span>
        </button>
      ) : sceneMode === 'forge' ? (
        <div className="lexcoria-forge-prop" key={pulse} aria-hidden="true">
          {campaign ? <CampaignSetPiece effect={campaign.effect} selection={selection} progress={collected / maximumHealth}/> : experience.machine ? <AdventureStageMachine kind={experience.machine} selection={selection} progress={collected / maximumHealth} /> : <GroundedArtwork source={experience.blueprint === 'spellbound_forge' ? emberAnvil : forgeAnvil} />}
          <Sparkles className="lexcoria-forge-spark lexcoria-forge-spark--first" />
          <Sparkles className="lexcoria-forge-spark lexcoria-forge-spark--second" />
        </div>
      ) : (
        <>
          <div className="lexcoria-encounter-beam" aria-hidden="true" />
          <div className="lexcoria-encounter-foe" key={pulse} aria-hidden="true">
            {experience.machine ? <AdventureStageMachine kind={experience.machine} selection={selection} progress={collected / maximumHealth} /> : <SceneEnemy identity={foe==='goblin'?'goblin':'rhino'} hit={reaction==='success'}/>}
            <Sparkles className="lexcoria-encounter-spark lexcoria-encounter-spark--first" />
            <Sparkles className="lexcoria-encounter-spark lexcoria-encounter-spark--second" />
          </div>
          <div className="lexcoria-encounter-health" role="progressbar" aria-label={experience.machine ? 'Runes charged' : foe === 'goblin' ? 'Rune Keeper health' : 'Monster Mind health'} aria-valuenow={experience.machine ? maximumHealth - remainingHealth : remainingHealth} aria-valuemin={0} aria-valuemax={maximumHealth}>
            <span>{experience.machine === 'bridge' ? 'BRIDGE BUILT' : experience.machine === 'vault' ? 'LOCKS OPENED' : experience.machine ? 'RUNES CHARGED' : foe === 'goblin' ? 'RUNE KEEPER' : 'MONSTER MIND'}</span>
            <div>
              {Array.from({ length: 5 }, (_, index) => (
                <i key={index} className={index < Math.ceil((experience.machine ? maximumHealth - remainingHealth : remainingHealth) / maximumHealth * 5) ? 'is-lit' : ''} />
              ))}
            </div>
          </div>
        </>
      )}
      {(reaction === 'success' || reaction === 'miss') && pulse > 0 ? (
        <div key={pulse} className="lexcoria-encounter-impact" data-outcome={reaction} aria-hidden="true">
          <span />
          {Array.from({ length: 8 }, (_, index) => (
            <i key={index} style={{ '--ray': `${index * 45}deg` } as React.CSSProperties} />
          ))}
        </div>
      ) : null}
      {reaction === 'success' && pulse > 0 ? <div key={`reward-${pulse}`} className="adventure-scene-reward" aria-hidden="true"><Sparkles />{rewardLabel}</div> : null}
      </div>
      {experience.goal && quest && arena.height >= 190 ? <div className="lexcoria-scene-objective">
        <span>{experience.goal}</span>
        <div role="progressbar" aria-label="Quest rewards collected" aria-valuemin={0} aria-valuemax={maximumHealth} aria-valuenow={maximumHealth - remainingHealth}>
          {Array.from({ length: milestoneCount }, (_, index) => <i key={index} data-earned={index < earnedMilestones} aria-hidden="true">{hasBook ? <BookOpen /> : sceneMode === 'forge' ? <Feather /> : <Sparkles />}</i>)}
        </div>
      </div> : null}
    </div>
  );
};

export default GameEncounterScene;
