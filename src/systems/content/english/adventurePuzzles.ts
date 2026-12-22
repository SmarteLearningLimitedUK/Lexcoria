export type AdventurePuzzle = {
  id: string;
  kind: 'sort' | 'span' | 'order' | 'repair';
  instruction: string;
  sentence: string;
  tokens: string[];
  categories?: string[];
  target?: string;
  answer: number[];
  explanation: string;
  domain?: string;
  actorCheck?: [string, string];
};

export const WORD_CLASS_ADVENTURES: AdventurePuzzle[] = [
  { id: 'rune-classes-1', kind: 'sort', instruction: 'Sort the glowing words into their word-class chambers.', sentence: 'The nimble fox crept quietly.', tokens: ['nimble', 'crept', 'quietly'], categories: ['Adjective', 'Verb', 'Adverb'], answer: [0, 1, 2], explanation: 'Nimble describes the fox. Crept is the action. Quietly describes how it crept.' },
  { id: 'rune-classes-2', kind: 'sort', instruction: 'Sort each word as it is used in this sentence.', sentence: 'She carried a lantern.', tokens: ['She', 'carried', 'lantern'], categories: ['Pronoun', 'Verb', 'Noun'], answer: [0, 1, 2], explanation: 'She is a pronoun standing for a person. Carried is a verb. Lantern names an object.' },
  { id: 'rune-classes-3', kind: 'sort', instruction: 'Drag each word into its word-class chamber.', sentence: 'Those birds nested beneath the bridge.', tokens: ['Those', 'birds', 'beneath'], categories: ['Determiner', 'Noun', 'Preposition'], answer: [0, 1, 2], explanation: 'Those determines which birds. Birds is a noun. Beneath is a preposition showing position.' },
  { id: 'rune-classes-4', kind: 'sort', instruction: 'Sort each word as it is used in this sentence.', sentence: 'We waited patiently because it rained.', tokens: ['We', 'patiently', 'because'], categories: ['Pronoun', 'Adverb', 'Conjunction'], answer: [0, 1, 2], explanation: 'We is a pronoun. Patiently describes the waiting. Because introduces a subordinate clause.' },
  { id: 'rune-classes-5', kind: 'sort', instruction: 'Sort the glowing words into their word-class chambers.', sentence: 'An enormous dragon slept.', tokens: ['An', 'enormous', 'dragon'], categories: ['Determiner', 'Adjective', 'Noun'], answer: [0, 1, 2], explanation: 'An is a determiner. Enormous is an adjective describing the dragon. Dragon is a noun.' },
  { id: 'rune-classes-6', kind: 'sort', instruction: 'Use the sentence to decide each word class.', sentence: 'The children play outside after lunch.', tokens: ['children', 'play', 'after'], categories: ['Noun', 'Verb', 'Preposition'], answer: [0, 1, 2], explanation: 'Children is a plural noun. Play is a verb here. After introduces the noun lunch and is a preposition here.' },
];

export const CLAUSE_ADVENTURES: AdventurePuzzle[] = [
  { id: 'clause-bridge-1', kind: 'span', instruction: 'Tap every word in the subordinate clause.', sentence: 'We stayed indoors because rain was falling.', tokens: ['We', 'stayed', 'indoors', 'because', 'rain', 'was', 'falling.'], answer: [3, 4, 5, 6], explanation: 'Because rain was falling is the subordinate clause. It explains why we stayed indoors.' },
  { id: 'clause-bridge-2', kind: 'span', instruction: 'Tap every word in the main clause.', sentence: 'Although it was dark, Maya continued.', tokens: ['Although', 'it', 'was', 'dark,', 'Maya', 'continued.'], answer: [4, 5], explanation: 'Maya continued is the main clause: it makes sense on its own.' },
  { id: 'clause-bridge-3', kind: 'span', instruction: 'Tap every word in the relative clause.', sentence: 'The owl that lived upstairs vanished.', tokens: ['The', 'owl', 'that', 'lived', 'upstairs', 'vanished.'], answer: [2, 3, 4], explanation: 'That lived upstairs is a relative clause. It adds information about the owl.' },
  { id: 'clause-bridge-4', kind: 'span', instruction: 'Tap every word in the subordinate clause.', sentence: 'When the bell rang, everyone cheered.', tokens: ['When', 'the', 'bell', 'rang,', 'everyone', 'cheered.'], answer: [0, 1, 2, 3], explanation: 'When the bell rang is the subordinate clause. Everyone cheered is the main clause.' },
  { id: 'clause-bridge-5', kind: 'span', instruction: 'Tap every word in the relative clause.', sentence: 'Leah, who loved puzzles, found it.', tokens: ['Leah,', 'who', 'loved', 'puzzles,', 'found', 'it.'], answer: [1, 2, 3], explanation: 'Who loved puzzles is the relative clause. The commas mark the extra information about Leah.' },
  { id: 'clause-bridge-6', kind: 'span', instruction: 'Tap every word in the main clause.', sentence: 'The boat returned before night fell.', tokens: ['The', 'boat', 'returned', 'before', 'night', 'fell.'], answer: [0, 1, 2], explanation: 'The boat returned is the main clause. Before night fell adds information about when.' },
];

