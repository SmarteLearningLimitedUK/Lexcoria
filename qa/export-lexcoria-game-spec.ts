import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createServer } from 'vite';
import * as spec from '../src/systems/content/english/satsSpec';
import { TENSE_TIMELINE_ROUNDS } from '../src/systems/content/english/tenseTimeline';
import { GRAMMAR_TRANSFERS } from '../src/systems/content/english/grammarAdventure';
import { CIRCUIT_MISSIONS, RUNE_MISSIONS, SUMMIT_MISSIONS, SURGERY_MISSIONS, SURGERY_RUN_LENGTH } from '../src/systems/content/english/varietyMissions';
import { READING_MISSIONS } from '../src/systems/content/english/readingMissions';
import { getEvidenceHighlightRun } from '../src/systems/content/english/comprehension';
import { CLAUSE_ADVENTURES, VOICE_ADVENTURES } from '../src/systems/content/english/adventurePuzzles';
import { WORD_DEFENCE_WAVES, WORD_DEFENCE_DOMAINS } from '../src/systems/content/english/wordDefence';
import { SPELLING_RULES, SPELLING_RULE_ENTRIES, statutoryEntries } from '../src/systems/content/english/spellingBank';
import { ROYAL_LETTERS } from '../src/systems/content/english/royalLetters';
import { makeReadingQuestions, READING_GAME_DOMAINS, READING_TOPICS } from '../src/systems/content/english/assessmentQuestions';
import { GPS_REVISION_QUESTIONS, GPS_TOPICS, getGpsQuestionsForGame } from '../src/systems/content/english/gpsBank';
import { EXTRA_READING_PAPERS } from '../src/systems/content/english/extraReadingPapers';
import { FACT_FICTION_MISSIONS } from '../src/systems/content/english/factFictionMissions';
import { STATEMENT_TABLE_ROUNDS, TENSE_MATCHING_ROUNDS } from '../src/systems/content/english/paperPuzzles';
import { buildExpandedNounPhrase } from '../src/systems/content/english/nounPhrase';
import { getGameOrientation } from '../src/design/gameOrientation';

const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, entries: [] } });
const { ISLANDS } = await server.ssrLoadModule('/src/constants.ts') as typeof import('../src/constants');
const { LEVEL_TIMERS_DISABLED } = await server.ssrLoadModule('/src/app/testingFlags.ts') as typeof import('../src/app/testingFlags');
await server.close();

