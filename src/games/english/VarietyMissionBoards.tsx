import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Gem, Backpack, Zap } from 'lucide-react';
import { shuffle, shuffleAvoidingOrder } from '../../utils/questionShuffle';
import { useMissionDrag } from '../../components/game-ui/useMissionDrag';
import { playGameSound } from '../../audio/gameAudio';
import { ScratchRune } from '../../components/game-ui/MissionGestures';
import type { SurgeryMission, CircuitMission, RuneMission, SummitMission } from '../../systems/content/english/varietyMissions';

export type MissionEvaluation = { ready: boolean; correct: boolean };
type BoardProps = { resolved: boolean; onEvaluate: React.Dispatch<React.SetStateAction<MissionEvaluation>> };
const skin = (selected: boolean, resolved: boolean, correct: boolean) => resolved ? correct ? 'sats-answer-btn--correct' : 'sats-answer-btn--incorrect' : selected ? 'sats-answer-btn--selected' : '';

export const SentenceWriteBoard: React.FC<BoardProps & { mission: SurgeryMission }> = ({ mission, resolved, onEvaluate }: BoardProps & { mission: SurgeryMission }) => {
  const clues = useMemo(() => shuffleAvoidingOrder(mission.pieces), [mission]);
  const [written, setWritten] = useState('');
  const normalize = (value: string) => value.normalize('NFKC').replace(/[‘’]/g, "'").trim().replace(/\s+/g, ' ');
  const correct = normalize(written) === normalize(mission.pieces.join(' '));
  useEffect(() => onEvaluate({ ready: written.trim().length > 0, correct }), [written, correct, onEvaluate]);
  return <div className="mission-write-board" data-workbench>
    <div className="mission-clue-pieces" aria-label="Scrambled sentence clues">{clues.map(piece => <span key={piece}>{piece}</span>)}</div>
    <label className="mission-writing-label">Write the repaired sentence<textarea aria-label="Repaired sentence" maxLength={240} rows={2} autoComplete="off" autoCorrect="off" spellCheck={false} disabled={resolved} value={written}
      onChange={event => setWritten(event.target.value)} className={`revision-written-input ${resolved ? correct ? 'sats-answer-btn--correct' : 'sats-answer-btn--incorrect' : ''}`} /></label>
    {resolved ? <p className="mission-live-sentence">{mission.pieces.join(' ')}</p> : <p className="mission-board-note">Use all four clues. Check capital letters and punctuation.</p>}
  </div>;
};

function useSockets(tokens: string[], resolved: boolean, onPlaced?: (slot: number) => void) {
  const root = useRef<HTMLDivElement>(null);
  const order = useMemo(() => shuffle(tokens.map((_, index) => index)), [tokens]);
  const [placed, setPlaced] = useState<Record<number, number>>({});
  const [picked, setPicked] = useState<number | null>(null);
  const drop = (token: number, target: number) => {
    if (resolved) return;
    setPlaced(previous => {
      const next = { ...previous };
      const old = Object.keys(next).map(Number).find(slot => next[slot] === token);
      if (old !== undefined) delete next[old];
      if (target >= 0) {
        if (old !== undefined && previous[target] !== undefined && previous[target] !== token) next[old] = previous[target];
        next[target] = token;
      }
      return next;
    });
    if (target >= 0) onPlaced?.(target);
    setPicked(null); playGameSound('place');
  };
  return { root, order, placed, picked, setPicked, drop, ...useMissionDrag(root, resolved, drop) };
}

