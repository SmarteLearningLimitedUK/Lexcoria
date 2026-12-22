import { useLayoutEffect, useRef } from 'react';
import { playGameContact } from '../audio/gameAudio';
import { isGameplayPaused } from '../platform/gameplayTimeout';
import { isNativeAppBackgrounded } from '../platform/nativeApp';
import crystal from '../../variants/matharia-shell/assets/png/gameplay/match_gem_cyan@2x.webp';
import ember from '../../variants/matharia-shell/assets/png/gameplay/match_gem_ruby@2x.webp';

type Point = {x:number; y:number};

// The same lightweight battery can be above, below, or to the right of the
// arena. Measure the actual painted muzzle after the final layout, then keep
// the projectiles in that coordinate system. Never read an answer before fire.
function centre(node:Element, root:DOMRect):Point {
  const r=node.getBoundingClientRect();
  return {x:r.x-root.x+r.width*.5,y:r.y-root.y+r.height*.5};
}

function muzzle(image:HTMLImageElement, root:DOMRect):Point {
  const r=image.getBoundingClientRect();
  if(!image.naturalWidth)return centre(image,root);
  const scale=Math.min(r.width/image.naturalWidth,r.height/image.naturalHeight);
  const w=scale*image.naturalWidth, h=scale*image.naturalHeight;
  const [x,y]=getComputedStyle(image).objectPosition.split(' ').map(parseFloat);
  const tower=image.currentSrc.includes('tower');
  return {x:r.x-root.x+(r.width-w)*x/100+w*(tower?.72:.26),
    y:r.y-root.y+(r.height-h)*y/100+h*(tower?.13:.375)};
}

export default function Volley({hits}:{hits:boolean[]}) {
  const layer=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const surface=layer.current;
    if(!surface || matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const root:HTMLElement=surface.parentElement!;
    const guns=Array.from(root.querySelectorAll<HTMLImageElement>('.word-class-tower-art'));
    const shots=Array.from(surface.children) as HTMLElement[];
    const target=root.querySelector<HTMLElement>('.folio-rival') ?? root.querySelector<HTMLElement>('.folio-opponent');
    const backup=root.querySelector<HTMLElement>('.folio-opponent');
    if(!target || shots.length!==guns.length)return;
    let positions:Point[]=[],end:Point={x:0,y:0},update=true,age=0,frame=0,last=performance.now();
    function layout(){
      const r=surface!.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const actor=target!.offsetWidth?target:backup;
      if(!actor?.offsetWidth)return;
      const sx=surface!.offsetWidth/r.width, sy=surface!.offsetHeight/r.height;
      const local=(p:Point)=>({x:p.x*sx,y:p.y*sy});
      positions=guns.map(gun=>local(muzzle(gun,r)));
      end=local(centre(actor,r));
      update=false;
    }
    const observer=new ResizeObserver(()=>{update=true});
    [surface,target,...guns].forEach(x=>observer.observe(x));
    const fired=new Set<number>();
    function tick(now:number){
      const elapsed=now-last;last=now;
      if(!document.hidden && !isNativeAppBackgrounded() && !isGameplayPaused()){
        if(update)layout();
        age+=Math.min(elapsed,55);
        positions.forEach(({x,y},index)=>{
          const shot=shots[index];
          const f=(age-index*144)/580;
          const u=Math.min(1,Math.max(0,f));
          const good=shot.dataset.hit==='true';
          const flight=good?u:u*.22;
          const arc=good?Math.min(60,Math.abs(end.x-x)*.19,Math.min(end.y,y)*.8):9;
          const px=x+(end.x-x)*flight;
          const py=y+(end.y-y)*flight-4*arc*u*(1-u)+(good?0:36*u*u);
          if(f>=0 && !fired.has(index)){
            fired.add(index);
            playGameContact(good?'arcane':'metal');
          }
          const burst=Math.max(0,(f-1)*3.5);
          const scale=good?1+burst*1.3:1-u*.55;
          shot.style.opacity=String(f<0?0:Math.max(0,1-burst));
          shot.style.transform='translate3d('+px+'px,'+py+'px,0) scale('+scale+') rotate('+u*270+'deg)';
        });
      }
      if(age<1210)frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
    return ()=>{cancelAnimationFrame(frame);observer.disconnect()};
  },[]);
  return <div className="folio-volley" ref={layer} aria-hidden="true">
    {hits.map((hit,i)=><img src={hit?crystal:ember} data-hit={hit} alt="" key={i} draggable={false}/>)}
  </div>;
}
