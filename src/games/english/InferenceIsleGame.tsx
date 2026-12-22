import React from 'react';
import ReadingMissionGame from './ReadingMissionGame';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
const InferenceIsleGame: React.FC<RevisionGameProps> = props => <ReadingMissionGame {...props} kind="inference" blueprint="inference_island" title="Inference Island" />;
export default InferenceIsleGame;