export const StoryCircuitBoard: React.FC<BoardProps & { mission: CircuitMission }> = ({ mission, resolved, onEvaluate }: BoardProps & { mission: CircuitMission }) => {
  const [activeSocket, setActiveSocket] = useState(0);
  const board = useSockets(mission.tokens, resolved, slot => setActiveSocket((slot + 1) % mission.sockets.length));
  const runeState = (token: number) => {
    const misplaced = Object.entries(board.placed).some(([slot, placed]) => placed === token && mission.answer[Number(slot)] !== token);
    return skin(board.picked === token, resolved && (Object.values(board.placed).includes(token) || mission.answer.includes(token)), mission.answer.includes(token) && !misplaced);
  };
  useEffect(() => onEvaluate({ ready: mission.answer.every((_, slot) => board.placed[slot] !== undefined), correct: mission.answer.every((token, slot) => board.placed[slot] === token) }), [board.placed, mission, onEvaluate]);
  return <div ref={board.root} className="mission-circuit-board" data-workbench>
    <p className="mission-opening">{mission.opening}</p>
    <div className="mission-circuit-workspace"><button type="button" className="sats-answer-btn mission-circuit-next" aria-label="Next story gap" onClick={() => setActiveSocket(previous => (previous + 1) % mission.sockets.length)}>↻<small>Gap {activeSocket + 1}/3</small></button>
    <div className="mission-circuit-nodes" role="group" aria-label="Story circuit sockets">
      {mission.sockets.map((sentence, slot) => <div className="mission-circuit-node" key={sentence} data-active={slot === activeSocket} data-powered={resolved && board.placed[slot] === mission.answer[slot]}>
        <p>{sentence}</p><button type="button" data-placement-target={slot} aria-label={`Socket ${slot + 1}`} disabled={resolved}
          onClick={() => board.picked !== null ? board.drop(board.picked, slot) : board.setPicked(board.placed[slot] ?? null)}
          className={`sats-answer-btn mission-socket ${skin(board.placed[slot] !== undefined, resolved, true)}`}>
          <Zap aria-hidden="true" />{resolved ? mission.tokens[mission.answer[slot]] : mission.tokens[board.placed[slot]] ?? 'Connect'}</button>
      </div>)}
    </div></div>
    <div className="mission-rune-bank" data-placement-target={-1} role="group" aria-label="Linking runes">
      {board.order.map(token => <button key={token} type="button" data-rune-id={token} disabled={resolved} aria-pressed={board.picked === token}
        {...board.bind(token, mission.tokens[token], () => board.setPicked(token))}
        className={`sats-answer-btn ${runeState(token)}`} data-used={Object.values(board.placed).includes(token)}>{mission.tokens[token]}</button>)}
    </div>
    <p className="mission-board-note" role="status">Drag a rune into each socket. Tap a rune, then a socket also works.</p>{board.overlay}
  </div>;
};

export const SummitPackBoard: React.FC<BoardProps & { mission: SummitMission }> = ({ mission, resolved, onEvaluate }: BoardProps & { mission: SummitMission }) => {
  const board = useSockets(mission.facts, resolved);
  const selected = Object.values(board.placed);
  useEffect(() => onEvaluate({ ready: selected.length === 2, correct: selected.length === 2 && mission.essential.every(token => selected.includes(token)) }), [board.placed, mission, onEvaluate]);
  const pack = (token: number) => {
    const old = Object.keys(board.placed).map(Number).find(slot => board.placed[slot] === token);
    if (old !== undefined) board.drop(token, -1);
    else {
      const slot = [0, 1].find(target => board.placed[target] === undefined);
      if (slot !== undefined) board.drop(token, slot);
    }
  };
  return <div ref={board.root} className="mission-pack-board" data-workbench>
    <div className="mission-backpack" role="group" aria-label="Two essential story beats">
      {[0, 1].map(slot => <button key={slot} type="button" data-placement-target={slot} disabled={resolved} aria-label={`Remove packed fact ${slot + 1}`}
        onClick={() => board.placed[slot] !== undefined && board.drop(board.placed[slot], -1)}
        className={`sats-answer-btn mission-pack-slot ${skin(board.placed[slot] !== undefined, resolved, mission.essential.includes(board.placed[slot]))}`}>
        <Backpack aria-hidden="true" /><span>{board.placed[slot] !== undefined || resolved ? `Beat ${slot + 1} packed` : `Essential beat ${slot + 1}`}</span></button>)}
    </div>
    <div className="mission-fact-bank" data-placement-target={-1} role="group" aria-label="Story details">
      {board.order.map(token => <button key={token} type="button" data-fact-id={token} disabled={resolved} aria-pressed={selected.includes(token)}
        {...board.bind(token, mission.facts[token], () => pack(token))}
        className={`sats-answer-btn ${skin(selected.includes(token), resolved, mission.essential.includes(token))}`}>{mission.facts[token]}</button>)}
    </div>
    <p className="mission-board-note" role="status">{selected.length}/2 packed · Keep the main events; leave minor details behind.</p>{board.overlay}
  </div>;
};