const bank = <T>(source: string, items: T[]) => ({ source: `src/systems/content/english/${source}`, count: items.length, items });
const markSentence = <T extends spec.PunctuationBuildQuestion>(items: T[]) => items.map(item => ({
  ...item, correctSentence: item.parts.map(part => typeof part === 'string' ? part : part.correct).join(''),
}));
const evidence = getEvidenceHighlightRun(1);
const readingMain = makeReadingQuestions();
const readingDomains = Object.keys(READING_TOPICS);
const readingExtension = makeReadingQuestions(readingDomains).filter(item => !readingMain.some(paper => paper.id === item.id));
const banks = {
  grammarRepairs: bank('satsSpec.ts#GRAMMAR_GAUNTLET_QUESTIONS', spec.GRAMMAR_GAUNTLET_QUESTIONS.map(item => ({
    ...item, correctReplacement: item.replacements[item.correctReplacementIndex],
  }))),
  grammarTransfers: bank('grammarAdventure.ts#GRAMMAR_TRANSFERS', Object.entries(GRAMMAR_TRANSFERS).map(([transferOf, item]) => ({
    ...item, transferOf, correctAnswer: item.choices[item.answerIndex],
  }))),
  gps: bank('gpsBank.ts#GPS_REVISION_QUESTIONS', GPS_REVISION_QUESTIONS),
  tenseTimeline: bank('tenseTimeline.ts#TENSE_TIMELINE_ROUNDS', TENSE_TIMELINE_ROUNDS.map(item => ({ ...item, correctForm: item.forms[0] }))),
  tenseConnections: bank('paperPuzzles.ts#TENSE_MATCHING_ROUNDS', TENSE_MATCHING_ROUNDS),
  punctuationPanic: bank('satsSpec.ts#PUNCTUATION_PANIC_QUESTIONS', markSentence(spec.PUNCTUATION_PANIC_QUESTIONS)),
  sentenceSurgery: bank('varietyMissions.ts#SURGERY_MISSIONS', SURGERY_MISSIONS.map(item => ({
    ...item, correctDiagnosis: item.diagnosis[0], correctSentence: item.pieces.join(' '),
  }))),
  cohesionCircuit: bank('varietyMissions.ts#CIRCUIT_MISSIONS', CIRCUIT_MISSIONS.map(item => ({
    ...item, correctWordsInSocketOrder: item.answer.map(index => item.tokens[index]),
  }))),
  punctuationMastery: bank('satsSpec.ts#PUNCTUATION_MASTERY_QUESTIONS', markSentence(spec.PUNCTUATION_MASTERY_QUESTIONS)),
  inference: bank('readingMissions.ts#READING_MISSIONS.inference', READING_MISSIONS.inference),
  evidenceLines: { ...bank('comprehension.ts#getEvidenceHighlightRun (live level 1)', evidence.questions.map(item => ({
    ...item, correctSentences: item.answerIndices.map(index => item.sentences[index]),
  }))), passage: evidence.passage },
  wordMeaning: bank('varietyMissions.ts#RUNE_MISSIONS', RUNE_MISSIONS),
  summit: bank('varietyMissions.ts#SUMMIT_MISSIONS', SUMMIT_MISSIONS.map(item => ({
    ...item, correctFacts: item.essential.map(index => item.facts[index]),
  }))),
  authorIntent: bank('readingMissions.ts#READING_MISSIONS.author', READING_MISSIONS.author),
  textDetective: bank('satsSpec.ts#TEXT_DETECTIVE_LEVELS', spec.TEXT_DETECTIVE_LEVELS.map(item => ({
    ...item, questions: item.questions.map(question => ({ ...question, correctAnswer: question.options[question.correctAnswerIndex] })),
  }))),
  clauseFoundations: bank('adventurePuzzles.ts#CLAUSE_ADVENTURES', CLAUSE_ADVENTURES.map(item => {
    const domain = item.instruction.includes('relative') ? 'G3.1a' : item.instruction.includes('main') ? 'G3.1' : 'G3.4';
    return { ...item, liveInstruction: item.instruction.replace('Tap every word', 'Build with every word'), domain,
      correctTokens: item.answer.map(index => item.tokens[index]), canStandAlone: domain === 'G3.1' };
  })),
  wordDefence: bank('wordDefence.ts#WORD_DEFENCE_WAVES', WORD_DEFENCE_WAVES.map(item => ({
    ...item, correctPlacements: item.tokens.map((token, index) => ({ token, category: item.categories![item.answer[index]] })),
  }))),
  contextualSpellings: bank('spellingBank.ts#SPELLING_RULE_ENTRIES', SPELLING_RULE_ENTRIES),
  statutoryYear34: bank('spellingBank.ts#statutoryEntries(Y34)', statutoryEntries('Y34')),
  statutoryYear56: bank('spellingBank.ts#statutoryEntries(Y56)', statutoryEntries('Y56')),
  nounPhrases: bank('satsSpec.ts#NOUN_PHRASE_BUILDER_QUESTIONS', spec.NOUN_PHRASE_BUILDER_QUESTIONS.map(item => ({
    ...item, correctPhrase: buildExpandedNounPhrase(item.base, item.correctSequence),
  }))),
  voiceSwitch: bank('adventurePuzzles.ts#VOICE_ADVENTURES', VOICE_ADVENTURES.map(item => ({
    ...item, correctSentence: item.answer.map(index => item.tokens[index]).join(' '), correctActor: item.actorCheck?.[0],
  }))),
  royalLetters: bank('royalLetters.ts#ROYAL_LETTERS', ROYAL_LETTERS.map(item => ({
    ...item, correctReplacement: item.tokens[item.answer[0]],
    correctSentence: item.sentence.replace(item.target!, item.tokens[item.answer[0]]),
  }))),
  fullReadingPaper: bank('assessmentQuestions.ts#makeReadingQuestions()', readingMain),
  readingPractice1: bank('extraReadingPapers.ts#EXTRA_READING_PAPERS[0]', EXTRA_READING_PAPERS[0]),
  readingPractice2: bank('extraReadingPapers.ts#EXTRA_READING_PAPERS[1]', EXTRA_READING_PAPERS[1]),
  readingRevision: bank('assessmentQuestions.ts#makeReadingQuestions(all domains), excluding full-paper IDs', readingExtension),
  storySequencer: bank('satsSpec.ts#STORY_SEQUENCER_QUESTIONS', spec.STORY_SEQUENCER_QUESTIONS.map(item => ({
    ...item, orderedEvents: item.correctOrder.map(index => item.events[index]), correctCause: item.causeOptions[0],
  }))),
  evidenceVerdicts: bank('factFictionMissions.ts#FACT_FICTION_MISSIONS', FACT_FICTION_MISSIONS),
  factOpinion: bank('paperPuzzles.ts#STATEMENT_TABLE_ROUNDS filtered to options[0] === Fact', STATEMENT_TABLE_ROUNDS.filter(item => item.options[0] === 'Fact')),
  compareContrast: bank('readingMissions.ts#READING_MISSIONS.compare', READING_MISSIONS.compare),
};

