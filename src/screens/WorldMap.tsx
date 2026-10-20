import React, { useMemo, useRef, useState } from 'react';
import { BookOpen, Castle, Check, Crown, Feather, LockKeyhole, Sparkles, Star, X } from 'lucide-react';
import { IslandData, PlayerData } from '../types';
import { ISLANDS, ISLAND_FOCUS } from '../constants';
import grammarIsland from '../assets/maps/english-gps-island.webp';
import readingIsland from '../assets/maps/english-reading-island.webp';
import wordcraftIsland from '../assets/maps/english-wordcraft-island.webp';
import trialsIsland from '../assets/maps/english-trials-island.webp';
import AssetIcon from '../components/AssetIcon';
import ParentGateOverlay from '../components/ParentGateOverlay';
import { useDialogFocus } from '../components/game-ui/useDialogFocus';
import { UNLOCK_ALL_LEVELS } from '../app/testingFlags';
import '../design/lexcoria-map.css';

interface WorldMapProps {
  player: PlayerData;
  onSelectIsland: (island: IslandData) => void;
  onOpenShop: () => void;
  onOpenAchievements: () => void;
  onOpenParentReport: () => void;
}

const ISLAND_ART = {
  1: { image: grammarIsland, icon: Castle, chapter: 'Grammar & punctuation' },
  2: { image: readingIsland, icon: BookOpen, chapter: 'Reading adventures' },
  3: { image: wordcraftIsland, icon: Feather, chapter: 'Spelling & wordcraft' },
  4: { image: trialsIsland, icon: Crown, chapter: 'The final trials' },
} as const;

