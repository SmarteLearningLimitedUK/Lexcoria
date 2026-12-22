import { Check } from 'lucide-react';
import Folio from '../../folio/Folio';

type Props = { onSend?:()=>void; delivered: number; total: number; ready: boolean; result: boolean | null };

export default function RoyalMailScene({ onSend, delivered, total, ready, result }: Props) {
  return <div className="royal-mail-scene" data-outcome={result === null ? 'waiting' : result ? 'sent' : 'returned'} data-ready={ready}>
    <Folio action={onSend && {label:"Post the letter",move:"pull",perform:onSend}} progress={delivered / total} load={Number(ready)} outcome={result} />
    <div className="royal-mail-deliveries" role="progressbar" aria-label="Letters delivered" aria-valuemin={0} aria-valuemax={total} aria-valuenow={delivered}>
      <Check /> {delivered}/{total} letters delivered
    </div>
  </div>;
}
