export type AnswerPoint = { id: string; description: string; alternatives: string[] };
export type WrittenMarkScheme = {
  model: string;
  accepted?: string[];
  points?: AnswerPoint[];
  strict?: boolean;
};
export type AssessmentQuestion = {
  id: string; domain: string; prompt: string; question: string; marks: number;
  passage?: { title: string; text: string };
} & (
  | { type: 'mcq'; choices: string[]; answerIndex: number; explanation?: string }
  | { type: 'evidence'; sentences: string[]; answerIndices: number[] }
  | { type: 'short'; marking: WrittenMarkScheme }
);
export const normalizeResponse = (value: string) => value.normalize('NFKC').toLowerCase()
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();

export function markWrittenAnswer(answer: string, scheme: WrittenMarkScheme, maximum: number) {
  const normalized = normalizeResponse(answer);
  const exact = (scheme.accepted ?? [scheme.model]).some(candidate => scheme.strict
    ? answer.trim().replace(/[‘’]/g, "'").replace(/[“”]/g, '"') === candidate.trim().replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    : normalizeResponse(candidate) === normalized);
  if (exact) return { marks: maximum, matched: scheme.points?.map(point => point.id) ?? [], needsReview: false };
  if (!normalized || !scheme.points) return { marks: 0, matched: [], needsReview: normalized.length > 0 };
  const clauses = answer.split(/[.!?;\n]+|\b(?:but|however|although)\b/).map(normalizeResponse)
    .filter(clause => !/\b(?:not|never|no|didn't|doesn't|wasn't|weren't|isn't|didnt|doesnt|wasnt|werent|isnt)\b/.test(clause));
  const matched = scheme.points.filter(point => point.alternatives.some(pattern => clauses.some(clause => new RegExp(pattern, 'i').test(clause)))).map(point => point.id);
  return { marks: Math.min(maximum, matched.length), matched, needsReview: matched.length < maximum };
}

export type RevisionGameProps = {
  levelId: number;
  avatarId: string;
  useSharedTopHud?: boolean;
  isPractice?: boolean;
  gameTitle?: string;
  onVictory: (stars: number, xpGained: number) => void;
  onGameOver: (xpGained: number) => void;
  onBack: () => void;
  sessionState?: import('../../../app/gameplaySessionContract').GameplaySessionState;
  sessionEvents?: import('../../../app/gameplaySessionContract').GameplaySessionEventHandlers;
};
