import { Check, Feather, Mail } from 'lucide-react';
import royalOutbox from '../../assets/english/royal-outbox.webp';
import LegendActionHero from './LegendActionHero';

type Props = { delivered: number; total: number; ready: boolean; result: boolean | null };

export default function RoyalMailScene({ delivered, total, ready, result }: Props) {
  return <div className="royal-mail-scene" data-outcome={result === null ? 'waiting' : result ? 'sent' : 'returned'} data-ready={ready}>
    <div className="manuscript-guide" aria-hidden="true"><LegendActionHero /></div>
    <div className="royal-mail-parcel" aria-hidden="true"><Mail /><span><Feather /></span></div>
    <img className="royal-mail-outbox" src={royalOutbox} alt="" draggable={false} />
    <div className="royal-mail-deliveries" role="progressbar" aria-label="Letters delivered" aria-valuemin={0} aria-valuemax={total} aria-valuenow={delivered}>
      <Check /> {delivered}/{total} letters delivered
    </div>
  </div>;
}
