import type { WrittenMarkScheme } from './assessment';
export type ReadingDomain = '2a' | '2b' | '2c' | '2d' | '2e' | '2f' | '2g' | '2h';
export type ReadingPaperPassage = { title: string; text: string };
export type ReadingPaperQuestion =
  | { type: 'mcq'; id: string; passageIndex: number; prompt: string; question: string; choices: [string, string, string, string]; answerIndex: 0 | 1 | 2 | 3; marks: 1 | 2 | 3; domain?: ReadingDomain; skillTag: 'retrieval' | 'sequence' | 'vocabulary-in-context' | 'evidence' | 'literal-comprehension' | 'inference' | 'summary' | 'author-choice' | 'prediction' | 'structure' | 'comparison' }
  | { type: 'evidence'; id: string; passageIndex: number; prompt: string; question: string; sentences: string[]; answerIndices: number[]; marks: 1 | 2 | 3; domain?: ReadingDomain }
  | { type: 'short'; id: string; passageIndex: number; prompt: string; question: string; answers: string[]; marks: 1 | 2 | 3; domain?: ReadingDomain; marking?: WrittenMarkScheme };

export const READING_PAPER_PASSAGES: ReadingPaperPassage[] = [
  {
    title: 'The Beacon Room',
    text: [
      'Before dawn on Sunday, Ada followed Uncle Renn up the narrow lighthouse stairs. The lamp had stopped turning during the night, and three fishing boats were due to return at sunrise. From the top window, Ada could just make out their lights beyond the harbour wall.',
      'Uncle Renn found the heavy brass key on its hook, but the oil can was missing. Ada remembered seeing a blue tin in the storeroom. She hurried down the stairs, found it beside a coil of rope and carried it back with both hands. The tin was heavier than she had expected.',
      'The lamp’s wick was dry. Uncle Renn filled the reservoir while Ada held the tin steady. Then they turned the stiff handle together. At first the light flickered; a moment later, its bright beam swept across the water. One by one, the boats changed course towards the safe channel.',
      '“Just in time,” Uncle Renn said. Ada looked at her aching hands and grinned. She had never been so glad to see a light move.',
      'Only after the boats had passed the harbour wall did Ada notice how quiet the room had become. The handle no longer fought against her palms. Below them, gulls wheeled over the first fishing boat. A sailor lifted one arm towards the tower. Ada raised hers in reply, although she could not tell whether he had seen it. The lighthouse had always seemed to her like a grand monument. This morning it felt more like a promise that someone would be watching.',
      'Uncle Renn put a small notebook on the table. On every page were dates, weather notes and neat columns recording repairs. He explained that the lamp needed checking even on calm days. A tiny fault, left alone, could become a dangerous one. Ada admitted that she had thought keeping a lighthouse meant simply switching on a light. Her uncle shook his head. The sea changed its mind constantly, he said, so the keeper could not afford to stop paying attention.',
      'They went down to the storeroom together. Ada pointed out that the blue tin had no label and had been placed behind the rope. Someone searching in darkness might not find it. Uncle Renn fetched a brush and painted OIL on its side in clear black letters. Ada cleared a space on the lowest shelf, where the tin could be reached without lifting anything else. Beside it she placed a clean cloth. This small task pleased her almost as much as repairing the lamp.',
      'Outside, the sun edged above the roofs. The village was stirring: a bicycle rattled over the stones, and a shopkeeper rolled back a striped blind. None of these people knew about the struggle in the beacon room. For a moment Ada wanted to tell everyone. Then she looked at the boats, safe against the quay, and decided that their ordinary arrival was the best announcement. She did not need applause to know that the work had mattered.',
      'At breakfast, Uncle Renn asked whether she would help with the checks next Sunday. Ada glanced at the red marks on her hands before she answered. She remembered the weight of the tin and the stubborn handle, but she also remembered the sailor’s raised arm. “Show me how to use the notebook,” she said. Her uncle pushed it across the table. This time, when she climbed the stairs, she carried a pencil as well as the key.',
    ].join('\n\n'),
  },
  {
    title: 'Why Reedbeds Matter',
    text: [
      'A reedbed is a patch of tall grasses growing in shallow water. At the edge of an estuary, reeds do more than provide a home for wildlife. Their tangled roots hold the mud together, and their stems slow the movement of floodwater. As the water slows, some of the soil it carries settles among the reeds instead of reaching the sea.',
      'In spring, birds hide their nests between the stems. Insects gather there too, and young fish shelter in the calmer water. Because so many creatures use the reedbed, volunteers avoid cutting reeds during the nesting season. Instead, they cut small sections in late winter. Leaving other sections standing means animals still have somewhere to shelter.',
      'Visitors can watch from a raised boardwalk. The path keeps shoes out of the wet ground and helps protect the new shoots. A sign at the entrance asks visitors to stay on the boards and keep dogs close. Even a small step into the mud can damage a fresh shoot before it has a chance to grow.',
      'A living filter\nReedbeds can also improve water quality. As muddy water passes slowly between the stems, suspended particles sink. Microorganisms living around the roots break down some pollutants. This does not mean every reedbed makes water safe to drink: the effect depends on the pollutants, the flow and the health of the plants. Visitors should never taste estuary water to test whether the reeds are working. Scientists use carefully collected samples and compare the results over time.',
      'A changing habitat\nFrom a distance, a reedbed may look like a field that never changes. Close observation tells a different story. Water levels rise and fall with tides and rainfall. Older stems bend, new shoots emerge and open pools form where reeds have been cut. Different creatures need different parts of this patchwork. Some birds hide among dense stems; other birds feed beside open water. Managing the habitat therefore means preserving variety, rather than trying to make every section look identical.',
      'The volunteers’ notebook\nEach month, a team visits the reserve to record water depth, count birds and photograph the same marked patches. Using the same viewpoints makes the photographs easier to compare. A single quiet morning does not prove that wildlife has disappeared: birds may be sheltering elsewhere or may arrive later in the day. Records from many visits provide stronger evidence. When volunteers notice a sudden change, they investigate possible causes before deciding what action to take.',
      'One winter, a large patch of reeds turned brown earlier than expected. The team first wondered whether the plants had died. Their records showed that a blocked channel had reduced the flow of fresh water. After an expert checked the site, the channel was cleared. New green shoots appeared in spring. The discovery reminded the team that visible changes can have hidden causes, and that careful observation is more useful than a hurried guess.',
      'How visitors can help\nBring binoculars if you have them, move quietly and use the viewing screens beside the boardwalk. Take litter home, even if it seems too small to matter. Plastic threads can tangle around birds’ feet, while discarded food can attract animals to unsafe places. If you find an injured animal, tell a reserve worker rather than entering the reeds yourself. Protecting a habitat sometimes means resisting the urge to get closer. The boardwalk offers a good view while leaving the wildlife room to live.',
    ].join('\n\n'),
  },
  {
    title: 'A Letter from the Winter Fair',
    text: [
      'Dear Nan,',
      'Yesterday our class visited the winter fair in the old market square. We arrived just after two o’clock, while the stallholders were arranging their tables. Mr Ellis asked us to meet by the stone fountain at four, so we had nearly two hours to explore.',
      'First, Lila and I watched a woman shape glass over a small flame. She made a tiny blue bird, no bigger than my thumb. Next we tried the paper-folding stall. My first boat sank in the demonstration bowl, but the second one floated all the way across. Lila said the wider base made the difference.',
      'When a sudden shower began, everyone squeezed beneath the striped awning near the bakery. The baker handed us warm rolls while we waited. By the time the rain stopped, the square smelled of cinnamon. We reached the fountain with five minutes to spare.',
      'I bought you a blue glass bird. I hope it looks cheerful on your windowsill.',
      'Love, Sam',
      'P.S. I forgot to tell you about the stall with the old photographs. A volunteer showed us a picture of this same square a hundred years ago. There were horses beside the fountain and hardly any signs above the shops. I recognised the bakery by its round window. Everything else seemed unfamiliar, even though I was standing on the very stones in the photograph. The volunteer said buildings can keep their shapes while the lives around them change.',
      'Lila asked whether the fair had always been held here. The volunteer opened a folder of posters. Some announced a summer market; others advertised a winter gathering to raise money for families whose fishing boats had been damaged. Each poster had a date. By putting them in order, we could see that the fair had changed its purpose several times. I liked finding out that a cheerful afternoon could have a longer story behind it.',
      'We almost missed the little repair stall because it was tucked between two much brighter stands. An older man was showing people how to mend loose buttons and torn bags. He said that a repair was a way of giving an object another chapter. I thought of your patchwork blanket, with all its pieces from different years. Lila repaired the strap on her bag. I only watched this time, but next year I want to bring the coat with the loose pocket.',
      'On the bus home, Mr Ellis asked us to name something we had learned. Several people talked about the glass birds. I said that a failed paper boat could be useful if it showed you how to build the next one. Lila said that old things did not have to be useless things. Mr Ellis wrote both ideas in his notebook. He said we would use them when we designed our own class stall.',
      'A poem from the bus window\nThe market folded up its wings,\nIts bright stalls dimmed to grey;\nThe fountain kept a silver song\nAs we were swept away.\n\nA paper boat, a bird of blue,\nA bag made strong with thread;\nThe quiet things we carried home\nWere more than gifts, I said.\n\nA broken strap can start again,\nA failed boat teach a skill;\nThe rain may chase us under roofs,\nBut not make wonder still.\n\nSo keep a place upon your sill,\nWhere morning light shines through;\nA tiny bird will hold the fair\nAnd bring it back to you.',
    ].join('\n\n'),
  },
];

