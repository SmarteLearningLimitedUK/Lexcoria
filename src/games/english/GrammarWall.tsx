import Folio from '../../folio/Folio';
import type { CSSProperties } from 'react';
import type { GrammarAdventureRound } from '../../systems/content/english/grammarAdventure';
import repairHammer from '../../assets/english/grammar-wall/repair-hammer.png';

type Props = {
  question: GrammarAdventureRound;
  selectedWord: number | null;
  replacement: number | null;
  outcome: boolean | null;
  strike: number;
  onRepair?:()=>void;
  onSmash: (index: number) => void;
};

// Alternating three whole bricks / two whole bricks and two half bricks
// makes a running bond while preserving the sentence's reading order.
function sentenceCourses(wordCount: number) {
  const courses: Array<Array<number | null>> = [];
  let next = 0;
  while (next < wordCount || courses.length < 2) {
    const capacity = courses.length % 2 === 0 ? 3 : 2;
    courses.push(Array.from({ length: capacity }, () => next < wordCount ? next++ : null));
  }
  return courses;
}

function BlankCourse({ staggered = false, className = '' }: { staggered?: boolean; className?: string }) {
  return <div className={`grammar-wall-course ${className}`} data-staggered={staggered} aria-hidden="true">
    {staggered ? <span className="grammar-wall-brick grammar-wall-half" /> : null}
    {Array.from({ length: staggered ? 2 : 3 }, (_, index) => <span key={index} className="grammar-wall-brick" />)}
    {staggered ? <span className="grammar-wall-brick grammar-wall-half" /> : null}
  </div>;
}

export default function GrammarWall({ question, selectedWord, replacement, outcome, strike, onSmash, onRepair }: Props) {
  const resolved = outcome !== null;
  const isRepair = question.kind === 'repair';
  const words = question.sentence.split(/\s+/);
  const wrongWordIndex = words.findIndex(word => word.replace(/[.,!?;:]/g, '') === question.wrongWord);
  const courses = sentenceCourses(words.length);
  const isSentence = question.kind !== 'challenge';

  return <div className="grammar-wall-scene" data-workbench data-outcome={resolved ? outcome ? 'success' : 'miss' : 'playing'}>
    <Folio action={onRepair && {label:'Strike the fitted brick', move:'strike',perform:onRepair}} className="folio-rampart" load={replacement !== null ? 1 : selectedWord !== null ? .45 : 0}
      sequence={strike} choice={selectedWord ?? -1} outcome={outcome} />
    <div className="grammar-wall-masonry" style={{ '--wall-course-count': isSentence ? courses.length + 2 : 3 } as CSSProperties}
      role="group" aria-label={isRepair ? 'Sentence repair wall' : 'Grammar wall'}>
      <BlankCourse staggered className="grammar-wall-top-course" />
      {isSentence ? courses.map((course, row) => <div key={row} className="grammar-wall-course grammar-wall-word-course" data-staggered={row % 2 === 1}>
        {row % 2 === 1 ? <span className="grammar-wall-brick grammar-wall-half" aria-hidden="true" /> : null}
        {course.map((index, column) => {
          if (index === null) return <span key={`blank-${column}`} className="grammar-wall-brick" aria-hidden="true" />;
          const word = words[index];
          const selected = isRepair ? selectedWord === index : word.includes('___');
          const corrected = resolved && isRepair && index === wrongWordIndex;
          const empty = selected && replacement === null && !corrected;
          const punctuation = word.match(/[.,!?;:]+$/)?.[0] ?? '';
          const label = corrected ? question.choices[question.answerIndex] + punctuation
            : selected && replacement !== null ? question.choices[replacement] + punctuation : empty ? '' : word;
          const state = resolved ? corrected ? 'correct' : selected ? outcome ? 'correct' : 'incorrect' : '' : selected ? 'selected' : '';
          const className = `grammar-wall-brick ${isRepair ? 'lexcoria-word-stone' : ''} ${state ? `sats-answer-btn--${state}` : ''}`;
          const content = <><span className="grammar-wall-word" key={label}>{label}</span>
            {isRepair && selected && replacement === null && strike > 0 ? <img key={strike} className="grammar-wall-hammer" src={repairHammer} alt="" draggable={false} aria-hidden="true" /> : null}</>;
          return isRepair ? <button key={index} type="button" className={className} data-button-skin="none" data-ui-sound="handled"
            data-repair-slot={selected ? '' : undefined} data-empty={empty} data-word-index={index}
            aria-label={`Select word ${word}`} aria-description={empty ? 'Open gap. Fit a replacement brick.' : undefined} aria-pressed={selected} disabled={resolved} onClick={() => onSmash(index)}>{content}</button>
            : <span key={index} className={className} data-empty={empty} data-repair-slot={selected ? '' : undefined}
              role={empty ? 'img' : undefined} aria-label={empty ? 'Missing word brick' : undefined}>{content}</span>;
        })}
        {row % 2 === 1 ? <span className="grammar-wall-brick grammar-wall-half" aria-hidden="true" /> : null}
      </div>) : <div className="grammar-wall-inscription" data-repair-slot="">
        <p>{question.sentence}</p>
        {replacement !== null ? <span className="grammar-wall-chosen-answer">{question.choices[replacement]}</span> : null}
      </div>}
      <BlankCourse staggered={isSentence && courses.length % 2 === 1} className="grammar-wall-base-course" />
    </div>
  </div>;
}
