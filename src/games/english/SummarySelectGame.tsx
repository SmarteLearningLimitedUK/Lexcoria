import React, { useState } from 'react';
import ReadingCurriculumGame from './ReadingCurriculumGame';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
import VarietyMissionGame from './VarietyMissionGame';
const SummarySelectGame: React.FC<RevisionGameProps> = props => {
  const [revision, setRevision] = useState(false);
  return revision ? <ReadingCurriculumGame {...props} blueprint="summit_summariser" title="Summit Summariser" onAdventure={() => setRevision(false)} />
    : <VarietyMissionGame {...props} mode="summit" onRevision={() => setRevision(true)} />;
};
export default SummarySelectGame;
