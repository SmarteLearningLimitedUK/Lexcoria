export type EvidenceVerdict = 'supported' | 'contradicted' | 'not-stated';
export type FactFictionMission = {
  id: string;
  title: string;
  passage: string;
  statement: string;
  verdict: EvidenceVerdict;
  explanation: string;
};

export const FACT_FICTION_MISSIONS: FactFictionMission[] = [
  { id: 'harbour-support', title: 'The Harbour Bell', passage: 'At sunrise, Nell rang the harbour bell twice. Her uncle checked the boats while she carried the rope to the shed.', statement: 'Nell rang the bell twice.', verdict: 'supported', explanation: 'The passage directly says Nell rang the bell twice.' },
  { id: 'harbour-contradict', title: 'The Harbour Bell', passage: 'At sunrise, Nell rang the harbour bell twice. Her uncle checked the boats while she carried the rope to the shed.', statement: 'Nell rang the bell three times.', verdict: 'contradicted', explanation: 'The passage says twice, not three times.' },
  { id: 'harbour-unstated', title: 'The Harbour Bell', passage: 'At sunrise, Nell rang the harbour bell twice. Her uncle checked the boats while she carried the rope to the shed.', statement: 'Nell ate breakfast before ringing the bell.', verdict: 'not-stated', explanation: 'The passage does not say whether Nell ate breakfast.' },
  { id: 'library-support', title: 'The Library Map', passage: 'On Tuesday, Arun borrowed a map from the library. He returned it on Friday and thanked the librarian.', statement: 'Arun returned the map on Friday.', verdict: 'supported', explanation: 'The passage says he returned the map on Friday.' },
  { id: 'library-contradict', title: 'The Library Map', passage: 'On Tuesday, Arun borrowed a map from the library. He returned it on Friday and thanked the librarian.', statement: 'Arun did not thank the librarian.', verdict: 'contradicted', explanation: 'The passage says he thanked the librarian.' },
  { id: 'library-unstated', title: 'The Library Map', passage: 'On Tuesday, Arun borrowed a map from the library. He returned it on Friday and thanked the librarian.', statement: 'The map showed a mountain.', verdict: 'not-stated', explanation: 'The passage does not describe what the map showed.' },
  { id: 'garden-support', title: 'The Garden Gate', passage: 'A storm damaged the garden gate. On Saturday, Maya and Lee fixed it together using wood from the shed.', statement: 'Maya and Lee repaired the gate together.', verdict: 'supported', explanation: 'The passage says Maya and Lee fixed the gate together.' },
  { id: 'garden-contradict', title: 'The Garden Gate', passage: 'A storm damaged the garden gate. On Saturday, Maya and Lee fixed it together using wood from the shed.', statement: 'The storm left the garden gate undamaged.', verdict: 'contradicted', explanation: 'The passage says the storm damaged the gate.' },
  { id: 'garden-unstated', title: 'The Garden Gate', passage: 'A storm damaged the garden gate. On Saturday, Maya and Lee fixed it together using wood from the shed.', statement: 'Maya painted the gate green.', verdict: 'not-stated', explanation: 'No paint or gate colour is mentioned.' },
];
