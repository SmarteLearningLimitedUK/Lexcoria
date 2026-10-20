import { useContext, useEffect, useId, useState } from 'react';
import { CHARACTER_AVATARS } from '../../assets/characters';
import { GameExperienceContext } from './GameExperienceContext';

type Bounds = { left: number; top: number; width: number; height: number; sourceWidth: number; sourceHeight: number };
const prepared = new Map<string, Promise<Bounds>>();
function measure(source: string) {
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
  const avatarId = chosenAvatar ?? experience.avatarId;
  const avatar = CHARACTER_AVATARS.find(character => character.id === avatarId) ?? CHARACTER_AVATARS[0];
  const source = avatar.image;
  const bounds = useArtworkFrame(source);
  const identity = useId().replace(/:/g, '');
  const points = avatarId === 'vex' ? [[28, 0], [100, 0], [100, 48], [78, 55], [38, 49], [25, 29]]
    : avatarId === 'mochi' ? [[0, 0], [100, 0], [100, 40], [85, 48], [38, 49], [0, 37]]
      : [[12, 0], [100, 0], [95, 44], [75, 51], [45, 48], [12, 36]];
  const head = bounds ? points.map(([horizontal, vertical]) => `${bounds.left + horizontal / 100 * bounds.width},${bounds.top + vertical / 100 * bounds.height}`).join(' ') : '';
  return <div className="legend-action-hero" data-reaction={reaction} data-hero-ready={Boolean(bounds)} aria-hidden="true">
    {bounds ? <svg viewBox={`${bounds.left} ${bounds.top} ${bounds.width} ${bounds.height}`} preserveAspectRatio="xMidYMax meet" focusable="false">
      <defs><clipPath id={`${identity}-head`}><polygon points={head} /></clipPath><mask id={`${identity}-body`} maskUnits="userSpaceOnUse" x={0} y={0} width={bounds.sourceWidth} height={bounds.sourceHeight}><rect width={bounds.sourceWidth} height={bounds.sourceHeight} fill="white" /><polygon points={head} fill="black" /></mask></defs>
      <image href={source} width={bounds.sourceWidth} height={bounds.sourceHeight} mask={`url(#${identity}-body)`} />
      <g className="legend-action-hero-head"><image href={source} width={bounds.sourceWidth} height={bounds.sourceHeight} clipPath={`url(#${identity}-head)`} /></g>
    </svg> : <img src={source} alt="" draggable={false} />}
  </div>;
}
