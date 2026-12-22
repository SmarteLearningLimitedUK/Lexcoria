import { useCallback, useEffect, useRef } from 'react';
import { clearGameplayTimeout, setGameplayTimeout } from '../platform/gameplayTimeout';

export function useActivityTimers() {
  const pending = useRef(new Set<number>());
  useEffect(() => () => { pending.current.forEach(clearGameplayTimeout); pending.current.clear(); }, []);
  return useCallback((callback: () => void, delay: number) => {
    const handle = setGameplayTimeout(() => { pending.current.delete(handle); callback(); }, delay);
    pending.current.add(handle);
    return handle;
  }, []);
}

export function useActivityInterval(callback: () => void, delay: number) {
  const current = useRef(callback);
  current.current = callback;
  useEffect(() => {
    let handle: number;
    const tick = () => { current.current(); handle = setGameplayTimeout(tick, delay); };
    handle = setGameplayTimeout(tick, delay);
    return () => clearGameplayTimeout(handle);
  }, [delay]);
}