type BankKey = keyof typeof banks;
type Mode = {
  mode: string;
  banks: BankKey[];
  run: string;
  interaction: string;
  marking: string;
  winCondition: string;
  scoring: string;
  starRule: 'accuracyAndLives' | 'gradedRun' | 'variety' | 'fourStage' | 'threeStage' | 'successfulCrossing';
  eligibleQuestionIds?: string[];
  eligibleDomains?: string[];
};

const curricularQuiz = (key: string, mode = 'Revision'): Mode => ({
  mode, banks: ['gps'], eligibleQuestionIds: getGpsQuestionsForGame(key).map(item => item.id),
  run: 'Filter GPS bank to the eligible IDs. Shuffle represented domains, take one random question per domain first, append shuffled unused questions, take up to 10, then shuffle the run and each choice list with answer indexes remapped.',
  interaction: 'Choose one answer and submit.', marking: 'Exact choice by remapped answerIndex; no partial credit.',
  winCondition: 'Complete the selected run before lives run out; wrong answers advance after feedback.',
  scoring: '120 points for each correct question, 0 for a miss.', starRule: 'accuracyAndLives',
});
const readingTrail = (key: string): Mode => ({
  mode: 'Revision / Trails', banks: ['fullReadingPaper', 'readingRevision'], eligibleDomains: READING_GAME_DOMAINS[key],
  run: 'Use the listed domains across the combined banks, or just the selected trail domain. Shuffle and take up to 8; choice order is shuffled with the key remapped.',
  interaction: 'Read the available passage, then answer with a choice, evidence selection or written response. Use the review screen when the grader requests it.',
  marking: 'Use shared assessment marking.',
  winCondition: 'Finish the questions and collect from the report. Confirmed less-than-full marks cost a life outside paper mode; uncertain written answers go to review.',
  scoring: '120 points per earned raw mark.', starRule: 'gradedRun',
});
const variety = (mode: string, content: BankKey, interaction: string, marking: string, run = 'Shuffle and play every entry in the bank.'): Mode => ({
  mode, banks: [content], run, interaction, marking,
  winCondition: 'Complete every mission in the run with lives remaining. A wrong committed mission normally advances after feedback; rune mismatch is a separate in-mission miss.',
  scoring: '120 points per correct committed mission; no points for intermediate steps.', starRule: 'variety',
});
const chain = (mode: string, content: BankKey, kind: 'inference' | 'author' | 'compare'): Mode => ({
  mode, banks: [content], run: 'Shuffle all missions and independently shuffle the selectable claim and evidence arrays. Determine the key before shuffling.',
  interaction: kind === 'inference' ? 'Read the passage; select a theory, choose its supporting clue, and reject the unsupported theory.'
    : kind === 'author' ? 'Read the passage or try the supplied alternate wording if present; choose the language effect and its supporting words. The wording experiment does not change the key.'
      : 'Read the passage; select the comparison claim, support it, and make the second connection when present.',
  marking: 'Commit the whole chain once. Correct claim is claims[0], evidence is evidence[0], second evidence is secondEvidence[0] when present, and the inference rejection is claims[1].',
  winCondition: 'Reach the final mission result and choose Finish while lives remain. A wrong chain loses one life.',
  scoring: '120 points per fully correct chain.', starRule: 'threeStage',
});
const adventure = (mode: string, content: BankKey, run: string, interaction: string, marking: string): Mode => ({
  mode, banks: [content], run, interaction, marking,
  winCondition: 'Finish the whole run before running out of lives. Each wrong completed puzzle loses one life, then advances if play continues.',
  scoring: '120 points per fully correct puzzle; no partial gameplay score.', starRule: 'gradedRun',
});
const dictation = (paper: boolean): Mode => ({
  mode: paper ? 'Spelling / Paper 2' : 'Dictation', banks: paper ? ['contextualSpellings'] : ['contextualSpellings', 'statutoryYear34', 'statutoryYear56'],
  run: paper ? 'Shuffle spelling rule domains, take 20 distinct domains, choose one random contextual word from each.'
    : 'Shuffle rule domains, take five; select one contextual word per domain. Find another unused spelling per selected domain and append those five in shuffled order. The Rules menu instead shuffles all words in the selected rule; statutory year choices shuffle their bank and take 10.',
  interaction: 'Hear the target word, its sentence and the word again in en-GB at rate 0.82. The adult-reader view supplies the same text when speech is unavailable. Type the word only. Submit, review and select Next.',
  marking: 'Trim and compare case-insensitively to word; no fuzzy matching. Adventure repair compares again but never changes the original first-attempt mark.',
  winCondition: paper ? 'Answer all 20 dictated words, then collect the report. Misses do not cost lives. Optional Repair draws up to three new out-of-paper contextual words from the missed words’ rule domains; it leaves the original paper mark unchanged and awards no progression.'
    : 'Complete the dictation or topic run and collect. A wrong first attempt costs a life; optional repair does not restore it.',
  scoring: 'One raw mark per exact first attempt; 120 gameplay points per mark.', starRule: 'gradedRun',
});
const paper = (mode: string, content: BankKey[], run: string): Mode => ({
  mode, banks: content, run,
  interaction: 'Choose the answer, select supporting details, or tap an exact quote. The passage and optional answer review remain available.',
  marking: 'Mark selections and quotes automatically. Review cannot change the mark.',
  winCondition: 'Finish the selected paper and collect from the report; mistakes do not end the paper. Optional repair expedition does not change the original mark.',
  scoring: '120 gameplay points per raw mark; local stars use earned marks divided by total available marks.', starRule: 'gradedRun',
});

