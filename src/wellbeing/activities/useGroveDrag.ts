import { useRef, useState, type PointerEvent, type ButtonHTMLAttributes } from 'react';
import { useCancelGesture } from '../../components/game-ui/useCancelGesture';

type Point = { id: number; x: number; y: number };
type Drop = Point & { width: number; height: number };

// Use the actual surface and the original grab offset, including on a resized iPad.
// A captured drag ends with a synthetic click in Safari. Consume it only for drags.
export function useGroveDrag(drop: (p: Drop) => void) {
  const surface = useRef<HTMLDivElement>(null);
  const grab = useRef<{ id: number; finger: number; clientX: number; clientY: number; x: number; y: number } | null>(null);
  const [moving, move] = useState<Point | null>(null);
  const moved = useRef(false);
  const cancel = () => {
    if (!grab.current) return;
    moved.current = true;
    grab.current = null;
    move(null);
  };
  useCancelGesture(false, cancel);

  function point(e: PointerEvent<HTMLButtonElement>): Drop | null {
    const rect = surface.current?.getBoundingClientRect();
    const start = grab.current;
    if (!rect?.width || !rect.height || !start || e.pointerId !== start.finger) return null;
    const dx = e.clientX - start.clientX;
    const dy = e.clientY - start.clientY;
    if (!moved.current && Math.hypot(dx, dy) < 6) return null;
    moved.current = true;
    const clamp = (n: number, length: number) => Math.max(24 / length * 100, Math.min(100 - 24 / length * 100, n));
    return { id: start.id, x: clamp(start.x + dx / rect.width * 100, rect.width),
      y: clamp(start.y + dy / rect.height * 100, rect.height), width: rect.width, height: rect.height };
  }

  function piece(start: Point, tap: () => void): ButtonHTMLAttributes<HTMLButtonElement> {
    const pos = moving?.id === start.id ? moving : start;
    return {
      style: { left: pos.x + '%', top: pos.y + '%', zIndex: moving?.id === start.id ? 5 : 1 },
      onPointerDown(e) {
        if (!e.isPrimary || e.button !== 0 || grab.current) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        grab.current = { ...start, finger: e.pointerId, clientX: e.clientX, clientY: e.clientY };
        moved.current = false;
      },
      onPointerMove(e) {
        const p = point(e);
        if (p) move(p);
      },
      onPointerUp(e) {
        if (grab.current?.finger !== e.pointerId) return;
        const p = point(e);
        grab.current = null;
        move(null);
        if (p) drop(p);
      },
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
      onClick(e) {
        if (e.detail === 0 || !moved.current) tap();
      },
    };
  }
  return { surface, moving, piece };
}
