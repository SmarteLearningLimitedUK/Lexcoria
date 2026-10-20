import React, { useState } from 'react';
import SpellingDictationGame from './SpellingDictationGame';
import CurriculumQuestGame from './CurriculumQuestGame';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
const SpellingForgeGame: React.FC<RevisionGameProps> = props => {
  const [wordLab, setWordLab] = useState(false);
  return wordLab ? <CurriculumQuestGame {...props} blueprint="spellbound_forge" title="Spellbound Forge · Word Lab" alternateMode={{ label: 'Dictation', onClick: () => setWordLab(false) }} />
    : <SpellingDictationGame {...props} alternateMode={{ label: 'Word Lab', onClick: () => setWordLab(true) }} />;
};
export default SpellingForgeGame;
