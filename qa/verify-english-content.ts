import assert from 'node:assert/strict';
import { TENSE_MATCHING_ROUNDS, STATEMENT_TABLE_ROUNDS } from '../src/systems/content/english/paperPuzzles';
import {
  AUTHOR_INTENT_QUESTIONS, CLAUSE_CRUSHER_QUESTIONS, COHESION_CONNECTOR_QUESTIONS,
  COMPARE_CONTRAST_CANYON_QUESTIONS, EVIDENCE_HUNTER_QUESTIONS, FACT_OR_FICTION_FORGE_QUESTIONS,
  FORMAL_FIXER_QUESTIONS, GRAMMAR_GAUNTLET_QUESTIONS, INFERENCE_ISLAND_QUESTIONS,
  NOUN_PHRASE_BUILDER_QUESTIONS, PUNCTUATION_MASTERY_QUESTIONS, PUNCTUATION_PANIC_QUESTIONS,
  SENTENCE_SURGERY_QUESTIONS, SPELLBOUND_FORGE_QUESTIONS, STORY_SEQUENCER_QUESTIONS,
  SUMMIT_SUMMARISER_QUESTIONS, TENSE_TRIALS_QUESTIONS, TEXT_DETECTIVE_LEVELS,
  VOICE_SWITCH_VAULT_QUESTIONS, WORD_CLASS_WARS_QUESTIONS, WORD_MEANING_WOODS_QUESTIONS,
} from '../src/systems/content/english/satsSpec';
import { READING_PAPER_PASSAGES, READING_PAPER_QUESTIONS } from '../src/systems/content/english/readingPaper';
import { buildExpandedNounPhrase } from '../src/systems/content/english/nounPhrase';
import { getPunctuationPanicQuestions, PUNCTUATION_PANIC_LEVELS, resolvePunctuationPanicLevel } from '../src/systems/content/english/punctuationPanic';

const seenIds = new Set<string>();
function uniqueId(id: string) {
  assert.ok(id && !seenIds.has(id), `Duplicate or missing question ID: ${id}`);
  seenIds.add(id);
}
function oneAnswer(id: string, options: readonly string[], answerIndex: number) {
  uniqueId(id);
  assert.equal(options.length, 4, `${id}: expected four options`);
  assert.ok(Number.isInteger(answerIndex) && answerIndex >= 0 && answerIndex < options.length, `${id}: invalid answer index`);
  assert.equal(new Set(options.map(option => option.trim().toLowerCase())).size, 4, `${id}: duplicate choices`);
  assert.ok(options.every(option => option.trim()), `${id}: empty choice`);
}

