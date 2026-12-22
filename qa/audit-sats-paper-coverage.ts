import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';
import { GPS_TOPICS, GPS_REVISION_QUESTIONS, getGpsQuestionsForGame, makeGpsPaper } from '../src/systems/content/english/gpsBank';
import { READING_PAPER_PASSAGES, READING_PAPER_QUESTIONS, getReadingDomain } from '../src/systems/content/english/readingPaper';
import { READING_REVISION_QUESTIONS } from '../src/systems/content/english/readingRevision';
import { READING_GAME_DOMAINS, makeReadingQuestions } from '../src/systems/content/english/assessmentQuestions';
import { SPELLING_RULES, SPELLING_RULE_ENTRIES, YEAR_34_WORDS, YEAR_56_WORDS } from '../src/systems/content/english/spellingBank';
import { SURGERY_MISSIONS, CIRCUIT_MISSIONS, RUNE_MISSIONS, SUMMIT_MISSIONS } from '../src/systems/content/english/varietyMissions';
import { WORD_DEFENCE_WAVES } from '../src/systems/content/english/wordDefence';
import { ROYAL_LETTERS } from '../src/systems/content/english/royalLetters';
import { VOICE_ADVENTURES, CLAUSE_ADVENTURES } from '../src/systems/content/english/adventurePuzzles';
import { TENSE_MATCHING_ROUNDS, STATEMENT_TABLE_ROUNDS } from '../src/systems/content/english/paperPuzzles';
import { NOUN_PHRASE_BUILDER_QUESTIONS, STORY_SEQUENCER_QUESTIONS, PUNCTUATION_PANIC_QUESTIONS, PUNCTUATION_MASTERY_QUESTIONS } from '../src/systems/content/english/satsSpec';

const output = resolve(process.argv[2] ?? 'qa-artifacts/sats-coverage-2026-10-23');
mkdirSync(output, { recursive: true });
const source = (name: string) => readFileSync(resolve(output, 'sources', `${name}.plain.txt`), 'utf8').replace(/\r/g, '');
const sourceHash = (name: string) => createHash('sha256').update(readFileSync(resolve(output, 'sources', `${name}.pdf`))).digest('hex');
const unique = <Value,>(values: Value[]) => [...new Set(values)];
const countBy = <Value,>(values: Value[], key: (value: Value) => string) => Object.fromEntries(unique(values.map(key)).map(label => [label, values.filter(value => key(value) === label).length]));
const readingDomains = ['2a', '2b', '2c', '2d', '2e', '2f', '2g', '2h'];
const readingRanges: Record<string, [number, number]> = { '2a': [5, 10], '2b': [8, 25], '2c': [1, 6], '2d': [8, 25], '2e': [0, 3], '2f': [0, 3], '2g': [0, 3], '2h': [0, 3] };
const baselineReadingMarks: Record<string, number[]> = { '2025': [6, 15, 3, 24, 0, 0, 1, 1], '2026': [5, 18, 2, 21, 0, 2, 2, 0] };
const baselines = [2025, 2026].map(year => {
  const gps = source(`${year}-gps-marks`);
  const gpsRows = [...gps.matchAll(/^([1-9]\d?)\s*\n((?:G[1-7]\.\d+[a-z]?\s*)+)/gm)].map(match => ({
    question: Number(match[1]), domains: unique(match[2].match(/G[1-7]\.\d+[a-z]?/g) ?? []),
  }));
  assert.equal(gpsRows.length, 50, `${year}: extracted GPS item count`);
  assert.deepEqual(gpsRows.map(row => row.question), Array.from({ length: 50 }, (_, index) => index + 1));
  const spellingTable = gps.split('Table 3: Mark schemes and content domain references for Paper 2')[1];
  assert.ok(spellingTable, `${year}: spelling table missing`);
  const spellings = [...spellingTable.matchAll(/^(\d+)\s+([a-z]+)\s+1\s+(S\d+)([\s\S]*?)(?=^\d+\s+[a-z]+\s+1\s+S\d+|^Total\s+20)/gm)].map(match => ({
    question: Number(match[1]), word: match[2], domains: unique([match[3], ...match[4].matchAll(/\bS\d+\b/g)].map(value => typeof value === 'string' ? value : value[0])),
  }));
  assert.equal(spellings.length, 20, `${year}: extracted spelling item count`);
  assert.deepEqual(spellings.map(row => row.question), Array.from({ length: 20 }, (_, index) => index + 1));
  const reading = source(`${year}-reading-marks`);
  const totals = baselineReadingMarks[year];
  assert.equal(totals.reduce((sum, value) => sum + value, 0), 50);
  const extractedTotals = reading.match(/^Total\s+((?:\d+\s+){5,7}\d+)\s*$/m)?.[1].trim().split(/\s+/).map(Number);
  assert.ok(extractedTotals, `${year}: reading totals missing`);
  assert.deepEqual(extractedTotals.filter(Boolean), totals.filter(Boolean), `${year}: manually positioned totals must agree with source`);
  return { year, gpsRows, spellings, readingMarks: Object.fromEntries(readingDomains.map((domain, index) => [domain, totals[index]])),
    sources: ['gps', 'reading'].map(paper => ({ file: `${year}-${paper}-marks.pdf`, sha256: sourceHash(`${year}-${paper}-marks`) })) };
});

