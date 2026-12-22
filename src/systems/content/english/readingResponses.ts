import type { AssessmentQuestion } from './assessment';
import type { ReadingDomain, ReadingPaperPassage, ReadingPaperQuestion } from './readingPaper';

const distractors: Record<string, [string, string, string]> = {
  'paper-r-01': ['At sunrise on Sunday', 'On Saturday evening', 'After breakfast on Sunday'],
  'paper-r-02': ['The part of the lamp that burns', 'The space where the blue tin is stored', 'The handle that moves the lamp'],
  'paper-r-07': ['Hooked to the wall beside the lamp', 'On the table next to the notebook', 'On the lowest shelf beside a clean cloth'],
  'paper-r-08': ['On dry land beside the estuary', 'On the raised boardwalk', 'In deep water offshore'],
  'paper-r-10': ['As the first nests appear', 'At the height of summer', 'Just after the new shoots emerge'],
  'paper-r-11': ['To make the boards easier to see', 'To keep all the water at the same height', 'To help visitors spot the cut sections'],
  'paper-r-14': ['Foxes', 'Rabbits', 'Squirrels'],
  'paper-r-15': ['Beneath the striped awning', 'At the paper-folding stall', 'By the bakery window'],
  'paper-r-17': ['It was folded from thicker paper', 'The demonstration bowl was less full', 'Its sides were taller than the first boat’s'],
  'paper-r-18': ['A window that lets light into a stall', 'A counter where the baker serves people', 'A sign that hangs outside a shop'],
  'paper-r-20': ['A folded paper boat', 'A bag with a new strap', 'A poster from an old winter fair'],
  'paper-r-22': ['It shows the lamp stopped during a routine afternoon check', 'It suggests the boats have already arrived safely', 'It gives Ada a long time to learn how to make the repair'],
  'paper-r-23': ['It seems colder than Ada expected', 'It looks as if it has never been used', 'It seems to spin even after Ada lets go'],
  'paper-r-24': ['She first sees it as a shelter, then sees it as a monument', 'She first thinks it needs constant attention, then decides otherwise', 'She first sees it as a workplace, then only as a place to visit'],
  'paper-r-26': ['They show the date each observation was made', 'They put the volunteers’ findings in date order', 'They repeat the same advice in every section'],
  'paper-r-29': ['A sudden gust scatters the stalls', 'The market is waking up at the beginning of the day', 'The children go looking for a bird that has flown off'],
  'paper-r-31': ['A record of who first owned the object', 'Instructions for making a new object', 'A story the man tells while he works'],
  'paper-r-32': ['It records the schedule more precisely', 'It changes the sequence of the events', 'It lists more items the children bought'],
  'paper-r-34': ['A patch of young plants', 'A damaged viewing screen', 'Tides shifting the mud'],
  'paper-r-35': ['Its striped awning', 'Its old shop sign', 'The stone fountain in front of it'],
};

const supportingDetails: Record<string, { correct: string[]; distractors: string[] }> = {
  'paper-r-04': {
    correct: ['The lamp had stopped turning during the night.', 'Fishing boats were due back at sunrise and needed the beam to navigate.'],
    distractors: ['A sailor lifted his arm after the boats reached harbour.', 'Uncle Renn kept weather notes in a notebook.'],
  },
  'paper-r-09': {
    correct: ['Their roots hold the mud in place.', 'Their stems slow the movement of floodwater.'],
    distractors: ['Insects gather among the stems.', 'The boardwalk keeps shoes out of the mud.'],
  },
  'paper-r-28': {
    correct: ['Records from several visits show changes over time.', 'One morning can miss birds that arrive later or shelter elsewhere.'],
    distractors: ['The records tell volunteers that the habitat always looks the same.', 'A quiet morning proves that the birds have disappeared.'],
  },
  'paper-r-36': {
    correct: ['Ada fetches and steadies the oil tin.', 'Ada helps turn the lamp handle.', 'Ada clears shelf space so the oil can be found more easily.'],
    distractors: ['Uncle Renn finds the key on its hook.', 'A sailor waves to the tower from a fishing boat.'],
  },
  'paper-r-37': {
    correct: ['The brown colour alone could not explain what had happened.', 'Evidence of a blocked channel led to a repair, and new shoots appeared.'],
    distractors: ['The brown reeds proved that the plants had died.', 'The team discovered that the channel was already clear.'],
  },
  'paper-r-38': {
    correct: ['Sam learns from a paper boat that sinks.', 'The photographs and posters reveal local history.', 'The stall shows how worn belongings can be repaired and used again.'],
    distractors: ['Sam buys a blue glass bird as a gift.', 'The square smells of cinnamon after it rains.'],
  },
};

export function makeReadingResponse(
  question: Extract<ReadingPaperQuestion, { type: 'short' }>,
  domain: ReadingDomain,
  passage: ReadingPaperPassage,
): AssessmentQuestion {
  const { id, marks } = question;
  const base = { id, domain, marks, passage, question: question.question };
  const model = question.marking?.model ?? question.answers[0];
  if (question.marking?.copy) return { ...base, type: 'quote', prompt: 'Find and copy', quote: model };
  const details = supportingDetails[id];
  if (details) return {
    ...base, type: 'evidence', prompt: 'Select supporting details',
    sentences: [...details.correct, ...details.distractors],
    answerIndices: details.correct.map((_, index) => index),
  };
  const wrong = distractors[id];
  if (!wrong) throw new Error(`Missing tap choices for ${id}`);
  return { ...base, type: 'mcq', prompt: 'Choose an answer', choices: [model, ...wrong], answerIndex: 0 };
}