for (const bank of [INFERENCE_ISLAND_QUESTIONS, WORD_MEANING_WOODS_QUESTIONS, SUMMIT_SUMMARISER_QUESTIONS,
  AUTHOR_INTENT_QUESTIONS, TENSE_TRIALS_QUESTIONS, SENTENCE_SURGERY_QUESTIONS,
  CLAUSE_CRUSHER_QUESTIONS, WORD_CLASS_WARS_QUESTIONS, SPELLBOUND_FORGE_QUESTIONS]) {
  assert.ok(bank.length >= 2);
  for (const question of bank) oneAnswer(question.id, question.choices, question.answerIndex);
}
for (const bank of [COMPARE_CONTRAST_CANYON_QUESTIONS, VOICE_SWITCH_VAULT_QUESTIONS, COHESION_CONNECTOR_QUESTIONS]) {
  assert.ok(bank.length >= 2);
  for (const question of bank) oneAnswer(question.id, question.options, question.correctAnswerIndex);
}
for (const bank of [GRAMMAR_GAUNTLET_QUESTIONS, FORMAL_FIXER_QUESTIONS]) {
  for (const question of bank) {
    oneAnswer(question.id, question.replacements, 'correctReplacementIndex' in question ? question.correctReplacementIndex : question.correctAnswerIndex);
    const wrongWord = 'wrongWord' in question ? question.wrongWord : question.informalPhrase;
    assert.ok(question.sentence.includes(wrongWord), `${question.id}: replacement target missing from sentence`);
  }
}
for (const bank of [PUNCTUATION_PANIC_QUESTIONS, PUNCTUATION_MASTERY_QUESTIONS]) {
  for (const question of bank) {
    uniqueId(question.id);
    const slots = question.parts.filter(part => typeof part !== 'string');
    assert.ok(slots.length >= 1, `${question.id}: no punctuation slots`);
    for (const slot of slots) assert.equal(slot.options.filter(option => option === slot.correct).length, 1, `${question.id}: slot ${slot.id} needs one correct option`);
  }
}
assert.deepEqual(PUNCTUATION_PANIC_LEVELS, [1, 2, 3, 4, 5]);
for (const level of PUNCTUATION_PANIC_LEVELS) {
  const questions = getPunctuationPanicQuestions(level);
  assert.equal(questions.length, 5, `Punctuation Panic level ${level} should contain five rounds`);
  assert.ok(questions.every(question => question.instruction?.trim()), `Punctuation Panic level ${level} needs a goal for every round`);
}
assert.equal(resolvePunctuationPanicLevel(0), 1);
assert.equal(resolvePunctuationPanicLevel(6), 1);
for (const question of EVIDENCE_HUNTER_QUESTIONS) {
  uniqueId(question.id);
  assert.ok(question.answerIndices.length > 0);
  assert.equal(new Set(question.answerIndices).size, question.answerIndices.length);
  assert.ok(question.answerIndices.every(index => index >= 0 && index < question.sentences.length));
}
for (const question of STORY_SEQUENCER_QUESTIONS) {
  uniqueId(question.id);
  assert.ok(question.passageText.trim());
  assert.equal(new Set(question.correctOrder).size, 4);
  assert.ok(question.causeQuestion.trim());
  assert.equal(new Set(question.causeOptions).size, 2);
}
for (const question of FACT_OR_FICTION_FORGE_QUESTIONS) {
  uniqueId(question.id);
  assert.ok(question.answerIndex === 0 || question.answerIndex === 1);
  if (question.mode === 'true_false') assert.ok(question.context?.trim(), `${question.id}: true/false needs readable evidence`);
}
for (const question of NOUN_PHRASE_BUILDER_QUESTIONS) {
  uniqueId(question.id);
  assert.ok(question.goal.trim());
  assert.equal(new Set(question.modifiers).size, 4);
  assert.ok(question.correctSequence.every(modifier => question.modifiers.includes(modifier)));
  assert.ok(!buildExpandedNounPhrase(question.base, question.correctSequence).includes('___'));
}
assert.equal(buildExpandedNounPhrase('The ___ dog', ['small', 'brown', 'with muddy paws']), 'The small brown dog with muddy paws');
assert.ok(TEXT_DETECTIVE_LEVELS.length >= 3);
for (const level of TEXT_DETECTIVE_LEVELS) {
  assert.ok(level.passageText.trim() && level.questions.length >= 5, level.passageTitle + ' needs a complete case');
  for (const question of level.questions) {
    oneAnswer(question.id, question.options, question.correctAnswerIndex);
    if (/^td-(beacon|fair|reed)-/.test(question.id)) {
      assert.ok(level.passageText.includes(question.options[question.correctAnswerIndex]),question.id+' needs a selectable quote');
    }
  }
}
assert.equal(READING_PAPER_PASSAGES.length, 3);
assert.equal(READING_PAPER_QUESTIONS.length, 40);
assert.equal(READING_PAPER_QUESTIONS.reduce((total, question) => total + question.marks, 0), 50);
for (const question of READING_PAPER_QUESTIONS) {
  uniqueId(question.id);
  assert.ok(READING_PAPER_PASSAGES[question.passageIndex]?.text);
  if (question.type === 'mcq') {
    assert.equal(question.choices.length, 4);
    assert.ok(question.answerIndex >= 0 && question.answerIndex < 4);
  } else if (question.type === 'evidence') {
    assert.ok(question.answerIndices.length > 0 && question.answerIndices.every(index => index >= 0 && index < question.sentences.length));
  } else assert.ok(question.answers.length > 0 || question.marking?.points?.length);
}
for (const round of TENSE_MATCHING_ROUNDS) {
  uniqueId(round.id);
  assert.equal(round.pairs.length, 3);
  assert.equal(new Set(round.pairs.map(pair => pair.id)).size, 3);
  assert.equal(new Set(round.pairs.map(pair => pair.sentence)).size, 3);
  assert.equal(new Set(round.pairs.map(pair => pair.description)).size, 3);
  assert.ok(round.pairs.every(pair => pair.sentence.trim() && pair.description.trim()));
}
for (const round of STATEMENT_TABLE_ROUNDS) {
  uniqueId(round.id);
  assert.equal(round.options.length, 2);
  assert.equal(round.statements.length, 3);
  assert.equal(new Set(round.statements.map(statement => statement.id)).size, 3);
  assert.ok(round.statements.every(statement => statement.correctAnswerIndex === 0 || statement.correctAnswerIndex === 1));
  if (round.options[0] === 'True') assert.ok(round.context?.trim());
}
console.log(`PASS ${seenIds.size} English questions, three reading passages and valid answer data`);