export const RuneMatchBoard: React.FC<BoardProps & { mission: RuneMission; onMistake: () => void }> = ({ mission, resolved, onEvaluate, onMistake }: BoardProps & { mission: RuneMission; onMistake: () => void }) => {
  const deck = useMemo(() => shuffle(mission.pairs.flatMap((pair, index) => [{ id: index * 2, pair: index, text: pair.word, kind: 'Word' }, { id: index * 2 + 1, pair: index, text: pair.meaning, kind: 'Meaning' }])), [mission]);
  const [open, setOpen] = useState<number[]>([]);
  const [discovered, setDiscovered] = useState<number[]>([]);
  const revealedRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const [matched, setMatched] = useState<number[]>([]);
  const [miss, setMiss] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => { const latest = discovered.at(-1); if (latest !== undefined) revealedRefs.current[latest]?.focus({ preventScroll: true }); }, [discovered]);
  useEffect(() => onEvaluate({ ready: matched.length === mission.pairs.length, correct: matched.length === mission.pairs.length }), [matched, mission, onEvaluate]);
  const reveal = (identity: number) => {
    const card = deck.find(item => item.id === identity)!;
    if (resolved || open.includes(identity) || matched.includes(card.pair) || open.length === 2) return;
    const next = [...open, identity]; setOpen(next);
    if (next.length < 2) return;
    const first = deck.find(item => item.id === next[0])!;
    if (first.pair === card.pair) {
      setMatched(previous => [...previous, card.pair]); playGameSound('place');
      timer.current = window.setTimeout(() => setOpen([]), 350);
    } else {
      setMiss(true); onMistake();
      timer.current = window.setTimeout(() => { setOpen([]); setMiss(false); }, 1000);
    }
  };
  return <div className="mission-memory-board" data-workbench>
    <div className="mission-memory-grid" role="group" aria-label="Word and meaning rune cards">
      {deck.map(card => {
        const paired = matched.includes(card.pair);
        const visible = paired || open.includes(card.id) || resolved;
        return <div key={card.id} data-card-id={card.id} data-face-up={visible} className={`mission-memory-card ${paired ? 'sats-answer-btn--correct' : miss && open.includes(card.id) ? 'sats-answer-btn--incorrect' : visible ? 'sats-answer-btn--selected' : ''}`}>
          {discovered.includes(card.id) || resolved ? <button ref={element => { revealedRefs.current[card.id] = element; }} type="button" className="mission-revealed-rune" disabled={resolved || paired || open.length === 2} aria-label={`${card.kind}: ${card.text}`} aria-pressed={visible} onClick={() => reveal(card.id)}>
            <small>{card.kind}</small><strong>{card.text}</strong>{paired ? <Check aria-hidden="true" /> : <Gem aria-hidden="true" />}</button>
            : <ScratchRune text={card.text} label={`Uncover ${card.kind.toLowerCase()} rune ${card.id + 1}`} disabled={resolved || open.length === 2} onReveal={() => { setDiscovered(previous => [...previous, card.id]); reveal(card.id); }} />}
        </div>;
      })}
    </div>
    <p className="mission-board-note" role="status">{miss ? 'Those meanings do not match. Re-read the story and try again.' : `${matched.length}/3 pairs recovered · Match a word with its meaning in the story.`}</p>
  </div>;
};
