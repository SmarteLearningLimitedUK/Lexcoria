import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import Folio from '../../folio/Folio';
import WellbeingShell from '../WellbeingShell';
import { WellbeingActivityComponentProps } from '../types';
import { useActivityTimers } from '../useActivityTimers';
import { clearGameplayTimeout } from '../../platform/gameplayTimeout';

const phases = [
  { label: 'Breathe in', beats: 4 },
  { label: 'Hold', beats: 2 },
  { label: 'Breathe out', beats: 4 },
];
const totalCycles = 4;
const breathingFact = {
  title: 'Breathing fact',
  text: 'Slow breathing can help your heart rate settle and make your body feel calmer.',
};

const BreathingBloom: React.FC<WellbeingActivityComponentProps> = ({ title, onComplete, onExit }) => {
  const quiet = useReducedMotion();
  const [stepIndex, setStepIndex] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [finished, setFinished] = useState(false);
  const schedule = useActivityTimers();

  useEffect(() => {
    if (finished) return;
    const timeoutId = schedule(() => {
      if (stepIndex === phases.length - 1) {
        if (cycle === totalCycles - 1) {
          setFinished(true);
          schedule(onComplete, 1800);
          return;
        }
        setCycle((value) => value + 1);
        setStepIndex(0);
        return;
      }
      setStepIndex((value) => value + 1);
    }, phases[stepIndex].beats * 700);

    return () => clearGameplayTimeout(timeoutId);
  }, [cycle, onComplete, stepIndex, finished, schedule]);

  const progress = ((cycle * phases.length) + stepIndex + 1) / (totalCycles * phases.length) * 100;
  const bloomScale = useMemo(() => {
    if (phases[stepIndex].label === 'Breathe in') return 1.12;
    if (phases[stepIndex].label === 'Hold') return 1.18;
    return 0.92;
  }, [stepIndex]);

  return (
    <WellbeingShell
      title={title}
      subtitle={finished ? 'That’s all four breaths' : phases[stepIndex].label}
      type="Breathing"
      progress={progress}
      onExit={onExit}
    >
      <div className="bubble-pool">
        <motion.div className="breathing-orb"
          initial={false} animate={{scale:quiet ? 1 : bloomScale}}
          transition={{ duration:quiet ? 0 : phases[stepIndex].beats * .7, ease:'easeInOut' }}>
          <Folio scene="lily" load={bloomScale-0.8} progress={progress / 100} paused={finished}/>
        </motion.div>
        {!finished && <strong className="grove-caption">Breath {cycle+1} of {totalCycles}</strong>}
      </div>

      {finished ? (
        <motion.div className="grove-caption" role="status" initial={{ opacity:0 }} animate={{ opacity:1 }}>
          {breathingFact.text}
        </motion.div>
      ) : null}
    </WellbeingShell>
  );
};

export default BreathingBloom;
