import React, { useState } from 'react';
import CurriculumQuestGame from './CurriculumQuestGame';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
import VarietyMissionGame from './VarietyMissionGame';

const CohesionConnectorGame: React.FC<RevisionGameProps> = props => {
  const [revision, setRevision] = useState(false);
  return revision ? <CurriculumQuestGame {...props} title="Cohesion Connector" blueprint="cohesion_connector" alternateMode={{ label: 'Adventure', onClick: () => setRevision(false) }} />
    : <VarietyMissionGame {...props} mode="circuit" onRevision={() => setRevision(true)} />;
};
export default CohesionConnectorGame;