const constants = ts.createSourceFile('constants.ts', readFileSync(resolve('src/constants.ts'), 'utf8'), ts.ScriptTarget.Latest, true);
const catalogue: { island: string; route: string; blueprint: string; gameType: string; name: string }[] = [];
const property = (node: ts.ObjectLiteralExpression, name: string) => node.properties.find(item => ts.isPropertyAssignment(item) && item.name.getText(constants) === name) as ts.PropertyAssignment | undefined;
const literal = (node: ts.ObjectLiteralExpression, name: string) => {
  const value = property(node, name)?.initializer;
  return value && (ts.isStringLiteral(value) || ts.isNumericLiteral(value)) ? value.text : '';
};
const visit = (node: ts.Node) => {
  if (ts.isVariableDeclaration(node) && node.name.getText(constants) === 'ISLANDS' && node.initializer && ts.isArrayLiteralExpression(node.initializer)) {
    for (const island of node.initializer.elements) {
      if (!ts.isObjectLiteralExpression(island)) continue;
      const levels = property(island, 'levels')?.initializer;
      assert.ok(levels && ts.isCallExpression(levels) && levels.expression.getText(constants) === 'mergeIslandLevels');
      const groups = levels.arguments;
      assert.ok(groups.every(group => ts.isArrayLiteralExpression(group)));
      const entries = groups.flatMap(group => (group as ts.ArrayLiteralExpression).elements);
      for (const [index, level] of entries.entries()) {
        assert.ok(ts.isObjectLiteralExpression(level));
        catalogue.push({ island: literal(island, 'name'), route: `/game/${literal(island, 'id')}/${index + 1}`,
          blueprint: literal(level, 'blueprintKey'), gameType: literal(level, 'gameType'), name: literal(level, 'displayName') });
      }
    }
  }
  ts.forEachChild(node, visit);
};
visit(constants);
assert.equal(catalogue.length, 23, 'Live campaign catalogue changed; review route audit');
assert.equal(new Set(catalogue.map(level => level.route)).size, catalogue.length);

