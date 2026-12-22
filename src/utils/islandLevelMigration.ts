import type { LevelProgress, StarCount } from '../lib/progression/types';

const RELOCATED_LEVEL_IDS: Record<string, string> = {
  '1-4': '5-1',
  '2-6': '5-2',
  '3-6': '5-3',
  '2-7': '4-3',
  '2-8': '4-4',
  '2-9': '4-5',
  '3-7': '1-5',
  '3-8': '1-6',
};

export function resolveGameRoute(islandId: number, levelId: number) {
  const relocated = RELOCATED_LEVEL_IDS[`${islandId}-${levelId}`];
  if (!relocated) return { islandId, levelId };
  const [newIsland, newLevel] = relocated.split('-').map(Number);
  return { islandId: newIsland, levelId: newLevel };
}

export const remapPlayerLevelProgress = (
  completedLevels: Record<number, number[]>,
  levelStars: Record<string, number>,
) => {
  const remappedCompletedLevels: Record<number, number[]> = {};
  const remappedLevelStars: Record<string, number> = {};

  Object.entries(completedLevels).forEach(([islandId, levels]) => {
    levels.forEach((levelId) => {
      const mappedId = RELOCATED_LEVEL_IDS[`${islandId}-${levelId}`] ?? `${islandId}-${levelId}`;
      const [mappedIslandId, mappedLevelId] = mappedId.split('-').map(Number);
      const islandLevels = remappedCompletedLevels[mappedIslandId] ?? [];
      if (!islandLevels.includes(mappedLevelId)) islandLevels.push(mappedLevelId);
      remappedCompletedLevels[mappedIslandId] = islandLevels;
    });
  });

  Object.entries(levelStars).forEach(([levelId, stars]) => {
    const mappedId = RELOCATED_LEVEL_IDS[levelId] ?? levelId;
    remappedLevelStars[mappedId] = Math.max(remappedLevelStars[mappedId] ?? 0, stars);
  });

  return { completedLevels: remappedCompletedLevels, levelStars: remappedLevelStars };
};

export const remapStoredLevelProgress = (levels: Record<string, LevelProgress>) => {
  const relocated = Object.keys(RELOCATED_LEVEL_IDS).filter((levelId) => levels[levelId]);
  if (relocated.length === 0) return levels;

  const remappedLevels = { ...levels };
  relocated.forEach((oldId) => {
    const newId = RELOCATED_LEVEL_IDS[oldId];
    const previous = remappedLevels[oldId];
    const current = remappedLevels[newId];
    const times = [previous.bestTimeMs, current?.bestTimeMs].filter((time): time is number => time != null);

    remappedLevels[newId] = current ? {
      ...current,
      levelId: newId,
      unlocked: current.unlocked || previous.unlocked,
      completed: current.completed || previous.completed,
      bestStars: Math.max(current.bestStars, previous.bestStars) as StarCount,
      bestScore: Math.max(current.bestScore, previous.bestScore),
      bestAccuracy: Math.max(current.bestAccuracy, previous.bestAccuracy),
      bestTimeMs: times.length ? Math.min(...times) : null,
      timesPlayed: current.timesPlayed + previous.timesPlayed,
      firstClearXpAwarded: current.firstClearXpAwarded || previous.firstClearXpAwarded,
    } : { ...previous, levelId: newId };
    delete remappedLevels[oldId];
  });

  return remappedLevels;
};
