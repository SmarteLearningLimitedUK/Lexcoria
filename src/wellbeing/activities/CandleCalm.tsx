import React, { useMemo, useState } from 'react';
import { stillFor } from '../../folio/direction';
import WellbeingShell from '../WellbeingShell';
import { WellbeingActivityComponentProps } from '../types';
import { useActivityTimers } from '../useActivityTimers';

const clutterItems = [
  {id:'toy', label:'Toy bear'}, {id:'redbook', label:'Book'},
  {id:'slipper', label:'Slipper'}, {id:'cup', label:'Cup'},
  {id:'blocks', label:'Blocks'}, {id:'tablet', label:'Tablet'},
];

const sleepFacts = [
  {
    title: 'Sleep fact',
    text: 'A tidy bedtime routine can help your brain switch off stress and settle more easily.',
  },
  {
    title: 'Sleep fact',
    text: 'Good sleep supports memory, focus, and mood the next day.',
  },
  {
    title: 'Sleep fact',
    text: 'A calm, clutter-free bedroom can make it easier to drift off and rest well.',
  },
];

const CandleCalm: React.FC<WellbeingActivityComponentProps> = ({ title, onComplete, onExit }) => {
  const schedule = useActivityTimers();
  const [clearedItems, setClearedItems] = useState<string[]>([]);
  const [factIndex] = useState(() => Math.floor(Math.random() * sleepFacts.length));
  const [showFact, setShowFact] = useState(false);
  const sleepy = clearedItems.length === clutterItems.length;
  const progress = ((clearedItems.length + Number(showFact)) / (clutterItems.length + 1)) * 100;
  const bedroomFact = useMemo(() => sleepFacts[factIndex], [factIndex]);

  const clearItem = (id: string) => {
    if (showFact) return;
    setClearedItems((current) => {
      if (current.includes(id)) return current;
      return [...current, id];
    });
  };

  const handleCribTap = () => {
    if (!sleepy || showFact) return;
    setShowFact(true);
    schedule(onComplete, 2200);
  };

  return (
    <WellbeingShell title={title} subtitle={showFact ? 'Good night!' : sleepy ? 'Tap the crib to tuck the baby monster in.' : 'Tap each item to tidy the room.'} type="Grounding" progress={progress} onExit={onExit}>
      <div className="nursery-floor">
        <button className="grove-cradle" type="button" data-button-skin="none"
          disabled={!sleepy || showFact} onClick={handleCribTap} aria-label="Tuck in the baby monster">
          <img src={stillFor(showFact?'asleep':'nursery')} alt="" draggable={false}/>
        </button>
        {!showFact ? <div className="grove-toys">
          {clutterItems.map((item,index)=><button key={item.id} type="button" data-button-skin="none"
            className="grove-toy" style={{gridArea: String(1+index%3)+' / '+(index<3?'1':'3')}}
            disabled={clearedItems.includes(item.id)} aria-label={'Put away '+item.label}
            onClick={()=>clearItem(item.id)}><img src={stillFor(item.id)} alt="" draggable={false}/></button>)}
        </div> : <p role="status" className="grove-caption">{bedroomFact.text}</p>}
      </div>
    </WellbeingShell>
  );
};

export default CandleCalm;
