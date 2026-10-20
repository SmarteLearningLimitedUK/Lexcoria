import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Gem, RotateCcw, Shield, WandSparkles } from 'lucide-react';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { RevisionGameProps } from '../../systems/content/english/assessment';
import type { AdventurePuzzle } from '../../systems/content/english/adventurePuzzles';
import { createAdventureRun } from '../../systems/content/english/adventureRun';
import { recordRevisionAttempt } from '../../systems/content/english/revisionProgress';
import WordClassDragBoard from '../../components/game-ui/WordClassDragBoard';
import RoyalMailScene from '../../components/game-ui/RoyalMailScene';
import RuneDefenceArena from '../../components/game-ui/RuneDefenceArena';
import { WORD_DEFENCE_DOMAINS } from '../../systems/content/english/wordDefence';
import { playGameSound } from '../../audio/gameAudio';

type Props = RevisionGameProps & { title: string; puzzles: AdventurePuzzle[]; onSkills?: () => void; presentation?: 'royal-mail' };

const AdventurePuzzleGame: React.FC<Props> = ({ title, puzzles, onSkills, presentation, ...props }) => {
  const run = useMemo(() => createAdventureRun(puzzles), [puzzles]);
  const [round, setRound] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [placements, setPlacements] = useState<Record<number, number>>({});
  const [resetVersion, setResetVersion] = useState(0);
  const [result, setResult] = useState<boolean | null>(null);
  const [correct, setCorrect] = useState(0);
  const [localLives, setLocalLives] = useState(3);
  const [drag, setDrag] = useState<{ token: number; x: number; y: number } | null>(null);
  const gesture = useRef<{ token: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const submitted = useRef(false);
  const finished = useRef(false);
  const advance = useRef<number | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const puzzle = run[round];
  const lives = props.sessionState?.lives ?? localLives;
  const resolved = result !== null;
  const ready = puzzle.kind === 'sort' ? Object.keys(placements).length === puzzle.tokens.length : puzzle.kind === 'order' ? selected.length === puzzle.tokens.length : selected.length > 0;

  useEffect(() => () => { if (advance.current !== null) window.clearTimeout(advance.current); }, []);
  useEffect(() => {
    if (lives > 0 || finished.current) return;
    finished.current = true;
    if (advance.current !== null) window.clearTimeout(advance.current);
    emitMiniGameSessionEvent(props.sessionEvents, 'game_failed', { score: correct * 120, reason: 'lives' });
    props.onGameOver(correct * 120);
  }, [lives, correct, props.onGameOver, props.sessionEvents]);

  const pick = (token: number) => {
    if (resolved || puzzle.kind === 'sort') return;
    if (puzzle.kind === 'repair') setSelected([token]);
    else setSelected(previous => previous.includes(token) ? previous.filter(value => value !== token) : [...previous, token]);
  };
  const submit = () => {
    if (!ready || submitted.current || resolved || finished.current) return;
    submitted.current = true;
    const success = puzzle.kind === 'sort' ? puzzle.answer.every((category, token) => placements[token] === category)
      : puzzle.kind === 'order' ? selected.join(',') === puzzle.answer.join(',')
        : selected.length === puzzle.answer.length && puzzle.answer.every(token => selected.includes(token));
    const nextCorrect = correct + Number(success);
    if (puzzle.kind === 'sort') {
      puzzle.answer.forEach((category, token) => recordRevisionAttempt(WORD_DEFENCE_DOMAINS[puzzle.categories![category]], placements[token] === category));
    } else recordRevisionAttempt(puzzle.domain ?? (puzzle.kind === 'order' ? 'G4.4' : puzzle.kind === 'repair' ? 'G7.2' : puzzle.instruction.includes('relative') ? 'G3.1a' : puzzle.instruction.includes('main') ? 'G3.1' : 'G3.4'), success);
    const nextLives = Math.max(0, lives - Number(!success));
    setResult(success);
    setCorrect(nextCorrect);
    if (!props.sessionState) setLocalLives(nextLives);
    const payload = { score: nextCorrect * 120, metadata: { questionId: puzzle.id, questionIndex: round, correct: success } };
    emitMiniGameSessionEvent(props.sessionEvents, success ? 'correct_answer' : 'incorrect_answer', payload);
    emitMiniGameSessionEvent(props.sessionEvents, 'puzzle_complete', payload);
    if (nextLives <= 0) return;
    advance.current = window.setTimeout(() => {
      if (finished.current) return;
      if (round + 1 === run.length) {
        finished.current = true;
        const accuracy = nextCorrect / run.length;
        const stars = accuracy >= .8 ? 3 : accuracy >= .6 ? 2 : accuracy >= .4 ? 1 : 0;
        emitMiniGameSessionEvent(props.sessionEvents, 'game_complete', { score: nextCorrect * 120, stars });
        props.onVictory(stars, nextCorrect * 120);
      } else {
        setRound(previous => previous + 1); setSelected([]); setPlacements({}); setResult(null); submitted.current = false;
      }
    }, 2600);
  };
  const stateFor = (token: number) => {
    if (resolved) {
      const right = puzzle.kind === 'sort' ? placements[token] === puzzle.answer[token] : puzzle.kind === 'span' || puzzle.kind === 'repair' ? puzzle.answer.includes(token) : selected.indexOf(token) === puzzle.answer.indexOf(token);
      return right ? 'correct' : ((puzzle.kind === 'span' || puzzle.kind === 'repair') && !selected.includes(token) ? '' : 'incorrect');
    }
    return selected.includes(token) ? 'selected' : '';
  };
  const tokenButton = (token: number) => <button key={token} type="button" data-token-id={token} data-button-skin="none" data-ui-sound="handled"
    style={puzzle.kind === 'order' ? { '--phrase-weight': puzzle.tokens[token].length + 12 } as React.CSSProperties : undefined}
    className={`sats-answer-btn adventure-token ${stateFor(token) ? `sats-answer-btn--${stateFor(token)}` : ''}`}
    aria-label={puzzle.tokens[token]} aria-pressed={selected.includes(token)} disabled={resolved}
    onClick={() => { if (suppressClick.current) { suppressClick.current = false; return; } playGameSound('tap'); pick(token); }}
    onPointerDown={event => {
      if (event.button !== 0 || resolved || puzzle.kind === 'span') return;
      gesture.current = { token, x: event.clientX, y: event.clientY, moved: false };
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event => {
      const start = gesture.current;
      const board = boardRef.current;
      if (!start || !board) return;
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) start.moved = true;
      if (!start.moved) return;
      const bounds = board.getBoundingClientRect();
      setDrag({ token, x: (event.clientX - bounds.left) * board.clientWidth / bounds.width, y: (event.clientY - bounds.top) * board.clientHeight / bounds.height });
    }}
    onPointerUp={event => {
      const start = gesture.current;
      if (start?.moved && !resolved) {
        suppressClick.current = true;
        window.setTimeout(() => { suppressClick.current = false; }, 0);
        const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-adventure-target]');
        if (target && boardRef.current?.contains(target)) {
          playGameSound('place');
          if (puzzle.kind === 'repair') setSelected([token]);
          else setSelected(previous => previous.includes(token) ? previous : [...previous, token]);
        }
      }
      gesture.current = null; setDrag(null);
    }}
    onPointerCancel={() => { gesture.current = null; setDrag(null); }}>
    {puzzle.kind === 'order' && selected.includes(token) ? <><small>{selected.indexOf(token) + 1}</small><Check aria-hidden="true" /><span className="sr-only">{puzzle.tokens[token]}</span></> : puzzle.tokens[token]}
  </button>;

  return <GameScreenLayout className={`english-game-layout adventure-game-layout ${puzzle.kind === 'sort' ? 'action-game-layout rune-defence-layout' : ''} ${presentation === 'royal-mail' ? 'manuscript-game-layout royal-letter-layout' : ''}`} showEncounter={presentation !== 'royal-mail' && puzzle.kind !== 'sort'} quest={presentation === 'royal-mail' || puzzle.kind === 'sort' ? undefined : { current: round, total: run.length, correct }}
    sceneSelection={puzzle.kind === 'sort' ? Object.keys(placements).length ? `${Object.keys(placements).length} sorted` : undefined : selected.length ? selected.map(token => puzzle.tokens[token]).join(' ') : undefined}
    top={<GameQuestionCard title={presentation === 'royal-mail' ? 'The Royal Courier' : puzzle.kind === 'sort' ? undefined : title} subtitle={presentation === 'royal-mail' ? `Letter ${round + 1}/${run.length}` : puzzle.kind === 'sort' ? undefined : `Quest ${round + 1}/${run.length} · Lives ${lives}`}>
      <p className={presentation === 'royal-mail' ? 'manuscript-mission' : undefined}>{presentation === 'royal-mail'
        ? resolved ? puzzle.explanation : 'The royal courier needs your help. Rewrite each letter in formal English, then send it.'
        : puzzle.kind === 'sort' ? resolved ? result ? 'Direct hit! The towers stopped the wave. +120 XP' : puzzle.explanation
          : puzzle.id === 'defence-role' ? 'Load the sentence roles into their towers, then fire!' : 'Load each word into its word-class tower. Fire to stop the wave!'
          : puzzle.kind === 'order' ? <><span className="adventure-voice-instruction-full">{puzzle.instruction}</span><span className="adventure-voice-instruction-short" aria-hidden="true">{puzzle.instruction.includes('active voice') ? 'Active voice' : 'Passive voice'}</span></> : puzzle.instruction}</p>
      {puzzle.kind === 'order' ? <p className="adventure-landscape-source">{puzzle.sentence}</p> : null}
      {resolved && presentation !== 'royal-mail' && puzzle.kind !== 'sort' ? <p className="adventure-landscape-explanation">{puzzle.explanation}</p> : null}
    </GameQuestionCard>}
    main={<div className="adventure-main" data-adventure-kind={puzzle.kind} data-puzzle-id={puzzle.id} data-result={resolved ? result ? 'success' : 'miss' : undefined}>
      {presentation === 'royal-mail' ? <RoyalMailScene delivered={correct} total={run.length} ready={ready} result={result} /> : null}
      {puzzle.kind === 'sort' ? <RuneDefenceArena wave={round + 1} total={run.length} stopped={correct} charge={Object.keys(placements).length} result={result} avatarId={props.avatarId} sentence={puzzle.sentence} /> : null}
      <div ref={boardRef} data-workbench className="adventure-workbench" data-outcome={resolved ? result ? 'success' : 'miss' : 'playing'}>
        <div className="adventure-workbench-heading"><span>{puzzle.kind === 'sort' ? <Gem /> : puzzle.kind === 'span' ? <WandSparkles /> : <Shield />}{puzzle.kind === 'sort' ? 'Rune chambers' : puzzle.kind === 'span' ? 'Clause bridge' : puzzle.kind === 'repair' ? 'Royal correspondence' : 'Voice vault'}</span></div>
        {puzzle.kind !== 'span' && puzzle.kind !== 'repair' ? <p className="adventure-source-sentence">{puzzle.sentence}</p> : null}
        {puzzle.kind === 'order' ? <div className="adventure-order-track" data-adventure-target="0" aria-label="Rebuilt sentence" role="group">{[0, 1, 2].map(position => <button type="button" key={position} data-button-skin="none" disabled={resolved || selected[position] === undefined} onClick={() => pick(selected[position])} aria-label={selected[position] === undefined ? `Position ${position + 1} empty` : `Remove ${puzzle.tokens[selected[position]]}`} className={`adventure-order-slot ${selected[position] !== undefined ? 'is-filled' : ''}`}><small>{position + 1}</small><span>{resolved ? puzzle.tokens[puzzle.answer[position]] : selected[position] === undefined ? 'Drop phrase' : puzzle.tokens[selected[position]]}</span></button>)}</div> : null}
        {puzzle.kind === 'repair' ? <div className="adventure-letter-preview" data-adventure-target="0" aria-label="Formal sentence preview"><small>{puzzle.instruction} · Replace “{puzzle.target}”</small><p>{puzzle.sentence.replace(puzzle.target!, resolved ? puzzle.tokens[puzzle.answer[0]] : selected.length ? puzzle.tokens[selected[0]] : '_____')}</p><span aria-hidden="true">{result ? '✓' : '✦'}</span></div> : null}
        {puzzle.kind === 'sort' ? <WordClassDragBoard key={`${puzzle.id}-${resetVersion}`} tokens={puzzle.tokens} tokenOrder={puzzle.tokenOrder} categories={puzzle.categories!} placements={placements} correctCategories={puzzle.answer} resolved={resolved} onChange={setPlacements} towers />
          : <div className={`adventure-token-bank ${puzzle.kind === 'span' ? 'adventure-sentence-tokens' : ''}`} aria-label={puzzle.kind === 'span' ? 'Tap words in the sentence' : 'Word tiles'} role="group">{puzzle.tokenOrder.map(tokenButton)}</div>}
        <p className="adventure-board-status" role="status">{resolved ? <><Check aria-hidden="true" /><span>{result ? '+120 points · ' : 'Correct answer shown · '}</span><span className="adventure-feedback-explanation">{puzzle.explanation}</span></> : puzzle.kind === 'span' ? `${selected.length} word${selected.length === 1 ? '' : 's'} marked · Tap again to undo` : puzzle.kind === 'sort' ? `${Object.keys(placements).length}/${puzzle.tokens.length} sorted · Drag to a chamber; drag back to change.` : puzzle.kind === 'repair' ? presentation === 'royal-mail' ? 'Drag a phrase onto the letter, or tap to preview. Then Send letter.' : 'Drag a phrase onto the letter, or tap to preview. Then Submit.' : `${selected.length}/${puzzle.tokens.length} phrases placed · Tap a filled slot to undo`}</p>
        {drag ? <div className="adventure-drag-token" style={{ left: drag.x, top: drag.y }} aria-hidden="true">{puzzle.tokens[drag.token]}</div> : null}
      </div>
    </div>}
    bottom={<div className="revision-footer"><PrimaryActionButton onClick={submit} disabled={!ready || resolved}>{presentation === 'royal-mail' ? 'Send letter' : puzzle.kind === 'sort' ? 'Fire towers' : 'Submit'}</PrimaryActionButton><button type="button" data-button-skin="none" className="adventure-reset-action" aria-label="Reset puzzle" disabled={resolved || (!selected.length && !Object.keys(placements).length)} onClick={() => { setSelected([]); setPlacements({}); setResetVersion(previous => previous + 1); }}><RotateCcw /></button>{onSkills ? <SecondaryActionButton onClick={onSkills} disabled={resolved}>Skills</SecondaryActionButton> : null}<SecondaryActionButton onClick={props.onBack}>Exit</SecondaryActionButton></div>} />;
};

export default AdventurePuzzleGame;
