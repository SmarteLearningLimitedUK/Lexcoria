export type AnswerPoint = { id: string; description: string; alternatives: string[] };
export type WrittenMarkScheme = {
  model: string;
  accepted?: string[];
  points?: AnswerPoint[];
  strict?: boolean;
  copy?: boolean;
};
export type AssessmentQuestion = {
  id: string; domain: string; prompt: string; question: string; marks: number;
  passage?: { title: string; text: string };
} & (
  | { type: 'mcq'; choices: string[]; answerIndex: number; explanation?: string }
  | { type: 'evidence'; sentences: string[]; answerIndices: number[] }
  | { type: 'quote'; quote: string; passage: { title: string; text: string } }
);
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
