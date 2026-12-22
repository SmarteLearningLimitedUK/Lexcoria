import type { RevisionGameProps } from '../../systems/content/english/assessment';
import VarietyMissionGame from './VarietyMissionGame';

export default function WordSenseGame(props: RevisionGameProps) {
  return <VarietyMissionGame {...props} mode="runes" />;
}
