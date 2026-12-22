export const shuffle = <T,>(items: T[]) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

export const shuffleAvoidingOrder = <T,>(items: T[], forbiddenOrder: T[] = items): T[] => {
  const matches = (order: T[]) => order.length === forbiddenOrder.length && order.every((item, index) => Object.is(item, forbiddenOrder[index]));
  let order = shuffle(items);
  for (let attempt = 0; attempt < 16 && matches(order); attempt += 1) order = shuffle(items);
  if (matches(order)) {
    const different = order.findIndex(item => !Object.is(item, order[0]));
    if (different > 0) [order[0], order[different]] = [order[different], order[0]];
  }
  return order;
};

export const shuffleMatchingColumns = <T,>(pairs: T[]) => {
  const sources = shuffle(pairs);
  return { sources, targets: shuffleAvoidingOrder(pairs, sources) };
};

export const reshuffleAvoidingRepeat = <T,>(
  items: T[],
  lastItem: T | null | undefined,
  getKey: (item: T) => string | number = (item) =>
    (item as { id?: string | number }).id ?? String(item),
) => {
  if (items.length <= 1) return [...items];
  const order = shuffle(items);
  if (!lastItem) return order;
  const lastKey = getKey(lastItem);
  if (getKey(order[0]) !== lastKey) return order;
  const swapIndex = order.findIndex((item) => getKey(item) !== lastKey);
  if (swapIndex <= 0) return order;
  [order[0], order[swapIndex]] = [order[swapIndex], order[0]];
  return order;
};

export const shuffleOptionsWithAnswerIndex = (
  options: string[],
  answerIndex: number,
) => {
  if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= options.length) {
    throw new RangeError('Correct answer index must refer to an existing option');
  }
  const order = shuffle(options.map((_, index) => index));
  return { options: order.map(index => options[index]), answerIndex: order.indexOf(answerIndex) };
};

export const shuffleOptionsWithCorrect = <T,>(options: T[], correct: T) => {
  const shuffled = shuffle(options);
  if (!shuffled.includes(correct)) {
    shuffled[0] = correct;
  }
  return { options: shuffled, correct };
};
