import { useEffect } from 'react';
import { getGameOrientation, type GameOrientation } from '../design/gameOrientation';

type OrientationWindow = Window & { webkit?: { messageHandlers?: { gameOrientation?: { postMessage: (payload: { orientation: GameOrientation }) => void } } } };
export function useGameOrientation(blueprint?: string) {
  const preference = getGameOrientation(blueprint);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.preferredOrientation = preference.preferred;
    root.dataset.activeGame = blueprint ?? '';
    const bridge = (window as OrientationWindow).webkit?.messageHandlers?.gameOrientation;
    root.dataset.orientationRequest = bridge ? 'requested' : 'rotate-device';
    try { bridge?.postMessage({ orientation: preference.preferred }); }
    catch { root.dataset.orientationRequest = 'rotate-device'; }
    const result = (event: Event) => {
      const detail = (event as CustomEvent<{ status?: string }>).detail;
      if (['requested', 'adaptive', 'denied'].includes(detail?.status ?? '')) root.dataset.orientationRequest = detail!.status;
    };
    window.addEventListener('lexcoria:orientation-result', result);
    return () => {
      window.removeEventListener('lexcoria:orientation-result', result);
      delete root.dataset.preferredOrientation;
      delete root.dataset.activeGame;
      delete root.dataset.orientationRequest;
      try { bridge?.postMessage({ orientation: 'adaptive' }); } catch {}
    };
  }, [blueprint, preference.preferred]);
  return preference;
}
