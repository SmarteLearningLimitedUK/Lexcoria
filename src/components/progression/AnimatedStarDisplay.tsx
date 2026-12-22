import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import AssetIcon from '../AssetIcon';
import { StarCount } from '../../lib/progression/types';

interface AnimatedStarDisplayProps {
  stars: StarCount;
  play?: boolean;
  /** Keep unawarded sockets dim while the result card arrives. */
  waitForPlay?: boolean;
  sizeClassName?: string;
  staggerMs?: number;
}

const useReducedMotion = () => {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return reduced;
};

const AnimatedStarDisplay: React.FC<AnimatedStarDisplayProps> = ({
  stars,
  play = true,
  waitForPlay = false,
  sizeClassName = 'h-10 w-10 md:h-12 md:w-12',
  staggerMs = 180,
}) => {
  const reducedMotion = useReducedMotion();
  // Turn each stone on its own axis inside its socket. Screen-sized fly-ins
  // changed scrollHeight and travelled across the marks on compact phones.
  const spin = play && !reducedMotion;
  const waiting = waitForPlay && !play && !reducedMotion;
  return (
    <div className="relative flex items-center justify-center gap-2" role="img" aria-label={`${stars} of 3 tokens earned`}>
      {[1, 2, 3].map(slot => {
        const earned = slot <= stars;
        const reveal = earned && spin;
        return (
          <div
            key={slot}
            aria-hidden="true"
            className={`relative rounded-full p-2 ${earned ? 'bg-amber-200/20 ring-1 ring-amber-300/60' : 'bg-white/10 ring-1 ring-white/15'}`}
          >
            <motion.div
              key={reveal ? 'turn' : 'rest'}
              initial={reveal ? { rotateY: -82, scale: 0.7, opacity: 0.3 } : false}
              animate={reveal ? {
                rotateY: [-82, 15, 0],
                scale: [0.7, 1.06, 1],
                opacity: [0.3, 1, 1],
              } : { opacity: earned && !waiting ? 1 : 0.32 }}
              transition={reveal ? {
                delay: (slot - 1) * staggerMs / 1000,
                duration: 0.48,
                ease: 'easeOut',
              } : { duration: 0 }}
            >
              <AssetIcon
                name="brainpowerToken"
                className={`${sizeClassName} ${earned && !waiting ? 'text-amber-200 drop-shadow-[0_0_6px_rgba(251,191,36,0.45)]' : 'text-white/45 grayscale saturate-0'}`}
              />
            </motion.div>
          </div>
        );
      })}
    </div>
  );
};

export default AnimatedStarDisplay;
