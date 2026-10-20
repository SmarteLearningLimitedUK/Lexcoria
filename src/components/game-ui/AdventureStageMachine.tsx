import bridge from '../../assets/action/clause-bridge.webp';
import tower from '../../assets/action/quill-tower.webp';
import vault from '../../assets/action/voice-vault.webp';
import lectern from '../../assets/action/manuscript-lectern.webp';
import GroundedArtwork from './GroundedArtwork';

export type AdventureMachineKind = 'bridge' | 'vault' | 'press' | 'chambers';
type Props = { kind: AdventureMachineKind; selection?: string; progress?: number };
const artwork: Record<AdventureMachineKind, string> = { bridge, vault, press: lectern, chambers: tower };

export default function AdventureStageMachine({ kind, selection, progress = 0 }: Props) {
  return <div className={`adventure-stage-machine adventure-stage-machine--${kind} action-stage-art`} data-loaded={Boolean(selection)} aria-hidden="true">
    {kind === 'bridge' ? <img src={artwork[kind]} alt="" draggable={false} /> : <GroundedArtwork source={artwork[kind]} />}
    {kind === 'bridge' ? <div className="action-machine-build" style={{ clipPath: `inset(0 ${100 - Math.min(100, Math.max(0, progress * 100))}% 0 0)` }}><img src={bridge} alt="" draggable={false} /></div> : null}
    {selection ? <span className="adventure-machine-inscription">{selection}</span> : null}
  </div>;
}