const FOUNDATION_QUESTIONS: ReadingPaperQuestion[] = [
  { type: 'mcq', id: 'paper-r-01', passageIndex: 0, prompt: 'Retrieval', question: 'When did Ada climb the lighthouse stairs?', choices: ['Before dawn on Sunday', 'At noon on Saturday', 'After sunset on Sunday', 'At sunrise on Monday'], answerIndex: 0, marks: 1, skillTag: 'retrieval' },
  { type: 'mcq', id: 'paper-r-02', passageIndex: 0, prompt: 'Vocabulary', question: 'What is the “reservoir” in the beacon room?', choices: ['The container holding the lamp’s oil', 'The heavy brass key', 'The stiff handle', 'The top window'], answerIndex: 0, marks: 1, skillTag: 'vocabulary-in-context' },
  { type: 'mcq', id: 'paper-r-03', passageIndex: 0, prompt: 'Sequence', question: 'What did Ada do immediately after remembering the blue tin?', choices: ['She hurried down the stairs', 'She turned the handle', 'She waved to the boats', 'She opened the top window'], answerIndex: 0, marks: 2, skillTag: 'sequence' },
  { type: 'mcq', id: 'paper-r-04', passageIndex: 0, prompt: 'Inference', question: 'Why did Ada and Uncle Renn need the lamp working quickly?', choices: ['The fishing boats needed the safe channel', 'The lighthouse was closing to visitors', 'They wanted to warm the room', 'The storeroom was about to flood'], answerIndex: 0, marks: 3, skillTag: 'inference' },
  { type: 'mcq', id: 'paper-r-05', passageIndex: 0, prompt: 'Vocabulary', question: 'What does “flickered” tell you about the light at first?', choices: ['It was unsteady', 'It was silent', 'It was blue', 'It was far away'], answerIndex: 0, marks: 2, skillTag: 'vocabulary-in-context' },
  { type: 'evidence', id: 'paper-r-06', passageIndex: 0, prompt: 'Find evidence', question: 'Select the two details showing Ada helped directly.', sentences: ['Ada held the tin steady.', 'They turned the stiff handle together.', 'Uncle Renn found the heavy brass key.', 'The boats changed course towards the safe channel.'], answerIndices: [0, 1], marks: 3 },
  { type: 'short', id: 'paper-r-07', passageIndex: 0, prompt: 'Short answer', question: 'Where did Ada find the blue tin?', answers: ['beside a coil of rope', 'in the storeroom beside a coil of rope', 'the storeroom'], marks: 2 },
  { type: 'mcq', id: 'paper-r-08', passageIndex: 1, prompt: 'Retrieval', question: 'Where do the reeds described in this text grow?', choices: ['In shallow water', 'On dry hills', 'On the boardwalk', 'In deep sea water'], answerIndex: 0, marks: 1, skillTag: 'retrieval' },
  { type: 'mcq', id: 'paper-r-09', passageIndex: 1, prompt: 'Explanation', question: 'How do reed stems help reduce flooding?', choices: ['They slow the movement of floodwater', 'They make the water hotter', 'They pull water into the sea', 'They block all rain from falling'], answerIndex: 0, marks: 2, skillTag: 'literal-comprehension' },
  { type: 'mcq', id: 'paper-r-10', passageIndex: 1, prompt: 'Retrieval', question: 'When do volunteers cut small sections of reeds?', choices: ['In late winter', 'During nesting season', 'In spring', 'When young fish arrive'], answerIndex: 0, marks: 2, skillTag: 'retrieval' },
  { type: 'mcq', id: 'paper-r-11', passageIndex: 1, prompt: 'Inference', question: 'Why do volunteers leave some reeds standing?', choices: ['Animals still need shelter', 'The boardwalk needs shade', 'The sea needs more soil', 'The mud must dry completely'], answerIndex: 0, marks: 3, skillTag: 'inference' },
  { type: 'mcq', id: 'paper-r-12', passageIndex: 1, prompt: 'Summary', question: 'Which best summarises the whole text?', choices: ['Reedbeds protect land and wildlife, so people care for them', 'Boardwalks are built entirely from reeds', 'Volunteers cut every reed in spring', 'Fish cannot live near an estuary'], answerIndex: 0, marks: 3, skillTag: 'summary' },
  { type: 'evidence', id: 'paper-r-13', passageIndex: 1, prompt: 'Find evidence', question: 'Select the two details showing visitors how to protect the reedbed.', sentences: ['The path keeps shoes out of the wet ground.', 'A sign asks visitors to stay on the boards and keep dogs close.', 'Insects gather there too.', 'Young fish shelter in the calmer water.'], answerIndices: [0, 1], marks: 3 },
  { type: 'short', id: 'paper-r-14', passageIndex: 1, prompt: 'Short answer', question: 'Name one creature that shelters among the reeds.', answers: ['birds', 'birds hide their nests', 'insects', 'young fish', 'fish'], marks: 2 },
  { type: 'mcq', id: 'paper-r-15', passageIndex: 2, prompt: 'Retrieval', question: 'Where did Sam’s class arrange to meet at four?', choices: ['By the stone fountain', 'Near the bakery', 'At the glass stall', 'Under the striped awning'], answerIndex: 0, marks: 2, skillTag: 'retrieval' },
  { type: 'mcq', id: 'paper-r-16', passageIndex: 2, prompt: 'Sequence', question: 'Which stall did Sam and Lila visit first?', choices: ['The glass stall', 'The paper-folding stall', 'The bakery', 'The striped awning'], answerIndex: 0, marks: 2, skillTag: 'sequence' },
  { type: 'mcq', id: 'paper-r-17', passageIndex: 2, prompt: 'Inference', question: 'Why did Sam’s second paper boat float farther?', choices: ['It had a wider base', 'It was made of glass', 'The bowl was empty', 'The rain had stopped'], answerIndex: 0, marks: 3, skillTag: 'inference' },
  { type: 'mcq', id: 'paper-r-18', passageIndex: 2, prompt: 'Vocabulary', question: 'What is an “awning” in this letter?', choices: ['A cover people can shelter beneath', 'A kind of paper boat', 'A glass bird', 'A stone fountain'], answerIndex: 0, marks: 2, skillTag: 'vocabulary-in-context' },
  { type: 'evidence', id: 'paper-r-19', passageIndex: 2, prompt: 'Find evidence', question: 'Select the two details showing the children waited out the rain.', sentences: ['Everyone squeezed beneath the striped awning.', 'The baker handed us warm rolls while we waited.', 'We arrived just after two o’clock.', 'I bought you a blue glass bird.'], answerIndices: [0, 1], marks: 3 },
  { type: 'short', id: 'paper-r-20', passageIndex: 2, prompt: 'Short answer', question: 'What did Sam buy for Nan?', answers: ['a blue glass bird', 'blue glass bird', 'a glass bird', 'glass bird'], marks: 2 },
];

