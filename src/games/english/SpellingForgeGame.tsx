import SpellingDictationGame from './SpellingDictationGame';
import type { RevisionGameProps } from '../../systems/content/english/assessment';

export default function SpellingForgeGame(props: RevisionGameProps) {
  return <SpellingDictationGame {...props} />;
}
