import Folio from '../../folio/Folio';

type Props = { onFire?:()=>void; wave: number; total: number; stopped: number; charge: number; result: boolean | null; avatarId: string; sentence: string };

export default function RuneDefenceArena({ onFire, wave, total, stopped, charge, result, avatarId, sentence }: Props) {
  return <div className="rune-defence-arena" data-wave={wave} data-charge={charge} data-outcome={result === null ? 'loading' : result ? 'firing' : 'breached'}>
    <Folio action={onFire && {label:"Fire the cannon",move:"fire",perform:onFire}} hero={avatarId} progress={stopped / total} load={charge / 3} outcome={result} />
    <div className="defence-wave-status" role="status">Wave {wave}/{total} · {stopped} stopped <span>{result===null ? charge+'/3 towers loaded' : result ? 'Wave cleared' : 'Shield breached'}</span></div>
    <p className="defence-compact-source">{sentence}</p>
  </div>;
}
