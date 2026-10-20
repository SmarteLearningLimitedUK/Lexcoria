import React, { useState } from 'react';
import ReadingCurriculumGame from './ReadingCurriculumGame';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
import VarietyMissionGame from './VarietyMissionGame';
const WordSenseGame: React.FC<RevisionGameProps> = props => {
  const [revision, setRevision] = useState(false);
  return revision ? <ReadingCurriculumGame {...props} blueprint="word_meaning_woods" title="Word Meaning Woods" onAdventure={() => setRevision(false)} />
    : <VarietyMissionGame {...props} mode="runes" onRevision={() => setRevision(true)} />;
};
export default WordSenseGame;
