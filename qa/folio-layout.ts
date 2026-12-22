/** A browser-side measurement, shared by the opening and interaction sweeps.
 * Passages and marked reading panels may scroll. The page must never scroll.
 * Intersect text ranges with every clipping ancestor, not only the viewport. */
export function inspectPlayfield() {
  const overlay=document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');
  const root = overlay ?? document.querySelector<HTMLElement>('.game-screen-layout, .wellbeing-panel') ?? document.querySelector<HTMLElement>('[data-qa-root="screen"]') ?? document.body;
  const rows: string[] = [];
  const notes: string[] = [];
  const name = (e: Element) => (e.getAttribute('aria-label') || e.textContent?.trim() || e.className.toString()).replace(/\s+/g,' ').slice(0,42);
  const id = (e: Element) => e.tagName.toLowerCase()+'.'+(e.className.toString().split(' ')[0]||'-');
  const styles = new Map<Element,CSSStyleDeclaration>();
  const style = (e: Element) => {
    if (!styles.has(e)) styles.set(e,getComputedStyle(e));
    return styles.get(e)!;
  };
  const ignore = (e: Element) => !!e.closest('[inert]') || !e.getClientRects().length || !!e.closest('.sr-only,[hidden],.visually-hidden,.folio[aria-hidden="true"],.lexcoria-interaction-effects')
    || style(e).visibility==='hidden' || style(e).opacity==='0'||style(e).clipPath==='inset(50%)';
  const trim = (v:number) => Math.round(v*10)/10;
  function bounds(e:Element) {
    const r = e.getBoundingClientRect();
    return [r.x,r.y,r.width,r.height].map(trim);
  }
  const viewportRect = (el:Element) => {
    const {left,top,right,bottom}=el.getBoundingClientRect();
    let rect={left,top,right,bottom};
    for(let p=el.parentElement;p && p!==root;p=p.parentElement) {
      if(!['auto','scroll'].includes(style(p).overflowY)) continue;
      const box=p.getBoundingClientRect();
      rect={left:rect.left, right:rect.right, top:Math.max(rect.top,box.top), bottom:Math.min(rect.bottom,box.bottom)};
    }
    return rect;
  };
  // These are the complete task, including the marking line. They need to
  // fit at rest even if CSS has a last-resort overflow rule. Story text and
  // the separate, paged choice tray have their own explicit controls.
  for (const pane of root.querySelectorAll<HTMLElement>('.revision-question-reader, .mission-question-reader, .evidence-verdict-board')) {
    if (!ignore(pane) && pane.clientHeight && pane.scrollHeight > pane.clientHeight + 1)
      rows.push(id(pane)+' needs '+(pane.scrollHeight-pane.clientHeight)+'px more height');
  }
  // The book stays in place as the hero celebrates. A hero hidden beneath
  // the passage button still passes an ordinary touch target hit test.
  const reader=root.querySelector<HTMLElement>('.campaign-reading-field[data-kind="author"] .campaign-reader-hero');
  if(reader && !ignore(reader)) {
    const r = reader.getBoundingClientRect();
    for(const control of root.querySelectorAll<HTMLElement>('.author-book button')) {
      if(ignore(control)) continue;
      const b=control.getBoundingClientRect();
      if(Math.min(r.right,b.right)>Math.max(r.left,b.left) && Math.min(r.bottom,b.bottom)>Math.max(r.top,b.top))
        rows.push('reader behind '+name(control)+' '+bounds(control));
    }
  }
  const field = root.getBoundingClientRect();
  for (const work of root.querySelectorAll<HTMLElement>('.campaign-press-board,.mission-diagnosis-board')) {
    if(ignore(work))continue;
    const b=work.getBoundingClientRect();
    if(b.top<field.top-1||b.bottom>field.bottom+1||work.scrollHeight>work.clientHeight+1)
      rows.push(id(work)+' exceeds play area '+bounds(work));
    for(const part of work.querySelectorAll<HTMLElement>('button')){
      if(ignore(part))continue;
      const t=part.getBoundingClientRect();
      if(t.left<b.left+1.5||t.top<b.top+1.5||t.right>b.right-1.5||t.bottom>b.bottom-1.5)
        rows.push('press inset '+name(part)+' '+bounds(part));
    }
  }
  const summary=root.querySelector<HTMLElement>('.level-result-content');
  if(summary && summary.scrollHeight > summary.clientHeight + 1) {
    rows.push('results overflow '+(summary.scrollHeight - summary.clientHeight)+'px');
  }
  const targets = Array.from(root.querySelectorAll<HTMLElement>('a[href],button,input,textarea,[role="button"]')).filter(e=>!ignore(e) && e.clientHeight>1 && e.clientWidth>1);
  const safe = (side:string)=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--shell-safe-'+side))||0;
  const safeArea={left:safe('left'),right:safe('right'),top:safe('top'),bottom:safe('bottom')};
  const top=overlay?0:document.querySelector('[data-testid="shared-top-hud"]')?.getBoundingClientRect().bottom||0;
  const bottom=overlay?innerHeight:document.querySelector('[data-testid="shared-bottom-hud"]')?.getBoundingClientRect().top||innerHeight;
  for (let i=0;i<targets.length;i++) {
    const el=targets[i], r=el.getBoundingClientRect();
    const label=name(el);
    if (el.matches('.folio-lever')) {
      const frame = el.closest('.folio')!.getBoundingClientRect();
      if(r.left<frame.left-1||r.top<frame.top-1||r.right>frame.right+1||r.bottom>frame.bottom+1)rows.push('prop edge '+label);
      if(el.closest('[aria-hidden="true"]') || style(el).pointerEvents==='none')rows.push('inactive prop '+label);
    }
    if (r.width < 43.95 || r.height < 43.95) rows.push('touch '+label+' '+bounds(el).slice(2));
    let scroll=false;
    for(let a=el.parentElement; a && a!==root.parentElement; a=a.parentElement) {
      if (/auto|scroll/.test(style(a).overflowY) && a.scrollHeight>a.clientHeight+1 && a.clientHeight>38) scroll = true;
    }
    if (!scroll && (r.top<top-2||r.bottom>bottom+2||r.x< -1||r.right>innerWidth+1)) rows.push('boundary '+label+' '+bounds(el));
    if(r.x<safeArea.left-1||r.right>innerWidth-safeArea.right+1||(!scroll && (r.top<safeArea.top-1||r.bottom>innerHeight-safeArea.bottom+1))) rows.push('safe area '+label+' '+bounds(el));
    const x=r.x+r.width/2, y=r.y+r.height/2;
    const hit=document.elementFromPoint(x,y);
    if (!el.matches(':disabled,[aria-disabled=true]') && style(el).pointerEvents!=='none' && !scroll && hit!==el && !(hit&&el.contains(hit))) {
      rows.push('obscured '+label+' by '+(hit?id(hit):'viewport'));
    }
    for (let j=0;j<i;j++) {
      const target=targets[j];
      if (target.contains(el)||el.contains(target))continue;
      const s=viewportRect(target), v=viewportRect(el);
      const dx=Math.min(v.right,s.right)-Math.max(v.left,s.left),dy=Math.min(v.bottom,s.bottom)-Math.max(v.top,s.top);
      if (dx>2&&dy>2) rows.push('overlap '+label+' vs '+name(target)+' '+trim(dx)+'x'+trim(dy));
    }
  }
  // A question frame can reach into a CTA without covering its centre or
  // actually clipping text. Test the visible portions, including disabled CTAs.
  for(const card of root.querySelectorAll<HTMLElement>('[data-game-question]')) {
    if(ignore(card))continue;
    const question=viewportRect(card);
    for(const target of targets){
      if(card.contains(target)||target.contains(card))continue;
      const box=viewportRect(target);
      const dx=Math.min(question.right,box.right)-Math.max(question.left,box.left);
      const dy=Math.min(question.bottom,box.bottom)-Math.max(question.top,box.top);
      if(dx>3 && dy>2)rows.push('question overlay '+name(target)+' '+trim(dx)+'x'+trim(dy));
    }
  }
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  for (let n=walker.nextNode(); n; n=walker.nextNode()) {
    const e=n.parentElement, text=n.textContent?.trim().replace(/\s+/g,' ').slice(0,39);
    if (!text || !e || ignore(e)|| e.closest('svg,style,.mission-hidden-rune-text,[aria-hidden=true]')) continue;
    const range=new Range();
    range.selectNodeContents(n);
    const ranges=Array.from(range.getClientRects()).filter(r=>r.width>1 && r.height>1);
    if (!ranges.length)continue;
    const font=parseFloat(style(e).fontSize);
    if(!e.closest('[aria-hidden=true],.artwork-frame') && ranges.some(r=>r.left<safeArea.left-2||r.right>innerWidth-safeArea.right+2)) {
      notes.push('safe text '+text);
    }
    let hidden=false;
    const clips:string[]=[];
    let scroll=false;
    for(let a:Element|null=e;a && a!==root.parentElement;a=a.parentElement){
      if(style(a).display==='contents')continue;
      const s=style(a), rect=a.getBoundingClientRect();
      if(s.opacity==='0'||s.clipPath==='inset(50%)'||rect.height<2&&s.overflowY==='hidden'){hidden=true;break;}
      if((s.overflowY==='auto'||s.overflowY==='scroll')&&a.scrollHeight>a.clientHeight+1) {
        scroll = true;
        if(a.clientHeight<42)clips.push('scroll room '+id(a));
      }
      const cropY=!scroll && ['hidden','clip'].includes(s.overflowY);
      const cropX=['clip','hidden'].includes(s.overflowX);
      if (!cropY&&!cropX)continue;
      for(const r of ranges) {
        const lost=Math.max(cropY?Math.max(rect.top-r.top,r.bottom-rect.bottom):0,cropX?Math.max(rect.left-r.left,r.right-rect.right):0);
        if(lost>2.4){clips.push(trim(lost)+'px at '+id(a));break;}
      }
    }
    if(hidden)continue;
    if(clips.length)rows.push('clipped '+text+' '+clips[0]);
    if(font<11.8)notes.push('small '+text+' '+trim(font));
    const button=e.closest('button');
    if(button&&!button.matches('.mission-revealed-rune,.word-class-tap-target,.grammar-wall-brick')) {
      const r=button.getBoundingClientRect();
      const pad=Math.min(...ranges.map(v=>Math.min(v.x-r.x,r.right-v.right)));
      const vpad=Math.min(...ranges.map(v=>Math.min(v.top-r.top,r.bottom-v.bottom)));
      if(button.closest('.mission-fact-bank') && (pad<9||vpad<5))
        rows.push('fact inside bevel '+text+' ('+trim(pad)+','+trim(vpad)+')');
      if(pad<3.8||vpad<1.5)notes.push('edge '+text+' ('+trim(pad)+','+trim(vpad)+')');
    }
  }
  return {safeArea,violations:[...new Set(rows)], notes:[...new Set(notes)]};
}

