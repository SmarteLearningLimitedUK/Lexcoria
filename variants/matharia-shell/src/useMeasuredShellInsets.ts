import { useLayoutEffect, type RefObject, type ReactNode } from 'react';

// The copied iOS HUD owns its positions. Existing English playfields consume
// its measured bounds, so they reserve the actual HUD rather than a second scale.
export function useMeasuredShellInsets(ref: RefObject<HTMLDivElement | null>, hidden: boolean, hideTopBar: boolean, showActions: boolean, bottomContent: ReactNode) {
  useLayoutEffect(() => {
    const root = ref.current, viewport = root?.closest<HTMLElement>('.app-viewport');
    if (!root || !viewport) return;
    const measure = () => {
      const bounds = viewport.getBoundingClientRect(), scale = bounds.height / viewport.clientHeight || 1;
      const top = root.querySelector('[data-testid="shared-top-hud"]')?.getBoundingClientRect();
      const bottom = root.querySelector('[data-testid="shared-bottom-hud"]')?.getBoundingClientRect();
      viewport.style.setProperty('--shared-shell-top', `${top ? (top.bottom - bounds.top) / scale + 8 : 0}px`);
      viewport.style.setProperty('--shared-shell-bottom', `${bottom ? (bounds.bottom - bottom.top) / scale + 8 : 0}px`);
    };
    // Rotation can move the bars a frame after the viewport has resized.
    // Their border boxes keep the same size. Observe the two vertical
    // safe-area values as well so the playfield follows that second move.
    const probe = document.createElement('span');
    probe.setAttribute('aria-hidden', 'true');
    Object.assign(probe.style, {
      position: 'absolute', top: '0', left: '0', visibility: 'hidden',
      pointerEvents: 'none', contain: 'strict',
      width: 'calc(1px + var(--shell-safe-top, 0px))',
      height: 'calc(1px + var(--shell-safe-bottom, 0px))',
    });
    root.appendChild(probe);
    const observer = new ResizeObserver(measure);
    observer.observe(probe);
    observer.observe(viewport, { box: 'border-box' });
    root.querySelectorAll('[data-testid]').forEach(element => observer.observe(element, { box: 'border-box' }));
    measure();
    return () => {
      observer.disconnect();
      probe.remove();
      viewport.style.removeProperty('--shared-shell-top');
      viewport.style.removeProperty('--shared-shell-bottom');
    };
  }, [ref, hidden, hideTopBar, showActions, bottomContent]);
}
