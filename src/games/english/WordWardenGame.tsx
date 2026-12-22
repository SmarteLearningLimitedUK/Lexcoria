import React, { useMemo } from 'react';
import AdventurePuzzleGame from './AdventurePuzzleGame';
import { makeWordDefenceRun } from '../../systems/content/english/wordDefence';
import type { RevisionGameProps } from '../../systems/content/english/assessment';

const WordWardenGame: React.FC<RevisionGameProps> = props => {
  const puzzles = useMemo(makeWordDefenceRun, []);
  return <AdventurePuzzleGame {...props} title="Word Class Wars" puzzles={puzzles} />;
};
export default WordWardenGame;

