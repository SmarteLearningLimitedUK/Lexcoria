import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import ShellOverlay from '../components/game-ui/ShellOverlay';
import { useDialogFocus } from '../components/game-ui/useDialogFocus';
import ArtworkFrame from '../../variants/matharia-shell/src/ArtworkFrame';
import { stillFor } from '../folio/direction';

interface WellbeingCompleteModalProps {
  isOpen: boolean;
  title: string;
  rewardLabel: string;
  onContinue: () => void;
  onPlayAnother: () => void;
  onBackToHub: () => void;
}

const WellbeingCompleteModal: React.FC<WellbeingCompleteModalProps> = ({
  isOpen,
  title,
  rewardLabel,
  onContinue,
  onPlayAnother,
  onBackToHub,
}) => {
  const dialogRef = useDialogFocus(isOpen, onBackToHub);
  return <ShellOverlay><AnimatePresence>
    {isOpen ? (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="shell-overlay-scrim"
      >
        <motion.div
          ref={dialogRef} role="dialog" aria-modal="true" aria-label="Calm activity complete" tabIndex={-1}
          initial={{ y: 18, scale: 0.96, opacity: 0 }}
          animate={{ y: 0, scale: 1, opacity: 1 }}
          exit={{ y: 18, scale: 0.98, opacity: 0 }}
          className="grove-award"
        >
          <button type="button" onClick={onBackToHub} className="ui-close-button grove-close" aria-label="Close">×</button>
          <div className="grove-medal">
            <img alt="" src={stillFor('haven-amber')}/>
            <h2>Well done!</h2>
          </div>
          <div className="grove-results">
            <p>{title} complete</p>
            <strong>{rewardLabel}</strong>
          </div>
          <div className="grove-actions">
            <button type="button" onClick={onContinue} className="matharia-artwork-control ui-button-primary"><ArtworkFrame name="buttons/paper_gold_v3" corner={.1} fit="height"/>Continue</button>
            <button type="button" onClick={onPlayAnother} className="matharia-artwork-control ui-button-secondary"><ArtworkFrame name="buttons/scale_key_v4" corner={.1} fit="height"/>Back to Calm Grove</button>
          </div>
        </motion.div>
      </motion.div>
    ) : null}
  </AnimatePresence></ShellOverlay>;
};

export default WellbeingCompleteModal;
