import React from 'react';
import { PrimaryActionButton } from '../../layout/ScreenPrimitives';
import ArtworkFrame from '../../../variants/matharia-shell/src/ArtworkFrame';
import ShellOverlay from './ShellOverlay';
import { useDialogFocus } from './useDialogFocus';

const AnswerReviewDialog: React.FC<{ title: string; children: React.ReactNode; onClose: () => void }> = ({ title, children, onClose }) => {
  const dialog = useDialogFocus(true, onClose);
  return <ShellOverlay>
    <div className="shell-overlay-scrim">
      <div className="revision-review-sheet shell-overlay-panel" role="dialog" aria-modal="true"
        aria-label={title} tabIndex={-1} ref={dialog}>
        <ArtworkFrame name="frames/glacier_panel_v3" corner={.13} />
        <h2>{title}</h2>
        <div tabIndex={0} aria-label="Review text" className="revision-review-scroll whitespace-pre-line">{children}</div>
        <PrimaryActionButton onClick={onClose}>Back to question</PrimaryActionButton>
      </div>
    </div>
  </ShellOverlay>;
};
export default AnswerReviewDialog;
