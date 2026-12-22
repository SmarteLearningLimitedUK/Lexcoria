import AdventurePuzzleGame from './AdventurePuzzleGame';
import { VOICE_ADVENTURES } from '../../systems/content/english/adventurePuzzles';
import type { RevisionGameProps } from '../../systems/content/english/assessment';

export default function VoiceSwitchVaultGame(props: RevisionGameProps) {
  return <AdventurePuzzleGame {...props} title="Voice Switch Vault" puzzles={VOICE_ADVENTURES} />;
}
