import React, { useEffect, useRef, useState } from 'react';
import { NATIVE_APP_STATE_EVENT } from '../../platform/nativeApp';

const pendingTouchDrop = new WeakSet<Element>();

export function markTouchDrop(event: React.PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'touch') return;
  const game = event.currentTarget.closest('.game-screen-layout');
  if (game) pendingTouchDrop.add(game);
}

// Some touch browsers omit the native click on the tap immediately after
// a swipe. Only recover a fresh press and release on the same action.
export function usePostDropTap(): React.ButtonHTMLAttributes<HTMLButtonElement> {
  const tap = useRef<{ game: Element; pointer: number; x: number; y: number } | null>(null);
  const blockCompatibilityClick = useRef(false);
  return {
    onPointerDown: event => {
      if (!event.isPrimary) return;
      tap.current = null;
      blockCompatibilityClick.current = false;
      if (event.pointerType !== 'touch' || event.currentTarget.disabled) return;
      const game = event.currentTarget.closest('.game-screen-layout');
      // Keep the next tap available across slow frames and cancelled presses.
      if (game && pendingTouchDrop.has(game)) {
        tap.current = { game, pointer: event.pointerId, x: event.clientX, y: event.clientY };
      }
    },
    onPointerCancel: event => {
      if (tap.current?.pointer !== event.pointerId) return;
      tap.current = null;
      blockCompatibilityClick.current = true;
    },
    onPointerUp: event => {
      const start = tap.current;
      if (!start || start.pointer !== event.pointerId) return;
      tap.current = null;
      const button = event.currentTarget;
      blockCompatibilityClick.current = true;
      if (button.disabled || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) return;
      if (!button.contains(document.elementFromPoint(event.clientX, event.clientY))) return;
      if (!start.game.contains(button) || !pendingTouchDrop.delete(start.game)) return;
      button.click();
    },
    onClickCapture: event => {
      // Keep keyboard activations and the detail-zero activation above.
      if (event.detail > 0 && blockCompatibilityClick.current) {
        blockCompatibilityClick.current = false;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const game = event.currentTarget.closest('.game-screen-layout');
      if (game) pendingTouchDrop.delete(game);
    },
  };
}

export function useMissionDrag(root: React.RefObject<HTMLDivElement | null>, disabled: boolean, onDrop: (token: number, target: number) => void) {
  const gesture = useRef<{ token: number; pointer: number; x: number; y: number; moved: boolean } | null>(null);
  // A delayed compatibility click must never undo the choice made on release.
  // Reset on a fresh press, with keyboard activation independent of touch.
  const ignorePointerClick = useRef(false);
  const [ghost, setGhost] = useState<{ label: string; x: number; y: number } | null>(null);
  useEffect(() => {
    const cancel = () => {
      if (gesture.current) ignorePointerClick.current = true;
      gesture.current = null;
      setGhost(null);
    };
    window.addEventListener('resize', cancel);
    window.addEventListener(NATIVE_APP_STATE_EVENT, cancel);
    if (disabled) cancel();
    return () => {
      window.removeEventListener('resize', cancel);
      window.removeEventListener(NATIVE_APP_STATE_EVENT, cancel);
    };
  }, [disabled]);
  const bind = (token: number, label: string, pick: () => void): React.ButtonHTMLAttributes<HTMLButtonElement> => ({
    onPointerDown: event => {
      if (disabled || event.button !== 0 || !event.isPrimary) return;
      ignorePointerClick.current = false;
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
      if (!start || start.pointer !== event.pointerId) return;
      gesture.current = null;
      setGhost(null);
      if (disabled) return;
      // Very short swipes can finish before WebKit delivers a move event.
      // The release point still identifies a drag, even on a busy frame.
      if (!start.moved && Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 8) {
        if (event.pointerType === 'touch' || event.pointerType === 'pen') { ignorePointerClick.current = true; pick(); }
        return;
      }
      ignorePointerClick.current = true;
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-placement-target]');
      if (target && root.current?.contains(target)) {
        markTouchDrop(event);
        onDrop(token, Number(target.dataset.placementTarget));
      }
    },
    onPointerCancel: event => {
      if (gesture.current?.pointer !== event.pointerId) return;
      ignorePointerClick.current = true;
      gesture.current = null;
      setGhost(null);
    },
    onClick: event => { if (!disabled && (event.detail === 0 || !ignorePointerClick.current)) pick(); },
  });
  return { bind, overlay: ghost && !disabled ? <div className="mission-drag-ghost" aria-hidden="true" style={{ left: ghost.x, top: ghost.y }}>{ghost.label}</div> : null };
}
