import assert from 'node:assert/strict';
import { GPS_TOPICS, GPS_REVISION_QUESTIONS, getGpsQuestionsForGame, makeGpsPaper } from '../src/systems/content/english/gpsBank';
import { SPELLING_RULES, SPELLING_RULE_ENTRIES, YEAR_34_WORDS, YEAR_56_WORDS, makeSpellingRun } from '../src/systems/content/english/spellingBank';
import { READING_PAPER_PASSAGES, READING_PAPER_QUESTIONS, getReadingDomain } from '../src/systems/content/english/readingPaper';
import { READING_GAME_DOMAINS, makeReadingQuestions } from '../src/systems/content/english/assessmentQuestions';
import { READING_REVISION_QUESTIONS } from '../src/systems/content/english/readingRevision';
import { markWrittenAnswer } from '../src/systems/content/english/assessment';
import { buildExpandedNounPhrase } from '../src/systems/content/english/nounPhrase';
import { shuffleOptionsWithAnswerIndex } from '../src/utils/questionShuffle';

const ids = new Set<string>();
const unique = (id: string) => { assert.ok(!ids.has(id), `Duplicate ${id}`); ids.add(id); };
const oneAnswer = (id: string, choices: string[], correct: number) => {
  unique(id); assert.equal(choices.length, 4, id); assert.equal(new Set(choices).size, 4, id);
  assert.ok(correct >= 0 && correct < 4, id);
  for (let attempt = 0; attempt < 10; attempt++) {
    const mixed = shuffleOptionsWithAnswerIndex(choices, correct);
    assert.equal(mixed.options[mixed.answerIndex], choices[correct], id);
  }
};
const blueprints = ['word_class_wars', 'grammar_gauntlet', 'clause_crusher', 'tense_trials', 'sentence_surgery', 'punctuation_mastery', 'cohesion_connector', 'voice_switch_vault', 'formal_fixer', 'spellbound_forge'];
assert.equal(Object.keys(GPS_TOPICS).length, 51);
for (const domain of Object.keys(GPS_TOPICS)) {
  assert.ok(GPS_REVISION_QUESTIONS.filter(question => question.domain === domain).length >= 2, `${domain} needs more than a single example`);
  assert.ok(blueprints.some(blueprint => getGpsQuestionsForGame(blueprint).some(question => question.domain === domain)), `${domain} has no live game`);
}
for (const question of GPS_REVISION_QUESTIONS) {
  oneAnswer(question.id, question.choices, question.answerIndex);
  assert.ok(question.question.trim() && question.explanation.trim());
  if (question.written) assert.equal(markWrittenAnswer(question.written.model, question.written, 1).marks, 1);
}
assert.deepEqual(SPELLING_RULES.map(rule => rule.domain).sort(), Array.from({ length: 25 }, (_, index) => `S${index + 37}`).sort());
for (const rule of SPELLING_RULES) assert.ok(SPELLING_RULE_ENTRIES.filter(entry => entry.domain === rule.domain).length >= 4);
for (const entry of SPELLING_RULE_ENTRIES) {
  unique(entry.id); assert.ok(entry.word.length <= 40); assert.ok(entry.sentence.toLowerCase().includes(entry.word.toLowerCase()), entry.id); assert.ok(entry.tip.trim());
}
for (const list of [YEAR_34_WORDS, YEAR_56_WORDS]) { assert.ok(list.length >= 100); assert.equal(new Set(list.map(word => word.toLowerCase())).size, list.length); }
for (const word of ['accommodate', 'pronunciation', 'rhythm', 'yacht', 'equipment']) assert.ok(YEAR_56_WORDS.includes(word));
for (const word of ['breathe', 'February', 'possession', 'women']) assert.ok(YEAR_34_WORDS.includes(word));
const paperSignatures = new Set<string>();
const spellingDomains = new Set<string>();
for (let attempt = 0; attempt < 100; attempt++) {
  const gps = makeGpsPaper(); assert.equal(gps.length, 50); assert.equal(new Set(gps.map(question => question.id)).size, 50);
  assert.equal(gps.filter(question => question.domain.startsWith('G5')).length, 15);
  assert.equal(gps.filter(question => question.domain.startsWith('G6')).length, 5);
  assert.ok(gps.filter(question => question.written).length >= 3);
  paperSignatures.add(gps.map(question => question.id).join(','));
  const spelling = makeSpellingRun(); assert.equal(spelling.length, 20); assert.equal(new Set(spelling.map(entry => entry.word)).size, 20);
  spelling.forEach(entry => spellingDomains.add(entry.domain));
}
assert.ok(paperSignatures.size > 90); assert.equal(spellingDomains.size, 25);
assert.equal(READING_PAPER_PASSAGES.length, 3);
const words = READING_PAPER_PASSAGES.reduce((total, passage) => total + passage.text.split(/\s+/).length, 0);
assert.ok(words >= 1500 && words <= 2300, `${words} reading words`);
assert.equal(READING_PAPER_QUESTIONS.reduce((total, question) => total + question.marks, 0), 50);
assert.ok(READING_PAPER_PASSAGES.some(passage => passage.text.includes('A poem from the bus window')));
for (const domain of ['2a', '2b', '2c', '2d', '2e', '2f', '2g', '2h']) {
  assert.ok(READING_PAPER_QUESTIONS.some(question => getReadingDomain(question) === domain));
  assert.ok(Object.values(READING_GAME_DOMAINS).some(domains => domains.includes(domain as never)));
  assert.ok(makeReadingQuestions([domain]).length >= 5, `${domain} needs revision depth`);
}
for (const question of [...READING_PAPER_QUESTIONS, ...READING_REVISION_QUESTIONS]) {
  assert.ok(READING_PAPER_PASSAGES[question.passageIndex]);
  if (question.type === 'mcq') oneAnswer(question.id, question.choices, question.answerIndex);
  else if (question.type === 'evidence') {
    unique(question.id); assert.ok(question.answerIndices.length >= question.marks);
    assert.equal(new Set(question.answerIndices).size, question.answerIndices.length);
    assert.ok(question.answerIndices.every(index => index >= 0 && index < question.sentences.length));
  } else {
    unique(question.id); const scheme = question.marking ?? { model: question.answers[0], accepted: question.answers };
    assert.equal(markWrittenAnswer(scheme.model, scheme, question.marks).marks, question.marks, question.id);
    assert.equal(markWrittenAnswer('', scheme, question.marks).marks, 0);
  }
}
const extended = READING_PAPER_QUESTIONS.find(question => question.id === 'paper-r-36');
assert.ok(extended?.type === 'short' && extended.marking);
assert.equal(markWrittenAnswer('She fetched the oil.', extended.marking, 3).marks, 1);
assert.equal(markWrittenAnswer('She fetched the oil. She turned the handle.', extended.marking, 3).marks, 2);
assert.equal(markWrittenAnswer('She did not fetch the oil. She never turned the handle.', extended.marking, 3).marks, 0);
assert.equal(markWrittenAnswer('She fetched the oil. She did not turn the handle.', extended.marking, 3).marks, 1);
assert.equal(markWrittenAnswer('She fetched the oil twice. She fetched the tin.', extended.marking, 3).marks, 1);
assert.equal(markWrittenAnswer('A shelf and a notebook.', extended.marking, 3).marks, 0);
assert.equal(markWrittenAnswer('She labelled the oil tin. She cleared a shelf.', extended.marking, 3).marks, 1);
assert.equal(markWrittenAnswer('Have you finished.', { model: 'Have you finished?', strict: true }, 1).marks, 0);
assert.equal(buildExpandedNounPhrase('A ___ castle', ['ancient', 'stone']), 'An ancient stone castle');
assert.equal(buildExpandedNounPhrase('A ___ path', ['narrow', 'winding', 'through the woods']), 'A narrow winding path through the woods');
assert.equal(buildExpandedNounPhrase('A ___ answer', ['honest']), 'An honest answer');
assert.equal(buildExpandedNounPhrase('A ___ building', ['university']), 'A university building');
console.log(`PASS ${GPS_REVISION_QUESTIONS.length} GPS questions / 51 domains; 25 spelling rules / ${SPELLING_RULE_ENTRIES.length} contextual words / ${YEAR_34_WORDS.length + YEAR_56_WORDS.length} statutory entries; all 8 reading domains / ${words} words / 50 marks; partial marking and 100 random papers`);
