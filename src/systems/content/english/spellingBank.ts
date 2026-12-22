import { shuffle } from '../../../utils/questionShuffle';
export type SpellingEntry = { id: string; domain: string; word: string; sentence: string; rule: string; tip: string };
type RuleRow = [string, string, string, Array<[string, string]>];
const rules: RuleRow[] = [
  ['S37', 'Exception words', 'Some common words contain unusual sound–letter relationships. Learn the tricky part.', [['busy', 'The harbour was busy before dawn.'], ['answer', 'Please write your answer clearly.'], ['because', 'We sheltered because it rained.'], ['people', 'Many people came to the fair.']]],
  ['S38', 'Vowel suffixes', 'After a stressed final syllable ending consonant–vowel–consonant, double the last consonant before a vowel suffix.', [['beginning', 'The beginning of the story was exciting.'], ['forgetting', 'I keep forgetting my keys.'], ['gardening', 'My aunt enjoys gardening.'], ['limited', 'Space on the boat was limited.']]],
  ['S39', 'Short i written y', 'In these words, y represents the short i sound inside the word.', [['myth', 'The old myth described a silver bird.'], ['gym', 'Our class walked to the gym.'], ['pyramid', 'The model had the shape of a pyramid.'], ['mystery', 'We solved the mystery together.']]],
  ['S40', 'Short u written ou', 'In these words, ou represents the short u sound.', [['young', 'The young bird left its nest.'], ['touch', 'Do not touch the hot lamp.'], ['double', 'Fold the cloth to make a double layer.'], ['trouble', 'The broken engine caused trouble.']]],
  ['S41', 'Prefixes', 'Prefixes change meaning; keep the root spelling unless the rule requires a change.', [['disappear', 'The boats disappear into the mist.'], ['impossible', 'Crossing the flooded path was impossible.'], ['misbehave', 'The pupils must not misbehave.'], ['rebuild', 'The villagers will rebuild the wall.']]],
  ['S42', 'The suffix -ation', 'Add -ation to form nouns, sometimes removing a final e from the root.', [['information', 'The sign gave useful information.'], ['preparation', 'Careful preparation helped the rescue.'], ['admiration', 'She watched the climber with admiration.'], ['sensation', 'Cold water caused a strange sensation.']]],
  ['S43', 'The suffix -ly', 'Usually add -ly; happy becomes happily and gentle becomes gently.', [['happily', 'The children chatted happily.'], ['gently', 'Place the bird gently in the box.'], ['basically', 'The two plans are basically the same.'], ['truly', 'The view was truly remarkable.']]],
  ['S44', 'The endings -sure and -ture', 'The ending in treasure is -sure; the ending in picture is -ture.', [['treasure', 'The divers found treasure.'], ['measure', 'We need to measure the rope.'], ['picture', 'A picture hung beside the window.'], ['adventure', 'Our adventure began at sunrise.']]],
  ['S45', 'The ending -sion', 'Learn the -sion endings in words such as division and decision.', [['division', 'We practised division in class.'], ['decision', 'The captain made a decision.'], ['confusion', 'The unclear map caused confusion.'], ['television', 'The news appeared on television.']]],
  ['S46', 'The suffix -ous', 'The suffix -ous often forms adjectives; notice changes such as fame to famous.', [['dangerous', 'The storm made the crossing dangerous.'], ['famous', 'The village had a famous lighthouse.'], ['poisonous', 'Some berries are poisonous.'], ['humorous', 'The storyteller told a humorous tale.']]],
  ['S47', '-tion, -sion, -ssion, -cian', 'Related root words help choose the ending; music becomes musician.', [['invention', 'The new invention saved time.'], ['expansion', 'The expansion made the hall larger.'], ['permission', 'Ask permission before leaving.'], ['musician', 'The musician played a quiet tune.']]],
  ['S48', 'k written ch', 'Some words of Greek origin use ch for the k sound.', [['chemist', 'The chemist prepared the medicine.'], ['chorus', 'Everyone joined in the chorus.'], ['echo', 'An echo returned from the cave.'], ['character', 'The main character was a sailor.']]],
  ['S49', 'sh written ch', 'Some words of French origin use ch for the sh sound.', [['chef', 'The chef baked warm bread.'], ['chalet', 'We stayed in a wooden chalet.'], ['machine', 'The machine stopped suddenly.'], ['brochure', 'The brochure described the reserve.']]],
  ['S50', '-gue and -que', 'Some words end in -gue or -que, often from French.', [['league', 'Our team joined the league.'], ['tongue', 'The hot drink burned my tongue.'], ['antique', 'An antique clock stood in the hall.'], ['unique', 'Every fingerprint is unique.']]],
  ['S51', 's written sc', 'Some words of Latin origin use sc to represent the s sound.', [['science', 'We studied plants in science.'], ['scene', 'The first scene took place at sea.'], ['discipline', 'Training requires discipline.'], ['scissors', 'Use scissors to cut the paper.']]],
  ['S52', 'ei, eigh and ey', 'These spellings can represent the long a sound.', [['vein', 'A vein showed on his hand.'], ['weigh', 'We need to weigh the parcel.'], ['eight', 'There were eight boats.'], ['they', 'They waited beside the harbour.']]],
  ['S53', '-cious and -tious', 'A root ending in -ce often leads to -cious, as in space and spacious.', [['precious', 'The necklace was precious to her.'], ['delicious', 'The warm rolls tasted delicious.'], ['cautious', 'The cautious climber checked the rope.'], ['ambitious', 'The ambitious plan took months.']]],
  ['S54', '-cial and -tial', '-cial often follows a vowel and -tial a consonant; learn the exceptions.', [['official', 'The official notice was on the door.'], ['special', 'We prepared a special meal.'], ['essential', 'Clean water is essential.'], ['initial', 'Write the initial of your name.']]],
  ['S55', '-ant, -ance, -ancy, -ent, -ence, -ency', 'Related words can help choose ant or ent; some spellings need to be learned.', [['observant', 'The observant child noticed the missing plank.'], ['hesitancy', 'Her hesitancy showed she was unsure.'], ['independence', 'Learning to travel alone gave him independence.'], ['frequency', 'We recorded the frequency of bird visits.']]],
  ['S56', '-able, -ible, -ably, -ibly', '-able often attaches to a complete root; learn exceptions and the adverb forms.', [['reliable', 'The guide was reliable.'], ['visible', 'The beam was visible from the boats.'], ['comfortably', 'The passengers sat comfortably.'], ['possibly', 'The map could possibly be wrong.']]],
  ['S57', 'Adding suffixes to -fer', 'Double r when the fer syllable is stressed in the derived word.', [['referred', 'The guide referred to the map.'], ['referring', 'She was referring to the older bridge.'], ['reference', 'The book provided a useful reference.'], ['preference', 'He expressed a preference for the shorter route.']]],
  ['S58', 'ei after c', 'In words such as receive and ceiling, ei follows c for the long ee sound.', [['receive', 'We expect to receive a letter.'], ['ceiling', 'A lamp hung from the ceiling.'], ['receipt', 'Keep the receipt after buying the book.'], ['deceive', 'The false sign could deceive a traveller.']]],
  ['S59', 'The letter string ough', 'The letters ough represent different sounds in different words.', [['rough', 'The sea was rough.'], ['though', 'We walked on though we were tired.'], ['through', 'The path continued through the woods.'], ['thought', 'I thought the gate was open.']]],
  ['S60', 'Silent letters', 'Word roots and related words can help remember letters that are not pronounced.', [['knight', 'The knight guarded the castle.'], ['doubt', 'There was no doubt about the answer.'], ['island', 'The island lay beyond the harbour.'], ['lamb', 'A lamb stood beside the ewe.']]],
  ['S61', 'Homophones and confused words', 'Use the sentence meaning to choose between words that sound alike.', [['stationery', 'Pencils and paper are types of stationery.'], ['stationary', 'The stationary train waited at the platform.'], ['principal', 'The principal reason was the bad weather.'], ['principle', 'Fairness is an important principle.']]],
];
export const SPELLING_RULES = rules.map(([domain, label, tip]) => ({ domain, label, tip }));
const additionalWords: Record<string, [string, string]> = {
  S37: ['friend', 'My friend met me at the harbour.'], S38: ['preferred', 'She preferred the quieter path.'],
  S39: ['symbol', 'The symbol marked the entrance.'], S40: ['cousin', 'My cousin visited on Saturday.'],
  S41: ['unfair', 'The unfair rule was changed.'], S42: ['exploration', 'Their exploration began at dawn.'],
  S43: ['carefully', 'He carried the glass carefully.'], S44: ['creature', 'A small creature crossed the path.'],
  S45: ['collision', 'The collision damaged the gate.'], S46: ['curious', 'The curious child asked a question.'],
  S47: ['discussion', 'Our discussion continued after lunch.'], S48: ['school', 'The school opened its library.'],
  S49: ['parachute', 'The parachute opened above the field.'], S50: ['catalogue', 'The catalogue listed the books.'],
  S51: ['scent', 'The scent of flowers filled the room.'], S52: ['neighbour', 'Our neighbour grows tomatoes.'],
  S53: ['spacious', 'The spacious hall held the whole class.'], S54: ['partial', 'The partial answer earned one mark.'],
  S55: ['confidence', 'Practice gave her confidence.'], S56: ['terrible', 'The terrible weather delayed the trip.'],
  S57: ['transferred', 'The files were transferred yesterday.'], S58: ['conceive', 'It was hard to conceive a better plan.'],
  S59: ['although', 'Although it rained, we continued.'], S60: ['wrist', 'A watch was fastened around her wrist.'],
  S61: ['complement', 'The colours complement each other.'],
};
export const SPELLING_RULE_ENTRIES: SpellingEntry[] = rules.flatMap(([domain, rule, tip, entries]) => [...entries, additionalWords[domain]].map(([word, sentence], index) => ({
  id: `${domain}-${index + 1}`, domain, word, sentence, rule, tip,
})));
export const YEAR_34_WORDS = `accident accidentally actual actually address answer appear arrive believe bicycle breath breathe build busy business calendar caught centre century certain circle complete consider continue decide describe different difficult disappear early earth eight eighth enough exercise experience experiment extreme famous favourite February forward forwards fruit grammar group guard guide heard heart height history imagine increase important interest island knowledge learn length library material medicine mention minute natural naughty notice occasion occasionally often opposite ordinary particular peculiar perhaps popular position possess possession possible potatoes pressure probably promise purpose quarter question recent regular reign remember sentence separate special straight strange strength suppose surprise therefore though although thought through various weight woman women`.split(' ');
export const YEAR_56_WORDS = `accommodate accompany according achieve aggressive amateur ancient apparent appreciate attached available average awkward bargain bruise category cemetery committee communicate community competition conscience conscious controversy convenience correspond criticise curiosity definite desperate determined develop dictionary disastrous embarrass environment equip equipped equipment especially exaggerate excellent existence explanation familiar foreign forty frequently government guarantee harass hindrance identity immediate immediately individual interfere interrupt language leisure lightning marvellous mischievous muscle necessary neighbour nuisance occupy occur opportunity parliament persuade physical prejudice privilege profession programme pronunciation queue recognise recommend relevant restaurant rhyme rhythm sacrifice secretary shoulder signature sincere sincerely soldier stomach sufficient suggest symbol system temperature thorough twelfth variety vegetable vehicle yacht`.split(' ');
const statutoryDictationContext: Record<string, string> = {
  caught: 'Leo caught the ball with both hands.',
  eight: 'There were eight chairs around the table.',
  forward: 'Take one step forward.',
  heard: 'I heard a bell in the distance.',
  heart: 'My heart beat faster as I ran.',
  minute: 'We waited for one minute.',
  reign: 'The queen’s reign lasted for many years.',
  straight: 'Draw a straight line with a ruler.',
  through: 'We walked through the open gate.',
  weight: 'The heavy bag’s weight made it difficult to carry.',
  woman: 'The woman carried a basket.',
  women: 'Three women entered the room.',
  lightning: 'A flash of lightning lit up the sky.',
  muscle: 'I pulled a muscle while running.',
  queue: 'We joined the queue at the ticket office.',
};