const modeMap: Record<string, Mode[]> = {
  grammar_gauntlet: [{
    mode: 'Manuscript repair', banks: ['grammarRepairs', 'grammarTransfers', 'gps'],
    eligibleQuestionIds: getGpsQuestionsForGame('grammar_gauntlet').map(item => item.id),
    run: 'Shuffle repair bank, take two repairs, and interleave each with its linked transfer. Append one random eligible GPS question per represented domain, shuffled. Shuffle the choices of every entry with the key remapped.',
    interaction: 'On repairs select the faulty word and choose its replacement. On transfer and challenge items choose a single answer.',
    marking: 'Repairs require the first sentence token matching wrongWord after strip of . , ! ? ; : and the keyed replacement. Other items require the correct remapped choice.',
    winCondition: 'Finish the generated run with lives remaining; misses lose one life and otherwise advance.',
    scoring: '160 points per correct page.', starRule: 'accuracyAndLives',
  }],
  tense_trials: [{
    mode: 'Timeline', banks: ['tenseTimeline'], run: 'Shuffle the timeline bank, take four and shuffle verb choices.',
    interaction: 'Choose Past, Present or Future, then choose the verb form; the time choice can be revised before final check.',
    marking: 'Both point and forms[0] must match. The first step is not scored separately.',
    winCondition: 'Check all four timeline rounds and finish while lives remain; each correct round removes one guardian shield.',
    scoring: '120 points per correct round.', starRule: 'fourStage',
  }, {
    mode: 'Connections', banks: ['tenseConnections'], run: 'Shuffle all batches and the source and target columns.',
    interaction: 'Link every sentence and tense before checking; links remain editable before Submit.',
    marking: 'Every source pair ID must map to the target with the same ID; the batch is all-or-nothing.',
    winCondition: 'Finish all batches before running out of lives. A failed batch loses one life.',
    scoring: '120 points per fully correct batch.', starRule: 'accuracyAndLives',
  }, curricularQuiz('tense_trials', 'Verb quiz')],
  punctuation_panic: [{
    mode: 'Phantom duel', banks: ['punctuationPanic'], run: 'Shuffle the full question bank. Keep each slot’s option order; it starts on option 0.',
    interaction: 'Cycle the punctuation and capitalisation slots before choosing Submit.',
    marking: 'Every slot value must equal its correct field, including an empty value where keyed.',
    winCondition: 'Finish the shuffled question run before lives run out. Phantom HP starts at total run difficulty; HP reaching zero is not a separate early clear.',
    scoring: 'Correct: add 160 + 20×difficulty + 20×min(pre-answer streak,4); reduce phantom HP by difficulty plus 1 if pre-answer streak ≥2; increment streak. Miss: 0 points, lose one life, reset streak; phantom HP is unchanged.',
    starRule: 'accuracyAndLives',
  }],
  sentence_surgery: [variety('Diagnosis and repair', 'sentenceSurgery',
    'Confirm one diagnosis, then fit the shuffled sentence parts into order.',
    'Confirming the diagnosis does not score. Submit requires diagnosis[0] and the text of pieces joined by one space. Compare after NFKC, curly-to-straight apostrophes, trim and collapse whitespace. Preserve punctuation and case.',
    `Shuffle the non-transfer cases and take ${SURGERY_RUN_LENGTH / 2}; append their linked transfer cases in shuffled order (${SURGERY_RUN_LENGTH} total). Shuffle clue and diagnosis presentation.`), curricularQuiz('sentence_surgery')],
  cohesion_connector: [variety('Story circuit', 'cohesionCircuit',
    'Seat word runes in all three gaps via drag or tap-rune-then-socket. Turn the crank clockwise for 360° or press Right arrow eight times.',
    'Every socket must use the token index at the same position in answer. The crank commits the whole set.'), curricularQuiz('cohesion_connector')],
  punctuation_mastery: [{
    mode: 'Workshop', banks: ['punctuationMastery'], run: 'Shuffle all questions and independently shuffle each slot option list before starting on its first option.',
    interaction: 'Fit punctuation chips into the sentence slots.',
    marking: 'All chips must match their correct values. Written mode compares the entire correctSentence after NFKC, straightening curly single/double quotes and collapsing whitespace. Case and punctuation still matter.',
    winCondition: 'Finish the workshop run while lives remain; wrong submissions advance and lose a life.',
    scoring: '180 points per correct sentence.', starRule: 'accuracyAndLives',
  }, curricularQuiz('punctuation_mastery', 'Topics')],
  inference_island: [chain('Investigation', 'inference', 'inference'), readingTrail('inference_island')],
  evidence_hunter: [{
    mode: 'Highlight', banks: ['evidenceLines'], run: 'Live level 1 uses the storm_house passage and all three exported rounds, shuffled. Display two evidence sentences per page.',
    interaction: 'Open the passage, tap evidence sentences on any page and submit the selected set.',
    marking: 'Compare sorted selected indices exactly with sorted answerIndices; no extra or missing evidence and no partial score.',
    winCondition: 'Finish the three questions with lives remaining.',
    scoring: '200 points per correct set.', starRule: 'accuracyAndLives',
  }, chain('Link Clues', 'inference', 'inference'), readingTrail('evidence_hunter')],
  word_meaning_woods: [variety('Rune matching', 'wordMeaning',
    'Uncover cards by rubbing or four Space/Enter presses; match each word with its meaning in the passage. Claim Runes after all three pairs.',
    'Pair identity comes from pairs array order (word and meaning share an index). Correct pairs remain locked; a mismatch costs a life and re-closes those cards, without advancing. Claim awards the mission only when all three pairs have matched.'), readingTrail('word_meaning_woods')],
  summit_summariser: [variety('Summary pack and climb', 'summit',
    'Read the passage; pack exactly two details, then swipe upward or press Up. The optional writing practice shows a model but is not automatically scored.',
    'The selected indices must equal the two essential indices, in any order. They are scored only on committing Climb.'), readingTrail('summit_summariser')],
  author_intent_arena: [chain('Language laboratory', 'authorIntent', 'author'), readingTrail('author_intent_arena')],
  text_detective: [{
    mode: 'Retrieval case', banks: ['textDetective'], run: 'Choose one case/passage uniformly at random. Play every question in that case in shuffled order; also shuffle choices and remap the key.',
    interaction: 'Read the case file and choose one answer. Copy Answer is available only when the keyed answer is at most 12 words and occurs verbatim under the quote normalizer. A different real quotation prompts a retry without marking or life loss.',
    marking: 'Choices require correctAnswerIndex. Copy requires normalized equality with the keyed answer. Normalize NFKC, lowercase, straighten quotes, collapse whitespace and strip leading/trailing double quotes and . , ! ? ; :. Passage occurrences require non-letter/non-number boundaries.',
    winCondition: 'Finish every question in the case while lives remain.',
    scoring: '140 points per correct retrieval.', starRule: 'accuracyAndLives',
  }],
  clause_crusher: [{
    mode: 'Bridge construction', banks: ['clauseFoundations', 'gps'], eligibleQuestionIds: getGpsQuestionsForGame('clause_crusher').map(item => item.id),
    run: 'Shuffle all clause foundations and their stone order (avoid the original order). Determine covered domains from the exported foundation domain field. Append one random eligible GPS keystone per uncovered domain, in shuffled domain order; shuffle keystone choices with remapping.',
    interaction: 'Collect the complete clause using its word stones, then classify whether it can stand alone. In a keystone round choose just one option.',
    marking: 'Exact unique set of token indexes; for a foundation the classification must also equal canStandAlone. A keystone uses its GPS answerIndex.',
    winCondition: 'Build every span. A wrong attempt loses a life and returns to the same span; only correct builds advance. Zero lives fails.',
    scoring: '160 points per secured span. Star accuracy is spans built divided by (spans built + wrong attempts).', starRule: 'successfulCrossing',
  }],
  word_class_wars: [adventure('Tower sorting', 'wordDefence',
    'Include all waves except the four contextual light/watch variants; then add exactly one complete contextual pair, selected 50/50. Shuffle waves and shuffle the token display, avoiding tokens already grouped in category order.',
    'Put every word into the tower for its grammatical class or role in this sentence and choose Fire towers.',
    'answer[tokenIndex] is the index in categories for that token. All tokens must match. Record individual token/domain revision progress separately; no partial wave points.')],
  spellbound_forge: [dictation(false), curricularQuiz('spellbound_forge', 'Word Lab')],
  noun_phrase_builder: [{
    mode: 'Phrase construction', banks: ['nounPhrases'], run: 'Shuffle all phrase rounds. Shuffle each modifier bank; if all correct words occupy the initial answer-length block, swap the first word with the first word outside that block.',
    interaction: 'Place modifiers in order; remove a placed word to edit before checking.',
    marking: 'The ordered list must exactly match correctSequence. correctPhrase is the completed display text, including the existing a/an correction.',
    winCondition: 'Finish all phrases with lives remaining; a failed phrase loses one life and advances.',
    scoring: '170 points per exact ordered phrase.', starRule: 'accuracyAndLives',
  }],
  voice_switch_vault: [adventure('Sentence lock', 'voiceSwitch',
    'Shuffle all supplied transformations. Shuffle phrase pieces while avoiding the keyed order.',
    'Reorder the phrases or type the whole transformation. Where actorCheck is present, Check action opens a second actor-identification step before final grading.',
    'Ordered indices must equal answer; written equivalent is the assembled correctSentence after NFKC, quote straightening, whitespace collapse and trim, preserving case/punctuation. When present, actorCheck[0] is required as well.'), curricularQuiz('voice_switch_vault', 'Skills')],
  formal_fixer: [adventure('Royal letters', 'royalLetters',
    'Shuffle all royal letters and independently shuffle the phrase options.',
    'Preview one replacement phrase in the letter and deliver it with Send letter.',
    'The selected phrase must be the keyed token at answer[0].')],
  trial_of_reading: [
    paper('Full paper', ['fullReadingPaper'], 'Use all questions. Shuffle passage groups, then shuffle questions within each group; shuffle MCQ options and remap keys.'),
    paper('Practice 1', ['readingPractice1'], 'Use the entire first extra paper with the same passage-group and choice shuffling.'),
    paper('Practice 2', ['readingPractice2'], 'Use the entire second extra paper with the same passage-group and choice shuffling.'),
  ],
  trial_of_gps: [paper('Grammar, punctuation and vocabulary / Paper 1', ['gps'],
    'Partition by domain: grammar is not G5 or G6, punctuation starts G5, vocabulary starts G6. For each group take two random written questions if available, then one random item per other represented domain with domains shuffled, then random unused items to reach respectively 30, 15 and 5. Shuffle the combined 50 and MCQ choices, remapping keys.'), dictation(true)],
  story_sequencer: [{
    mode: 'Timeline and cause', banks: ['storySequencer'], run: 'Shuffle and take three records. Shuffle each set of four event plates, avoiding the keyed order, and remap the original correctOrder. Shuffle cause options separately.',
    interaction: 'Arrange the four plates; then select the reason for the event before final submission.',
    marking: 'The exact event sequence and the cause must both match. The original causeOptions[0] is the correct cause before shuffling.',
    winCondition: 'Complete all three timeline-and-cause rounds before lives run out.',
    scoring: '200 points for a correct combined answer.', starRule: 'accuracyAndLives',
  }],
  fact_or_fiction_forge: [{
    mode: 'Weigh the evidence', banks: ['evidenceVerdicts'], run: 'Draw two different missions per verdict (supported, contradicted, not-stated), then shuffle the six.',
    interaction: 'Read the evidence and judge whether it supports, contradicts or does not mention the statement.',
    marking: 'Exact verdict match. Do not treat Not stated as Contradicted.',
    winCondition: 'Finish all six verdicts before lives run out.',
    scoring: '120 points per correct verdict.', starRule: 'gradedRun',
  }, {
    mode: 'Fact or opinion', banks: ['factOpinion'], run: 'Use only Fact/Opinion batches from the statement table; shuffle the batches and statements within each. Dormant True/False batches are not part of this live mode.',
    interaction: 'Classify every statement before submitting the batch.',
    marking: 'Every row must match its correctAnswerIndex for the batch to pass.',
    winCondition: 'Complete all batches with lives remaining; miss costs one life per failed batch, not per statement.',
    scoring: '120 points per fully correct batch.', starRule: 'accuracyAndLives',
  }],
  compare_contrast_canyon: [chain('Comparison bridge', 'compareContrast', 'compare'), readingTrail('compare_contrast_canyon')],
};

