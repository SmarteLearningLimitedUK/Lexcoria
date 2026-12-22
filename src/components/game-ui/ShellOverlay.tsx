import { useLayoutEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export default function ShellOverlay({ children, fullScreen = false }: { children: ReactNode; fullScreen?: boolean }) {
  const [host, setHost] = useState<Element | null>(null);
  useLayoutEffect(() => { setHost(document.querySelector(fullScreen ? '.app-viewport' : '[data-shell-overlay-host]')); }, [fullScreen]);
  return host ? createPortal(children, host) : null;
}