const choice = (id: string, passageIndex: number, domain: ReadingDomain, skillTag: Extract<ReadingPaperQuestion, { type: 'mcq' }>['skillTag'], question: string, correct: string, wrong: [string, string, string]): ReadingPaperQuestion => ({
  type: 'mcq', id, passageIndex, domain, skillTag, prompt: skillTag.replaceAll('-', ' '), question,
  choices: [correct, ...wrong], answerIndex: 0, marks: 1,
});
const EXTENSION_QUESTIONS: ReadingPaperQuestion[] = [
  choice('paper-r-21', 0, '2e', 'prediction', 'What is Ada most likely to do on her next visit?', 'Help record the lighthouse checks', ['Sell the blue tin', 'Refuse to climb the stairs', 'Move the lighthouse']),
  choice('paper-r-22', 0, '2f', 'structure', 'Why does the story begin before dawn?', 'It establishes the need to repair the lamp before the boats return', ['It explains how to build a lighthouse', 'It introduces a new shop', 'It proves Ada never sleeps']),
  choice('paper-r-23', 0, '2g', 'author-choice', 'Why describe the handle as “stubborn”?', 'To suggest the resistance Ada must overcome', ['To show that it can talk', 'To explain its colour', 'To suggest it is easy to turn']),
  choice('paper-r-24', 0, '2h', 'comparison', 'How does Ada’s view of the lighthouse change?', 'She sees practical responsibility rather than just a grand monument', ['She decides it is only decorative', 'She thinks it is no longer useful', 'She forgets what happened']),
  choice('paper-r-25', 1, '2a', 'vocabulary-in-context', 'What does “suspended” mean in “suspended particles”?', 'Carried in the water rather than settled', ['Hanging from the boardwalk', 'Removed from the reserve', 'Completely dissolved']),
  choice('paper-r-26', 1, '2f', 'structure', 'How do the subheadings help the reader?', 'They group information and make relevant sections easier to find', ['They replace every explanation', 'They show the order of a fictional adventure', 'They prove all sections are equally long']),
  choice('paper-r-27', 1, '2e', 'prediction', 'What might happen if visitors leave plastic threads behind?', 'Birds could become tangled in them', ['Every reed would grow faster', 'The water would become drinkable', 'The channel would clear itself']),
  choice('paper-r-28', 1, '2h', 'comparison', 'How do the volunteers’ records differ from one observation?', 'They allow changes to be compared across many visits', ['They show only one morning', 'They contain no measurements', 'They remove the need to investigate']),
  choice('paper-r-29', 2, '2g', 'author-choice', 'In the poem, what does “folded up its wings” suggest?', 'The busy market is closing like a resting creature', ['A real bird owns every stall', 'The fountain has stopped working', 'The visitors have learned to fly']),
  choice('paper-r-30', 2, '2c', 'summary', 'Which idea connects the repair stall and the paper boats?', 'Mistakes and damage can lead to learning and renewal', ['Only new objects are valuable', 'Every craft is easy at first', 'The fair should never change']),
  choice('paper-r-31', 2, '2a', 'vocabulary-in-context', 'What does “another chapter” mean at the repair stall?', 'A new stage in an object’s useful life', ['An extra page inside every bag', 'The name of a new bookshop', 'The end of all repairs']),
  choice('paper-r-32', 2, '2f', 'structure', 'What does the poem add to Sam’s letter?', 'It reflects on the meaning of the day through images', ['It gives a timetable for the fair', 'It changes the date of the trip', 'It lists every stall in order']),
  { type: 'short', id: 'paper-r-33', passageIndex: 0, domain: '2b', prompt: 'Find and copy', question: 'Copy the word painted on the blue tin.', answers: ['OIL'], marks: 1 },
  { type: 'short', id: 'paper-r-34', passageIndex: 1, domain: '2b', prompt: 'Retrieval', question: 'What had reduced the flow of fresh water?', answers: ['a blocked channel', 'the blocked channel', 'a channel was blocked', 'the channel was blocked'], marking: { model: 'A blocked channel.', points: [{ id: 'channel', description: 'The channel was blocked.', alternatives: ['\\b(blocked|clogged|obstructed) channel\\b', '\\bchannel (?:was |had become )?(blocked|clogged|obstructed)\\b'] }] }, marks: 1 },
  { type: 'short', id: 'paper-r-35', passageIndex: 2, domain: '2b', prompt: 'Retrieval', question: 'Which feature helped Sam recognise the bakery in the old photograph?', answers: ['its round window', 'the round window', 'a round window'], marking: { model: 'Its round window.', points: [{ id: 'window', description: 'A round window.', alternatives: ['\\b(round|circular) window\\b'] }] }, marks: 1 },
  { type: 'short', id: 'paper-r-36', passageIndex: 0, domain: '2d', prompt: 'Explain with evidence · 3 marks', question: 'Give three details showing Ada takes responsibility for the lighthouse.', answers: [], marks: 3, marking: {
    model: 'She fetches and holds the oil; she helps turn the handle; she makes the oil easier to find by arranging and labelling its place.',
    points: [
      { id: 'oil', description: 'Fetches, carries or steadies the oil.', alternatives: ['\\b(fetch|fetched|fetches|carr(?:y|ied|ies)|held|holds?|stead(?:y|ied|ies))\\b.{0,45}\\b(oil|tin)\\b'] },
      { id: 'handle', description: 'Helps turn the handle.', alternatives: ['\\b(turn(?:ed|s|ing)?|work(?:ed|s)?)\\b.{0,30}\\bhandle\\b'] },
      { id: 'organise', description: 'Improves storage or agrees to future checks.', alternatives: ['\\b(label(?:led|s|ling)?|paint(?:ed|s|ing)?)\\b.{0,35}\\b(tin|oil)\\b', '\\b(clear(?:ed|s|ing)?|arrang(?:ed|es|ing)?)\\b.{0,35}\\b(shelf|space|oil|tin)\\b', '\\b(put|puts|place[ds]?|mov(?:ed|es|ing))\\b.{0,40}\\b(tin|oil|shelf|cloth)\\b', '\\b(agree[ds]?|offer(?:ed|s)?|help(?:ed|s)?|learn(?:ed|s)?|ask(?:ed|s)?|use[ds]?|carr(?:y|ied|ies))\\b.{0,40}\\b(checks|checking|notebook)\\b'] },
    ],
  } },
  { type: 'short', id: 'paper-r-37', passageIndex: 1, domain: '2d', prompt: 'Explain with evidence · 3 marks', question: 'Give three reasons why careful observation is useful to the volunteers.', answers: [], marks: 3, marking: {
    model: 'Repeated records show changes over time; a quiet morning does not prove birds have disappeared; investigating the blocked channel helped explain the brown reeds.',
    points: [
      { id: 'time', description: 'Compares changes over time.', alternatives: ['\\b(compar|chang|record).{0,45}\\b(time|visits|months|photographs)\\b'] },
      { id: 'birds', description: 'Avoids a false conclusion about absent birds.', alternatives: ['\\b(birds|wildlife)\\b.{0,55}\\b(elsewhere|later|shelter)\\b', '\\b(quiet|single|one) morning\\b.{0,50}\\b(prove|conclude|conclusion|enough|evidence)\\b'] },
      { id: 'cause', description: 'Finds the blocked channel causing the problem.', alternatives: ['\\b(blocked|clogged) channel\\b', '\\bchannel\\b.{0,25}\\b(blocked|clogged)\\b'] },
    ],
  } },
  { type: 'short', id: 'paper-r-38', passageIndex: 2, domain: '2d', prompt: 'Explain with evidence · 3 marks', question: 'Give three details showing the fair offers more than things to buy.', answers: [], marks: 3, marking: {
    model: 'Sam learns from a failed boat; the photographs and posters reveal local history; the repair stall teaches how old things can be useful again.',
    points: [
      { id: 'boat', description: 'Learns a skill from the failed boat.', alternatives: ['\\b(boat|boats)\\b.{0,45}\\b(learn|fail|skill|base|float)', '\\b(learn|fail|skill).{0,40}\\b(boat|boats)\\b'] },
      { id: 'history', description: 'Learns history from photographs or posters.', alternatives: ['\\b(photographs?|posters?|history|hundred years)\\b'] },
      { id: 'repair', description: 'Learns about repairing and reusing objects.', alternatives: ['\\b(repair|repairs|repairing|mend|mending|reuse|reusing)\\b'] },
    ],
  } },
  { type: 'evidence', id: 'paper-r-39', passageIndex: 2, domain: '2g', prompt: 'Poetry · 1 mark', question: 'Which line personifies the fountain? Select one.', sentences: ['The fountain kept a silver song', 'A paper boat, a bird of blue', 'A bag made strong with thread', 'Where morning light shines through'], answerIndices: [0], marks: 1 },
  { type: 'evidence', id: 'paper-r-40', passageIndex: 0, domain: '2d', prompt: 'Evidence · 2 marks', question: 'Select two details showing Ada values the work without public praise.', sentences: ['She decides the boats’ ordinary arrival is the best announcement.', 'She does not need applause to know the work mattered.', 'A bicycle rattles over the stones.', 'The sun edges above the roofs.'], answerIndices: [0, 1], marks: 2 },
];

export const READING_PAPER_QUESTIONS: ReadingPaperQuestion[] = [
  ...FOUNDATION_QUESTIONS.map(question => ({ ...question, marks: question.type === 'evidence' ? 2 : 1 } as ReadingPaperQuestion)),
  ...EXTENSION_QUESTIONS,
];

export function getReadingDomain(question: ReadingPaperQuestion): ReadingDomain {
  if (question.domain) return question.domain;
  if (question.type === 'evidence') return '2d';
  if (question.type === 'short') return '2b';
  return ({ inference: '2d', summary: '2c', 'vocabulary-in-context': '2a', 'author-choice': '2g', prediction: '2e', structure: '2f', comparison: '2h' } as const)[question.skillTag] ?? '2b';
}
