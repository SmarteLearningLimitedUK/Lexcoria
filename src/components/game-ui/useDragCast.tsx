import { markTouchDrop } from './useMissionDrag';
import React, { useEffect, useRef, useState } from 'react';
import { playGameSound } from '../../audio/gameAudio';
import { NATIVE_APP_STATE_EVENT } from '../../platform/nativeApp';

type DragToken = {
  index: number;
  label: string;
  x: number;
  y: number;
  overTarget: boolean;
};

type DragStart = {
  pointerId: number;
  startX: number;
  startY: number;
  active: boolean;
};

type UseDragCastOptions = {
  targetSelector: string;
  disabled: boolean;
  onSelect: (index: number) => void;
  onCast: (index: number) => void;
  selectOnDrag?: boolean;
};

export const useDragCast = ({ targetSelector, disabled, onSelect, onCast, selectOnDrag = true }: UseDragCastOptions) => {
  const startRef = useRef<DragStart | null>(null);
  const suppressClick = useRef(false);
  const [token, setToken] = useState<DragToken | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);
  const holdTile = useRef((event: TouchEvent) => {
    // Suppress native fling only after a tile actually starts moving. A fast
    // drop must not spend the player's next tap on stopping momentum.
    const start = startRef.current;
    const finger = event.touches[0];
    if (!start || !finger || !event.cancelable || event.touches.length !== 1) return;
    if (start.active || Math.hypot(finger.clientX - start.startX, finger.clientY - start.startY) >= 12) event.preventDefault();
  }).current;
  const releaseStage = () => stageRef.current?.removeEventListener('touchmove', holdTile);

  useEffect(() => {
    const cancel = () => {
      releaseStage();
      if (startRef.current) suppressClick.current = true;
      startRef.current = null;
      setToken(null);
    };
    window.addEventListener('resize', cancel);
    window.addEventListener(NATIVE_APP_STATE_EVENT, cancel);
    if (disabled) cancel();
    return () => {
      releaseStage();
      window.removeEventListener('resize', cancel);
      window.removeEventListener(NATIVE_APP_STATE_EVENT, cancel);
    };
  }, [disabled]);

  const isOverTarget = (clientX: number, clientY: number) => {
    const stage = stageRef.current;
    if (!stage) return false;
    const local = stage.querySelectorAll(targetSelector);
    const targets = local.length ? local : stage.closest('.game-screen-main')?.querySelectorAll(targetSelector);
    return Array.from<Element>(targets ?? []).some(target => {
      const bounds = target.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return false;
      const insetX = Math.min(35, bounds.width * 0.18);
      const insetY = Math.min(35, bounds.height * 0.18);
      return clientX >= bounds.left + insetX && clientX <= bounds.right - insetX
        && clientY >= bounds.top + insetY && clientY <= bounds.bottom - insetY;
    });
  };

  const bindChoice = (index: number, label: string): React.ButtonHTMLAttributes<HTMLButtonElement> & { 'data-ui-sound': string } => ({
    'data-ui-sound': 'handled',
    onPointerDown: (event) => {
      if (!event.isPrimary || disabled || event.button !== 0) return;
      releaseStage();
      suppressClick.current = false;
      stageRef.current = event.currentTarget.closest('[data-drag-stage]') as HTMLElement | null;
      if (event.pointerType === 'touch') stageRef.current?.addEventListener('touchmove', holdTile, { passive: false });
      startRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, active: false };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event) => {
      const start = startRef.current;
      if (!start || start.pointerId !== event.pointerId || disabled) return;
      if (!start.active && Math.hypot(event.clientX - start.startX, event.clientY - start.startY) < 12) return;
      start.active = true;
      const stage = stageRef.current;
      if (!stage) return;
      const bounds = stage.getBoundingClientRect();
      setToken({
        index,
        label,
        x: (event.clientX - bounds.left) * stage.clientWidth / bounds.width,
        y: (event.clientY - bounds.top) * stage.clientHeight / bounds.height,
        overTarget: isOverTarget(event.clientX, event.clientY),
      });
    },
    onPointerUp: (event) => {
      const start = startRef.current;
      if (!start || start.pointerId !== event.pointerId) return;
      releaseStage();
      startRef.current = null;
      setToken(null);
      if (disabled) return;
      // Fast drags can finish before the first move event is delivered.
      if (!start.active && Math.hypot(event.clientX - start.startX, event.clientY - start.startY) < 12) {
        if (event.pointerType === 'touch' || event.pointerType === 'pen') {
          suppressClick.current = true;
          if (event.currentTarget.contains(document.elementFromPoint(event.clientX, event.clientY))) {
            playGameSound('tap');
            onSelect(index);
          }
        }
        return;
      }
      suppressClick.current = true;
      if (selectOnDrag) onSelect(index);
      if (isOverTarget(event.clientX, event.clientY)) {
        markTouchDrop(event);
        playGameSound('place');
        onCast(index);
      }
    },
    onPointerCancel: (event) => {
      if (startRef.current?.pointerId !== event.pointerId) return;
      suppressClick.current = true;
      releaseStage();
      startRef.current = null;
      setToken(null);
    },
    onClick: (event) => {
      if (event.detail > 0 && suppressClick.current) return;
      if (!disabled) { playGameSound('tap'); onSelect(index); }
    },
  });

  const dragToken = token ? (
    <div
      className={`lexcoria-drag-rune ${token.overTarget ? 'lexcoria-drag-rune--target' : ''}`}
      style={{ left: token.x, top: token.y }}
      aria-hidden="true"
    >
      {token.label}
    </div>
  ) : null;

  return { bindChoice, dragToken };
};
