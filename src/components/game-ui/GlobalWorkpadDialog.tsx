import React from 'react';
import { useDialogFocus } from './useDialogFocus';
import ShellOverlay from './ShellOverlay';

const TILES = [',', '.', '?', '!', "'", ':', ';', '(', ')', '—', '-'];

export default function GlobalWorkpadDialog({ open, value, onChange, onClose }: {
  open: boolean; value: string; onChange: (value: string) => void; onClose: () => void;
}) {
  const dialogRef = useDialogFocus(open, onClose);
  if (!open) return null;
  return <ShellOverlay><div className="global-workpad-scrim" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={dialogRef} tabIndex={-1} className="global-workpad-dialog legend-dialog" role="dialog" aria-modal="true" aria-label="On-screen English working board">
      <div className="global-workpad-heading"><h2>Working board</h2><button type="button" className="ui-button-primary" data-dialog-primary onClick={onClose}>Back to game</button></div>
      <p>Try punctuation using the tiles below.</p>
      <output id="english-working-notes" aria-label="Your notes" className="working-notes-preview" tabIndex={0}>{value || 'Tap a punctuation tile'}</output>
      <div className="sats-workpad-tiles">
        {TILES.map(tile => <button type="button" key={tile} aria-label={`Add ${tile}`} onClick={() => onChange((value + tile).slice(0, 2000))}>{tile}</button>)}
        <button type="button" onClick={() => onChange(value.slice(0, -1))}>Undo</button>
        <button type="button" onClick={() => onChange('')}>Clear</button>
      </div>
    </div>
  </div></ShellOverlay>;
}
