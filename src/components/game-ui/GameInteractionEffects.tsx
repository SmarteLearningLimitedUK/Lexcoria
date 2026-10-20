import React, { useEffect, useRef, useState } from 'react';

type Burst = {
  id: number;
  x: number;
  y: number;
  kind: 'rune' | 'ink' | 'book';
};

type Shot = {
  id: number;
  x: number;
  y: number;
  deltaX: number;
  deltaY: number;
  angle: number;
  outcome: 'success' | 'miss';
};

const GameInteractionEffects: React.FC = () => {
  const layerRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(0);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [shots, setShots] = useState<Shot[]>([]);

  useEffect(() => {
    const stage = layerRef.current?.parentElement;
    if (!stage) return;

    const timeouts = new Set<number>();
    const scene = stage.querySelector('.lexcoria-encounter-scene');
    const addBurst = (target: EventTarget | null, clientX?: number, clientY?: number) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const button = target instanceof Element ? target.closest('button') : null;
      if (!(button instanceof HTMLButtonElement) || button.disabled) return;

      const bounds = stage.getBoundingClientRect();
      const buttonBounds = button.getBoundingClientRect();
      const positionX = clientX ?? buttonBounds.left + buttonBounds.width / 2;
      const positionY = clientY ?? buttonBounds.top + buttonBounds.height / 2;
      const kind = button.classList.contains('english-passage-line') ? 'ink'
        : button.closest('.reading-book-overlay, .lexcoria-book-launch') ? 'book' : 'rune';
      const id = ++nextId.current;

      setBursts((current) => [...current.slice(-5), {
        id,
        x: Math.max(0, Math.min(bounds.width, positionX - bounds.left)),
        y: Math.max(0, Math.min(bounds.height, positionY - bounds.top)),
        kind,
      }]);
      const timeout = window.setTimeout(() => {
        setBursts((current) => current.filter((burst) => burst.id !== id));
        timeouts.delete(timeout);
      }, 680);
      timeouts.add(timeout);
    };

    const onPointerDown = (event: PointerEvent) => addBurst(event.target, event.clientX, event.clientY);
    const onKeyboardClick = (event: MouseEvent) => {
      if (event.detail === 0) addBurst(event.target);
    };
    let previousReaction = scene?.getAttribute('data-reaction');
    const onReaction = () => {
      const reaction = scene?.getAttribute('data-reaction');
      if (reaction === previousReaction) return;
      previousReaction = reaction;
      if ((reaction !== 'success' && reaction !== 'miss')
        || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const source = stage.querySelector(reaction === 'miss' ? '.sats-answer-btn--incorrect' : '.sats-answer-btn--correct');
      const targetSelector = scene?.getAttribute('data-scene') === 'forge' ? '.lexcoria-forge-prop'
        : scene?.getAttribute('data-scene') === 'book' ? '.lexcoria-scene-book' : '.lexcoria-encounter-foe';
      const target = stage.querySelector(targetSelector);
      if (!source?.getClientRects().length || !target?.getClientRects().length) return;
      const sourceRect = source.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      const x = sourceRect.left + sourceRect.width / 2 - stageRect.left;
      const y = sourceRect.top + sourceRect.height / 2 - stageRect.top;
      const deltaX = targetRect.left + targetRect.width / 2 - stageRect.left - x;
      const deltaY = targetRect.top + targetRect.height / 2 - stageRect.top - y;
      const id = ++nextId.current;

      setShots((current) => [...current.slice(-2), {
        id, x, y, deltaX, deltaY,
        angle: Math.atan2(deltaY, deltaX) * 180 / Math.PI,
        outcome: reaction,
      }]);
      const timeout = window.setTimeout(() => {
        setShots((current) => current.filter((shot) => shot.id !== id));
        timeouts.delete(timeout);
      }, 720);
      timeouts.add(timeout);
    };
    const observer = scene ? new MutationObserver(onReaction) : null;
    if (scene) observer?.observe(scene, { attributes: true, attributeFilter: ['data-reaction'] });
    stage.addEventListener('pointerdown', onPointerDown);
    stage.addEventListener('click', onKeyboardClick);
    return () => {
      observer?.disconnect();
      stage.removeEventListener('pointerdown', onPointerDown);
      stage.removeEventListener('click', onKeyboardClick);
      timeouts.forEach((timeout) => window.clearTimeout(timeout));
    };
  }, []);

  return <div ref={layerRef} className="lexcoria-interaction-effects" aria-hidden="true">
    {bursts.map((burst) => (
      <span key={burst.id} className="lexcoria-interaction-burst" data-kind={burst.kind} style={{ left: burst.x, top: burst.y }}>
        <i className="lexcoria-interaction-ring" />
        {Array.from({ length: 6 }, (_, index) => (
          <i key={index} className="lexcoria-interaction-spark" style={{ '--ray': `${index * 60}deg` } as React.CSSProperties} />
        ))}
      </span>
    ))}
    {shots.map((shot) => (
      <span
        key={shot.id}
        className="lexcoria-spell-shot"
        data-outcome={shot.outcome}
        style={{
          left: shot.x,
          top: shot.y,
          '--cast-x': `${shot.deltaX}px`,
          '--cast-y': `${shot.deltaY}px`,
          '--cast-angle': `${shot.angle}deg`,
        } as React.CSSProperties}
      />
    ))}
  </div>;
};

export default GameInteractionEffects;
