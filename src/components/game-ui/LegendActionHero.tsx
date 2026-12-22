import { useContext, useEffect, useState } from 'react';
import { CHARACTER_AVATARS } from '../../assets/characters';
import { ARTWORK_FRAMES } from '../../assets/characters/artworkFrames';
import { GameExperienceContext } from './GameExperienceContext';
import SceneActor from '../../../variants/matharia-shell/src/SceneActor';
import { VisionSceneContext } from '../../../variants/matharia-shell/src/ScenePerformance';
import { ORIGINAL_HEROES, originalHeroId } from '../../../variants/matharia-shell/src/originalHeroes';
import { campaignFor } from '../../games/english/englishCampaign';

type Bounds = { left: number; top: number; width: number; height: number; sourceWidth: number; sourceHeight: number };
const prepared = new Map<string, Promise<Bounds>>();
const bundledFrames = new Map(CHARACTER_AVATARS.map(avatar => [avatar.image, ARTWORK_FRAMES[avatar.id as keyof typeof ARTWORK_FRAMES]]));
function measure(source: string) {
  const bundled = bundledFrames.get(source);
  if (bundled) return Promise.resolve(bundled);
  const previous = prepared.get(source);
  if (previous) return previous;
  const pending = new Promise<Bounds>((resolve, reject) => {
    const asset = new Image();
    asset.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = asset.naturalWidth; canvas.height = asset.naturalHeight;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Character canvas unavailable');
        context.drawImage(asset, 0, 0);
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
        let left = canvas.width, right = 0, top = canvas.height, bottom = 0;
        for (let row = 0; row < canvas.height; row++) for (let column = 0; column < canvas.width; column++) {
          if (data[(row * canvas.width + column) * 4 + 3] > 12) {
            left = Math.min(left, column); right = Math.max(right, column);
            top = Math.min(top, row); bottom = Math.max(bottom, row);
          }
        }
        resolve({ left, top, width: Math.max(1, right - left + 1), height: Math.max(1, bottom - top + 1), sourceWidth: canvas.width, sourceHeight: canvas.height });
      } catch (error) { reject(error); }
    };
    asset.onerror = () => reject(new Error('Character artwork unavailable'));
    asset.src = source;
  });
  prepared.set(source, pending);
  return pending;
}

export function useArtworkFrame(source: string) {
  const [frame, setFrame] = useState<{ source: string; bounds: Bounds } | null>(null);
  useEffect(() => {
    let active = true;
    measure(source).then(bounds => { if (active) setFrame({ source, bounds }); }).catch(() => {});
    return () => { active = false; };
  }, [source]);
  return frame?.source === source ? frame.bounds : null;
}

export default function LegendActionHero({ avatarId: chosenAvatar, reaction = 'idle' }: { avatarId?: string; reaction?: 'idle' | 'walk' | 'attack' | 'hit' }) {
  const experience = useContext(GameExperienceContext);
  const performance = useContext(VisionSceneContext);
  const identity = originalHeroId(chosenAvatar ?? experience.avatarId);
  const source = ORIGINAL_HEROES[identity];
  const bounds = useArtworkFrame(source);
  const campaign = campaignFor(experience.blueprint);
  const cue = reaction === 'attack' ? 'reward' : reaction === 'hit' ? 'error' : performance.cue;
  return <div className="legend-action-hero" data-reaction={reaction} data-hero-ready={Boolean(bounds)} aria-hidden="true">
    <VisionSceneContext.Provider value={{...performance,cue}}>
      <SceneActor identity={identity} source={source} decorative style={{translate:'0 5%'}} activity={reaction === 'walk' ? 'run' : campaign?.activity ?? 'load'} walking={reaction === 'walk'}
        reaction={cue === 'error' ? 'hit' : cue === 'reward' ? 'taunt' : 'idle'} reactionKey={performance.sequence} idleMotion={experience.kind === 'reading' ? 'investigate' : 'study'}/>
    </VisionSceneContext.Provider>
  </div>;
}
