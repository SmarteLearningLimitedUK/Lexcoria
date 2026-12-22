import assert from 'node:assert/strict';
import { shuffleAvoidingOrder, shuffleMatchingColumns, shuffleOptionsWithAnswerIndex } from '../src/utils/questionShuffle';
import { createAdventureRun } from '../src/systems/content/english/adventureRun';
import { createClauseConstructionRun } from '../src/systems/content/english/clauseConstruction';
import { VOICE_ADVENTURES, CLAUSE_ADVENTURES } from '../src/systems/content/english/adventurePuzzles';
import { WORD_DEFENCE_WAVES } from '../src/systems/content/english/wordDefence';
import { ROYAL_LETTERS } from '../src/systems/content/english/royalLetters';
import { TENSE_MATCHING_ROUNDS } from '../src/systems/content/english/paperPuzzles';
import { STORY_SEQUENCER_QUESTIONS, NOUN_PHRASE_BUILDER_QUESTIONS } from '../src/systems/content/english/satsSpec';
import { shuffleNounChoices } from '../src/systems/content/english/nounPhrase';
import { GPS_REVISION_QUESTIONS } from '../src/systems/content/english/gpsBank';

const originalRandom = Math.random;
let seed = 514029;
Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
try {
  const banks = [...VOICE_ADVENTURES, ...WORD_DEFENCE_WAVES, ...ROYAL_LETTERS, ...CLAUSE_ADVENTURES];
  const snapshot = JSON.stringify(banks);
  const variants = new Map<string, Set<string>>();
  const positions = [0, 0, 0, 0];
  for (let attempt = 0; attempt < 1000; attempt++) {
    for (const puzzle of createAdventureRun(banks)) {
      assert.deepEqual([...puzzle.tokenOrder].sort((left, right) => left - right), puzzle.tokens.map((_, index) => index));
      const layouts = variants.get(puzzle.id) ?? new Set<string>();
      layouts.add(puzzle.tokenOrder.join(',')); variants.set(puzzle.id, layouts);
      if (puzzle.kind === 'order') assert.notDeepEqual(puzzle.tokenOrder, puzzle.answer);
      if (puzzle.kind === 'sort') assert.notDeepEqual(puzzle.tokenOrder.map(token => puzzle.answer[token]), puzzle.categories!.map((_, index) => index));
      if (puzzle.kind === 'span') assert.equal(puzzle.tokenOrder.map(token => puzzle.tokens[token]).join(' '), puzzle.sentence);
    }
    for (const round of createClauseConstructionRun()) {
      const expected = CLAUSE_ADVENTURES.find(puzzle => puzzle.id === round.id);
      if (expected) {
        assert.notDeepEqual(round.tokenOrder, round.tokens.map((_, index) => index));
        assert.deepEqual(round.answer.map(token => round.tokens[token]), expected.answer.map(token => expected.tokens[token]));
      }
    }
    for (const round of TENSE_MATCHING_ROUNDS) {
      const layout = shuffleMatchingColumns(round.pairs);
      assert.notDeepEqual(layout.sources.map(pair => pair.id), layout.targets.map(pair => pair.id));
      assert.deepEqual([...layout.sources].sort((left, right) => left.id.localeCompare(right.id)), [...layout.targets].sort((left, right) => left.id.localeCompare(right.id)));
    }
    for (const question of STORY_SEQUENCER_QUESTIONS) {
      const order = shuffleAvoidingOrder(question.events.map((_, index) => index), question.correctOrder);
      assert.notDeepEqual(order, question.correctOrder);
      assert.deepEqual(question.correctOrder.map(index => order[order.indexOf(index)]), question.correctOrder);
    }
    for (const question of NOUN_PHRASE_BUILDER_QUESTIONS) assert.ok(shuffleNounChoices(question.modifiers, question.correctSequence).slice(0, 3).some(word => !question.correctSequence.includes(word)));
    for (const question of GPS_REVISION_QUESTIONS) {
      const mixed = shuffleOptionsWithAnswerIndex(question.choices, question.answerIndex);
      assert.equal(mixed.options[mixed.answerIndex], question.choices[question.answerIndex]);
    }
    for (let correct = 0; correct < 4; correct++) positions[shuffleOptionsWithAnswerIndex(['A', 'B', 'C', 'D'], correct).answerIndex]++;
  }
  for (const puzzle of banks.filter(puzzle => puzzle.kind !== 'span')) assert.ok(variants.get(puzzle.id)!.size > 1, `Repeated fixed layout: ${puzzle.id}`);
  assert.ok(positions.every(count => count > 800 && count < 1200), `MCQ positional bias: ${positions}`);
  assert.equal(JSON.stringify(banks), snapshot, 'Source content mutated');
  assert.throws(() => shuffleOptionsWithAnswerIndex(['A'], -1), RangeError);
  assert.throws(() => shuffleOptionsWithAnswerIndex(['A'], 1), RangeError);
  Math.random = () => .999999;
  assert.notDeepEqual(shuffleAvoidingOrder([0, 1, 2]), [0, 1, 2]);
  assert.deepEqual(shuffleAvoidingOrder([]), []);
  assert.deepEqual(shuffleAvoidingOrder(['same', 'same']), ['same', 'same']);
  console.log(`PASS 1,000 seeded sessions: unsolved sorting/order/matching layouts, clause answer identities, story/noun ordering, unchanged source data and all GPS answer mappings. MCQ positions: ${positions.join(', ')}.`);
} finally { Math.random = originalRandom; }