const reading = readingDomains.map(domain => {
  const paper = READING_PAPER_QUESTIONS.filter(question => getReadingDomain(question) === domain);
  const practice = READING_REVISION_QUESTIONS.filter(question => getReadingDomain(question) === domain);
  const marks = paper.reduce((sum, question) => sum + question.marks, 0);
  const [minimum, maximum] = readingRanges[domain];
  return { domain, paperQuestions: paper.length, paperMarks: marks, extraQuestions: practice.length,
    paperFormats: countBy(paper, question => question.type), practiceFormats: countBy(practice, question => question.type),
    mappedGames: Object.entries(READING_GAME_DOMAINS).filter(([, domains]) => domains.includes(domain as never)).map(([game]) => game),
    frameworkMarks: [minimum, maximum], withinFrameworkMarkRange: marks >= minimum && marks <= maximum,
    questionIds: [...paper, ...practice].map(question => question.id) };
});
const gps = Object.entries(GPS_TOPICS).map(([domain, topic]) => {
  const questions = GPS_REVISION_QUESTIONS.filter(question => question.domain === domain);
  return { domain, topic, questions: questions.length, written: questions.filter(question => question.written).length,
    authoredDifficulty: countBy(questions, question => String(question.difficulty)),
    mappedGames: catalogue.filter(level => getGpsQuestionsForGame(level.blueprint).some(question => question.domain === domain)).map(level => level.blueprint) };
});
const ruleWords = new Set(SPELLING_RULE_ENTRIES.map(entry => entry.word.toLowerCase()));
const statutoryWords = new Set([...YEAR_34_WORDS, ...YEAR_56_WORDS].map(word => word.toLowerCase()));
const allWords = new Set([...ruleWords, ...statutoryWords]);
const appendix = source('spelling-appendix');
const statutoryCoverage = [{ years: '3 and 4', bank: YEAR_34_WORDS }, { years: '5 and 6', bank: YEAR_56_WORDS }].map(({ years, bank }) => {
  const list = appendix.split(`Word list – years ${years}`)[1]?.split('[PAGE ')[0].split(/Not\s*es? and guidance/)[0];
  assert.ok(list, `Statutory list ${years} missing`);
  const expanded = list.replace(/equip\s*\([–-]ped,\s*[–-]ment\)/g, 'equip\nequipped\nequipment').replace(/criticise\s*\(critic \+ ise\)/g, 'criticise').replace(/\*/g, '').replace(/\byac\s+ht\b/g, 'yacht');
  const words = expanded.split('\n').map(line => line.trim()).filter(line => /^[a-zA-Z]+(?:\([a-z]+\)|\/[a-z]+)?$/.test(line)).flatMap(word => {
    const optional = word.match(/^([a-z]+)\(([a-z]+)\)$/);
    return optional ? [optional[1], optional[1] + optional[2]] : word.split('/');
  });
  assert.ok(words.length >= 100, `Statutory list ${years} extraction incomplete`);
  const expected = new Set(words.map(word => word.toLowerCase()));
  const actual = new Set(bank.map(word => word.toLowerCase()));
  return { years, expected: expected.size, actual: actual.size, missing: [...expected].filter(word => !actual.has(word)), extra: [...actual].filter(word => !expected.has(word)) };
});
const comparisons = baselines.map(baseline => ({
  year: baseline.year,
  gpsQuestions: baseline.gpsRows.length,
  gpsDistinctReferences: unique(baseline.gpsRows.flatMap(row => row.domains)).length,
  gpsMissingReferences: unique(baseline.gpsRows.flatMap(row => row.domains)).filter(domain => !gps.some(topic => topic.domain === domain && topic.questions > 0)),
  gpsItemsWithAllReferencesRepresented: baseline.gpsRows.filter(row => row.domains.every(domain => gps.some(topic => topic.domain === domain && topic.questions > 0))).length,
  readingMarks: baseline.readingMarks,
  spellingDistinctReferences: unique(baseline.spellings.flatMap(row => row.domains)).length,
  spellingMissingReferences: unique(baseline.spellings.flatMap(row => row.domains)).filter(domain => !SPELLING_RULES.some(rule => rule.domain === domain)),
  spellingItemsWithAllReferencesRepresented: baseline.spellings.filter(row => row.domains.every(domain => SPELLING_RULES.some(rule => rule.domain === domain))).length,
  exactSpellingOverlapRuleBank: baseline.spellings.filter(row => ruleWords.has(row.word)).length,
  exactSpellingOverlapIncludingStatutoryLists: baseline.spellings.filter(row => allWords.has(row.word)).length,
  gpsItemMap: baseline.gpsRows,
  spellingItemMap: baseline.spellings.map(({ word, ...row }) => ({ ...row, inRuleBank: ruleWords.has(word), inAnyDictationBank: allWords.has(word) })),
  sourceHashes: baseline.sources,
}));

