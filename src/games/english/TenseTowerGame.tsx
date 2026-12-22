import TenseTimelineGame from './TenseTimelineGame';
import type { RevisionGameProps } from '../../systems/content/english/assessment';

export default function TenseTowerGame(props: RevisionGameProps) {
  return <TenseTimelineGame {...props} />;
}
