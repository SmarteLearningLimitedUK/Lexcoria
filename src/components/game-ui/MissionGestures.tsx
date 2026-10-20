import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, RotateCw } from 'lucide-react';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';

export function MissionActionButton({ secondary = false, disabled, onClick, children }: { secondary?: boolean; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  const start = useRef<{ x: number; y: number; pointer: number } | null>(null);
  const ignorePointerClickUntil = useRef(0);
  const Button = secondary ? SecondaryActionButton : PrimaryActionButton;
  return <div className={`mission-native-action ${secondary ? 'mission-native-action--secondary' : ''}`}
    onPointerDownCapture={event => {
      if (event.pointerType === 'mouse') ignorePointerClickUntil.current = 0;
      if (!disabled && event.isPrimary && (event.pointerType === 'touch' || event.pointerType === 'pen')) start.current = { x: event.clientX, y: event.clientY, pointer: event.pointerId };
    }}
    onPointerUpCapture={event => {
      const previous = start.current; start.current = null;
      if (disabled || !previous || previous.pointer !== event.pointerId || Math.hypot(event.clientX - previous.x, event.clientY - previous.y) > 8) return;
      const button = event.currentTarget.querySelector('button');
      if (!button || document.elementFromPoint(event.clientX, event.clientY)?.closest('button') !== button) return;
      ignorePointerClickUntil.current = performance.now() + 500; button.click();
    }}
    onPointerCancelCapture={() => { start.current = null; }}
    onClickCapture={event => { if (event.detail > 0 && performance.now() < ignorePointerClickUntil.current) { event.preventDefault(); event.stopPropagation(); } }}>
    <Button disabled={disabled} onClick={onClick}>{children}</Button>
  </div>;
}

export const CrankControl: React.FC<{ disabled: boolean; onComplete: () => void }> = ({ disabled, onComplete }: { disabled: boolean; onComplete: () => void }) => {
  const [turn, setTurn] = useState(0);
  const angle = useRef<number | null>(null);
  const progress = useRef(0);
  const done = useRef(false);
  const readAngle = (element: HTMLButtonElement, clientX: number, clientY: number) => {
    const bounds = element.querySelector('.mission-crank-wheel')!.getBoundingClientRect();
    return Math.atan2(clientY - bounds.top - bounds.height / 2, clientX - bounds.left - bounds.width / 2);
  };
  const add = (degrees: number) => {
    if (disabled || done.current) return;
    progress.current = Math.min(360, progress.current + Math.max(0, degrees));
    if (progress.current >= 359) progress.current = 360;
    setTurn(progress.current);
    if (progress.current >= 360) { done.current = true; onComplete(); }
  };
  return <button type="button" className="mission-crank" disabled={disabled} aria-label="Turn story crank clockwise; use right arrow eight times with keyboard" data-crank-progress={Math.round(turn)}
    onPointerDown={event => {
      if (disabled || event.button !== 0) return;
      angle.current = readAngle(event.currentTarget, event.clientX, event.clientY);
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event => {
      if (angle.current === null || disabled) return;
      const next = readAngle(event.currentTarget, event.clientX, event.clientY);
      let delta = (next - angle.current) * 180 / Math.PI;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      angle.current = next;
      if (Math.abs(delta) < 90) add(delta);
    }}
    onPointerUp={() => { angle.current = null; }} onPointerCancel={() => { angle.current = null; }}
    onKeyDown={event => { if (['ArrowRight', 'Enter', ' '].includes(event.key)) { event.preventDefault(); add(45); } }}>
    <span className="mission-crank-wheel" style={{ transform: `rotate(${turn}deg)` }}><RotateCw aria-hidden="true" /></span>
    <span>{disabled ? 'Fill 3 sockets' : `Clockwise · ${Math.round(turn / 3.6)}%`}<small>Keyboard: → × 8</small></span>
  </button>;
};

export const ClimbControl: React.FC<{ disabled: boolean; onComplete: () => void }> = ({ disabled, onComplete }: { disabled: boolean; onComplete: () => void }) => {
  const start = useRef<{ x: number; y: number } | null>(null);
  const done = useRef(false);
  const [lift, setLift] = useState(0);
  const climb = () => { if (!disabled && !done.current) { done.current = true; setLift(1); onComplete(); } };
  return <button type="button" className="mission-climb-control" disabled={disabled} aria-label="Swipe upward to climb; keyboard up arrow" data-climb-ready={!disabled}
    onPointerDown={event => { if (!disabled && event.button === 0) { start.current = { x: event.clientX, y: event.clientY }; event.currentTarget.setPointerCapture(event.pointerId); } }}
    onPointerMove={event => {
      if (!start.current || disabled) return;
      const rise = start.current.y - event.clientY;
      setLift(Math.min(1, Math.max(0, rise / 48)));
      if (rise >= 48 && rise > Math.abs(start.current.x - event.clientX) * 1.3) { start.current = null; climb(); }
    }}
    onPointerUp={() => { start.current = null; if (!done.current) setLift(0); }} onPointerCancel={() => { start.current = null; setLift(0); }}
    onKeyDown={event => { if (event.key === 'ArrowUp') { event.preventDefault(); climb(); } }}>
    <ArrowUp aria-hidden="true" style={{ transform: `translateY(${-lift * 12}px)` }} /><span>{disabled ? 'Pack two events' : 'Swipe up to climb'}<small>Keyboard: ↑</small></span>
  </button>;
};

export function ScratchRune({ label, text, disabled, onReveal }: { label: string; text: string; disabled: boolean; onReveal: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cells = useRef(new Set<number>());
  const active = useRef(false);
  const complete = useRef(false);
  const [percent, setPercent] = useState(0);
  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    context.fillStyle = '#174f91'; context.fillRect(0, 0, 240, 160);
    context.fillStyle = '#77dbff'; context.font = '48px sans-serif'; context.textAlign = 'center'; context.fillText('✧', 120, 100);
  }, []);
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
    setPercent(Math.round(cells.current.size / 7 * 100));
    if (cells.current.size >= 7) reveal();
  };
  return <span className="mission-scratch-cover" role="button" tabIndex={disabled ? -1 : 0} aria-label={`${label}. ${percent}% cleared. Rub to uncover; press Space four times with keyboard`} aria-disabled={disabled}
    onPointerDown={event => { if (disabled || event.button !== 0) return; event.stopPropagation(); active.current = true; event.currentTarget.setPointerCapture(event.pointerId); rub(event.clientX, event.clientY); }}
    onPointerMove={event => { if (active.current) rub(event.clientX, event.clientY); }} onPointerUp={() => { active.current = false; }} onPointerCancel={() => { active.current = false; }}
    onClick={event => event.stopPropagation()}
    onKeyDown={event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); if (!disabled) { const next = percent + 25; setPercent(next); if (next >= 100) reveal(); } } }}>
    <span className="mission-hidden-rune-text" aria-hidden="true">{text}</span><canvas ref={canvas} width={240} height={160} aria-hidden="true" /><small aria-hidden="true">{label.includes('meaning') ? 'Meaning' : 'Word'} · {percent > 0 ? `${percent}%` : 'Rub'}</small>
  </span>;
}
