import BreathingBloom from './activities/BreathingBloom';
import CandleCalm from './activities/CandleCalm';
import ConstellationConnect from './activities/ConstellationConnect';
import LeafDrift from './activities/LeafDrift';
import PeacefulPond from './activities/PeacefulPond';
import ThoughtSort from './activities/ThoughtSort';
import { WellbeingActivityId, WellbeingActivityMeta } from './types';

export const WELLBEING_ACTIVITIES: WellbeingActivityMeta[] = [
  {
    id: 'breathing_bloom',
    title: 'Bubble Breath',
    subtitle: 'Follow four gentle breaths',
    type: 'Breathing',
    durationEstimate: '30 sec',
    description: 'Breathe in as the water lily grows and out as it settles.',
    icon: '🫧',
    component: BreathingBloom,
  },
  {
    id: 'peaceful_pond',
    title: 'Peaceful Pond',
    subtitle: 'Guide the lilypads and fish',
    type: 'Grounding',
    durationEstimate: '50 sec',
    description: 'Move the lily pads into their glowing rings and guide the fish.',
    icon: '🪷',
    component: PeacefulPond,
  },
  {
    id: 'candle_calm',
    title: 'Sleepy Room',
    subtitle: 'Clear the room and tuck the baby monster in',
    type: 'Grounding',
    durationEstimate: '35 sec',
    description: 'Clear the bedroom clutter, then tap the crib to help the baby monster settle.',
    icon: '🛏️',
    component: CandleCalm,
  },
  {
    id: 'constellation_connect',
    title: 'Star Path',
    subtitle: 'Trace the stars in order',
    type: 'Focus',
    durationEstimate: '40 sec',
    description: 'Connect the glowing stars in order and reveal the full path.',
    icon: '✨',
    component: ConstellationConnect,
  },
  {
    id: 'leaf_drift',
    title: 'Leaf Drift',
    subtitle: 'Guide leaves into the glow',
    type: 'Grounding',
    durationEstimate: '35 sec',
    description: 'Guide drifting leaves into a soft glow with light, easy touches.',
    icon: '🍃',
    component: LeafDrift,
  },
  {
    id: 'thought_sort',
    title: 'Worry Balloon',
    subtitle: 'Let worries float away',
    type: 'Thought Reset',
    durationEstimate: '45 sec',
    description: 'Choose words for how you feel, then release the balloon and watch it drift away.',
    icon: '🎈',
    component: ThoughtSort,
  },
];

export const WELLBEING_BY_ID: Record<WellbeingActivityId, WellbeingActivityMeta> = WELLBEING_ACTIVITIES.reduce((acc, activity) => {
  acc[activity.id] = activity;
  return acc;
}, {} as Record<WellbeingActivityId, WellbeingActivityMeta>);

export const WELLBEING_ACTIVITY_BY_ISLAND: Record<number, WellbeingActivityId> = {
  1: 'leaf_drift',
  2: 'breathing_bloom',
  3: 'constellation_connect',
  4: 'peaceful_pond',
  5: 'thought_sort',
};
