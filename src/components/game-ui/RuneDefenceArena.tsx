import type { CSSProperties } from 'react';
import rhino from '../../assets/legends/rhino.webp';
import goblin from '../../assets/legends/goblin.webp';
import LegendActionHero from './LegendActionHero';
import GroundedArtwork from './GroundedArtwork';

type Props = { wave: number; total: number; stopped: number; charge: number; result: boolean | null; avatarId: string; sentence: string };

export default function RuneDefenceArena({ wave, total, stopped, charge, result, avatarId, sentence }: Props) {
  return <div className="rune-defence-arena" data-wave={wave} data-charge={charge} data-outcome={result === null ? 'loading' : result ? 'firing' : 'breached'}>
    <div className="defence-ground-shadow" aria-hidden="true" />
    <div className="defence-hero" aria-hidden="true"><LegendActionHero avatarId={avatarId} reaction={result === null ? 'idle' : result ? 'attack' : 'hit'} /></div>
    <div key={wave} className="defence-enemy-wave" aria-hidden="true">
      <GroundedArtwork source={wave % 2 ? rhino : goblin} />
      <GroundedArtwork source={goblin} />
    </div>
    {result !== null ? <div key={`${wave}-${result}`} className="defence-salvo" aria-hidden="true">
      {[0, 1, 2].map(index => <i key={index} style={{ '--shot-index': index } as CSSProperties} />)}
      <span className="defence-impact">✦</span>
    </div> : null}
    <div className="defence-wave-status" role="status">Wave {wave}/{total} · {stopped} stopped <span>{charge}/3 towers loaded</span></div>
    <p className="defence-compact-source">{sentence}</p>
  </div>;
}
