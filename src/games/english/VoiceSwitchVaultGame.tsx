import React, { useState } from 'react';
import CurriculumQuestGame from './CurriculumQuestGame';
import AdventurePuzzleGame from './AdventurePuzzleGame';
import { VOICE_ADVENTURES } from '../../systems/content/english/adventurePuzzles';
import type { RevisionGameProps } from '../../systems/content/english/assessment';

const VoiceSwitchVaultGame: React.FC<RevisionGameProps> = props => {
  const [skills, setSkills] = useState(false);
  return skills ? <CurriculumQuestGame {...props} title="Voice Switch Vault" blueprint="voice_switch_vault" alternateMode={{ label: 'Vault', onClick: () => setSkills(false) }} />
    : <AdventurePuzzleGame {...props} title="Voice Switch Vault" puzzles={VOICE_ADVENTURES} onSkills={() => setSkills(true)} />;
};
export default VoiceSwitchVaultGame;
