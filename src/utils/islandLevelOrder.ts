import type { LevelData } from '../types';

export function getEarlierIslandLevels(levels: LevelData[], level: LevelData): LevelData[] {
  const tier = level.miniGameLevel ?? 1;
  if (level.miniGameKey && tier > 1) {
    return levels.filter(candidate => candidate.miniGameKey === level.miniGameKey && (candidate.miniGameLevel ?? 1) < tier);
  }
  return levels.filter(candidate => candidate.id < level.id);
}

export function getNextIslandLevel(levels: LevelData[], level: LevelData): LevelData | undefined {
  if (level.miniGameKey) {
    const tier = level.miniGameLevel ?? 1;
    const nextTier = levels.find(candidate => candidate.miniGameKey === level.miniGameKey && candidate.miniGameLevel === tier + 1);
    if (nextTier) return nextTier;
  }
  const firstTier = level.miniGameKey
    ? levels.find(candidate => candidate.miniGameKey === level.miniGameKey && candidate.miniGameLevel === 1)
    : undefined;
  const anchor = firstTier?.id ?? level.id;
  return levels.find(candidate => candidate.id > anchor && (candidate.miniGameLevel ?? 1) === 1);
}
