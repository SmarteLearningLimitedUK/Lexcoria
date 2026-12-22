import React from 'react';
import { stillFor } from '../folio/direction';
import WellbeingShell from './WellbeingShell';
import type { WellbeingActivityMeta } from './types';

const groveArt:Record<WellbeingActivityMeta['id'],string>={
  breathing_bloom:'lily', peaceful_pond:'pond', candle_calm:'nursery',
  constellation_connect:'haven-pathstar', leaf_drift:'haven-amber', thought_sort:'haven-streamer',
};

interface WellbeingHubProps {
  activities: WellbeingActivityMeta[];
  calmTokens: number;
  onSelect: (activityId: WellbeingActivityMeta['id']) => void;
  onExit: () => void;
}

const WellbeingHub: React.FC<WellbeingHubProps> = ({ activities, calmTokens, onSelect, onExit }) => {
  return (
    <WellbeingShell
      title="Calm Grove"
      subtitle="Gentle reset games"
      onExit={onExit}
    >
      <div className="grove-paths" data-calm-tokens={calmTokens}>
        {activities.map(activity => (
          <button key={activity.id} type="button" className="wellbeing-hub-activity"
            data-button-skin="none" data-path={activity.id} onClick={()=>onSelect(activity.id)}
            aria-label={activity.title} aria-description={activity.description}>
            <img src={stillFor(groveArt[activity.id])} alt="" draggable={false}/>
            <strong>{activity.title}</strong>
            <span>{activity.durationEstimate}</span>
          </button>
        ))}
      </div>
    </WellbeingShell>
  );
};

export default WellbeingHub;
