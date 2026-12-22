import { useEffect, useRef } from 'react';
import { NATIVE_APP_STATE_EVENT } from '../../platform/nativeApp';

const blocked = new Map<HTMLElement, { count: number; previous: boolean }>();

export const useDialogFocus = (open: boolean, onClose: () => void) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const siblings: HTMLElement[] = [];
    const inertObserver = new MutationObserver(() => {
      for (const sibling of siblings) if (blocked.has(sibling) && !sibling.inert) sibling.inert = true;
    });
    const getControls = (): HTMLElement[] => {
      const dialog = dialogRef.current;
      if (!dialog) return [];
      const controls: NodeListOf<HTMLElement> = dialog.querySelectorAll(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, a[href], [tabindex="0"]',
      );
      return Array.from<HTMLElement>(controls).filter((element) => element.getClientRects().length > 0 && !element.closest('[inert]'));
    };
    const frame = requestAnimationFrame(() => {
      let current: HTMLElement | null = dialogRef.current;
      while (current && current !== document.body) {
        const parent: HTMLElement | null = current.parentElement;
        for (const sibling of Array.from(parent?.children ?? [])) {
          if (sibling === current || !(sibling instanceof HTMLElement)) continue;
          const state = blocked.get(sibling) ?? { count: 0, previous: sibling.inert };
          state.count++;
          blocked.set(sibling, state);
          sibling.inert = true;
          siblings.push(sibling);
          inertObserver.observe(sibling, { attributes: true, attributeFilter: ['inert'] });
        }
        if (current.classList.contains('app-viewport')) break;
        current = parent;
      }
      const preferred = dialogRef.current?.querySelector<HTMLElement>('[data-dialog-primary]');
      (preferred ?? getControls()[0] ?? dialogRef.current)?.focus({ preventScroll: true });
    });
    const handleKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key !== 'Tab') return;
      const controls = getControls();
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!first) { event.preventDefault(); return; }
      const outside = !dialogRef.current?.contains(document.activeElement);
      if (event.shiftKey && (document.activeElement === first || outside)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || outside)) {
        event.preventDefault(); first.focus();
      }
    };
    document.addEventListener('keydown', handleKey);
    const restoreInertness = () => siblings.forEach(element => { element.inert = true; });
    window.addEventListener(NATIVE_APP_STATE_EVENT, restoreInertness);
    return () => {
      cancelAnimationFrame(frame);
      inertObserver.disconnect();
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener(NATIVE_APP_STATE_EVENT, restoreInertness);
      for (const sibling of siblings) {
        const state = blocked.get(sibling);
        if (!state || --state.count > 0) continue;
        sibling.inert = state.previous || sibling.dataset.nativePaused === 'true';
        blocked.delete(sibling);
      }
      if (previousFocus?.isConnected && !previousFocus.closest('[inert]')) previousFocus.focus({ preventScroll: true });
    };
  }, [open]);
  return dialogRef;
};
