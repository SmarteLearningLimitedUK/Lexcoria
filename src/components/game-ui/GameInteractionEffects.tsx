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
  glyph?: string;
};

const centerInStage = (stage: HTMLElement, element: Element) => {
  if (!element.getClientRects().length) return null;
  const bounds = stage.getBoundingClientRect();
  const target = element.getBoundingClientRect();
  if (!bounds.width || !bounds.height || !target.width || !target.height) return null;
  return {
    x: (target.left + target.width / 2 - bounds.left) * stage.offsetWidth / bounds.width,
    y: (target.top + target.height / 2 - bounds.top) * stage.offsetHeight / bounds.height,
  };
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
    const phantom = stage.querySelector('.punctuation-story-duel');
    const scene = phantom?.querySelector('.english-phantom-encounter') ?? stage.querySelector('.lexcoria-encounter-scene');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const addBurst = (target: EventTarget | null, clientX?: number, clientY?: number) => {
      if (reducedMotion.matches) return;
      const button = target instanceof Element ? target.closest('button') : null;
      if (!(button instanceof HTMLButtonElement) || button.disabled) return;

      // Keep the reading surface clear. The rim follows the actual button,
      // including when a pupil scrolls the answer list or changes pages.
      if (button.closest('.mission-fact-bank, .reading-mission-options, .revision-paper-options, .evidence-verdict-options')) {
        button.animate([
          { outline: '2px solid #fff7be', outlineOffset: '-4px', filter: 'brightness(1.17)' },
          { outline: '2px solid #fff7be00', outlineOffset: '-2px', filter: 'brightness(1)' },
        ], { duration: 340, easing: 'ease-out' });
        return;
      }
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
    const readReaction = () => phantom
      ? scene?.classList.contains('english-phantom-encounter--hit') ? 'success' : null
      : scene?.getAttribute('data-reaction');
    let previousReaction = readReaction();
    const onReaction = () => {
      const reaction = readReaction();
      if (reaction === previousReaction) return;
      previousReaction = reaction;
      if ((reaction !== 'success' && reaction !== 'miss') || reducedMotion.matches) return;

      const punctuation = phantom ? [...stage.querySelectorAll<HTMLElement>('[data-punctuation-value].sats-answer-btn--correct')] : [];
      const restoredMark = [...punctuation].reverse().find(tile => /\p{P}/u.test(tile.dataset.punctuationValue ?? ''));
      const source = phantom ? restoredMark ?? punctuation.find(tile => tile.dataset.punctuationValue) ?? punctuation[0]
        : stage.querySelector(reaction === 'miss' ? '.sats-answer-btn--incorrect' : '.sats-answer-btn--correct');
      const targetSelector = phantom ? '.english-phantom-portrait' : scene?.getAttribute('data-scene') === 'forge' ? '.lexcoria-forge-prop'
        : scene?.getAttribute('data-scene') === 'book' ? '.lexcoria-scene-book' : '.lexcoria-encounter-foe';
      const target = stage.querySelector(targetSelector);
      if (!source || !target) return;
      const origin = centerInStage(stage, source);
      const destination = centerInStage(stage, target);
      if (!origin || !destination) return;
      const deltaX = destination.x - origin.x;
      const deltaY = destination.y - origin.y;
      const id = ++nextId.current;

      setShots((current) => [...current.slice(-2), {
        id, ...origin, deltaX, deltaY,
        angle: Math.atan2(deltaY, deltaX) * 180 / Math.PI,
        outcome: reaction,
        glyph: phantom ? restoredMark?.dataset.punctuationValue?.match(/\p{P}/u)?.[0] ?? '✦' : undefined,
      }]);
      const timeout = window.setTimeout(() => {
        setShots((current) => current.filter((shot) => shot.id !== id));
        timeouts.delete(timeout);
      }, 720);
      timeouts.add(timeout);
    };
    const observer = scene ? new MutationObserver(onReaction) : null;
    if (scene) observer?.observe(scene, { attributes: true, attributeFilter: [phantom ? 'class' : 'data-reaction'] });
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
        className={shot.glyph ? 'punctuation-mark-flight' : 'lexcoria-spell-shot'}
        data-outcome={shot.outcome}
        style={{
          left: shot.x,
          top: shot.y,
          '--cast-x': `${shot.deltaX}px`,
          '--cast-y': `${shot.deltaY}px`,
          '--cast-angle': `${shot.angle}deg`,
        } as React.CSSProperties}
      >{shot.glyph}</span>
    ))}
  </div>;
};

export default GameInteractionEffects;
