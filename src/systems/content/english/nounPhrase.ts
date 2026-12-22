import { shuffle } from '../../../utils/questionShuffle';

const postModifierPattern = /^(with|on|under|in|beside|near|through|above|below|behind|beyond|from|that|who)\b/i;

export function shuffleNounChoices(modifiers: readonly string[], answer: readonly string[]): string[] {
  const choices = shuffle([...modifiers]);
  if (answer.every(word => choices.slice(0, answer.length).includes(word)) && choices.length > answer.length) [choices[0], choices[answer.length]] = [choices[answer.length], choices[0]];
  return choices;
}

export function buildExpandedNounPhrase(base: string, modifiers: readonly string[]): string {
  const beforeNoun = modifiers.filter(modifier => !postModifierPattern.test(modifier));
  const afterNoun = modifiers.filter(modifier => postModifierPattern.test(modifier));
  const head = base.replace('___', beforeNoun.join(' ')).replace(/\s+/g, ' ').trim()
    .replace(/^(a|an) (\S+)/i, (_, article: string, word: string) => {
      const vowelSound = /^(honest|honou?r|hour|heir)/i.test(word)
        || (/^[aeiou]/i.test(word) && !/^(uni(?:vers|form|que|t\b)|use|user|usual|euro|one\b)/i.test(word));
      const corrected = vowelSound ? 'an' : 'a';
      return `${article[0] === article[0].toUpperCase() ? corrected[0].toUpperCase() + corrected.slice(1) : corrected} ${word}`;
    });
  return [head, ...afterNoun].join(' ');
}
