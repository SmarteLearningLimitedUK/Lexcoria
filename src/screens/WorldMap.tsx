import crest from '../assets/production/lexcoria-crest.webp';
import ArtworkFrame from '../../variants/matharia-shell/src/ArtworkFrame';
import { lands } from '../folio/direction';
import Folio from '../folio/Folio';
import React, { useId, useMemo, useRef, useState } from 'react';
import { BookOpen, Castle, Check, Crown, Feather, LibraryBig, LockKeyhole, Sparkles, Star, X } from 'lucide-react';
import { IslandData, PlayerData } from '../types';
import { ISLANDS, ISLAND_FOCUS } from '../constants';
import grammarIsland from '../assets/maps/english-gps-island.webp';
import readingIsland from '../assets/maps/english-reading-island.webp';
import wordcraftIsland from '../assets/maps/english-wordcraft-island.webp';
import trialsIsland from '../assets/maps/english-trials-island.webp';
import islandAtlas from '../assets/maps/legend-island-atlas.webp';
import { useDialogFocus } from '../components/game-ui/useDialogFocus';
import { UNLOCK_ALL_LEVELS } from '../app/testingFlags';
import '../design/lexcoria-map.css';

interface WorldMapProps {
  player: PlayerData;
  onSelectIsland: (island: IslandData) => void;
}

const ISLAND_ART: Record<number, { image: string; icon: typeof BookOpen; chapter: string; atlasRegion?: [number, number, number, number] }> = {
  1: { image: grammarIsland, icon: Castle, chapter: 'Grammar & punctuation' },
  2: { image: readingIsland, icon: BookOpen, chapter: 'Reading adventures' },
  3: { image: wordcraftIsland, icon: Feather, chapter: 'Spelling & wordcraft' },
  4: { image: trialsIsland, icon: Crown, chapter: 'The final trials' },
  5: { image: islandAtlas, icon: LibraryBig, chapter: 'Editing & evidence', atlasRegion: [445, 1325, 442, 449] },
};

function IslandArtwork({ art, className }: { art: (typeof ISLAND_ART)[number]; className?: string }) {
  const clipId = useId();
  if (!art.atlasRegion) return <img className={className} src={art.image} alt="" draggable={false} />;
  const [x, y, width, height] = art.atlasRegion;
  return (
    <svg className={className} viewBox={art.atlasRegion.join(' ')} focusable="false" aria-hidden="true">
      <defs><clipPath id={clipId}><rect x={x} y={y} width={width} height={height} /></clipPath></defs>
      <image href={art.image} width="887" height="1774" clipPath={`url(#${clipId})`} />
    </svg>
  );
}

const WorldMap: React.FC<WorldMapProps> = ({ player, onSelectIsland }) => {
  const [selectedIslandId, setSelectedIslandId] = useState<number | null>(null);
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

  return (
    <section className="lexcoria-atlas" aria-label="Lexcoria world map">
      <div className="lexcoria-atlas-content">
        <header className="lexcoria-atlas-heading">
          <h1><img src={crest} className="folio-map-logo" alt="SATs Legends Lexcoria" width="1753" height="897" draggable={false} /></h1>
          <span className="lexcoria-atlas-instruction">Choose an island to explore</span>
        </header>
        <div className="lexcoria-atlas-ocean">
          <svg className="lexcoria-atlas-route" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path className="lexcoria-atlas-route-portrait" d="M250 160 C430 70 890 100 750 180 C580 320 80 330 250 495 S925 395 750 540 Q690 690 500 835" />
            <path className="lexcoria-atlas-route-wide" d="M100 420 C200 420 200 590 300 590 S400 420 500 420 S600 590 700 590 S800 420 900 420" />
          </svg>
          <div className="lexcoria-atlas-motes" aria-hidden="true">
            {Array.from({ length: 8 }, (_, index) => <i key={index} style={{ '--mote-index': index } as React.CSSProperties} />)}
          </div>
          <div className="lexcoria-atlas-islands">
            {islandStates.map(({ island, isUnlocked, completion, earnedBrainpower, totalPossibleBrainpower }, index) => {
              const art = ISLAND_ART[island.id];
              const IslandIcon = art.icon;
              const isRecommended = island.id === recommendedIslandId;
              return (
                <button key={island.id} type="button" className="lexcoria-atlas-island lexcoria-island-label" data-button-skin="none"
                  data-map-island-id={island.id} data-island-locked={!isUnlocked} data-island-recommended={isRecommended}
                  aria-label={`Select ${island.name}`} aria-haspopup="dialog" aria-describedby={`island-status-${island.id}`}
                  onClick={event => { islandTrigger.current = event.currentTarget; event.currentTarget.focus({ preventScroll: true }); setSelectedIslandId(island.id); }} style={{ '--island-index': index } as React.CSSProperties}>
                  <span className="lexcoria-atlas-terrain" aria-hidden="true">
                    <span className="lexcoria-atlas-shore" />
                    <IslandArtwork className="lexcoria-atlas-sprite" art={art} />
                    {completion > 0 ? <span className="lexcoria-atlas-restoration" style={{ opacity: .25 + completion / 100 * .65 }} /> : null}
                    <span className="lexcoria-atlas-crest"><IslandIcon /></span>
                  </span>
                  <span className="lexcoria-atlas-nameplate">
                    <strong>{island.name}</strong>
                    <span id={`island-status-${island.id}`}>
                      {!isUnlocked ? <><LockKeyhole /> Locked</> : completion === 100 ? <><Check /> Complete</> : isRecommended ? <><Sparkles /> Up next</> : 'Explore'}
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
            <div className="lexcoria-atlas-detail-art" aria-hidden="true">
              <Folio scene={lands[selected.island.id - 1]} progress={selected.completion / 100} />
            </div>
            <button type="button" className="lexcoria-atlas-close ui-close-button" aria-label="Close island details" onClick={closeDetails}><X /></button>
            <div className="lexcoria-atlas-detail-copy">
              <p className="lexcoria-atlas-chapter">Island {selected.island.id} · {ISLAND_ART[selected.island.id].chapter}</p>
              <h2 id="lexcoria-island-title">{selected.island.name}</h2>
              <p>{ISLAND_FOCUS[selected.island.id]?.skills}</p>
              <div className="lexcoria-atlas-progress-copy"><span><Star /> {selected.earnedBrainpower}/{selected.totalPossibleBrainpower} brainpower</span><strong>{selected.completion}%</strong></div>
              <div className="lexcoria-atlas-progress" role="progressbar" aria-label="Island completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={selected.completion}><span style={{ width: `${selected.completion}%` }} /></div>
              <button type="button" className="ui-button-primary lexcoria-atlas-explore" disabled={!selected.isUnlocked} onClick={() => { if (selected.isUnlocked) onSelectIsland(selected.island); }}>
                <ArtworkFrame name="buttons/paper_gold_v3" corner={.1} fit="height" />
                {selected.isUnlocked ? 'Explore Island' : 'Island Locked'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default WorldMap;
