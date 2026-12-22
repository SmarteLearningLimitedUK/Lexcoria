import assert from 'node:assert/strict';
import { splitPassageSentences } from '../src/utils/splitPassageSentences';

const passage = 'Tom heard a noise. He picked up the key! Did he open the door?';
const sentences = splitPassageSentences(passage);
assert.deepEqual(sentences, ['Tom heard a noise.', 'He picked up the key!', 'Did he open the door?']);
assert.deepEqual(splitPassageSentences('   '), []);
assert.equal(splitPassageSentences('“Hello!” she called. Then she left.').join(' '), '“Hello!” she called. Then she left.');

const original = Intl.Segmenter;
try {
  Object.defineProperty(Intl, 'Segmenter', { value: undefined, configurable: true });
  assert.deepEqual(splitPassageSentences(passage), [passage]);
} finally {
  Object.defineProperty(Intl, 'Segmenter', { value: original, configurable: true });
}
console.log('PASS passage sentence markers preserve text and support browsers without Intl.Segmenter');
