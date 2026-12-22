import React, { useEffect, useRef } from 'react';
import ShellOverlay from './ShellOverlay';
import { AnimatePresence, motion } from 'motion/react';
import { Compass, X } from 'lucide-react';
import { MiniGamePracticeBriefing } from '../../app/gameplaySessionContract';
import { playGameSound } from '../../audio/gameAudio';
import { useDialogFocus } from './useDialogFocus';
import OrientationAdvice from './OrientationAdvice';
import ArtworkFrame from '../../../variants/matharia-shell/src/ArtworkFrame';
import { AdventureBackdrop, AdventureHero } from '../../../variants/matharia-shell/src/ResultArtwork';

type PracticeIntroPopupProps = {
  open: boolean;
  avatarId?: string;
  gameKey?: string;
  title: string;
  body: React.ReactNode;
  briefing?: MiniGamePracticeBriefing | null;
  actionLabel?: string;
  onAction: () => void;
  kind?: 'practice' | 'help' | 'mock';
};
const PracticeIntroPopup: React.FC<PracticeIntroPopupProps> = ({ open, title, body, briefing, actionLabel = 'Start practice', onAction, kind = 'practice', avatarId, gameKey }) => {
  const visible = open;
  const actionTriggered = useRef(false);
  useEffect(() => { if (open) actionTriggered.current = false; }, [open]);
  const commitAction = () => {
    if (actionTriggered.current) return;
    actionTriggered.current = true;
    playGameSound('tap');
    onAction();
  };
  const dialogRef = useDialogFocus(visible, commitAction);
  return <ShellOverlay fullScreen><AnimatePresence>
    {visible && <motion.div key="practice-intro-popup" className="matharia-briefing-layer" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}>
      <AdventureBackdrop gameKey={gameKey}/>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={`${title} ${kind === 'help' ? 'how to play' : kind === 'mock' ? 'mock briefing' : 'practice briefing'}`} tabIndex={-1} className="adventure-briefing-stage">
        <div className="adventure-briefing-hero"><AdventureHero avatarId={avatarId}/></div>
        <section className="adventure-briefing-card">
          <ArtworkFrame name="frames/glacier_panel_v3" corner={.12}/>
          <button type="button" className="adventure-close" aria-label={kind === 'help' ? 'Close help' : 'Close practice briefing'} onClick={commitAction} data-ui-sound="handled">
            <ArtworkFrame name="buttons/scale_key_v4" corner={.1} fit="height"/><X size={21}/>
          </button>
          <div className="adventure-briefing-reading" style={{touchAction:'pan-y'}}>
            <div className="adventure-eyebrow"><Compass size={18}/>{kind === 'help' ? 'How to play' : kind === 'mock' ? 'Final adventure' : 'Your warm-up mission'}</div>
            <h2>{title}</h2>
            <div className="legend-briefing-copy">{briefing?.summary || body}</div>
            {briefing?.bullets.length ? <ol className="legend-briefing-steps">
              {briefing.bullets.map((bullet,index)=><li key={`${title}-${index}`}><span className="legend-step-number">{index+1}</span><span>{bullet}</span></li>)}
            </ol> : null}
            {kind === 'help' && <OrientationAdvice/>}
          </div>
          <footer className="adventure-briefing-actions">
            <button type="button" className="adventure-button adventure-button--primary" data-dialog-primary data-ui-sound="handled" onClick={commitAction}>
              <ArtworkFrame name="buttons/paper_gold_v3" corner={.1} fit="height"/>{actionLabel}
            </button>
            {kind === 'practice' && <p>Try things out. Mistakes are part of learning.</p>}
          </footer>
        </section>
      </div>
    </motion.div>}
  </AnimatePresence></ShellOverlay>;
};
export default PracticeIntroPopup;
