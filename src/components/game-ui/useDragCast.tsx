import React, { useRef, useState } from 'react';
import { playGameSound } from '../../audio/gameAudio';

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
  const suppressClickRef = useRef(false);
  const [token, setToken] = useState<DragToken | null>(null);

  const isOverTarget = (clientX: number, clientY: number) => {
    const target = document.querySelector(targetSelector);
    if (!target) return false;
    const bounds = target.getBoundingClientRect();
    const insetX = Math.min(35, bounds.width * 0.18);
    const insetY = Math.min(35, bounds.height * 0.18);
    return clientX >= bounds.left + insetX && clientX <= bounds.right - insetX
      && clientY >= bounds.top + insetY && clientY <= bounds.bottom - insetY;
  };

  const bindChoice = (index: number, label: string): React.ButtonHTMLAttributes<HTMLButtonElement> & { 'data-ui-sound': string } => ({
    'data-ui-sound': 'handled',
    onPointerDown: (event) => {
      if (disabled || event.button !== 0) return;
      startRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, active: false };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event) => {
      const start = startRef.current;
      if (!start || start.pointerId !== event.pointerId || disabled) return;
      if (!start.active && Math.hypot(event.clientX - start.startX, event.clientY - start.startY) < 12) return;
      start.active = true;
      const stage = event.currentTarget.closest('[data-drag-stage]')?.getBoundingClientRect();
      if (!stage) return;
      setToken({
        index,
        label,
        x: event.clientX - stage.left,
        y: event.clientY - stage.top,
        overTarget: isOverTarget(event.clientX, event.clientY),
      });
    },
    onPointerUp: (event) => {
      const start = startRef.current;
      if (!start || start.pointerId !== event.pointerId) return;
      startRef.current = null;
      setToken(null);
      if (!start.active || disabled) return;
      suppressClickRef.current = true;
      window.setTimeout(() => { suppressClickRef.current = false; }, 0);
      if (selectOnDrag) onSelect(index);
      if (isOverTarget(event.clientX, event.clientY)) { playGameSound('place'); onCast(index); }
    },
    onPointerCancel: () => {
      startRef.current = null;
      setToken(null);
    },
    onClick: () => {
      if (suppressClickRef.current) {
        suppressClickRef.current = false;
        return;
      }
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
