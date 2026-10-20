import React, { useState } from 'react';
import CurriculumQuestGame from './CurriculumQuestGame';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
import VarietyMissionGame from './VarietyMissionGame';

const SentenceSmithGame: React.FC<RevisionGameProps> = props => {
  const [revision, setRevision] = useState(false);
  return revision ? <CurriculumQuestGame {...props} title="Sentence Surgery" blueprint="sentence_surgery" alternateMode={{ label: 'Adventure', onClick: () => setRevision(false) }} />
    : <VarietyMissionGame {...props} mode="surgery" onRevision={() => setRevision(true)} />;
};
export default SentenceSmithGame;
