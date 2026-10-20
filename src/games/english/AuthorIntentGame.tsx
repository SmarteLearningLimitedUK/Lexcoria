import React from 'react';
import ReadingCurriculumGame from './ReadingCurriculumGame';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
const AuthorIntentGame: React.FC<RevisionGameProps> = props => <ReadingCurriculumGame {...props} blueprint="author_intent_arena" title="Author’s Intent Arena" />;
export default AuthorIntentGame;
