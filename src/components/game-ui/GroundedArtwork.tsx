import { useArtworkFrame } from './LegendActionHero';

export default function GroundedArtwork({ source, className = '' }: { source: string; className?: string }) {
  const bounds = useArtworkFrame(source);
  return <svg className={`grounded-artwork ${className}`} viewBox={bounds ? `${bounds.left} ${bounds.top} ${bounds.width} ${bounds.height}` : '0 0 1 1'} preserveAspectRatio="xMidYMax meet" data-art-ready={Boolean(bounds)} aria-hidden="true" focusable="false">
    {bounds ? <image href={source} width={bounds.sourceWidth} height={bounds.sourceHeight} /> : null}
  </svg>;
}