const WorldMap: React.FC<WorldMapProps> = ({ player, onSelectIsland, onOpenShop, onOpenAchievements, onOpenParentReport }) => {
  const [selectedIslandId, setSelectedIslandId] = useState<number | null>(null);
  const [showParentGate, setShowParentGate] = useState(false);
  const islandTrigger = useRef<HTMLButtonElement | null>(null);
  const closeDetails = () => {
    setSelectedIslandId(null);
    const trigger = islandTrigger.current;
    requestAnimationFrame(() => { if (trigger?.isConnected) trigger.focus({ preventScroll: true }); });
  };
  const dialogRef = useDialogFocus(selectedIslandId !== null, closeDetails);
  const islandStates = useMemo(() => ISLANDS.map(island => {
    const nonPracticeLevels = island.levels.filter(level => level.isPractice !== true);
    const brainpowerLevels = nonPracticeLevels.length > 0 ? nonPracticeLevels : island.levels;
    const earnedBrainpower = brainpowerLevels.reduce((sum, level) => (
      sum + Math.max(0, Math.min(3, player.levelStars[`${island.id}-${level.id}`] || 0))
    ), 0);
    const totalPossibleBrainpower = brainpowerLevels.length * 3;
    return {
      island, earnedBrainpower, totalPossibleBrainpower,
      completion: totalPossibleBrainpower ? Math.round(earnedBrainpower / totalPossibleBrainpower * 100) : 0,
      isUnlocked: UNLOCK_ALL_LEVELS || player.unlockedIslands.includes(island.id),
      hasUnfinishedLevels: island.levels.some(level => !(player.completedLevels[island.id] || []).includes(level.id)),
    };
  }), [player]);
  const recommendedIslandId = islandStates.find(state => state.isUnlocked && state.hasUnfinishedLevels)?.island.id;
  const selected = islandStates.find(state => state.island.id === selectedIslandId);
  const useUnifiedHud = typeof document !== 'undefined' && Boolean(document.querySelector('[data-unified-minigame-hud="true"]'));

  return (
    <section className="lexcoria-atlas" aria-label="Lexcoria world map">
      <div className="lexcoria-atlas-content" inert={selected ? true : undefined}>
        <header className="lexcoria-atlas-heading">
          <p>SATs Legends <span aria-hidden="true">✦</span> English adventures</p>
          <h1>Lexcoria</h1>
          <span className="lexcoria-atlas-instruction">Choose an island. Begin your adventure.</span>
        </header>
        <div className="lexcoria-atlas-ocean">
          <svg className="lexcoria-atlas-route" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path className="lexcoria-atlas-route-portrait" d="M250 235 C500 100 900 220 750 310 C450 500 50 500 250 690 C450 890 800 830 750 735" />
            <path className="lexcoria-atlas-route-wide" d="M125 420 C230 420 230 620 375 620 S500 420 625 420 S750 620 875 620" />
          </svg>
          <div className="lexcoria-atlas-motes" aria-hidden="true">
            {Array.from({ length: 8 }, (_, index) => <i key={index} style={{ '--mote-index': index } as React.CSSProperties} />)}
          </div>
          <div className="lexcoria-atlas-islands">
            {islandStates.map(({ island, isUnlocked, completion, earnedBrainpower, totalPossibleBrainpower }, index) => {
              const art = ISLAND_ART[island.id as keyof typeof ISLAND_ART];
              const IslandIcon = art.icon;
              const isRecommended = island.id === recommendedIslandId;
              return (
                <button key={island.id} type="button" className="lexcoria-atlas-island lexcoria-island-label" data-button-skin="none"
                  data-map-island-id={island.id} data-island-locked={!isUnlocked} data-island-recommended={isRecommended}
                  aria-label={`Select ${island.name}`} aria-haspopup="dialog" aria-describedby={`island-status-${island.id}`}
                  onClick={event => { islandTrigger.current = event.currentTarget; event.currentTarget.focus({ preventScroll: true }); setSelectedIslandId(island.id); }} style={{ '--island-index': index } as React.CSSProperties}>
                  <span className="lexcoria-atlas-terrain" aria-hidden="true">
                    <span className="lexcoria-atlas-shore" />
                    <img className="lexcoria-atlas-sprite" src={art.image} alt="" draggable={false} />
                    <span className="lexcoria-atlas-crest"><IslandIcon /></span>
                  </span>
                  <span className="lexcoria-atlas-nameplate">
                    <strong>{island.name}</strong>
                    <span id={`island-status-${island.id}`}>
                      {!isUnlocked ? <><LockKeyhole /> Locked</> : completion === 100 ? <><Check /> Complete</> : isRecommended ? <><Sparkles /> Next adventure</> : 'Explore island'}
                      <span className="lexcoria-atlas-stars"><Star /> {earnedBrainpower}/{totalPossibleBrainpower}</span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {selected && (
        <div className="lexcoria-atlas-detail-backdrop" onClick={event => { if (event.target === event.currentTarget) closeDetails(); }}>
          <div ref={dialogRef} className="lexcoria-atlas-detail legend-dialog" role="dialog" aria-modal="true" aria-labelledby="lexcoria-island-title" tabIndex={-1}>
            <div className="lexcoria-atlas-detail-art" aria-hidden="true"><img src={ISLAND_ART[selected.island.id as keyof typeof ISLAND_ART].image} alt="" draggable={false} /></div>
            <button type="button" className="lexcoria-atlas-close ui-close-button" aria-label="Close island details" onClick={closeDetails}><X /></button>
            <div className="lexcoria-atlas-detail-copy">
              <p className="lexcoria-atlas-chapter">Island {selected.island.id} · {ISLAND_ART[selected.island.id as keyof typeof ISLAND_ART].chapter}</p>
              <h2 id="lexcoria-island-title">{selected.island.name}</h2>
              <p>{ISLAND_FOCUS[selected.island.id]?.skills}</p>
              <div className="lexcoria-atlas-progress-copy"><span><Star /> {selected.earnedBrainpower}/{selected.totalPossibleBrainpower} brainpower</span><strong>{selected.completion}%</strong></div>
              <div className="lexcoria-atlas-progress" role="progressbar" aria-label="Island completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={selected.completion}><span style={{ width: `${selected.completion}%` }} /></div>
              <button type="button" className="ui-button-primary lexcoria-atlas-explore" disabled={!selected.isUnlocked} onClick={() => { if (selected.isUnlocked) onSelectIsland(selected.island); }}>
                {selected.isUnlocked ? 'Explore Island' : 'Island Locked'}
              </button>
            </div>
          </div>
        </div>
      )}
      {!useUnifiedHud && <div className="lexcoria-atlas-fallback-dock legend-map-dock">
        <button type="button" className="legend-map-dock-button" onClick={onOpenShop} aria-label="Open player profile"><AssetIcon name="user" /><span>Profile</span></button>
        <button type="button" className="legend-map-dock-button" onClick={onOpenAchievements} aria-label="Open achievements"><AssetIcon name="trophy" /><span>Rewards</span></button>
        <button type="button" className="legend-map-dock-button" onClick={() => setShowParentGate(true)} aria-label="Open parent portal"><AssetIcon name="doc" /><span>Parent</span></button>
      </div>}
      <ParentGateOverlay isOpen={showParentGate} onClose={() => setShowParentGate(false)} onUnlock={() => { setShowParentGate(false); onOpenParentReport(); }} />
    </section>
  );
};

export default WorldMap;
