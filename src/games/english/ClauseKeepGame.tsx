import React from 'react';
import ClauseConstructionGame from './ClauseConstructionGame';
import type { RevisionGameProps } from '../../systems/content/english/assessment';

const ClauseKeepGame: React.FC<RevisionGameProps> = props => {
  return <ClauseConstructionGame {...props} />;
};
export default ClauseKeepGame;

