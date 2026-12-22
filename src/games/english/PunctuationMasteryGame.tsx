import Folio from '../../folio/Folio';
import { useEffect, useRef, useState } from 'react';
import imprint from '../../folio/stills/imprint.webp';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import { useMissionDrag } from '../../components/game-ui/useMissionDrag';
import { PrimaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
import { PUNCTUATION_MASTERY_QUESTIONS } from '../../systems/content/english/satsSpec';
import { shuffle } from '../../utils/questionShuffle';
import './campaign-setpieces.css';

export default function PunctuationMasteryGame({ sessionState, sessionEvents, onVictory, onGameOver }: RevisionGameProps) {
  const [run] = useState(() => shuffle(PUNCTUATION_MASTERY_QUESTIONS).map(round => ({
    ...round, parts: round.parts.map(part => typeof part === 'string' ? part : { ...part, options: shuffle(part.options) }),
  })));
  const [index, setIndex] = useState(0);
  const [active, setActive] = useState(0);
  const [placed, setPlaced] = useState<Record<number, string>>({});
  const [result, setResult] = useState<boolean | null>(null);
  const [printed, setPrinted] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const finished = useRef(false);
  const stamped = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const round = run[index];
  const slots = round.parts.filter(part => typeof part !== 'string');
  const faces = slots[active].options;
  const lives = sessionState?.lives ?? 3 - mistakes;

  useEffect(() => {
    if (lives > 0 || finished.current) return;
    finished.current = true;
    emitMiniGameSessionEvent(sessionEvents, 'game_failed', { reason: 'lives', score: printed * 180 });
    onGameOver(printed * 180);
  }, [lives, onGameOver, printed, sessionEvents]);

  const setFace = (face: number, target: number) => {
    if (stamped.current || !slots[target]?.options.includes(faces[face])) return;
    const next = { ...placed, [target]: faces[face] };
    setPlaced(next);
    const empty = slots.findIndex((_slot, position) => position >= target && next[position] === undefined);
    const remaining = slots.findIndex((_slot, position) => next[position] === undefined);
    setActive(empty >= 0 ? empty : remaining >= 0 ? remaining : target);
  };
  const { bind, overlay } = useMissionDrag(root, result !== null || lives <= 0, setFace);
  const stamp = () => {
    if (finished.current || lives <= 0) return;
    if (result !== null) {
      if (index + 1 === run.length) {
        finished.current = true;
        const stars = printed === run.length ? 3 : printed >= 4 ? 2 : printed >= 2 ? 1 : 0;
        emitMiniGameSessionEvent(sessionEvents, 'game_complete', { score: printed * 180, stars });
        onVictory(stars, printed * 180);
      } else {
        setIndex(index + 1); setActive(0); setPlaced({}); setResult(null); stamped.current = false;
      }
      return;
    }
    if (stamped.current || Object.keys(placed).length !== slots.length) return;
    stamped.current = true;
    const success = slots.every((slot, position) => placed[position] === slot.correct);
    const total = printed + Number(success);
    setPrinted(total); setMistakes(mistakes + Number(!success)); setResult(success);
    const payload = { score: total * 180, metadata: { questionId: round.id, questionIndex: index, correct: success } };
    emitMiniGameSessionEvent(sessionEvents, success ? 'correct_answer' : 'incorrect_answer', payload);
    if (success) emitMiniGameSessionEvent(sessionEvents, 'puzzle_complete', payload);
  };
  let slotIndex = 0;
  const count = Object.keys(placed).length;
  const ready = count === slots.length && result === null && lives > 0;
  const headline = result !== null ? printed + (printed === 1 ? ' plate printed' : ' plates printed')
    : ready ? 'Ready to stamp' : slots.length > 1 ? `Gap ${active + 1} of ${slots.length}` : 'Fill the gap';
  return <GameScreenLayout className="engraving-layout" showEncounter={false}
    top={<GameQuestionCard title="Engraving press" subtitle={headline}><p>{round.instruction}</p></GameQuestionCard>}
    main={<div className="engraving-press" ref={root} data-question-id={round.id} data-stamp={result === null ? 'waiting' : result ? 'printed' : 'rejected'}>
      <div className="engraving-apparatus">
        <Folio load={count / slots.length} progress={printed / run.length} choice={active} outcome={result}
          action={ready && {move:'die', label:'Pull the press handle', perform:stamp}} />
      </div>
      <div className="engraving-plate" data-workbench>
        {result === true ? <span className="engraving-imprint">{round.parts.map(part => typeof part === 'string' ? part : part.correct).join('')}</span> : round.parts.map((part, partIndex) => {
          if (typeof part === 'string') return <span key={partIndex}>{part}</span>;
          const position = slotIndex++;
          return <button key={part.id} type="button" data-button-skin="none" data-placement-target={position} aria-label={`Slot ${position + 1}${placed[position] !== undefined ? `: ${placed[position] || 'no mark'}` : ''}`}
            data-filled={placed[position] !== undefined}
            disabled={result !== null} aria-pressed={position === active} onClick={() => setActive(position)}>{placed[position] === undefined ? '□' : placed[position] || '∅'}</button>;
        })}
        <img className="engraving-seal" src={imprint} alt="" draggable={false} />
      </div>
      {result === null ? <div className="engraving-faces" role="group" aria-label="Engraving dies">{faces.map((face, tile) => <button key={face} type="button" data-button-skin="none" data-glyph={face.length === 1}
         aria-pressed={placed[active] === face} {...bind(tile, face || 'No mark', () => setFace(tile, active))}>{face || 'No mark'}</button>)}</div>
        : <p className="engraving-feedback" role="status">{result ? 'Plate printed.' : round.parts.map(part => typeof part === 'string' ? part : part.correct).join('')}</p>}
      {overlay}
    </div>}
    bottom={<div className="revision-footer"><PrimaryActionButton onClick={stamp} disabled={lives <= 0 || (result === null && Object.keys(placed).length !== slots.length)}>{result === null ? 'Stamp plate' : index + 1 === run.length ? 'Finish' : 'Next plate'}</PrimaryActionButton></div>} />;
}
