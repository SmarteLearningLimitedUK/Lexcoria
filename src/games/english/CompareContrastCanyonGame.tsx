import React from 'react';
import ReadingCurriculumGame from './ReadingCurriculumGame';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
const CompareContrastCanyonGame: React.FC<RevisionGameProps> = props => <ReadingCurriculumGame {...props} blueprint="compare_contrast_canyon" title="Compare & Contrast Canyon" />;
export default CompareContrastCanyonGame;
