export type TimelinePoint = 'past' | 'present' | 'future';
export type TenseTimelineRound = {
  id: string; sentence: string; point: TimelinePoint; domain: 'G4.1a' | 'G4.1b' | 'G4.1c' | 'G4.1d'; forms: [string, string]; explanation: string;
};

export const TENSE_TIMELINE_ROUNDS: TenseTimelineRound[] = [
  { id: 'timeline-keeper', sentence: 'Yesterday, the keeper ___ the gate.', point: 'past', domain: 'G4.1a', forms: ['opened', 'opens'], explanation: 'Yesterday places the opening in the past, so opened is needed.' },
  { id: 'timeline-ranger', sentence: 'Right now, the ranger ___ the path.', point: 'present', domain: 'G4.1d', forms: ['is checking', 'was checking'], explanation: 'Right now describes an action in progress in the present.' },
  { id: 'timeline-sailors', sentence: 'Tomorrow, the sailors ___ the harbour.', point: 'future', domain: 'G4.1c', forms: ['will leave', 'left'], explanation: 'Tomorrow places the departure in the future.' },
  { id: 'timeline-lantern', sentence: 'Last night, the lantern ___ in the window.', point: 'past', domain: 'G4.1d', forms: ['was glowing', 'is glowing'], explanation: 'Last night places the ongoing action in the past.' },
  { id: 'timeline-garden', sentence: 'These days, Maya ___ the garden every morning.', point: 'present', domain: 'G4.1a', forms: ['waters', 'watered'], explanation: 'These days makes it clear this is a present habit. Maya waters the garden.' },
  { id: 'timeline-bridge', sentence: 'Next week, the villagers ___ the bridge.', point: 'future', domain: 'G4.1c', forms: ['will repair', 'repaired'], explanation: 'Next week places the repair in the future.' },
  { id: 'timeline-bell', sentence: 'By the time we arrived, the bell ___ five times.', point: 'past', domain: 'G4.1b', forms: ['had rung', 'will ring'], explanation: 'Had rung puts the ringing before a second past event: our arrival.' },
  { id: 'timeline-keys', sentence: 'So far today, Maya ___ three keys.', point: 'present', domain: 'G4.1b', forms: ['has found', 'will find'], explanation: 'Has found links the earlier discoveries to now.' },
  { id: 'timeline-rescue-report', sentence: 'Rescue report: “We reached the harbour yesterday. The sailors ___ the damaged boat when we arrived.”', point: 'past', domain: 'G4.1d', forms: ['were repairing', 'are repairing'], explanation: 'Were repairing keeps the ongoing action in the past, matching reached and arrived.' },
  { id: 'timeline-lost-map', sentence: 'Witness report: “I found the empty case yesterday. Someone ___ the map before I arrived.”', point: 'past', domain: 'G4.1b', forms: ['had removed', 'will remove'], explanation: 'Had removed places the removal before another past event: the witness’s arrival.' },
  { id: 'timeline-live-message', sentence: 'Live message: “We are at the gate now. The keeper ___ our tickets at this moment.”', point: 'present', domain: 'G4.1d', forms: ['is checking', 'was checking'], explanation: 'Is checking matches now and at this moment in the live message.' },
  { id: 'timeline-crew-plan', sentence: 'Crew plan: “Today we prepare the tools. Tomorrow, we ___ the roof.”', point: 'future', domain: 'G4.1c', forms: ['will repair', 'repaired'], explanation: 'Will repair places tomorrow’s planned action after today’s preparation.' },
];
