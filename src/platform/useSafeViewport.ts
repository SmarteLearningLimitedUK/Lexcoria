import { useSyncExternalStore } from 'react';

type SafeViewport = { width: number; height: number; offsetTop: number; profile: 'compactPortrait' | 'compactLandscape' | 'regular' };
let snapshot: SafeViewport = { width: 390, height: 844, offsetTop: 0, profile: 'compactPortrait' };
const listeners = new Set<() => void>();
let initialized = false;

export function initializeSafeViewport() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  const measure = () => {
    const visual = window.visualViewport;
    const useVisual = !visual || visual.scale === 1;
    const width = Math.round(useVisual ? visual?.width ?? innerWidth : innerWidth);
    const height = Math.round(useVisual ? visual?.height ?? innerHeight : innerHeight);
    const offsetTop = useVisual ? visual?.offsetTop ?? 0 : 0;
    if (width <= 0 || height <= 0) return;
    const profile = width > height && height <= 540 ? 'compactLandscape' : width < 700 ? 'compactPortrait' : 'regular';
    if (document.documentElement.dataset.layoutProfile && snapshot.width === width && snapshot.height === height && snapshot.offsetTop === offsetTop && snapshot.profile === profile) return;
    snapshot = { width, height, offsetTop, profile };
    document.documentElement.style.setProperty('--visual-viewport-height', `${height}px`);
    document.documentElement.style.setProperty('--visual-viewport-offset-top', `${offsetTop}px`);
    document.documentElement.dataset.layoutProfile = profile;
    listeners.forEach(notify => notify());
  };
  window.addEventListener('resize', measure);
  window.visualViewport?.addEventListener('resize', measure);
  window.visualViewport?.addEventListener('scroll', measure);
  measure();
}

const subscribe = (notify: () => void) => { listeners.add(notify); return () => { listeners.delete(notify); }; };
export function useSafeViewport() {
  return useSyncExternalStore(subscribe, () => snapshot, () => snapshot);
}