export function describeLayout(selector:string) {
  return [...document.querySelectorAll<HTMLElement>(selector)].map(el=>{
    const s=getComputedStyle(el), {x,y,width,height}=el.getBoundingClientRect();
    return [el.className.toString().split(' ').slice(0,2).join('.'),[x,y,width,height].map(Math.round).join(','),[s.display,s.position,s.flex,s.alignSelf,s.padding,s.gap,s.overflow,s.gridTemplateColumns,s.gridTemplateRows,s.gridArea,s.minHeight,s.maxHeight].join(' ')];
  });
}

/** Animation can expand the scroll area even if the final frame fits.
 * Measure real frames during the staggered medal reveal and XP animation. */
export async function inspectRewardMotion() {
  const start=performance.now();
  const detail=document.querySelector<HTMLElement>('.level-result-content');
  if(!detail) throw Error('Results disappeared before the animation');
  let frames=0, horizontal=0, vertical=0, escaped=0;
  do {
    await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
    if(!detail.isConnected) throw Error('Results remounted during the reveal');
    frames++;
    horizontal=Math.max(horizontal,detail.scrollWidth-detail.clientWidth);
    vertical=Math.max(vertical,detail.scrollHeight-detail.clientHeight);
    for(const token of detail.querySelectorAll<HTMLImageElement>('.level-result-medals img')){
      const box=token.closest('[aria-hidden="true"]');
      if(!box)throw Error('Missing reward socket');
      const slot=box.getBoundingClientRect();
      const icon=token.getBoundingClientRect();
      escaped=Math.max(escaped,slot.left-icon.left,icon.right-slot.right,slot.top-icon.top,icon.bottom-slot.bottom);
    }
  } while(performance.now()-start<1480);
  return {frames,horizontal,vertical,escaped:Math.round(escaped*10)/10};
}