export const VOICE_ADVENTURES: AdventurePuzzle[] = [
  { id: 'voice-vault-1', kind: 'order', instruction: 'Rebuild this sentence in the active voice.', sentence: 'The ancient map was discovered by Leah.', tokens: ['Leah', 'discovered', 'the ancient map.'], answer: [0, 1, 2], actorCheck: ['Leah', 'The ancient map'], explanation: 'Leah discovered the ancient map. The subject, Leah, now performs the action.' },
  { id: 'voice-vault-2', kind: 'order', instruction: 'Rebuild this sentence in the passive voice.', sentence: 'The chef baked the bread.', tokens: ['The bread', 'was baked', 'by the chef.'], answer: [0, 1, 2], actorCheck: ['The chef', 'The bread'], explanation: 'The bread was baked by the chef. The bread receives the action; was baked is passive.' },
  { id: 'voice-vault-3', kind: 'order', instruction: 'Rebuild this sentence in the active voice.', sentence: 'The gate was opened by the keeper.', tokens: ['The keeper', 'opened', 'the gate.'], answer: [0, 1, 2], actorCheck: ['The keeper', 'The gate'], explanation: 'The keeper opened the gate. The keeper performs the action. The tense remains past.' },
  { id: 'voice-vault-4', kind: 'order', instruction: 'Rebuild this sentence in the passive voice.', sentence: 'The storm damaged the tower.', tokens: ['The tower', 'was damaged', 'by the storm.'], answer: [0, 1, 2], actorCheck: ['The storm', 'The tower'], explanation: 'The tower was damaged by the storm. Was damaged is the passive verb phrase.' },
  { id: 'voice-vault-5', kind: 'order', instruction: 'Rebuild this sentence in the active voice.', sentence: 'The books are collected by Sam.', tokens: ['Sam', 'collects', 'the books.'], answer: [0, 1, 2], actorCheck: ['Sam', 'The books'], explanation: 'Sam collects the books. The subject performs the action, and the present tense is preserved.' },
  { id: 'voice-vault-6', kind: 'order', instruction: 'Rebuild this sentence in the passive voice.', sentence: 'The ranger rescues the cub.', tokens: ['The cub', 'is rescued', 'by the ranger.'], answer: [0, 1, 2], actorCheck: ['The ranger', 'The cub'], explanation: 'The cub is rescued by the ranger. Is rescued is passive and remains in the present tense.' },
];

export const FORMAL_ADVENTURES: AdventurePuzzle[] = [
  { id: 'formal-scroll-1', kind: 'repair', instruction: 'Replace the informal phrase for a school letter.', sentence: 'Our class is gonna visit the museum.', target: 'gonna', tokens: ['going to', 'gotta', 'wanna', 'kinda'], answer: [0], explanation: 'Our class is going to visit the museum. Going to is the standard written form; gonna is informal.' },
  { id: 'formal-scroll-2', kind: 'repair', instruction: 'Choose a formal replacement with the same meaning.', sentence: 'We must put off the meeting.', target: 'put off', tokens: ['postpone', 'have a go at', 'pack in', 'hang out at'], answer: [0], explanation: 'We must postpone the meeting. Postpone means delay until a later time.' },
  { id: 'formal-scroll-3', kind: 'repair', instruction: 'Make this sentence suitable for a formal report.', sentence: 'The kids completed the survey.', target: 'kids', tokens: ['children', 'mates', 'gang', 'guys'], answer: [0], explanation: 'The children completed the survey. Children is appropriate for a formal report.' },
  { id: 'formal-scroll-4', kind: 'repair', instruction: 'Choose a formal replacement with the same meaning.', sentence: 'Please get hold of a copy.', target: 'get hold of', tokens: ['obtain', 'chuck away', 'mess up', 'hang on to'], answer: [0], explanation: 'Please obtain a copy. Obtain means get or acquire something, rather than keep or discard it.' },
  { id: 'formal-scroll-5', kind: 'repair', instruction: 'Use a formal expression in this school notice.', sentence: 'Please let us know your decision.', target: 'let us know', tokens: ['inform us of', 'give us a shout about', 'tip us off about', 'drop us a line about'], answer: [0], explanation: 'Please inform us of your decision. Inform us of is a formal alternative to let us know.' },
  { id: 'formal-scroll-6', kind: 'repair', instruction: 'Make this sentence suitable for a formal letter.', sentence: 'We would like to ask for your assistance.', target: 'ask for', tokens: ['request', 'grab', 'nab', 'bag'], answer: [0], explanation: 'We would like to request your assistance. Request is a formal alternative to ask for.' },
];
