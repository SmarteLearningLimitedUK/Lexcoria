import { useSyncExternalStore } from 'react';

export const IS_IOS_APP = import.meta.env.VITE_APP_TARGET === 'ios';
export const NATIVE_APP_STATE_EVENT = 'lexcoria:native-app-state';
export const NATIVE_ACCOUNT_REFRESH_EVENT = 'lexcoria:account-refresh';
let backgrounded = false;
let nativeActive = true;
let initializing: Promise<void> | undefined;

function setActive(active: boolean) {
  if (backgrounded === !active) return;
  backgrounded = !active;
  document.documentElement.dataset.nativePaused = String(backgrounded);
  window.dispatchEvent(new Event(NATIVE_APP_STATE_EVENT));
  if (active) window.dispatchEvent(new Event(NATIVE_ACCOUNT_REFRESH_EVENT));
}

const subscribe = (notify: () => void) => {
  window.addEventListener(NATIVE_APP_STATE_EVENT, notify);
  return () => window.removeEventListener(NATIVE_APP_STATE_EVENT, notify);
};

const syncActive = () => setActive(nativeActive && !document.hidden);

export const isNativeAppBackgrounded = () => backgrounded;

export function useNativeAppBackgrounded() {
  return useSyncExternalStore(subscribe, isNativeAppBackgrounded, () => false);
}

export function initializeNativeApp(): Promise<void> {
  if (!IS_IOS_APP) return Promise.resolve();
  if (initializing) return initializing;
  if (location.pathname === '/') history.replaceState(history.state, '', `/account${location.search}${location.hash}`);
  document.documentElement.dataset.appTarget = 'ios';
  document.title = 'Lexcoria';
  document.documentElement.dataset.nativePaused = 'false';
  document.addEventListener('visibilitychange', syncActive);
  syncActive();
  initializing = (async () => {
    const { Capacitor } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform()) return;
    const { App } = await import('@capacitor/app');
    let changes = 0;
    await App.addListener('appStateChange', ({ isActive }) => { changes++; nativeActive = isActive; syncActive(); });
    const initial = await App.getState();
    if (!changes) { nativeActive = initial.isActive; syncActive(); }
  })();
  return initializing;
}
