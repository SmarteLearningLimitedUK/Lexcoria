import React from 'react';
import { createPortal } from 'react-dom';
import { useDialogFocus } from './useDialogFocus';

const TILES = [',', '.', '?', '!', "'", ':', ';', '(', ')', '—', '-'];

export default function GlobalWorkpadDialog({ open, value, onChange, onClose }: {
  open: boolean; value: string; onChange: (value: string) => void; onClose: () => void;
}) {
  const dialogRef = useDialogFocus(open, onClose);
  if (!open) return null;
  return createPortal(<div className="global-workpad-scrim" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={dialogRef} tabIndex={-1} className="global-workpad-dialog legend-dialog" role="dialog" aria-modal="true" aria-label="On-screen English working board">
      <div className="global-workpad-heading"><h2>Working board</h2><button type="button" className="ui-button-primary" data-dialog-primary onClick={onClose}>Back to game</button></div>
      <p>Plan a sentence or jot down evidence. Your notes do not submit an answer.</p>
      <label className="legend-workpad-label" htmlFor="english-working-notes">Your notes</label>
      <textarea id="english-working-notes" value={value} maxLength={2000} onChange={event => onChange(event.target.value)} placeholder="Write your ideas here…" />
      <div className="sats-workpad-tiles">
        {TILES.map(tile => <button type="button" key={tile} aria-label={`Add ${tile}`} onClick={() => onChange((value + tile).slice(0, 2000))}>{tile}</button>)}
        <button type="button" onClick={() => onChange(value.slice(0, -1))}>Undo</button>
        <button type="button" onClick={() => onChange('')}>Clear</button>
      </div>
    </div>
  </div>, document.body);
}
