import React from 'react';
import ReadingMissionGame from './ReadingMissionGame';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
const AuthorIntentGame: React.FC<RevisionGameProps> = props => <ReadingMissionGame {...props} kind="author" blueprint="author_intent_arena" title="Author’s Intent Arena" />;
export default AuthorIntentGame;
