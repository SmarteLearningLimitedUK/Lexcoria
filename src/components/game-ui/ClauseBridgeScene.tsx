import bridge from '../../assets/action/clause-bridge.webp';
import goblin from '../../assets/legends/goblin.webp';
import LegendActionHero from './LegendActionHero';
import GroundedArtwork from './GroundedArtwork';

type Props = { built: number; total: number; outcome: boolean | null; avatarId: string };

export default function ClauseBridgeScene({ built, total, outcome, avatarId }: Props) {
  return <div className="clause-bridge-scene" data-outcome={outcome === null ? 'waiting' : outcome ? 'built' : 'hit'} aria-label={`Bridge construction: ${built} of ${total} spans restored`}>
    <div className="bridge-river-haze" aria-hidden="true" />
    <div className="bridge-structure" aria-hidden="true">
      <img className="bridge-scaffold" src={bridge} alt="" draggable={false} />
      <img className="bridge-foundation" src={bridge} alt="" draggable={false} style={{ clipPath: 'inset(0 85% 0 0)' }} />
      <img className="bridge-foundation" src={bridge} alt="" draggable={false} style={{ clipPath: 'inset(0 0 0 85%)' }} />
      {Array.from({ length: built }, (_, index) => <img key={index} className="bridge-built-piece" src={bridge} alt="" draggable={false}
        style={{ clipPath: `inset(0 ${85 - (index + 1) / total * 70}% 0 ${15 + index / total * 70}%)` }} />)}
      <div className="bridge-traveller" data-grounded-actor style={{ left: `${12 + built / total * 76}%`, top: `${40 + built / total * 8}%` }}><div className="bridge-hero"><LegendActionHero avatarId={avatarId} reaction={outcome === null ? 'idle' : outcome ? 'walk' : 'hit'} /></div></div>
      {built < total ? <GroundedArtwork className="bridge-saboteur" source={goblin} /> : <span className="bridge-gate-open">✦</span>}
    </div>
    {outcome !== null ? <div key={`${built}-${outcome}`} className={outcome ? 'bridge-build-burst' : 'bridge-ink-bolt'} aria-hidden="true">{outcome ? '✦' : '◆'}</div> : null}
    <div className="bridge-construction-status" role="progressbar" aria-label="Bridge spans built" aria-valuemin={0} aria-valuemax={total} aria-valuenow={built}>
      <span>{built}/{total} spans built</span><div><i style={{ width: `${built / total * 100}%` }} /></div>
    </div>
  </div>;
}
