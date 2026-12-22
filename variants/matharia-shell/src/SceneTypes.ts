import type { CSSProperties } from 'react';
export type HeroArtFrame = { x: number; y: number; width: number; height: number };
export interface VisionCharacterProps {
  identity: string; alt?: string; className?: string; style?: CSSProperties;
  reaction?: 'idle' | 'hit' | 'taunt' | 'defeated'; reactionKey?: string | number;
  activity?: 'idle' | 'cook' | 'forge' | 'run' | 'cast' | 'load'; artPose?: string;
  decorative?: boolean; walking?: boolean; legacyIdentity?: string;
  soundMode?: 'all' | 'voice' | 'off';
}
