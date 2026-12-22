import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import WellbeingShell from '../WellbeingShell';
import { WellbeingActivityComponentProps } from '../types';
import { useActivityTimers } from '../useActivityTimers';

import Folio from '../../folio/Folio';
import { stillFor } from '../../folio/direction';
import { useGroveDrag } from './useGroveDrag';

const initialLeaves = [
  { id: 1, x: 18, y: 24, art: 'haven-amber' },
  { id: 2, x: 50, y: 32, art: 'haven-lime' },
  { id: 3, x: 82, y: 22, art: 'haven-bay' },
];

const LeafDrift: React.FC<WellbeingActivityComponentProps> = ({ title, onComplete, onExit }) => {
  const [guided, setGuided] = useState<number[]>([]);
  const quiet = useReducedMotion();
  const schedule = useActivityTimers();
  const finished = useRef(false);
  useEffect(() => {
    if (guided.length < initialLeaves.length || finished.current) return;
    finished.current = true;
    schedule(onComplete, 850);
  }, [guided.length, onComplete, schedule]);

  const origins = useRef(new Map<number, { x:number; y:number }>());
  const guide = (id: number, origin?: { x:number; y:number }) => {
    if (origin) origins.current.set(id,origin);
    setGuided(current => current.includes(id) ? current : [...current,id]);
  };
  const { surface, moving, piece } = useGroveDrag(({id,x,y}) => {
    if (y >= 53 && x >= 24 && x <= 76) guide(id,{x,y});
  });

  return (
    <WellbeingShell title={title} subtitle="Tap a leaf or slide it into the glow." type="Grounding" progress={guided.length * 100 / initialLeaves.length} onExit={onExit}>
      <div className="grove-leaves" ref={surface}>
        <div className="grove-glow"><Folio scene="lantern" load={guided.length / 3} choice={guided.length} /></div>
        {initialLeaves.map(leaf => {
          const from = origins.current.get(leaf.id) ?? leaf;
          const home = guided.includes(leaf.id);
          const binding = piece(leaf,()=>guide(leaf.id));
          if (home) return <motion.img key={'home-'+leaf.id} className="grove-arrival"
            src={stillFor(leaf.art)} alt="" initial={quiet ? false : { left:from.x+'%', top:from.y+'%', scale:1, opacity:1 }}
            animate={{left:'50%', top:'74%', scale:.3, opacity:0}} transition={{duration:quiet ? 0 : .66}}/>;
          return <button className="grove-leaf" key={leaf.id} data-button-skin="none" type="button"
            aria-label={'Guide leaf '+leaf.id+' into the glow'} data-dragging={moving?.id === leaf.id}
            {...binding}>
            <motion.img src={stillFor(leaf.art)} draggable={false} alt="" initial={false}
              animate={quiet||moving?.id===leaf.id?{rotate:0,y:0}:{rotate:[-6,9,-6],y:[0,-6,0]}}
              transition={{duration:quiet?0:3+leaf.id/2,repeat:quiet?0:Infinity, ease:'easeInOut'}}/>
          </button>;
        })}
      </div>
    </WellbeingShell>
  );
};

export default LeafDrift;
