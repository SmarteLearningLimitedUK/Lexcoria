import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import WellbeingShell from '../WellbeingShell';
import { WellbeingActivityComponentProps } from '../types';
import { useActivityInterval, useActivityTimers } from '../useActivityTimers';
import { useGroveDrag } from './useGroveDrag';
import blue from '../../folio/grove/koi-blue.webp';
import coral from '../../folio/grove/koi-coral.webp';
import gold from '../../folio/grove/koi-gold.webp';
import sage from '../../folio/grove/koi-sage.webp';

type Fish = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
};

const pads = [
  { id: 1, x: 13, y: 25, targetX: 38, targetY: 25 },
  { id: 2, x: 87, y: 25, targetX: 62, targetY: 75 },
  { id: 3, x: 13, y: 75, targetX: 38, targetY: 75 },
  { id: 4, x: 87, y: 75, targetX: 62, targetY: 25 },
];
const pondColors = [blue, coral, gold, sage];

const makeFish = (id: number): Fish => ({
  id,
  x: 10 + (id % 5) * 15 + (id * 7) % 11,
  y: 12 + (id % 6) * 11 + (id * 5) % 9,
  vx: (id % 2 === 0 ? 0.16 : -0.14) * (1 + (id % 3) * 0.15),
  vy: (id % 3 === 0 ? 0.08 : -0.07) * (1 + (id % 4) * 0.1),
  color: pondColors[id % pondColors.length],
});

const PeacefulPond: React.FC<WellbeingActivityComponentProps> = ({ title, onComplete, onExit }) => {
  const schedule = useActivityTimers();
  const quiet = useReducedMotion();
  const [pulse, setPulse] = useState({ x: 50, y: 50, dx: 0, dy: 0, active: false });
  const [fish, setFish] = useState<Fish[]>(() => Array.from({ length: 9 }, (_, index) => makeFish(index)));
  const [placed, setPlaced] = useState<number[]>([]);
  const [selected, select] = useState<number | null>(null);
  const finishedRef = useRef(false);
  const settle = (id: number) => {
    setPlaced(current => current.includes(id) ? current : [...current, id]);
    select(null);
  };
  const { surface, moving, piece } = useGroveDrag(({ id, x, y, width, height }) => {
    const pad = pads.find(p => p.id === id)!;
    if (Math.hypot((x - pad.targetX) * width / 100, (y - pad.targetY) * height / 100) <= 36) settle(id);
    else select(id);
  });
  const message = placed.length === pads.length ? 'The pond has settled beautifully.'
    : selected ? 'Now tap ring ' + selected + '.' : 'Match each lily pad to its ring. Drag or tap both.';

  useActivityInterval(() => {
    if (finishedRef.current || quiet) return;
      setFish((current) => current.map((item) => {
        let nx = item.x + item.vx;
        let ny = item.y + item.vy;
        let vx = item.vx;
        let vy = item.vy;

        if (pulse.active) {
          const dx = nx - pulse.x;
          const dy = ny - pulse.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const influence = Math.max(0, 11 - dist) / 11;
          vx += (pulse.dx * 0.08 + dx / dist * 0.03) * influence;
          vy += (pulse.dy * 0.08 + dy / dist * 0.03) * influence;
        }

        pads.forEach((pad) => {
          const centre = moving?.id === pad.id ? moving : placed.includes(pad.id) ? { x: pad.targetX, y: pad.targetY } : pad;
          const dx = nx - centre.x;
          const dy = ny - centre.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          if (dist < 8) {
            vx += dx / dist * 0.04;
            vy += dy / dist * 0.04;
          }
        });

        if (nx < 3 || nx > 97) vx *= -1;
        if (ny < 3 || ny > 97) vy *= -1;
        nx = Math.max(3, Math.min(97, nx));
        ny = Math.max(3, Math.min(97, ny));

        const speed = Math.hypot(vx, vy) || 1;
        const easing = Math.min(.28, Math.max(.07, speed * .99)) / speed;
        vx *= easing;
        vy *= easing;
        return { ...item, x: nx, y: ny, vx, vy };
      }));
  }, 30);

  useEffect(() => {
    if (finishedRef.current) return;
    if (placed.length === pads.length) {
      finishedRef.current = true;
      schedule(onComplete, 1200);
    }
  }, [placed.length, onComplete, schedule]);

  const ripple = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || !event.isPrimary) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) * 100 / rect.width;
    const y = (event.clientY - rect.top) * 100 / rect.height;
    setPulse({ x, y, dx: 0, dy: 0, active: true });
    schedule(() => setPulse(p => p.x === x && p.y === y ? { ...p, active: false } : p), 800);
  };

  return (
    <WellbeingShell title={title} subtitle={message} type="Grounding" progress={placed.length * 25} onExit={onExit}>
      <div ref={surface} onPointerDown={ripple} className="grove-pond">
        {fish.map(item => <img key={item.id} src={item.color} alt="" draggable={false}
          style={{left: item.x + '%', top: item.y + '%', transform: 'translate(-50%,-50%) rotate(' + Math.atan2(item.vy, item.vx) + 'rad)'}} />)}
        {pulse.active && <span className="pond-ripple" key={pulse.x + '-' + pulse.y} style={{left:pulse.x+'%', top:pulse.y+'%'}}/>}
        {pads.map(p => <button type="button" data-button-skin="none" className="pond-ring" key={'ring-'+p.id}
          style={{left:p.targetX+'%', top:p.targetY+'%'}} aria-label={'Ring '+p.id}
          disabled={placed.includes(p.id)} data-ready={selected===p.id} onClick={()=>{if(selected===p.id) settle(p.id);}}>
          {p.id}
        </button>)}
        {pads.filter(p=>!placed.includes(p.id)).map(p=><button key={p.id} className="pond-pad"
          type="button" data-button-skin="none" data-pad={p.id} aria-pressed={selected===p.id}
          aria-label={'Lily pad '+p.id} {...piece(p,()=>select(selected===p.id?null:p.id))}>{p.id}</button>)}
      </div>
    </WellbeingShell>
  );
};

export default PeacefulPond;
