import { useEffect, useRef } from 'react';
import { NATIVE_APP_STATE_EVENT } from '../../platform/nativeApp';

export function useCancelGesture(disabled: boolean, cancel: () => void) {
  const current = useRef(cancel);
  current.current = cancel;
  useEffect(() => {
    const reset = () => current.current();
    window.addEventListener('resize', reset);
    window.addEventListener(NATIVE_APP_STATE_EVENT, reset);
    if (disabled) reset();
    return () => {
      window.removeEventListener('resize', reset);
      window.removeEventListener(NATIVE_APP_STATE_EVENT, reset);
    };
  }, [disabled]);
}
