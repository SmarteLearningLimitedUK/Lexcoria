import lapis from '../../folio/materials/lapis.webp';
import tide from '../../folio/materials/tide.webp';
import rose from '../../folio/stills/windrose.webp';
import seal from '../../folio/stills/heart.webp';
import ArtworkFrame from '../../../variants/matharia-shell/src/ArtworkFrame';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, RotateCw } from 'lucide-react';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { useCancelGesture } from './useCancelGesture';

export function MissionActionButton({ secondary = false, disabled, onClick, children }: { secondary?: boolean; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  const start = useRef<{ x: number; y: number; pointer: number } | null>(null);
  const ignorePointerClick = useRef(false);
  const Button = secondary ? SecondaryActionButton : PrimaryActionButton;
  useCancelGesture(disabled, () => { if (start.current) ignorePointerClick.current = true; start.current = null; });
  return <div className={`mission-native-action ${secondary ? 'mission-native-action--secondary' : ''}`}
    onPointerDownCapture={event => {
      if (event.isPrimary) ignorePointerClick.current = false;
      if (!disabled && event.isPrimary && (event.pointerType === 'touch' || event.pointerType === 'pen')) start.current = { x: event.clientX, y: event.clientY, pointer: event.pointerId };
    }}
    onPointerUpCapture={event => {
      const previous = start.current;
      if (!previous || previous.pointer !== event.pointerId) return;
      start.current = null;
      ignorePointerClick.current = true;
      if (disabled || Math.hypot(event.clientX - previous.x, event.clientY - previous.y) > 8) return;
      const button = event.currentTarget.querySelector('button');
      if (!button || document.elementFromPoint(event.clientX, event.clientY)?.closest('button') !== button) return;
      button.click();
    }}
    onPointerCancelCapture={event => {
      if (start.current?.pointer !== event.pointerId) return;
      ignorePointerClick.current = true;
      start.current = null;
    }}
    onClickCapture={event => { if (event.detail > 0 && ignorePointerClick.current) { event.preventDefault(); event.stopPropagation(); } }}>
    <Button disabled={disabled} onClick={onClick}>{children}</Button>
  </div>;
}

/** The brass wheel and the accessible dock wheel drive one shaft. A second
 * finger, a cancelled drag or the synthetic click after a stroke cannot turn
 * the pump twice. Progress is held in degrees until the mission changes. */
export function useCrank(missionId: string, disabled: boolean, onComplete: () => void) {
  const drag = useRef<{pointer: number; angle: number; x: number; y: number} | null>(null);
  const skipClick = useRef(false);
  const progress = useRef(0);
  const [turn, setTurn] = useState(0);
  React.useLayoutEffect(() => {
    drag.current = null;
    progress.current = 0;
    setTurn(0);
  }, [missionId]);
  useCancelGesture(disabled, () => {
    if (drag.current) skipClick.current = true;
    drag.current = null;
  });
  const readAngle = (event: React.PointerEvent<HTMLButtonElement>) => {
    const el = event.currentTarget;
    const bounds = (el.querySelector('.mission-crank-wheel') ?? el).getBoundingClientRect();
    return Math.atan2(event.clientY - bounds.top - bounds.height / 2, event.clientX - bounds.left - bounds.width / 2);
  };
  const add = (degrees: number) => {
    if (disabled || progress.current === 360 || degrees <= 0) return;
    const next = progress.current + degrees;
    progress.current = next >= 359 ? 360 : next;
    setTurn(progress.current);
    if (progress.current === 360) onComplete();
  };
  const actions: React.ButtonHTMLAttributes<HTMLButtonElement> = {
    disabled,
    onClick(event) {
      if (!drag.current && (!skipClick.current || event.detail === 0)) add(90);
      skipClick.current = false;
    },
    onPointerDown(event) {
      if (disabled || !event.isPrimary || event.button !== 0 || drag.current) return;
      skipClick.current = false;
      drag.current = {pointer: event.pointerId, angle: readAngle(event), x: event.clientX, y: event.clientY};
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove(event) {
      const last = drag.current;
      if (!last || last.pointer !== event.pointerId || disabled) return;
      if (!skipClick.current && Math.hypot(last.x - event.clientX, last.y - event.clientY) < 3) return;
      skipClick.current = true;
      const next = readAngle(event);
      const delta = (next - last.angle) * 180 / Math.PI;
      last.angle = next;
      const clockwise = (delta + 540) % 360 - 180;
      if (clockwise < 90) add(clockwise);
    },
    onPointerUp(event) {
      if (drag.current?.pointer === event.pointerId) drag.current = null;
    },
    onLostPointerCapture(event) {
      if (drag.current?.pointer !== event.pointerId) return;
      skipClick.current = true;
      drag.current = null;
    },
    onKeyDown(event) {
      if (['ArrowRight', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        add(45);
      }
    },
  };
  return {actions, turn, percent: Math.round(turn / 3.6)};
}

type CrankProps = { result: boolean | null; shaft: ReturnType<typeof useCrank> };
export function CrankControl({result, shaft: {actions, turn, percent}}: CrankProps) {
  const heading = result != null ? result ? 'Power restored!' : 'Check the links' : actions.disabled ? 'Fill 3 sockets' : `Turn or tap · ${percent}%`;
  return <button type="button" className="mission-crank" data-button-skin="none" {...actions}
    aria-label={result != null ? heading : actions.disabled ? 'Fill three sockets' : 'Turn the crank clockwise or tap a quarter turn. ' + percent + '%'}
    data-crank-progress={Math.round(turn)}>
    <ArtworkFrame name="buttons/scale_key_v4" corner={.105} fit="height"/>
    <span className="mission-crank-wheel" style={{ transform: `rotate(${turn}deg)` }}><RotateCw aria-hidden="true" /></span>
    <span>{heading}</span>
  </button>;
}

export const ClimbControl: React.FC<{ disabled: boolean; onComplete: () => void }> = ({ disabled, onComplete }: { disabled: boolean; onComplete: () => void }) => {
  const start = useRef<{ x: number; y: number } | null>(null);
  const done = useRef(false);
  const [lift, setLift] = useState(0);
  useCancelGesture(disabled, () => { start.current = null; if (!done.current) setLift(0); });
  const climb = () => { if (!disabled && !done.current) { done.current = true; setLift(1); onComplete(); } };
  const label = lift === 1 && disabled ? 'Trail checked' : disabled ? 'Pack two events' : 'Tap or swipe up to climb';
  return <button type="button" className="mission-climb-control" data-button-skin="none" disabled={disabled} aria-label={disabled ? label : `${label}. Keyboard: up arrow.`} data-climb-ready={!disabled}
    onClick={climb}
    onPointerDown={event => { if (!disabled && event.button === 0) { start.current = { x: event.clientX, y: event.clientY }; event.currentTarget.setPointerCapture(event.pointerId); } }}
    onPointerMove={event => {
      if (!start.current || disabled) return;
      const rise = start.current.y - event.clientY;
      setLift(Math.min(1, Math.max(0, rise / 48)));
      if (rise >= 48 && rise > Math.abs(start.current.x - event.clientX) * 1.3) { start.current = null; climb(); }
    }}
    onPointerUp={() => { start.current = null; if (!done.current) setLift(0); }} onPointerCancel={() => { start.current = null; setLift(0); }}
    onKeyDown={event => { if (event.key === 'ArrowUp') { event.preventDefault(); climb(); } }}>
    <ArtworkFrame name="buttons/scale_key_v4" corner={.105} fit="height"/>
    <ArrowUp aria-hidden="true" style={{ transform: `translateY(${-lift * 12}px)` }} /><span>{label}</span>
  </button>;
};

export function ScratchRune({ label, text, disabled, onReveal }: { label: string; text: string; disabled: boolean; onReveal: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cells = useRef(new Set<number>());
  const active = useRef(false);
  const complete = useRef(false);
  const origin = useRef<{x:number;y:number} | null>(null);
  const isWord = !label.includes('meaning');
  const [percent, setPercent] = useState(0);
  const keyboardSteps = useRef(0);
  useCancelGesture(disabled, () => { active.current = false; });
  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    context.fillStyle = '#103550';
    context.fillRect(0, 0, 240, 160);
    let live = true;
    const stone = new Image(), mark = new Image();
    stone.src = isWord ? lapis : tide;
    mark.src = isWord ? rose : seal;
    // Never paint back over a surface the player has started uncovering.
    void Promise.all([stone.decode(), mark.decode()]).then(() => {
      if (!live || cells.current.size || complete.current) return;
      context.globalCompositeOperation = 'source-over';
      context.drawImage(stone, 0, 0, 240, 160);
      const box = canvas.current!.getBoundingClientRect();
      const width = Math.min(173, 109 * 1.5 * box.height / Math.max(box.width, 1));
      const height = Math.min(109, width * box.width / Math.max(box.height, 1) / 1.5);
      context.drawImage(mark, 120 - width / 2, 62 - height / 2, width, height);
    }).catch(() => { /* Keep the solid mask. Tap and rubbing work offline. */ });
    return () => { live = false; };
  }, [isWord]);
  const reveal = () => {
    if (complete.current || disabled) return;
    complete.current = true; onReveal();
  };
  const rub = (clientX: number, clientY: number) => {
    const surface = canvas.current;
    if (!surface || disabled || complete.current) return;
    const bounds = surface.getBoundingClientRect();
    const horizontal = (clientX - bounds.left) / bounds.width;
    const vertical = (clientY - bounds.top) / bounds.height;
    if (horizontal < 0 || horizontal > 1 || vertical < 0 || vertical > 1) return;
    const column = Math.min(3, Math.floor(horizontal * 4));
    const row = Math.min(3, Math.floor(vertical * 4));
    cells.current.add(row * 4 + column);
    const context = surface.getContext('2d');
    if (context) { context.globalCompositeOperation = 'destination-out'; context.beginPath(); context.ellipse(horizontal * 240, vertical * 160, 38, 30, 0, 0, Math.PI * 2); context.fill(); }
    setPercent(Math.max(keyboardSteps.current * 25, Math.round(cells.current.size / 7 * 100)));
    if (cells.current.size >= 7) reveal();
  };
  return <span className="mission-scratch-cover" role="button" tabIndex={disabled ? -1 : 0} aria-label={`${label}. ${percent}% cleared. Rub, tap or press Space four times to uncover`} aria-disabled={disabled}
    onPointerDown={event => { if (disabled || event.button !== 0) return; event.stopPropagation(); active.current = true; origin.current = { x:event.clientX, y:event.clientY }; event.currentTarget.setPointerCapture(event.pointerId); rub(event.clientX, event.clientY); }}
    onPointerMove={event => {
      if (!active.current) return;
      if (origin.current && Math.hypot(event.clientX - origin.current.x, event.clientY - origin.current.y) > 7) origin.current = null;
      rub(event.clientX, event.clientY);
    }}
    onPointerUp={() => { active.current = false; }}
    onPointerCancel={() => { active.current = false; origin.current = null; }}
    onClick={event => { event.stopPropagation(); if (origin.current || event.detail === 0) reveal(); origin.current = null; }}
    onKeyDown={event => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      event.preventDefault();
      event.stopPropagation();
      // The uncovered card gets focus. Consume the four separate strokes on
      // the cover so no repeated keypress can accidentally submit a pair.
      if (disabled || complete.current || event.repeat) return;
      const step = ++keyboardSteps.current;
      setPercent(old => Math.max(old, step * 25));
      if (step >= 4) reveal();
    }}>
    <span className="mission-hidden-rune-text" aria-hidden="true">{text}</span><canvas ref={canvas} width={240} height={160} aria-hidden="true" /><small aria-hidden="true">{isWord ? 'Word' : 'Meaning'}{percent > 0 ? ' · '+percent+'%' : ''}</small>
  </span>;
}
