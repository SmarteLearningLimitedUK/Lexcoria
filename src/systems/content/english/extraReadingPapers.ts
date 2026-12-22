import type { AssessmentQuestion } from './assessment';

type ReadingItem = { domain: string; question: string; answer: string; wrong: [string, string, string] };
type ReadingText = { title: string; text: string; questions: ReadingItem[] };
const papers: ReadingText[][] = [
  [
    { title: 'The Clockmaker’s Window', text: 'Every evening, Noor passed the clockmaker’s dark shop. One Tuesday, a light shone behind the window, although the sign still said CLOSED. Inside, Mr Bell stood on a ladder, reaching for a box. Noor knocked.\n\n“The ladder has slipped,” he called. Noor held it steady while he climbed down. In the box was a clock with painted birds. “It belongs to the library,” he explained. “I promised to mend it before the reopening tomorrow.”\n\nNoor offered to carry the clock. Mr Bell wrapped it carefully, and they walked through the rain together. At the library door, the clock struck six. Noor smiled: the birds seemed to sing them inside.', questions: [
      { domain: '2b', question: 'What did the sign in the shop window say?', answer: 'CLOSED', wrong: ['OPEN', 'FOR SALE', 'LIBRARY'] },
      { domain: '2d', question: 'Why did Noor hold the ladder?', answer: 'To help Mr Bell climb down safely', wrong: ['To paint the window', 'To reach the library roof', 'To stop the clock striking'] },
      { domain: '2e', question: 'What is likely to happen at the library reopening?', answer: 'The repaired clock will be there', wrong: ['The library will close permanently', 'The birds will fly out of the clock', 'Mr Bell will sell his ladder'] },
    ] },
    { title: 'A Garden for Rain', text: 'A rain garden is a shallow planted area that collects rainwater from roofs and paths. Water soaks gradually into the soil instead of rushing straight into drains. This can reduce the amount of water reaching drains during heavy rain.\n\nGardeners choose plants that tolerate both wet and dry conditions. The garden is not a pond: after rainfall, the water should slowly disappear into the ground. Roots help create spaces in the soil and provide shelter for insects.', questions: [
      { domain: '2a', question: 'What does “tolerate” mean in this text?', answer: 'Manage in', wrong: ['Measure', 'Prevent', 'Decorate'] },
      { domain: '2b', question: 'Where does the collected water gradually go?', answer: 'Into the soil', wrong: ['Into a pond forever', 'Onto the roof', 'Into a storage tank'] },
      { domain: '2f', question: 'Why does the writer explain that the garden is not a pond?', answer: 'To clarify that the water should soak away', wrong: ['To show that plants do not need water', 'To suggest insects cannot live there', 'To explain how roofs are built'] },
    ] },
    { title: 'The Last Leaf', text: 'One leaf held fast against the rain,\nA copper flag above the lane.\nAt dawn it loosened, drifting free,\nAnd made a golden boat at sea.', questions: [
      { domain: '2g', question: 'What does “a copper flag” suggest about the leaf?', answer: 'Its colour and its position above the lane', wrong: ['It is made of metal', 'It belongs to a ship', 'It has been painted blue'] },
      { domain: '2h', question: 'How does the leaf change between the beginning and the end?', answer: 'It moves from holding on to drifting freely', wrong: ['It grows from a seed into a tree', 'It becomes a real boat', 'It changes from green to blue'] },
      { domain: '2c', question: 'Which is the best summary?', answer: 'A leaf clings on, then falls and drifts away', wrong: ['A sailor builds a boat', 'A flag is hung in a garden', 'A tree is planted at dawn'] },
    ] },
  ],
  [
    { title: 'The Missing Map', text: 'When the path divided, Finn unfolded the map. A gust lifted it from his hands and carried it into a hedge. His sister Mara hurried after it, but a thorn caught the paper. “Wait,” Finn said, noticing the thin tear.\n\nHe found a fallen branch and gently lifted the map free. Mara held the torn edges together while he checked the route. The blue line led left, beside the stream. They followed it to the stone bridge, where their grandfather was waiting.', questions: [
      { domain: '2b', question: 'Where did the map land?', answer: 'In a hedge', wrong: ['In the stream', 'On the bridge', 'In a bag'] },
      { domain: '2d', question: 'Why did Finn tell Mara to wait?', answer: 'He noticed the map could tear further', wrong: ['He wanted to leave the map', 'He had already reached the bridge', 'He could not see the hedge'] },
      { domain: '2h', question: 'How did Finn and Mara help differently?', answer: 'Finn freed the map; Mara held its torn edges', wrong: ['Finn caught the wind; Mara found a ladder', 'Both searched for a boat', 'Mara tore the map; Finn drew a new one'] },
    ] },
    { title: 'Night Visitors', text: 'Hedgehogs usually search for food after dark. They eat a variety of small creatures, including beetles, caterpillars and earthworms. In a garden, a shallow dish of clean water can help them, especially in dry weather.\n\nA small gap beneath a fence can connect neighbouring gardens. This lets hedgehogs travel between feeding places without crossing as many roads. Gardeners should check long grass carefully before cutting it, because a hedgehog may be resting there.', questions: [
      { domain: '2b', question: 'When do hedgehogs usually search for food?', answer: 'After dark', wrong: ['At midday', 'Only at sunrise', 'Only during rain'] },
      { domain: '2c', question: 'Which best summarises the advice?', answer: 'Provide water, safe routes and care when cutting grass', wrong: ['Keep hedgehogs indoors', 'Remove every fence and plant', 'Feed hedgehogs only beetles'] },
      { domain: '2f', question: 'Why does the text mention gaps beneath fences?', answer: 'To explain a safer route between gardens', wrong: ['To explain how to build a nest indoors', 'To show why hedgehogs climb trees', 'To describe the colour of beetles'] },
    ] },
    { title: 'The Station', text: 'The platform held its breath at night.\nA single lamp kept watch with light.\nThen wheels came singing down the track,\nAnd carried morning travellers back.', questions: [
      { domain: '2g', question: 'What is the effect of “held its breath”?', answer: 'It suggests the platform was very still', wrong: ['It shows the platform is alive', 'It tells us a passenger was swimming', 'It explains how the lamp works'] },
      { domain: '2a', question: 'What does “travellers” mean here?', answer: 'People making a journey', wrong: ['Lights on the platform', 'Workers repairing the track', 'Wheels on a train'] },
      { domain: '2e', question: 'What is likely to happen after the train arrives?', answer: 'Passengers will get on or off', wrong: ['The track will disappear', 'The lamp will become a wheel', 'The station will float away'] },
    ] },
  ],
];

