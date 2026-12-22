import { markTouchDrop } from './useMissionDrag';
import ChoiceArtwork from '../../../variants/matharia-shell/src/ChoiceArtwork';
import React, { useRef, useState } from 'react';
import { useCancelGesture } from './useCancelGesture';
import { Gem, GripVertical } from 'lucide-react';
import tower from '../../folio/stills/tower.webp';
import battery from '../../folio/stills/battery.webp';
import surge from '../../folio/stills/surge.webp';
import { playGameSound } from '../../audio/gameAudio';

type Props = {
  tokens: string[];
  tokenOrder: number[];
  categories: string[];
  placements: Record<number, number>;
  correctCategories: number[];
  resolved: boolean;
  onChange: (placements: Record<number, number>) => void;
  towers?: boolean;
};
type Drag = { token: number; x: number; y: number; target: number | null };

const WordClassDragBoard: React.FC<Props> = ({ tokens, tokenOrder, categories, placements, correctCategories, resolved, onChange, towers = false }) => {
  const boardRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ pointerId: number; token: number; x: number; y: number; moved: boolean } | null>(null);
  const ignorePointerClick = useRef(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [tapToken, setTapToken] = useState<number | null>(null);
  const [keyboardDrag, setKeyboardDrag] = useState<{ token: number; target: number } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  useCancelGesture(resolved, () => {
    if (gesture.current) ignorePointerClick.current = true;
    gesture.current = null; setDrag(null); setKeyboardDrag(null); setTapToken(null);
  });
  const hoveredTarget = resolved ? undefined : drag?.target ?? keyboardDrag?.target;
  const activeToken = resolved ? undefined : drag?.token ?? keyboardDrag?.token;

  const targetAt = (clientX: number, clientY: number) => {
    const target = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>('[data-sort-target]');
    return target && boardRef.current?.contains(target) ? Number(target.dataset.sortTarget) : null;
  };
  const drop = (token: number, target: number) => {
    if (resolved) return;
    setTapToken(null);
    playGameSound('place');
    const next = { ...placements };
    if (target === -1) delete next[token];
    else {
      const displaced = Object.keys(next).map(Number).find(other => other !== token && next[other] === target);
      if (displaced !== undefined) {
        if (next[token] === undefined) delete next[displaced];
        else next[displaced] = next[token];
      }
      next[token] = target;
    }
    onChange(next);
    setAnnouncement(`${tokens[token]} moved to ${target === -1 ? 'the word bank' : categories[target]}.`);
  };
  const tapTarget = (target: number, label: string) => !resolved && tapToken !== null ? (
    <button className="word-class-tap-target" type="button" data-button-skin="none" data-placement-tap-target={target}
      aria-label={label} onClick={() => drop(tapToken, target)} />
  ) : null;
  const tile = (token: number) => {
    const placed = placements[token] !== undefined;
    const state = resolved ? placements[token] === correctCategories[token] ? 'correct' : 'incorrect' : placed ? 'selected' : '';
    return <button key={token} type="button" data-button-skin="none" data-token-id={token} data-ui-sound="handled"
      className={`sats-answer-btn adventure-token word-class-drag-tile ${state ? `sats-answer-btn--${state}` : ''}`}
      data-dragging={activeToken === token} disabled={resolved}
      aria-label={tokens[token]} aria-pressed={tapToken === token} aria-roledescription="draggable word" aria-describedby="word-class-drag-help"
      onClick={event => {
        if (resolved || (event.detail > 0 && ignorePointerClick.current)) return;
        if (tapToken === token) { setTapToken(null); setAnnouncement('Move cancelled.'); return; }
        if (tapToken !== null && placed) { drop(tapToken, placements[token]); return; }
        setTapToken(token);
        setAnnouncement(`Selected ${tokens[token]}. Tap a tower${placed ? ' or the word bank' : ''}.`);
      }}
      onPointerDown={event => {
        if (resolved || event.button !== 0 || !event.isPrimary) return;
        ignorePointerClick.current = false;
        playGameSound('tap');
        setKeyboardDrag(null);
        gesture.current = { pointerId: event.pointerId, token, x: event.clientX, y: event.clientY, moved: false };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const start = gesture.current;
        const board = boardRef.current;
        if (!start || start.pointerId !== event.pointerId || !board || resolved) return;
        if (!start.moved && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) {
          start.moved = true;
          setTapToken(null);
        }
        if (!start.moved) return;
        const bounds = board.getBoundingClientRect();
        setDrag({ token, x: (event.clientX - bounds.left) * board.clientWidth / bounds.width, y: (event.clientY - bounds.top) * board.clientHeight / bounds.height, target: targetAt(event.clientX, event.clientY) });
      }}
      onPointerUp={event => {
        const start = gesture.current;
        if (!start || start.pointerId !== event.pointerId) return;
        if (!resolved && (start.moved || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8)) {
          ignorePointerClick.current = true;
          const target = targetAt(event.clientX, event.clientY);
          if (target !== null) {
            markTouchDrop(event);
            drop(token, target);
          } else setAnnouncement(`${tokens[token]} returned to its previous position.`);
        }
        gesture.current = null;
        setDrag(null);
      }}
      onPointerCancel={event => {
        if (gesture.current?.pointerId !== event.pointerId) return;
        ignorePointerClick.current = true;
        gesture.current = null; setDrag(null);
      }}
      onLostPointerCapture={event => {
        if (gesture.current?.pointerId !== event.pointerId) return;
        ignorePointerClick.current = true;
        gesture.current = null; setDrag(null);
      }}
      onKeyDown={event => {
        if (resolved) return;
        if (event.key === 'Escape') { setKeyboardDrag(null); setTapToken(null); setAnnouncement('Move cancelled.'); return; }
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
          if (keyboardDrag?.token === token) {
            drop(token, keyboardDrag.target); setKeyboardDrag(null);
            window.requestAnimationFrame(() => boardRef.current?.querySelector<HTMLButtonElement>(`[data-token-id="${token}"]`)?.focus({ preventScroll: true }));
          }
          else {
            playGameSound('tap');
            setTapToken(null);
            const target = placements[token] ?? 0;
            setKeyboardDrag({ token, target });
            setAnnouncement(`Picked up ${tokens[token]}. Target: ${categories[target]}. Use arrow keys to change chamber, Home for the word bank, and Enter to drop.`);
          }
        } else if (keyboardDrag?.token === token && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(event.key)) {
          event.preventDefault();
          const direction = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
          const target = event.key === 'Home' ? -1 : keyboardDrag.target === -1 ? direction < 0 ? categories.length - 1 : 0 : (keyboardDrag.target + direction + categories.length) % categories.length;
          setKeyboardDrag({ token, target });
          setAnnouncement(`Target: ${target === -1 ? 'word bank' : categories[target]}. Press Enter to drop.`);
        }
      }}><ChoiceArtwork/><GripVertical aria-hidden="true" /><span>{tokens[token]}</span></button>;
  };

  return <div ref={boardRef} className={`word-class-drag-board ${towers ? 'word-class-tower-board' : ''}`}>
    <p id="word-class-drag-help" className="sr-only">Drag a word, or tap it and then tap a chamber. You can also return it to the word bank. Keyboard: Space to pick up, arrows for a chamber, Home for the bank, Enter to drop, Escape to cancel.</p>
    <div className="adventure-token-bank word-class-word-bank" data-sort-target="-1" data-drop-active={(activeToken !== undefined && hoveredTarget === -1) || (tapToken !== null && placements[tapToken] !== undefined)} role="group" aria-label="Word bank">
      {tokenOrder.filter(token => placements[token] === undefined).map(tile)}
      {Object.keys(placements).length === tokens.length ? <span className="word-class-bank-placeholder">{resolved
        ? tokenOrder.filter(i=>placements[i]===correctCategories[i]).length+' hits out of '+tokens.length
        : 'Return a word here to change it'}</span> : null}
      {tapToken !== null && placements[tapToken] !== undefined ? tapTarget(-1, 'Return selected word to the bank') : null}
    </div>
    <div className="adventure-chambers">{categories.map((category, categoryIndex) => {
      const token = tokenOrder.find(token => placements[token] === categoryIndex);
      return <div key={category} data-sort-target={categoryIndex} data-drop-active={(activeToken !== undefined && hoveredTarget === categoryIndex) || tapToken !== null}
        className="adventure-chamber word-class-drop-zone" data-loaded={token !== undefined} data-shot={resolved && token !== undefined ? correctCategories[token]===categoryIndex ? 'hit':'miss' : undefined} role="group" aria-label={`${category} chamber`}>
        {towers ? <picture className="word-class-fortification" aria-hidden="true">
          <source media="(orientation: landscape) and (max-height: 520px), (orientation: portrait) and (max-height: 730px)" srcSet={token === undefined ? battery : surge} />
          <img className="word-class-tower-art" src={tower} alt="" draggable={false} />
        </picture> : null}
        <Gem aria-hidden="true" /><strong data-long={category.length > 12}>{category}</strong>
        {token === undefined ? <span className="word-class-empty-slot">Drop here</span> : tile(token)}
        {tapTarget(categoryIndex, `Place word in ${category} tower`)}
      </div>;
    })}</div>
    <span className="sr-only" role="status" aria-live="polite">{announcement}</span>
    {drag && !resolved ? <div className="adventure-drag-token word-class-drag-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true"><GripVertical />{tokens[drag.token]}</div> : null}
  </div>;
};

export default WordClassDragBoard;
