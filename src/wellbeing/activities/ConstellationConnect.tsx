import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import WellbeingShell from '../WellbeingShell';
import { WellbeingActivityComponentProps } from '../types';
import { useActivityTimers } from '../useActivityTimers';

const stars = [
  { x: 20, y: 55 },
  { x: 36, y: 35 },
  { x: 56, y: 28 },
  { x: 74, y: 44 },
  { x: 64, y: 66 },
];

const constellationFacts = [
  {
    name: 'The Lantern Path',
    fact: 'This constellation is used as a sky guide in many old sea stories.',
  },
  {
    name: 'The Grove Crown',
    fact: 'Some islanders say this pattern marks the beginning of a calm night.',
  },
  {
    name: 'The Wave Walker',
    fact: 'Constellations were often used to help travellers keep their bearings at night.',
  },
];

const ConstellationConnect: React.FC<WellbeingActivityComponentProps> = ({ title, onComplete, onExit }) => {
  const schedule = useActivityTimers();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showFact, setShowFact] = useState(false);
  const [factIndex] = useState(() => Math.floor(Math.random() * constellationFacts.length));
  const lines = useMemo(() => stars.slice(0, currentIndex), [currentIndex]);
  const constellation = constellationFacts[factIndex];

  const handleSelect = (index: number) => {
    if (index !== currentIndex) return;
    if (index === stars.length - 1) {
      setCurrentIndex(stars.length);
      setShowFact(true);
      schedule(onComplete, 2200);
      return;
    }
    setCurrentIndex((value) => value + 1);
  };

  return (
    <WellbeingShell title={title} subtitle={showFact ? constellation.name : "Tap the stars in order."} type="Focus" progress={(currentIndex / stars.length) * 100} onExit={onExit}>
      <div className="grove-sky">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
          {lines.slice(1).map((_, index) => {
            const from = stars[index];
            const to = stars[index + 1];
            if (!to) return null;
            return <line key={`line-${index}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="rgba(165,243,252,0.9)" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinecap="round" />;
          })}
        </svg>
        {stars.map((star, index) => <button key={index} type="button" data-button-skin="none" className="calm-star-target" style={{ left: `${star.x}%`, top: `${star.y}%` }} aria-label={`Star ${index + 1} of ${stars.length}`} data-lit={index<currentIndex} aria-current={index === currentIndex ? 'step' : undefined} aria-disabled={index !== currentIndex} onClick={() => handleSelect(index)}>{index + 1}</button>)}

        {showFact ? (
          <motion.div className="grove-caption" role="status" initial={{opacity:0}} animate={{opacity:1}}>
            {constellation.fact}
          </motion.div>
        ) : null}
      </div>
    </WellbeingShell>
  );
};

export default ConstellationConnect;
