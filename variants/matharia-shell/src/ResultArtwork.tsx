import Folio from '../../../src/folio/Folio';
import ArtworkFrame from './ArtworkFrame';
import { ORIGINAL_HEROES, originalHeroId } from './originalHeroes';
import { useArtworkFrame } from '../../../src/components/game-ui/LegendActionHero';
import { getGameExperience } from '../../../src/components/game-ui/GameExperienceContext';

export function AdventureBackdrop({gameKey}: {gameKey?: string}) {
  const scene = getGameExperience(gameKey);
  return <picture className="adventure-backdrop" aria-hidden="true">
    <source media="(orientation: landscape)" srcSet={scene.backgroundLandscape ?? scene.background}/>
    <img src={scene.backgroundPortrait ?? scene.background} alt="" draggable={false}/>
  </picture>;
}
export function AdventureHero({avatarId}: {avatarId?: string}) {
  const source = ORIGINAL_HEROES[originalHeroId(avatarId)];
  const bounds = useArtworkFrame(source);
  return <div className="vision-character" aria-hidden="true">
    {bounds && <svg viewBox={`${bounds.left} ${bounds.top} ${bounds.width} ${bounds.height}`} preserveAspectRatio="xMidYMax meet" focusable="false">
      <image href={source} width={bounds.sourceWidth} height={bounds.sourceHeight}/>
    </svg>}
  </div>;
}
// Matharia's result composition, connected to Lexcoria's selected scene/hero.
export default function ResultArtwork({ gameKey, avatarId, xpGained, victory, practice }: {
  gameKey?: string; avatarId?: string; xpGained: number; victory: boolean; practice?: boolean;
}) {
  return <>
    <AdventureBackdrop gameKey={gameKey}/>
    <div className="adventure-result-hero" aria-hidden="true">
      <div className="vision-character"><Folio scene={victory ? 'victory' : 'greeting'} hero={avatarId} /></div>
      <div className="adventure-hero-caption"><ArtworkFrame name="frames/glacier_panel_v3" corner={.12}/>
        <strong>{practice ? 'Practice' : '+' + xpGained + ' XP'}</strong><span>{victory ? 'A brilliant step forward' : 'Ready for another adventure'}</span>
      </div>
    </div>
  </>;
}