export function statutoryEntries(year: 'Y34' | 'Y56'): SpellingEntry[] {
  return (year === 'Y34' ? YEAR_34_WORDS : YEAR_56_WORDS).map((word, index) => ({
    id: `${year}-${index}`, domain: year, word, sentence: statutoryDictationContext[word] ?? `The word to practise is ${word}.`,
    rule: year === 'Y34' ? 'Years 3–4 statutory words' : 'Years 5–6 statutory words',
    tip: 'Listen, segment the word, then check the tricky letters. Repeat it without looking.',
  }));
}
export function makeSpellingRun(domain = 'all', count = 20) {
  if (domain === 'Y34' || domain === 'Y56') return shuffle(statutoryEntries(domain)).slice(0, count);
  if (domain !== 'all') return shuffle(SPELLING_RULE_ENTRIES.filter(entry => entry.domain === domain));
  const domains = shuffle(SPELLING_RULES.map(rule => rule.domain)).slice(0, count);
  return domains.map(rule => shuffle(SPELLING_RULE_ENTRIES.filter(entry => entry.domain === rule))[0]);
}

export function makeSpellingRevisionRun(progress: Record<string, { attempts: number }>): SpellingEntry[] {
  const attempts = (domain: string) => Math.max(0, Math.floor(progress[domain]?.attempts ?? 0));
  const domains = shuffle(SPELLING_RULES.map(rule => rule.domain)).sort((left, right) => attempts(left) - attempts(right)).slice(0, 5);
  const used = new Set<string>();
  const nextIn = (entries: SpellingEntry[], offset: number) => {
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[(offset + index) % entries.length];
      if (used.has(entry.word.toLowerCase())) continue;
      used.add(entry.word.toLowerCase());
      return [entry];
    }
    return [];
  };
  const pools = domains.map(domain => SPELLING_RULE_ENTRIES.filter(entry => entry.domain === domain));
  const statutory = (['Y34', 'Y56'] as const).flatMap(year => nextIn(statutoryEntries(year), attempts(year)));
  const first = pools.flatMap(entries => nextIn(entries, attempts(entries[0].domain)));
  const later = pools.flatMap(entries => nextIn(entries, attempts(entries[0].domain) + 1));
  return [...first, ...statutory, ...shuffle(later)];
}
