import { useLayoutEffect, useState } from 'react';
import type React from 'react';

export type ArenaBounds = { top: number; height: number; width: number; left?: number };

// The stage owns its hit areas. Treating those as obstacles would make it
// displace itself on every measurement when an action becomes available.
const STAGE_CONTENT = '.lexcoria-encounter-scene, .lexcoria-interaction-effects, .setpiece-scenery';
const CONTENT_REGIONS = '.game-question-card, button, input, textarea, [data-workbench], .mission-panel-shell, .english-phantom-encounter, .lexcoria-connection-workspace, .lexcoria-statement-table, .lexcoria-paper-puzzle-status, .lexcoria-gesture-hint';

export const useArenaPlacement = (mainRef: React.RefObject<HTMLDivElement | null>, enabled = true, useSideSpace = false) => {
  const [bounds, setBounds] = useState<ArenaBounds>({ top: 0, height: 0, width: 0 });

  useLayoutEffect(() => {
    if (!enabled) return;
    const main = mainRef.current;
    if (!main) return;
    let frame = 0;
    const resizeObserver = new ResizeObserver(() => schedule());
    const measure = () => {
      const outer = main.getBoundingClientRect();
      const scale = main.clientHeight / Math.max(1, outer.height);
      const elements: HTMLElement[] = [...main.querySelectorAll<HTMLElement>(CONTENT_REGIONS)];
      const regions = main.querySelector('.reading-book-overlay') ? [{ top: 0, bottom: main.clientHeight }] : elements
        .filter(element => !element.closest(STAGE_CONTENT) && !element.classList.contains('lexcoria-cast-button') && element.getClientRects().length > 0)
        .map(element => {
          const rect = element.getBoundingClientRect();
          return { top: Math.min(main.clientHeight, Math.max(0, (rect.top - outer.top) * scale - 6)), bottom: Math.max(0, Math.min(main.clientHeight, (rect.bottom - outer.top) * scale + 6)) };
        }).sort((first, second) => first.top - second.top);
      let cursor = 0;
      let gap = { top: 0, height: 0 };
      [...regions, { top: main.clientHeight, bottom: main.clientHeight }].forEach(region => {
        const height = region.top - cursor;
        if (height > gap.height) gap = { top: cursor, height };
        cursor = Math.max(cursor, region.bottom);
      });
      let placement={left:0,top:gap.top,height:gap.height,width:main.clientWidth};
      if(useSideSpace&&!main.querySelector('.reading-book-overlay')){
        const sx=main.clientWidth/Math.max(1,outer.width);
        const obstacles=elements.filter(element=>!element.closest(STAGE_CONTENT)&&element.getClientRects().length&&element.getBoundingClientRect().width>0).map(element=>{
          const r=element.getBoundingClientRect();return{left:Math.max(0,(r.left-outer.left)*sx-6),right:Math.min(main.clientWidth,(r.right-outer.left)*sx+6),top:Math.max(0,(r.top-outer.top)*scale-6),bottom:Math.min(main.clientHeight,(r.bottom-outer.top)*scale+6)};
        });
        const edges=[...new Set([0,main.clientWidth,...obstacles.flatMap(r=>[r.left,r.right])])].sort((a,b)=>a-b);
        for(let a=0;a<edges.length;a++)for(let b=a+1;b<edges.length;b++){
          const left=edges[a],right=edges[b],width=right-left;if(width<140)continue;
          const rows=obstacles.filter(r=>r.left<right-1&&r.right>left+1).sort((a,b)=>a.top-b.top);
          let cursor=0;
          for(const row of [...rows,{top:main.clientHeight,bottom:main.clientHeight}]){
            const height=row.top-cursor;
            if(height>=64&&(placement.height<64||width*height>placement.width*placement.height))placement={left,top:cursor,height,width};
            cursor=Math.max(cursor,row.bottom);
          }
        }
      }
      const next={left:Math.round(placement.left+4),top:Math.round(placement.top+4),height:placement.height>=(useSideSpace?64:54)?Math.round(placement.height-8):0,width:Math.max(0,placement.width-8)};
      setBounds(previous => previous.top === next.top && previous.height === next.height && previous.width === next.width && previous.left===next.left ? previous : next);
    };
    const schedule = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(measure);
    };
    const observeRegions = () => {
      resizeObserver.disconnect();
      resizeObserver.observe(main);
      main.querySelectorAll(CONTENT_REGIONS).forEach(element => {
        if (!element.closest(STAGE_CONTENT) && !element.classList.contains('lexcoria-cast-button')) resizeObserver.observe(element);
      });
      schedule();
    };
    const mutationObserver = new MutationObserver(records => {
      if (records.some(record => !(record.target instanceof Element) || !record.target.closest(STAGE_CONTENT))) observeRegions();
    });
    mutationObserver.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    observeRegions();
    return () => { window.cancelAnimationFrame(frame); resizeObserver.disconnect(); mutationObserver.disconnect(); };
  }, [mainRef, enabled, useSideSpace]);

  return bounds;
};
