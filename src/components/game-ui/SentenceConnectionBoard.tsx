import ChoiceArtwork from '../../../variants/matharia-shell/src/ChoiceArtwork';
import React, { useContext, useLayoutEffect, useRef, useState } from 'react';
import type { MatchingRound } from '../../systems/content/english/paperPuzzles';
import { useCancelGesture } from './useCancelGesture';
import { GameExperienceContext } from './GameExperienceContext';
import CampaignSetPiece from './CampaignSetPiece';

type SentenceConnectionBoardProps = {
  sources: MatchingRound['pairs'];
  targets: MatchingRound['pairs'];
  answers: Record<string, string>;
  onChange: (answers: Record<string, string>) => void;
  resolved: boolean;
  feedback: string;
};

type Point = { x: number; y: number };
type BoardGeometry = { width: number; height: number; sources: Record<string, Point>; targets: Record<string, Point> };

const SentenceConnectionBoard: React.FC<SentenceConnectionBoardProps> = ({ sources, targets, answers, onChange, resolved, feedback }) => {
  const experience=useContext(GameExperienceContext);
  const boardRef = useRef<HTMLDivElement>(null);
  const sourceRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const targetRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const gestureRef = useRef<{ id: string; start: Point; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const [selectedSource, setSelectedSource] = useState<string | null>(null);
  const [dragPoint, setDragPoint] = useState<Point | null>(null);
  const [geometry, setGeometry] = useState<BoardGeometry>({ width: 1, height: 1, sources: {}, targets: {} });
  useCancelGesture(resolved, () => {
    if (gestureRef.current) { suppressClickRef.current = true; setSelectedSource(null); }
    gestureRef.current = null;
    setDragPoint(null);
  });

  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const measure = () => {
      const bounds = board.getBoundingClientRect();
      const scaleX = board.clientWidth / Math.max(1, bounds.width);
      const scaleY = board.clientHeight / Math.max(1, bounds.height);
      const points = (refs: Record<string, HTMLButtonElement | null>, side: 'left' | 'right') => (
        Object.fromEntries(Object.entries(refs).flatMap(([id, button]) => {
          if (!button) return [];
          const rect = button.getBoundingClientRect();
          return [[id, { x: (rect[side] - bounds.left) * scaleX, y: (rect.top + rect.height / 2 - bounds.top) * scaleY }]];
        }))
      );
      setGeometry({ width: board.clientWidth, height: board.clientHeight, sources: points(sourceRefs.current, 'right'), targets: points(targetRefs.current, 'left') });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(board);
    const buttons = [...Object.values(sourceRefs.current), ...Object.values(targetRefs.current)] as Array<HTMLButtonElement | null>;
    buttons.forEach(button => { if (button) observer.observe(button); });
    measure();
    return () => observer.disconnect();
  }, [sources, targets]);

  const connect = (sourceId: string, targetId: string) => {
    if (resolved) return;
    const next = { ...answers };
    Object.keys(next).forEach(id => { if (next[id] === targetId) delete next[id]; });
    if (answers[sourceId] !== targetId) next[sourceId] = targetId;
    else delete next[sourceId];
    onChange(next);
    setSelectedSource(null);
  };

  const path = (start: Point, end: Point) => {
    const bend = Math.max(18, Math.abs(end.x - start.x) * .55);
    return `M ${start.x} ${start.y} C ${start.x + bend} ${start.y}, ${end.x - bend} ${end.y}, ${end.x} ${end.y}`;
  };

  return <div className="lexcoria-connection-workspace">
    {experience.blueprint==='cohesion_connector'&&<div className="campaign-machine-header" data-running={resolved&&sources.every(source=>answers[source.id]===source.id)} aria-hidden="true"><CampaignSetPiece effect="liquid" progress={resolved?1:0}/><span/><CampaignSetPiece effect="relay" progress={resolved?1:0}/></div>}
    <div className="lexcoria-connection-headings"><span>Sentence</span><span>Tense / meaning</span></div>
    <div ref={boardRef} className="lexcoria-connection-board" role="group" aria-label="Connect sentences to descriptions">
      <svg className="lexcoria-connection-lines" width={geometry.width} height={geometry.height} aria-hidden="true">
        {Object.entries(answers).map(([sourceId, targetId]) => {
          const start = geometry.sources[sourceId];
          const end = geometry.targets[targetId];
          if (!start || !end) return null;
          return <path key={sourceId} d={path(start, end)} className={resolved ? sourceId === targetId ? 'is-correct' : 'is-incorrect' : 'is-linked'} />;
        })}
        {resolved && sources.filter(source => answers[source.id] !== source.id).map(source => {
          const start = geometry.sources[source.id];
          const end = geometry.targets[source.id];
          return start && end ? <path key={`correct-${source.id}`} d={path(start, end)} className="is-correction" /> : null;
        })}
        {dragPoint && selectedSource && geometry.sources[selectedSource] ? <path d={path(geometry.sources[selectedSource], dragPoint)} className="is-dragging" /> : null}
      </svg>
      <div className="lexcoria-connection-column">
        {sources.map((source, index) => {
          const linked = answers[source.id];
          const state = resolved ? linked === source.id ? 'sats-answer-btn--correct' : 'sats-answer-btn--incorrect' : linked || selectedSource === source.id ? 'sats-answer-btn--selected' : '';
          return <button key={source.id} ref={button => { sourceRefs.current[source.id] = button; }} type="button" data-button-skin="none" data-source-id={source.id}
            className={`sats-answer-btn lexcoria-connection-choice lexcoria-connection-source ${state}`} disabled={resolved} aria-pressed={selectedSource === source.id}
            aria-label={`${source.sentence}${linked ? `, linked to ${targets.find(target => target.id === linked)?.description}` : ', unlinked'}`}
            onClick={() => { if (suppressClickRef.current) { suppressClickRef.current = false; return; } setSelectedSource(source.id); }}
            onPointerDown={event => {
              if (event.button !== 0 || resolved) return;
              suppressClickRef.current = false;
              setSelectedSource(source.id);
              gestureRef.current = { id: source.id, start: { x: event.clientX, y: event.clientY }, moved: false };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={event => {
              const gesture = gestureRef.current;
              const board = boardRef.current;
              if (!gesture || !board) return;
              if (Math.hypot(event.clientX - gesture.start.x, event.clientY - gesture.start.y) > 8) gesture.moved = true;
              if (gesture.moved) {
                const bounds = board.getBoundingClientRect();
                setDragPoint({ x: (event.clientX - bounds.left) * board.clientWidth / bounds.width, y: (event.clientY - bounds.top) * board.clientHeight / bounds.height });
              }
            }}
            onPointerUp={event => {
              const gesture = gestureRef.current;
              if (gesture?.moved) {
                suppressClickRef.current = true;
                const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLButtonElement>('[data-match-target]');
                if (target && boardRef.current?.contains(target)) connect(gesture.id, target.dataset.matchTarget!);
              }
              gestureRef.current = null;
              setDragPoint(null);
            }}
            onPointerCancel={() => { gestureRef.current = null; setDragPoint(null); }}><ChoiceArtwork/>
            <span className="lexcoria-connection-letter" aria-hidden="true">{String.fromCharCode(65 + index)}</span><span>{source.sentence}</span>
          </button>;
        })}
      </div>
      <div className="lexcoria-connection-column">
        {targets.map(target => {
          const sourceId = Object.keys(answers).find(id => answers[id] === target.id);
          const state = resolved ? 'sats-answer-btn--correct' : sourceId ? 'sats-answer-btn--selected' : '';
          return <button key={target.id} ref={button => { targetRefs.current[target.id] = button; }} type="button" data-button-skin="none" data-match-target={target.id}
            className={`sats-answer-btn lexcoria-connection-choice lexcoria-connection-target ${state}`} disabled={resolved} aria-pressed={Boolean(sourceId)} aria-label={resolved ? `${target.description}, correct match: ${sources.find(source => source.id === target.id)?.sentence}` : `${target.description}${sourceId ? ', linked' : ', unlinked'}`}
            onClick={() => { if (selectedSource) connect(selectedSource, target.id); }}><ChoiceArtwork/>
            <span>{target.description}</span>
          </button>;
        })}
      </div>
    </div>
    <p className={`lexcoria-paper-puzzle-status ${resolved ? 'lexcoria-paper-puzzle-feedback' : ''}`} role="status">{resolved ? feedback : selectedSource ? 'Now choose a description.' : `${Object.keys(answers).length} of ${sources.length} linked · Drag, or tap each end`}</p>
  </div>;
};

export default SentenceConnectionBoard;
