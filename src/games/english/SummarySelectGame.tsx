import type { RevisionGameProps } from '../../systems/content/english/assessment';
import VarietyMissionGame from './VarietyMissionGame';

export default function SummarySelectGame(props: RevisionGameProps) {
  return <VarietyMissionGame {...props} mode="summit" />;
}