const games = ISLANDS.flatMap(island => island.levels.map(level => {
  const key = level.blueprintKey!;
  return {
    key, name: level.displayName, islandId: island.id, island: island.name, levelId: level.id, gameType: level.gameType,
    originalRoute: `/game/${island.id}/${level.id}`,
    assessmentLevel: Boolean(level.isBoss), orientationPreference: getGameOrientation(key).preferred,
    defaultMode: modeMap[key]?.[0]?.mode, modes: modeMap[key],
  };
}));

assert.equal(games.length, 23);
assert.deepEqual(games.map(item => item.key).sort(), Object.keys(modeMap).sort());
const gpsIds = new Set(banks.gps.items.map(item => item.id));
for (const game of games) for (const mode of game.modes) {
  assert.ok(mode.banks.every(key => banks[key].count > 0));
  if (mode.eligibleQuestionIds) assert.ok(mode.eligibleQuestionIds.length && mode.eligibleQuestionIds.every(id => gpsIds.has(id)));
}
assert.equal(readingMain.length, 40);
assert.equal(readingMain.reduce((sum, item) => sum + item.marks, 0), 50);
for (const item of [...banks.punctuationPanic.items, ...banks.punctuationMastery.items]) {
  assert.ok(item.parts.every(part => typeof part === 'string' || part.options.includes(part.correct)), item.id);
}

