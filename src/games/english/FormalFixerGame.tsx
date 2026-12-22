import React from 'react';
import AdventurePuzzleGame from './AdventurePuzzleGame';
import { ROYAL_LETTERS } from '../../systems/content/english/royalLetters';
import type { RevisionGameProps } from '../../systems/content/english/assessment';

const FormalFixerGame: React.FC<RevisionGameProps> = props => <AdventurePuzzleGame {...props} title="Formal Fixer" puzzles={ROYAL_LETTERS} presentation="royal-mail" />;
export default FormalFixerGame;