export const EXTRA_READING_PAPERS: AssessmentQuestion[][] = papers.map((paper, paperIndex) => paper.flatMap((passage, passageIndex) => passage.questions.map((item, questionIndex) => ({
  id: `extra-reading-${paperIndex + 1}-${passageIndex + 1}-${questionIndex + 1}`,
  type: 'mcq' as const, domain: item.domain, prompt: `Short practice ${paperIndex + 1}`, question: item.question, marks: 1,
  passage: { title: passage.title, text: passage.text }, choices: [item.answer, ...item.wrong], answerIndex: 0,
}))));

EXTRA_READING_PAPERS[0].push({
  id: 'extra-reading-1-written', type: 'mcq', domain: '2d', prompt: 'Inference', marks: 1,
  question: 'Which conclusion about Noor is best supported by her offer to carry the clock?',
  passage: { title: papers[0][0].title, text: papers[0][0].text },
  choices: ['She is helpful and wants to make the delivery easier.', 'She wants to keep the clock.', 'She doubts that Mr Bell can repair the clock.', 'She wants the library to stay closed.'],
  answerIndex: 0,
  explanation: 'Noor volunteers to carry the clock to the library and helps Mr Bell make the delivery.',
});
EXTRA_READING_PAPERS[1].push({
  id: 'extra-reading-2-written', type: 'mcq', domain: '2d', prompt: 'Inference', marks: 1,
  question: 'Which conclusion about Finn is best supported by his use of the branch?',
  passage: { title: papers[1][0].title, text: papers[1][0].text },
  choices: ['He is careful about freeing the map without further damage.', 'He thinks the map gives the wrong directions.', 'He intends to keep walking without the map.', 'He prefers a different path from the one on the map.'],
  answerIndex: 0,
  explanation: 'Finn notices the tear and uses a branch to lift the map free gently.',
});
