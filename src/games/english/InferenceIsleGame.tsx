import React from 'react';
import ReadingCurriculumGame from './ReadingCurriculumGame';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
const InferenceIsleGame: React.FC<RevisionGameProps> = props => <ReadingCurriculumGame {...props} blueprint="inference_island" title="Inference Island" />;
export default InferenceIsleGame;
