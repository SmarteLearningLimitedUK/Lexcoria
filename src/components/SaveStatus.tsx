import { useContext } from 'react';
import { CloudUpload } from 'lucide-react';
import { EnglishSaveStatusContext } from '../app/EnglishSaveContext';

export default function SaveStatus({ compact = false }: { compact?: boolean }) {
  const status = useContext(EnglishSaveStatusContext);
  if (status === 'Progress saved') return null;
  const label = /storage is full/i.test(status) ? 'Storage full · keep open'
    : /waiting to sync/.test(status) ? 'Save queued'
    : /Saving|Syncing/.test(status) ? 'Saving…'
    : /Saved on this device/.test(status) ? 'Saved on device · sync pending'
    : 'Save needs attention';
  return <span className={`legend-save-status${compact ? ' legend-save-status--compact' : ''}`} role="status" title={status} aria-label={status}>{compact && /waiting to sync|Saving|Syncing/i.test(status) ? <CloudUpload size={16} aria-hidden="true" /> : label}</span>;
}