let randomState = 20261023;
const originalRandom = Math.random;
const generatedPapers: { written: number; distinctDomains: number; signature: string }[] = [];
Math.random = () => {
  randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
  return randomState / 4294967296;
};
try {
  for (let attempt = 0; attempt < 1000; attempt++) {
    const paper = makeGpsPaper();
    assert.equal(paper.length, 50);
    assert.equal(unique(paper.map(question => question.id)).length, 50);
    assert.equal(paper.filter(question => question.domain.startsWith('G5')).length, 15);
    assert.equal(paper.filter(question => question.domain.startsWith('G6')).length, 5);
    generatedPapers.push({ written: paper.filter(question => question.written).length,
      distinctDomains: unique(paper.map(question => question.domain)).length, signature: paper.map(question => question.id).sort().join(',') });
  }
} finally { Math.random = originalRandom; }

const liveReading = makeReadingQuestions();
const extended = liveReading.find(question => question.id === 'paper-r-36');
assert.ok(extended?.type === 'evidence' && extended.answerIndices.length === 3);
const markingProbes = [{ id: extended.id, format: extended.type, requiredDetails: extended.answerIndices.length }];
const paperMarks = READING_PAPER_QUESTIONS.reduce((sum, question) => sum + question.marks, 0);
assert.equal(paperMarks, 50);
const selectedMarks = liveReading.filter(question => question.type !== 'quote').reduce((sum, question) => sum + question.marks, 0);
const writtenQuestions = GPS_REVISION_QUESTIONS.filter(question => question.written);
const alignment = [
  { check: 'Reading selected-response marks', observed: selectedMarks, range: [5, 15] },
  { check: 'Reading two-mark tariff total', observed: READING_PAPER_QUESTIONS.filter(question => question.marks === 2).reduce((sum, question) => sum + question.marks, 0), range: [10, 20] },
  { check: 'GPS constructed-response marks in live play', observed: 0, range: [8, 17] },
].map(check => ({ ...check, aligned: check.observed >= check.range[0] && check.observed <= check.range[1] }));
const result = {
  scope: 'Repository content audit against official 2025/2026 KS2 English paper domain metadata; not pupil performance or assessment equivalence.',
  seed: 20261023, catalogue, comparisons, reading, gps, alignment, statutoryCoverage,
  inventory: {
    gpsQuestions: GPS_REVISION_QUESTIONS.length, gpsDomains: gps.length,
    gpsWrittenQuestions: writtenQuestions.length, gpsWrittenDomains: unique(writtenQuestions.map(question => question.domain)),
    gpsDomainsWithOnlyTwoExamples: gps.filter(topic => topic.questions === 2).length,
    readingPaperQuestions: READING_PAPER_QUESTIONS.length, readingPaperMarks: paperMarks,
    readingPaperFormats: countBy(liveReading, question => question.type),
    readingMarkTariffs: countBy(READING_PAPER_QUESTIONS, question => String(question.marks)),
    readingSelectedResponseMarks: selectedMarks, readingQuoteSelectionMarks: paperMarks - selectedMarks,
    readingSelectedResponsePercentage: selectedMarks / paperMarks * 100,
    readingAdditionalQuestions: READING_REVISION_QUESTIONS.length,
    readingAdditionalFormats: countBy(READING_REVISION_QUESTIONS, question => question.type),
    readingPassages: READING_PAPER_PASSAGES.map(passage => ({ title: passage.title, words: passage.text.split(/\s+/).length })),
    readingSingleDomainQuestLengths: Object.fromEntries(readingDomains.map(domain => [domain, Math.min(8, makeReadingQuestions([domain]).length)])),
    spellingRules: SPELLING_RULES.length, contextualSpellingEntries: SPELLING_RULE_ENTRIES.length,
    year34Entries: YEAR_34_WORDS.length, year56Entries: YEAR_56_WORDS.length, uniqueDictationWords: allWords.size,
    adventureBankSizes: { surgery: SURGERY_MISSIONS.length, circuit: CIRCUIT_MISSIONS.length, runes: RUNE_MISSIONS.length,
      summit: SUMMIT_MISSIONS.length, wordDefence: WORD_DEFENCE_WAVES.length, royalMail: ROYAL_LETTERS.length,
      voice: VOICE_ADVENTURES.length, clauseFoundations: CLAUSE_ADVENTURES.length, tenseMatching: TENSE_MATCHING_ROUNDS.length,
      statementTables: STATEMENT_TABLE_ROUNDS.length, nounPhrases: NOUN_PHRASE_BUILDER_QUESTIONS.length,
      storySequences: STORY_SEQUENCER_QUESTIONS.length, punctuationPanic: PUNCTUATION_PANIC_QUESTIONS.length,
      punctuationMastery: PUNCTUATION_MASTERY_QUESTIONS.length },
  },
  paperSampling: { attempts: generatedPapers.length, uniqueItemSets: unique(generatedPapers.map(paper => paper.signature)).length,
    writtenItemsMinimum: Math.min(...generatedPapers.map(paper => paper.written)), writtenItemsMaximum: Math.max(...generatedPapers.map(paper => paper.written)),
    writtenItemsMean: generatedPapers.reduce((sum, paper) => sum + paper.written, 0) / generatedPapers.length,
    distinctDomainsMinimum: Math.min(...generatedPapers.map(paper => paper.distinctDomains)), distinctDomainsMaximum: Math.max(...generatedPapers.map(paper => paper.distinctDomains)) },
  markingProbes,
  limitations: ['Domain tags are author metadata, not independently calibrated cognitive demand.', 'Mappings do not prove UI discoverability or per-topic practice selectors.',
    'Exact spelling overlap is literal case-insensitive word matching, not a transfer or attainment measure.', 'Adventure banks are separate from the central revision-bank totals; do not add totals as unique items.',
    'No current-turn browser, native-device or learner playtest is claimed.', 'Reading totals are manually positioned from official Tables 1, pages 4-5, and checked against extracted totals.'],
};
writeFileSync(resolve(output, 'coverage-results.json'), `${JSON.stringify(result, null, 2)}\n`);
writeFileSync(resolve(output, 'reading-domain-coverage.csv'), ['domain,paper_questions,paper_marks,extra_questions,framework_min,framework_max,within_range',
  ...reading.map(row => [row.domain, row.paperQuestions, row.paperMarks, row.extraQuestions, ...row.frameworkMarks, row.withinFrameworkMarkRange].join(','))].join('\n') + '\n');
writeFileSync(resolve(output, 'gps-domain-coverage.csv'), ['domain,topic,questions,written,mapped_games', ...gps.map(row => [row.domain, JSON.stringify(row.topic), row.questions, row.written, row.mappedGames.join('|')].join(','))].join('\n') + '\n');
console.log(JSON.stringify({ inventory: result.inventory, comparisons: comparisons.map(({ gpsItemMap, spellingItemMap, sourceHashes, ...summary }) => summary), reading, alignment, statutoryCoverage, paperSampling: result.paperSampling, markingProbes }, null, 2));
console.log(`AUDIT COMPLETE: structural assertions passed; examine report gaps, not an assessment-equivalence pass. ${resolve(output, 'coverage-results.json')}`);
