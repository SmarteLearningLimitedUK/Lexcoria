import { shuffle, shuffleAvoidingOrder } from '../../../utils/questionShuffle';
import type { AdventurePuzzle } from './adventurePuzzles';

export function createAdventureRun(puzzles: AdventurePuzzle[]) {
  return shuffle(puzzles).map(puzzle => {
    const indices = puzzle.tokens.map((_, index) => index);
    const tokenOrder = puzzle.kind === 'span' ? indices
      : puzzle.kind === 'order' ? shuffleAvoidingOrder(indices, puzzle.answer)
        : puzzle.kind === 'sort' ? shuffleAvoidingOrder(indices, [...indices].sort((left, right) => puzzle.answer[left] - puzzle.answer[right]))
          : shuffle(indices);
    return { ...puzzle, tokenOrder };
  });
}
