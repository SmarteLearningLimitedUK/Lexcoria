import React from 'react';
import EnglishPaperPuzzleGame from './EnglishPaperPuzzleGame';
import { STATEMENT_TABLE_ROUNDS } from '../../systems/content/english/paperPuzzles';
import type { GameplaySessionEventHandlers, GameplaySessionState } from '../../app/gameplaySessionContract';

type FactOrFictionForgeGameProps = {
  levelId: number;
  avatarId: string;
  useSharedTopHud?: boolean;
  isPractice?: boolean;
  gameTitle?: string;
  onVictory: (stars: number, xpGained: number) => void;
  onGameOver: (xpGained: number) => void;
  onBack: () => void;
  sessionState?: GameplaySessionState;
  sessionEvents?: GameplaySessionEventHandlers;
};

const FactOrFictionForgeGame: React.FC<FactOrFictionForgeGameProps> = props => <EnglishPaperPuzzleGame
  title="Fact or Fiction Forge"
  rounds={STATEMENT_TABLE_ROUNDS}
  onVictory={props.onVictory}
  onGameOver={props.onGameOver}
  onBack={props.onBack}
  sessionState={props.sessionState}
  sessionEvents={props.sessionEvents}
/>;

export default FactOrFictionForgeGame;
