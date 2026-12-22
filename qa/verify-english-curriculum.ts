import assert from 'node:assert/strict';
import { GPS_TOPICS, GPS_REVISION_QUESTIONS, getGpsQuestionsForGame, makeGpsPaper } from '../src/systems/content/english/gpsBank';
import { SPELLING_RULES, SPELLING_RULE_ENTRIES, YEAR_34_WORDS, YEAR_56_WORDS, makeSpellingRevisionRun, makeSpellingRun } from '../src/systems/content/english/spellingBank';
import { READING_PAPER_PASSAGES, READING_PAPER_QUESTIONS, getReadingDomain } from '../src/systems/content/english/readingPaper';
import { READING_GAME_DOMAINS, READING_TOPICS, makeReadingQuestions, makeGpsQuestions } from '../src/systems/content/english/assessmentQuestions';
import { EXTRA_READING_PAPERS } from '../src/systems/content/english/extraReadingPapers';
import { containsPassageQuote } from '../src/utils/exactPassageQuote';
import { READING_MISSIONS } from '../src/systems/content/english/readingMissions';
import { buildExpandedNounPhrase } from '../src/systems/content/english/nounPhrase';
import { shuffleOptionsWithAnswerIndex } from '../src/utils/questionShuffle';

const ids = new Set<string>();
const progress: Record<string, { attempts: number }> = {};
const dictationReached = new Set<string>();
for (let attempt = 0; attempt < 120; attempt++) {
  const run = makeSpellingRevisionRun(progress);
  assert.equal(run.length, 12);
  assert.equal(new Set(run.map(entry => entry.word.toLowerCase())).size, 12);
  for (const first of run.slice(0, 5)) assert.ok(run.slice(7).some(later => later.domain === first.domain && later.word.toLowerCase() !== first.word.toLowerCase()));
  if (attempt === 4) assert.equal(new Set([...dictationReached, ...run.map(entry => entry.domain)].filter(domain => /^S\d+$/.test(domain))).size, 25);
  for (const entry of run) {
    dictationReached.add(entry.domain);
    dictationReached.add(entry.id);
    (progress[entry.domain] ??= { attempts: 0 }).attempts++;
  }
}
assert.ok(SPELLING_RULE_ENTRIES.every(entry => dictationReached.has(entry.id)), 'Every spelling pattern example must rotate into Forge');
assert.ok(YEAR_34_WORDS.every((_, index) => dictationReached.has(`Y34-${index}`)));
assert.ok(YEAR_56_WORDS.every((_, index) => dictationReached.has(`Y56-${index}`)));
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
const paperGpsDomains = new Set<string>();
for (let attempt = 0; attempt < 100; attempt++) {
  const gps = makeGpsPaper(); assert.equal(gps.length, 50); assert.equal(new Set(gps.map(question => question.id)).size, 50);
  assert.equal(gps.filter(question => question.domain.startsWith('G5')).length, 15);
  assert.equal(gps.filter(question => question.domain.startsWith('G6')).length, 5);
  assert.ok(gps.filter(question => question.written).length >= 10);
  gps.forEach(question => paperGpsDomains.add(question.domain));
  paperSignatures.add(gps.map(question => question.id).join(','));
  const spelling = makeSpellingRun(); assert.equal(spelling.length, 20); assert.equal(new Set(spelling.map(entry => entry.word)).size, 20);
  spelling.forEach(entry => spellingDomains.add(entry.domain));
}
assert.ok(paperSignatures.size > 90); assert.equal(spellingDomains.size, 25);
assert.deepEqual([...paperGpsDomains].sort(), Object.keys(GPS_TOPICS).sort());
assert.equal(READING_PAPER_PASSAGES.length, 3);
const words = READING_PAPER_PASSAGES.reduce((total, passage) => total + passage.text.split(/\s+/).length, 0);
assert.ok(words >= 1500 && words <= 2300, `${words} reading words`);
assert.equal(READING_PAPER_QUESTIONS.reduce((total, question) => total + question.marks, 0), 50);
assert.ok(READING_PAPER_QUESTIONS.filter(question => question.marks === 2).length >= 5);
assert.equal(READING_PAPER_QUESTIONS.filter(question => question.type === 'short' && question.marking?.copy).length, 4);
assert.ok(READING_MISSIONS.inference.filter(question => question.domain === '2e').length >= 2);
assert.ok(READING_MISSIONS.author.filter(question => question.domain === '2f').length >= 2);
assert.ok(READING_PAPER_PASSAGES.some(passage => passage.text.includes('A poem from the bus window')));
for (const domain of ['2a', '2b', '2c', '2d', '2e', '2f', '2g', '2h']) {
  assert.ok(READING_PAPER_QUESTIONS.some(question => getReadingDomain(question) === domain));
  assert.ok(Object.values(READING_GAME_DOMAINS).some(domains => domains.includes(domain as never)));
  assert.ok(makeReadingQuestions([domain]).length >= 5, `${domain} needs revision depth`);
}
for (const question of makeReadingQuestions(Object.keys(READING_TOPICS))) {
  assert.ok(question.passage, question.id);
  if (question.type === 'mcq') oneAnswer(question.id, question.choices, question.answerIndex);
  else if (question.type === 'evidence') {
    unique(question.id);
    assert.equal(question.answerIndices.length, question.marks, question.id);
    assert.equal(new Set(question.sentences).size, question.sentences.length, question.id);
    assert.equal(new Set(question.answerIndices).size, question.answerIndices.length, question.id);
    assert.ok(question.answerIndices.every(index => index >= 0 && index < question.sentences.length), question.id);
  } else {
    unique(question.id);
    assert.ok(containsPassageQuote(question.passage.text, question.quote), question.id);
  }
}
const extended = makeReadingQuestions().find(question => question.id === 'paper-r-36');
assert.ok(extended?.type === 'evidence' && extended.answerIndices.length === 3);
assert.equal(EXTRA_READING_PAPERS.length, 2);
for (const paper of EXTRA_READING_PAPERS) {
  assert.equal(new Set(paper.map(question => question.passage?.title)).size, 3);
  assert.equal(paper.length, 10);
  for (const question of paper) {
    assert.equal(question.type, 'mcq');
    if (question.type === 'mcq') oneAnswer(question.id, question.choices, question.answerIndex);
  }
}
assert.equal(makeReadingQuestions().filter(question => question.type === 'quote').length, 4);
assert.ok(makeGpsQuestions().every(question => question.type === 'mcq'));
assert.equal(buildExpandedNounPhrase('A ___ castle', ['ancient', 'stone']), 'An ancient stone castle');
assert.equal(buildExpandedNounPhrase('A ___ path', ['narrow', 'winding', 'through the woods']), 'A narrow winding path through the woods');
assert.equal(buildExpandedNounPhrase('A ___ answer', ['honest']), 'An honest answer');
assert.equal(buildExpandedNounPhrase('A ___ building', ['university']), 'A university building');
console.log(`PASS ${GPS_REVISION_QUESTIONS.length} GPS questions / 51 domains; 25 spelling rules / ${SPELLING_RULE_ENTRIES.length} contextual words / ${YEAR_34_WORDS.length + YEAR_56_WORDS.length} statutory entries; all 8 reading domains / ${words} words / 50 marks; partial marking and 100 random papers`);