const output = {
  title: 'Lexcoria — gameplay and educational content handoff',
  schemaVersion: 1,
  scope: 'The 23 live English games on the four Lexcoria islands, including their reachable alternate modes, bank data and shared scoring. No graphics or other media, dormant minigames, backend or accounts. Uses the current Lexcoria source only.',
  howToUse: [
    'Start with games[].modes[0] for each adventure. Open the bank keys in modes[].banks to find the complete data referenced for that mode.',
    'All indices are zero-based. If shuffling options or events, store stable IDs, or remap both selected answers and correct keys to the new display index. The original item IDs are the durable identities.',
    'Fields called correctAnswer, correctSentence, correctPlacements and similar are answer-key data; never show them to learners before the original feedback permits it.',
    'Most banks use choices + answerIndex. Others use keyed token positions, nested parts with correct values, exact evidence indices, separate first/second-stage keys, or a written marking scheme. Read each mode’s marking description.',
    'Use a proper shuffled sample without replacement for distinct questions. This is an export of bank records and the selection rules, not a snapshot of one random playthrough.',
  ],
  curriculum: { gpsTopics: GPS_TOPICS, readingTopics: READING_TOPICS, readingGameDomains: READING_GAME_DOMAINS, wordClassDomains: WORD_DEFENCE_DOMAINS, spellingRules: SPELLING_RULES },
  islands: ISLANDS.map(island => ({ id: island.id, name: island.name, category: island.category, gameKeys: games.filter(game => game.islandId === island.id).map(game => game.key) })),
  sharedRules: {
    startingLives: 3,
    countdownEnabled: !LEVEL_TIMERS_DISABLED,
    countdownSecondsIfEnabled: 90,
    lives: 'In the live shell, an adjudicated miss ordinarily costs one life; boss assessment levels, practice levels and events tagged revision are exempt. Tentative edits do not cost lives. The shell de-duplicates an identical loss event within 300 ms. Zero lives fails ordinary adventures. A game may also track local lives when run without the shell.',
    layoutContract: 'Top HUD → bounded playfield → bottom HUD. Opening a passage or reviewing an answer does not change the scoring. Orientation preferences are metadata, not additional requirements for a valid answer.',
    replayAndRewards: 'Gameplay points in the game callbacks are the run score, even where the game UI labels points XP. They are distinct from saved progression XP. A completed run is not normally conditioned on a minimum number of stars; carry over the separate explicit completion conditions for each mode.',
    gameReportedStars: {
      accuracyAndLives: '3 for accuracy ≥ .90 with at least two lives; else 2 for accuracy ≥ .70; else 1 on completed runs. Individual legacy games pass the lives value available at resolution.',
      gradedRun: '3 at ≥ .80, 2 at ≥ .60, 1 at ≥ .40, else 0. Use raw-mark fraction for assessments and correct-round fraction for single-mark games.',
      variety: '3 at ≥ .80 with zero mistakes, else 2 at ≥ .60, 1 at ≥ .40, else 0.',
      fourStage: '3 if all four correct, 2 if at least three correct, 1 if at least two correct, else 0.',
      threeStage: '3 if all missions correct, 2 if at least two correct, 1 if at least one correct, else 0.',
      successfulCrossing: 'At the final secured span, 3 at build-attempt accuracy ≥ .80, 2 at ≥ .60, else 1.',
    },
    resultScreenProgression: {
      accuracy: 'Compute correct events / (correct + incorrect events). If there are no scored events, map the game-reported stars 3, 2, 1, 0 to accuracy 1, .85, .65, .50 respectively.',
      stars: 'Failed run: 0. Cleared: 3 for exactly 100% with no hints and at most one mistake, otherwise 2 for ≥80%, 1 for ≥60%, else 0.',
      xp: 'Cleared base XP: 60 for 3 stars, 40 for 2, 25 for 0 or 1. Failed base XP: 5. Add min(20, 2×floor(levelIndex / 5)), where levelIndex=(islandId−1)×10+(levelId−1). Add 15 for first clear and 10 for a perfect clear; round and clamp to 0–120.',
      coins: 'Cleared levels award 50 coins per result-screen star. Failure awards no coins. Practice results do not award persistent XP, coins or completion.',
    },
    assessmentMarking: {
      choice: 'award all available marks if selected index equals answerIndex, otherwise 0.',
      evidence: 'Cap selections at answerIndices.length. Award max(0,min(available marks, true positives minus false positives)).',
      quote: 'Compare the selected span with the exact target phrase, ignoring capitalisation, whitespace and surrounding punctuation.',
      repairExpedition: 'After a full run, an optional ungraded-to-progression practice set takes up to three new MCQs in non-perfect domains. Rank domains weakest first, exclude original question IDs and same normalized question text, choose one random candidate in each weak domain first, then random remaining candidates. Reading pool is fullReadingPaper + readingRevision. GPS pool is the entire gps bank. Extra practice does not change the original paper report.',
    },
    responseTiming: 'The simple feedback queues generally advance after 1200 ms; the shared adventure sorter/letter/vault advances after 2600 ms. Clause construction uses 1200 ms after success and 1800 ms before retry. Papers, staged reading and timeline games advance by an explicit Next/Finish action. These delays are not countdown limits.',
  },
  games,
  banks,
  sourceNotes: {
    catalogue: 'src/constants.ts and src/app/AppRouter.tsx',
    modeLogic: 'src/games/english (live route components and their reachable shared modes)',
    sharedLivesAndRewards: ['src/App.tsx', 'src/app/useGameplaySession.ts', 'src/app/testingFlags.ts', 'src/lib/progression/calculateStars.ts', 'src/lib/progression/calculateXp.ts', 'src/app/usePlayerProgression.ts'],
    assessmentLogic: ['src/systems/content/english/assessment.ts', 'src/games/english/EnglishAssessmentGame.tsx', 'src/systems/content/english/repairExpedition.ts'],
  },
};

const destination = resolve(process.argv[2] ?? 'qa-artifacts/lexcoria-handoff/Lexcoria-game-build-spec.json');
const json = JSON.stringify(output, null, 2);
assert.ok(!/data:image\/|\.(png|webp|jpe?g|svg|gif|webm|mp4)"/i.test(json));
await mkdir(dirname(destination), { recursive: true });
await writeFile(destination, `${json}\n`, 'utf8');
console.log(`Exported ${games.length} games, ${games.reduce((sum, game) => sum + game.modes.length, 0)} modes, and ${Object.keys(banks).length} question banks to ${destination}`);
