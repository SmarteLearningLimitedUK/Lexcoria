import React from 'react';
import ReadingMissionGame from './ReadingMissionGame';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
const CompareContrastCanyonGame: React.FC<RevisionGameProps> = props => <ReadingMissionGame {...props} kind="compare" blueprint="compare_contrast_canyon" title="Compare & Contrast Canyon" />;
export default CompareContrastCanyonGame;
