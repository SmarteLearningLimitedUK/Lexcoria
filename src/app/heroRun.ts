// Adventure-only state belongs to a single attempt. It is never saved as
// curriculum credit, and only a judged answer can advance it.
export const maxHearts = 3;
export const runLength = 3;
export type HeroRun = {
  lives: number;
  streak: number;
  beat: number;
  move: 'ready' | 'hit' | 'charged' | 'rally' | 'miss';
};
export const startRun = (): HeroRun => ({ lives:maxHearts, streak:0, beat:0, move:'ready' });

export function playMove(previous:HeroRun, hit:boolean):HeroRun {
  if(previous.lives <= 0) return previous;
  const beat = previous.beat + 1;
  if(!hit) return {beat, lives:previous.lives - 1, streak:0, move:'miss'};
  const streak = previous.streak + 1;
  const charged = streak % runLength === 0;
  const heal = charged && previous.lives < maxHearts;
  return {beat, lives:previous.lives + Number(heal), streak, move:heal ? 'rally' : charged ? 'charged' : 'hit'};
}

export function moveCaption(run:HeroRun) {
  if(!run.beat) return null;
  const {move, lives, streak} = run;
  const tone = move === 'miss' ? 'incorrect' as const : 'correct' as const;
  const label = move === 'miss' ? (lives === 1 ? 'Last heart!' : lives ? '3 hits to heal' : 'Out of hearts')
    : move === 'rally' ? 'Heart restored!'
    : move === 'charged' ? streak+' in a row!'
    : lives < maxHearts ? (streak % runLength === 1 ? '2 more to heal' : '1 more to heal')
    : streak > 1 ? streak+' in a row!' : 'Correct!';
  return {tone,label};
}
