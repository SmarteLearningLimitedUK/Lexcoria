import React, { useRef, useState } from 'react';

export function useMissionDrag(root: React.RefObject<HTMLDivElement | null>, disabled: boolean, onDrop: (token: number, target: number) => void) {
  const gesture = useRef<{ token: number; pointer: number; x: number; y: number; moved: boolean } | null>(null);
  const ignorePointerClickUntil = useRef(0);
  const [ghost, setGhost] = useState<{ label: string; x: number; y: number } | null>(null);
  const bind = (token: number, label: string, pick: () => void): React.ButtonHTMLAttributes<HTMLButtonElement> => ({
    onPointerDown: event => {
      if (disabled || event.button !== 0 || !event.isPrimary) return;
      if (event.pointerType === 'mouse') ignorePointerClickUntil.current = 0;
      gesture.current = { token, pointer: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: event => {
      const start = gesture.current;
      const board = root.current;
      if (!start || start.pointer !== event.pointerId || !board || disabled) return;
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) start.moved = true;
      if (start.moved) {
        const bounds = board.getBoundingClientRect();
        setGhost({ label, x: (event.clientX - bounds.left) * board.clientWidth / bounds.width, y: (event.clientY - bounds.top) * board.clientHeight / bounds.height });
      }
    },
    onPointerUp: event => {
      const start = gesture.current;
      gesture.current = null;
      setGhost(null);
      if (!start || start.pointer !== event.pointerId || disabled) return;
      if (!start.moved) {
        if (event.pointerType === 'touch' || event.pointerType === 'pen') { ignorePointerClickUntil.current = performance.now() + 500; pick(); }
        return;
      }
      ignorePointerClickUntil.current = performance.now() + 500;
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-placement-target]');
      if (target && root.current?.contains(target)) onDrop(token, Number(target.dataset.placementTarget));
    },
    onPointerCancel: () => { gesture.current = null; setGhost(null); },
    onClick: event => { if (!disabled && (event.detail === 0 || performance.now() > ignorePointerClickUntil.current)) pick(); },
  });
  return { bind, overlay: ghost && !disabled ? <div className="mission-drag-ghost" aria-hidden="true" style={{ left: ghost.x, top: ghost.y }}>{ghost.label}</div> : null };
}
