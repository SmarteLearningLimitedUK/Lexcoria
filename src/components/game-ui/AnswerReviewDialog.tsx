import React, { useEffect, useRef } from 'react';
import { PrimaryActionButton } from '../../layout/ScreenPrimitives';

const AnswerReviewDialog: React.FC<{ title: string; children: React.ReactNode; onClose: () => void }> = ({ title, children, onClose }) => {
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const button = dialog.current?.querySelector<HTMLButtonElement>('button');
    button?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
      if (event.key === 'Tab') {
        const controls = Array.from(dialog.current?.querySelectorAll<HTMLElement>('[tabindex="0"], button') ?? []) as HTMLElement[];
        const current = controls.indexOf(document.activeElement as HTMLElement);
        event.preventDefault();
        controls[(current + (event.shiftKey ? -1 : 1) + controls.length) % controls.length]?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); previous?.focus(); };
  }, []);
  return <div className="revision-review-modal" role="dialog" aria-modal="true" aria-label={title} ref={dialog}>
    <div className="revision-review-sheet"><h2>{title}</h2><div tabIndex={0} aria-label="Review text" className="revision-review-scroll whitespace-pre-line">{children}</div><PrimaryActionButton onClick={onClose}>Back to question</PrimaryActionButton></div>
  </div>;
};
export default AnswerReviewDialog;
