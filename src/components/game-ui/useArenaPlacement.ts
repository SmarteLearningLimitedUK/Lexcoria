import { useLayoutEffect, useState } from 'react';
import type React from 'react';

export type ArenaBounds = { top: number; height: number; width: number };

const CONTENT_REGIONS = '.game-question-card, button, input, textarea, [data-workbench], .mission-panel-shell, .english-phantom-encounter, .lexcoria-connection-workspace, .lexcoria-statement-table, .lexcoria-paper-puzzle-status, .lexcoria-gesture-hint';

export const useArenaPlacement = (mainRef: React.RefObject<HTMLDivElement | null>) => {
  const [bounds, setBounds] = useState<ArenaBounds>({ top: 0, height: 0, width: 0 });

  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    let frame = 0;
    const resizeObserver = new ResizeObserver(() => schedule());
    const measure = () => {
      const outer = main.getBoundingClientRect();
      const scale = main.clientHeight / Math.max(1, outer.height);
      const elements: HTMLElement[] = [...main.querySelectorAll<HTMLElement>(CONTENT_REGIONS)];
      const regions = main.querySelector('.reading-book-overlay') ? [{ top: 0, bottom: main.clientHeight }] : elements
        .filter(element => !element.closest('.lexcoria-encounter-scene, .lexcoria-interaction-effects') && !element.classList.contains('lexcoria-cast-button') && element.getClientRects().length > 0)
        .map(element => {
          const rect = element.getBoundingClientRect();
          return { top: Math.max(0, (rect.top - outer.top) * scale - 6), bottom: Math.min(main.clientHeight, (rect.bottom - outer.top) * scale + 6) };
        }).sort((first, second) => first.top - second.top);
      let cursor = 0;
      let gap = { top: 0, height: 0 };
      [...regions, { top: main.clientHeight, bottom: main.clientHeight }].forEach(region => {
        const height = region.top - cursor;
        if (height > gap.height) gap = { top: cursor, height };
        cursor = Math.max(cursor, region.bottom);
      });
      const next = { top: Math.round(gap.top + 4), height: gap.height >= 100 ? Math.round(gap.height - 8) : 0, width: main.clientWidth };
      setBounds(previous => previous.top === next.top && previous.height === next.height && previous.width === next.width ? previous : next);
    };
    const schedule = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(measure);
    };
    const observeRegions = () => {
      resizeObserver.disconnect();
      resizeObserver.observe(main);
      main.querySelectorAll(CONTENT_REGIONS).forEach(element => {
        if (!element.closest('.lexcoria-encounter-scene, .lexcoria-interaction-effects') && !element.classList.contains('lexcoria-cast-button')) resizeObserver.observe(element);
      });
      schedule();
    };
    const mutationObserver = new MutationObserver(records => {
      if (records.some(record => !(record.target instanceof Element) || !record.target.closest('.lexcoria-encounter-scene, .lexcoria-interaction-effects'))) observeRegions();
    });
    mutationObserver.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    observeRegions();
    return () => { window.cancelAnimationFrame(frame); resizeObserver.disconnect(); mutationObserver.disconnect(); };
  }, [mainRef]);

  return bounds;
};
