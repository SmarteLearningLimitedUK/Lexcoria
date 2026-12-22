import { useRef, type PointerEvent } from 'react';
import { triggerHaptic } from '../haptics';
import { playGameContact } from '../audio/gameAudio';

export type StageAction = {
  label: string;
  move: 'fire' | 'pull' | 'lift' | 'launch' | 'strike' | 'clock' | 'vault' | 'die';
  perform: () => void;
};

// This direct control is an alternative to the game's ordinary action.
// A tap always works. A deliberate swipe must finish in the indicated
// direction, so a slip, cancelled touch or second finger cannot submit.
const vectors = {
  fire: [1,0], launch: [1,0], pull: [0,1], lift: [0,-1], strike: [0,1], die:[0,1], clock:[0,0], vault:[0,0],
} as const;
export default function StageControl({action, onDraw}:{action: StageAction; onDraw:(amount:number)=>void}) {
  const start = useRef<{x:number;y:number;pointer:number; distance:number; cx:number; cy:number; angle?:number; arc:number} | null>(null);
  const suppressClick = useRef(false);
  const [vx,vy] = vectors[action.move];
  const twist = action.move === 'vault' || action.move === 'clock';
  const drive = twist || action.move === 'die';
  const run = () => {
    playGameContact(action.move === 'launch' ? 'water' : action.move === 'fire' ? 'arcane' : action.move === 'pull' || drive ? 'metal' : 'stone');
    action.perform();
  };
  function update(e:PointerEvent<HTMLButtonElement>) {
    const press = start.current;
    if (!press || press.pointer !== e.pointerId) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    const travel = dx * vx + dy * vy;
    const away = Math.abs(dx * vy - dy * vx);
    const moved = Math.hypot(dx,dy);
    let ratio = away > Math.max(24,travel) ? 0 : Math.max(0,Math.min(1,travel/press.distance));
    const node = e.currentTarget;
    if(moved>9)suppressClick.current = true;
    if(twist) {
      // Wind the actual dial. Ignore the singular point in the middle so
      // swiping straight across it can never count as half a revolution.
      const x=e.clientX-press.cx, y=e.clientY-press.cy;
      if(Math.hypot(x,y) < press.distance*.34) press.angle=undefined;
      else {
        const angle=Math.atan2(y,x);
        if(press.angle!==undefined){
          const delta=angle-press.angle;
          const step=Math.atan2(Math.sin(delta),Math.cos(delta));
          if(Math.abs(step)<Math.PI*.65)press.arc+=step;
        }
        press.angle=angle;
      }
      // Either hand can turn the wheel. Reversing unwinds it before release.
      ratio=Math.min(1,Math.abs(press.arc)/(Math.PI*.43));
    }
    onDraw(ratio);
    node.style.setProperty('--wind', ratio+'turn');
    node.style.setProperty('--slide-x', vx*ratio*12+'px');
    node.style.setProperty('--slide-y', vy*ratio*12+'px');
    return ratio;
  }
  function reset(e:PointerEvent<HTMLButtonElement>){
    if(start.current?.pointer!==e.pointerId)return;
    start.current=null;
    onDraw(0);
    e.currentTarget.style.removeProperty('--wind');
    e.currentTarget.style.removeProperty('--slide-x');
    e.currentTarget.style.removeProperty('--slide-y');
  }
  return <button type="button" data-button-skin="none" data-ui-sound="handled"
    className={drive ? "folio-drive folio-drive-"+action.move : "folio-lever"} data-gesture={action.move} aria-label={action.label}
    onPointerDown={e=>{
      if (!e.isPrimary || e.button!==0 || start.current) return;
      suppressClick.current=false;
      const bounds=e.currentTarget.getBoundingClientRect();
      start.current={x:e.clientX, y:e.clientY, pointer:e.pointerId, distance:Math.min(44,bounds.width*.49),
        cx:bounds.left+bounds.width/2,cy:bounds.top+bounds.height/2,arc:0};
      update(e);
      e.currentTarget.setPointerCapture(e.pointerId);
      triggerHaptic('light');
    }}
    onPointerMove={update}
    onPointerUp={e=>{
      if(start.current?.pointer!==e.pointerId)return;
      const fired=update(e)===1;
      reset(e);
      if(fired){suppressClick.current=true; run();}
    }}
    onPointerCancel={e=>{if(start.current?.pointer===e.pointerId)suppressClick.current=true;reset(e);}}
    onLostPointerCapture={e=>{if(start.current?.pointer===e.pointerId)suppressClick.current=true;reset(e);}}
    onClick={e=>{if(e.detail===0||!suppressClick.current)run();}}
  ><span aria-hidden="true" /></button>;
}
