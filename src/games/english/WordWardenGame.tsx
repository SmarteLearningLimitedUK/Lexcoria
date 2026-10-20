import React from 'react';
import AdventurePuzzleGame from './AdventurePuzzleGame';
import { WORD_DEFENCE_WAVES } from '../../systems/content/english/wordDefence';
import type { RevisionGameProps } from '../../systems/content/english/assessment';

const WordWardenGame: React.FC<RevisionGameProps> = props => {
  return <AdventurePuzzleGame {...props} title="Word Class Wars" puzzles={WORD_DEFENCE_WAVES} />;
};
export default WordWardenGame;

