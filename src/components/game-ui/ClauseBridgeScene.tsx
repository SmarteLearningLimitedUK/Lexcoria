import Folio from '../../folio/Folio';

type Props = { onBuild?:()=>void; built: number; total: number; outcome: boolean | null; avatarId: string; planned: boolean };

export default function ClauseBridgeScene({ onBuild, built, total, outcome, avatarId, planned }: Props) {
  return <div className="clause-bridge-scene" data-outcome={outcome === null ? 'waiting' : outcome ? 'built' : 'hit'} aria-label={`Bridge construction: ${built} of ${total} spans restored`}>
    <div className="bridge-river-haze" aria-hidden="true" />
    <Folio action={onBuild && {label:"Lower the bridge",move:"pull",perform:onBuild}} hero={avatarId} progress={built / total} load={Number(planned)} outcome={outcome} />
    {outcome !== null ? <div key={`${built}-${outcome}`} className={outcome ? 'bridge-build-burst' : 'bridge-ink-bolt'} aria-hidden="true">{outcome ? '✦' : '◆'}</div> : null}
    <div className="bridge-construction-status" role="progressbar" aria-label="Bridge spans built" aria-valuemin={0} aria-valuemax={total} aria-valuenow={built}>
      <span>{built}/{total} spans built</span><div><i style={{ width: `${built / total * 100}%` }} /></div>
    </div>
  </div>;
}
