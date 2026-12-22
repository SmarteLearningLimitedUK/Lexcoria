import { markTouchDrop } from '../../components/game-ui/useMissionDrag';
import { turnVault, vaultPhrase, vaultSlot } from './voiceVault';
import Folio from '../../folio/Folio';
import ChoiceArtwork from '../../../variants/matharia-shell/src/ChoiceArtwork';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { setGameplayTimeout, clearGameplayTimeout } from '../../platform/gameplayTimeout';
import { Check, Gem, Pencil, RotateCcw, Shield, WandSparkles } from 'lucide-react';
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
import Volley from '../../folio/Volley';
import RuneDefenceArena from '../../components/game-ui/RuneDefenceArena';
import { WORD_DEFENCE_DOMAINS } from '../../systems/content/english/wordDefence';
import { playGameSound } from '../../audio/gameAudio';
import { useCancelGesture } from '../../components/game-ui/useCancelGesture';
import { shuffle } from '../../utils/questionShuffle';

type Props = RevisionGameProps & { title: string; puzzles: AdventurePuzzle[]; onSkills?: () => void; presentation?: 'royal-mail' };

const AdventurePuzzleGame: React.FC<Props> = ({ title, puzzles, onSkills, presentation, ...props }) => {
  const run = useMemo(() => createAdventureRun(puzzles), [puzzles]);
  const [round, setRound] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [placements, setPlacements] = useState<Record<number, number>>({});
  const [actorPhase, setActorPhase] = useState(false);
  const [actor, setActor] = useState<string | null>(null);
  const [resetVersion, setResetVersion] = useState(0);
  const [result, setResult] = useState<boolean | null>(null);
  const [correct, setCorrect] = useState(0);
  const [localLives, setLocalLives] = useState(3);
  const [drag, setDrag] = useState<{ token: number; x: number; y: number } | null>(null);
  const gesture = useRef<{ pointer: number; token: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const submitted = useRef(false);
  const finished = useRef(false);
  const advance = useRef<number | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const puzzle = run[round];
  const actorOptions = useMemo(() => puzzle.actorCheck ? shuffle([...puzzle.actorCheck]) : [], [puzzle]);
  const lives = props.sessionState?.lives ?? localLives;
  const resolved = result !== null;
  const endGesture = () => {
    if (gesture.current) suppressClick.current = true;
    gesture.current = null;
    setDrag(null);
  };
  useCancelGesture(resolved, endGesture);
  useEffect(() => {
    const bench = boardRef.current;
    if (!bench || (puzzle.kind !== 'order' && puzzle.kind !== 'repair')) return;
    // A fast drag can be interpreted as a fling. The browser would then
    // swallow the following tap to stop momentum, even on a fixed tray.
    const holdTile = (event: TouchEvent) => {
      const start = gesture.current;
      const finger = event.touches[0];
      if (!start || !finger || !event.cancelable || event.touches.length !== 1) return;
      if (start.moved || Math.hypot(finger.clientX - start.x, finger.clientY - start.y) > 10) event.preventDefault();
    };
    bench.addEventListener('touchmove', holdTile, { passive: false });
    return () => bench.removeEventListener('touchmove', holdTile);
  }, [puzzle.kind]);
  const loaded = selected.filter(index => index >= 0);
  const ready = actorPhase ? actor !== null : puzzle.kind === 'sort' ? Object.keys(placements).length === puzzle.tokens.length : puzzle.kind === 'order' ? loaded.length === puzzle.tokens.length : selected.length > 0;

  useEffect(() => () => { if (advance.current !== null) clearGameplayTimeout(advance.current); }, []);
  useEffect(() => {
    if (lives > 0 || finished.current) return;
    finished.current = true;
    if (advance.current !== null) clearGameplayTimeout(advance.current);
    emitMiniGameSessionEvent(props.sessionEvents, 'game_failed', { score: correct * 120, reason: 'lives' });
    props.onGameOver(correct * 120);
  }, [lives, correct, props.onGameOver, props.sessionEvents]);

  const pick = (token: number) => {
    if (resolved || puzzle.kind === 'sort') return;
    if (puzzle.kind === 'repair') setSelected([token]);
    else if (puzzle.kind === 'order') setSelected(previous => turnVault(previous, token, puzzle.tokens.length));
    else setSelected(previous => previous.includes(token) ? previous.filter(value => value !== token) : [...previous, token]);
  };
  const submit = () => {
    if (!ready || submitted.current || resolved || finished.current) return;
    if (puzzle.kind === 'order' && puzzle.actorCheck && !actorPhase) { setActorPhase(true); return; }
    submitted.current = true;
    const correctConstruction = puzzle.kind === 'sort' ? puzzle.answer.every((category, token) => placements[token] === category)
      : puzzle.kind === 'order' ? selected.join(',') === puzzle.answer.join(',')
        : selected.length === puzzle.answer.length && puzzle.answer.every(token => selected.includes(token));
    const success = correctConstruction && (!puzzle.actorCheck || actor === puzzle.actorCheck[0]);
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
    advance.current = setGameplayTimeout(() => {
      if (finished.current) return;
      if (round + 1 === run.length) {
        finished.current = true;
        const accuracy = nextCorrect / run.length;
        const stars = accuracy >= .8 ? 3 : accuracy >= .6 ? 2 : accuracy >= .4 ? 1 : 0;
        emitMiniGameSessionEvent(props.sessionEvents, 'game_complete', { score: nextCorrect * 120, stars });
        props.onVictory(stars, nextCorrect * 120);
      } else {
        setRound(previous => previous + 1); setSelected([]); setPlacements({}); setActorPhase(false); setActor(null); setResult(null); submitted.current = false;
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
    className={`sats-answer-btn adventure-token ${stateFor(token) ? `sats-answer-btn--${stateFor(token)}` : ''}`}
    aria-label={puzzle.kind === 'order' ? vaultPhrase(puzzle.tokens[token]) : puzzle.tokens[token]} aria-pressed={selected.includes(token)} disabled={resolved}
    onClick={event => {
      if (event.detail > 0 && suppressClick.current) return;
      playGameSound('tap');
      pick(token);
    }}
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0 || resolved) return;
      suppressClick.current = false;
      if (puzzle.kind === 'span') return;
      gesture.current = { pointer: event.pointerId, token, x: event.clientX, y: event.clientY, moved: false };
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event => {
      if (!event.isPrimary) return;
      const start = gesture.current;
      const board = boardRef.current;
      if (!start || start.pointer !== event.pointerId || !board) return;
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) start.moved = true;
      if (!start.moved) return;
      const bounds = board.getBoundingClientRect();
      setDrag({ token, x: (event.clientX - bounds.left) * board.clientWidth / bounds.width, y: (event.clientY - bounds.top) * board.clientHeight / bounds.height });
    }}
    onPointerUp={event => {
      if (!event.isPrimary) return;
      const start = gesture.current;
      if (!start || start.pointer !== event.pointerId) return;
      if (!resolved && (start.moved || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10)) {
        suppressClick.current = true;
        const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-adventure-target]');
        if (target && boardRef.current?.contains(target)) {
          markTouchDrop(event);
          playGameSound('place');
          if (puzzle.kind === 'repair') setSelected([token]);
          else if (puzzle.kind === 'order') {
            const destination = target.dataset.vaultSlot;
            if (destination !== undefined || !selected.includes(token)) {
              setSelected(previous => turnVault(previous, token, puzzle.tokens.length, destination === undefined ? undefined : Number(destination)));
            }
          } else setSelected(previous => previous.includes(token) ? previous : [...previous, token]);
        }
      } else if (!resolved && (event.pointerType === 'touch' || event.pointerType === 'pen')) {
        suppressClick.current = true;
        if (event.currentTarget.contains(document.elementFromPoint(event.clientX, event.clientY))) {
          playGameSound('tap');
          pick(token);
        }
      }
      gesture.current = null; setDrag(null);
    }}
    onPointerCancel={event => { if (gesture.current?.pointer === event.pointerId) endGesture(); }}
    onLostPointerCapture={event => { if (gesture.current?.pointer === event.pointerId) endGesture(); }}><ChoiceArtwork/>
    {puzzle.kind === 'order' && selected.includes(token) ? <><small>{selected.indexOf(token) + 1}</small><Check aria-hidden="true" /><span className="sr-only">{puzzle.tokens[token]}</span></> : puzzle.kind === 'order' ? vaultPhrase(puzzle.tokens[token]) : puzzle.tokens[token]}
  </button>;

  return <GameScreenLayout className={`english-game-layout adventure-game-layout ${puzzle.kind === 'sort' ? 'action-game-layout rune-defence-layout' : ''} ${presentation === 'royal-mail' ? 'manuscript-game-layout royal-letter-layout' : ''}`} showEncounter={presentation !== 'royal-mail' && puzzle.kind !== 'sort'} quest={presentation === 'royal-mail' || puzzle.kind === 'sort' ? undefined : { current: round, total: run.length, correct }}
    production={presentation !== 'royal-mail' && puzzle.kind !== 'sort' ? <>
      <Folio load={loaded.length / puzzle.tokens.length} choice={loaded.at(-1)} progress={correct / run.length} outcome={result}
        action={puzzle.kind === 'order' && actorPhase && ready && !resolved && lives > 0 && {move:'vault',label:'Turn the vault key', perform:submit}} />
    </> : undefined}
    sceneSelection={puzzle.kind === 'sort' ? Object.keys(placements).length ? `${Object.keys(placements).length} sorted` : undefined : loaded.length ? loaded.map(token => puzzle.tokens[token]).join(' ') : undefined}
    top={<GameQuestionCard title={presentation === 'royal-mail' ? 'The Royal Courier' : puzzle.kind === 'sort' ? undefined : title} subtitle={presentation === 'royal-mail' ? `Letter ${round + 1}/${run.length}` : puzzle.kind === 'sort' ? undefined : `Quest ${round + 1}/${run.length} · Lives ${lives}`}>
      <p className={presentation === 'royal-mail' ? 'manuscript-mission' : undefined}>{presentation === 'royal-mail'
        ? resolved ? puzzle.explanation : puzzle.instruction
        : puzzle.kind === 'sort' ? resolved ? result ? 'Direct hit! Wave stopped. +120 points' : puzzle.explanation
          : <><span className="word-class-battle-instruction">{puzzle.id === 'defence-role' ? 'Load the sentence roles into their towers, then fire!' : 'Load each word into its word-class tower. Fire to stop the wave!'}</span><span className="word-class-battle-sentence">{puzzle.sentence}</span></>
          : puzzle.kind === 'order' ? actorPhase ? 'Who or what does the action?' : <><span className="adventure-voice-instruction-full">{puzzle.instruction}</span><span className="adventure-voice-instruction-short" aria-hidden="true">{puzzle.instruction.includes('active voice') ? 'Make it active.' : 'Make it passive.'}</span></> : puzzle.instruction}</p>
      {puzzle.kind === 'order' ? <p className="adventure-landscape-source">{puzzle.sentence}</p> : null}
      {resolved && presentation !== 'royal-mail' && puzzle.kind !== 'sort' ? <p className="adventure-landscape-explanation">{puzzle.explanation}</p> : null}
    </GameQuestionCard>}
    main={<div className="adventure-main" data-adventure-kind={puzzle.kind} data-puzzle-id={puzzle.id} data-actor-phase={actorPhase} data-result={resolved ? result ? 'success' : 'miss' : undefined}>
      {presentation === 'royal-mail' ? <RoyalMailScene onSend={ready && !resolved && lives>0 ? submit : undefined} delivered={correct} total={run.length} ready={ready} result={result} /> : null}
      {puzzle.kind === 'sort' && resolved && <Volley
        hits={puzzle.categories!.map((_,category)=>puzzle.answer.some((target,token)=>target===category && placements[token]===target))} />}
      {puzzle.kind === 'sort' ? <RuneDefenceArena onFire={ready && !resolved && lives>0 ? submit : undefined} wave={round + 1} total={run.length} stopped={correct} charge={Object.keys(placements).length} result={result} avatarId={props.avatarId} sentence={puzzle.sentence} /> : null}
      <div ref={boardRef} data-workbench className="adventure-workbench" data-outcome={resolved ? result ? 'success' : 'miss' : 'playing'}>
        <div className="adventure-workbench-heading"><span>{puzzle.kind === 'sort' ? <Gem /> : puzzle.kind === 'span' ? <WandSparkles /> : <Shield />}{puzzle.kind === 'sort' ? 'Rune chambers' : puzzle.kind === 'span' ? 'Clause bridge' : puzzle.kind === 'repair' ? 'Royal correspondence' : 'Voice vault'}</span></div>
        {puzzle.kind !== 'span' && puzzle.kind !== 'repair' ? <p className="adventure-source-sentence">{puzzle.sentence}</p> : null}
        {puzzle.kind === 'order' && !actorPhase ? <div className="adventure-order-track" data-adventure-target="0"
          data-vault-state={loaded.length ? 'loading' : 'waiting'} aria-label="Rebuilt sentence" role="group">
          {puzzle.tokens.map((_, position) => {
            const value = selected[position];
            const filled = value !== undefined && value >= 0;
            const label = filled ? vaultSlot(puzzle.tokens[value], position, puzzle.tokens.length) : null;
            return <button type="button" key={position} data-button-skin="none" data-adventure-target={position} data-vault-slot={position}
              disabled={resolved || !filled} onClick={() => pick(value)}
              aria-label={filled ? `Remove ${label} from position ${position + 1}` : `Position ${position + 1} empty`}
              className={`adventure-order-slot ${filled ? 'is-filled' : ''}`}>
              {filled ? <span>{label}</span> : <span className="vault-socket-number" aria-hidden="true">{position + 1}</span>}
            </button>;
          })}
        </div> : null}
        {puzzle.kind === 'repair' ? <div className="adventure-letter-preview" data-adventure-target="0" aria-label="Formal sentence preview"><small>{resolved ? result ? 'Letter delivered' : 'Corrected letter' : `Replace “${puzzle.target}”`}</small><p>{puzzle.sentence.replace(puzzle.target!, resolved ? puzzle.tokens[puzzle.answer[0]] : selected.length ? puzzle.tokens[selected[0]] : '_____')}</p><span aria-hidden="true">{result ? '✓' : '✦'}</span></div> : null}
        {actorPhase ? <><div className="adventure-actor-options" role="group" aria-label="Who or what performs the action?">{actorOptions.map(option => <button key={option} type="button" aria-pressed={actor === option} disabled={resolved} className={`sats-answer-btn ${resolved ? option === puzzle.actorCheck?.[0] ? 'sats-answer-btn--correct' : actor === option ? 'sats-answer-btn--incorrect' : '' : actor === option ? 'sats-answer-btn--selected' : ''}`} onClick={() => setActor(option)}><ChoiceArtwork/>{option}</button>)}</div>{resolved ? <p className="adventure-actor-model">{puzzle.answer.map(token => puzzle.tokens[token]).join(' ')}</p> : null}</> : puzzle.kind === 'sort' ? <WordClassDragBoard key={`${puzzle.id}-${resetVersion}`} tokens={puzzle.tokens} tokenOrder={puzzle.tokenOrder} categories={puzzle.categories!} placements={placements} correctCategories={puzzle.answer} resolved={resolved} onChange={setPlacements} towers />
          : <div className={`adventure-token-bank ${puzzle.kind === 'span' ? 'adventure-sentence-tokens' : ''}`} aria-label={puzzle.kind === 'span' ? 'Tap words in the sentence' : 'Word tiles'} role="group">{puzzle.tokenOrder.map(tokenButton)}</div>}
        <p className="adventure-board-status" role="status">{resolved ? <><Check aria-hidden="true" />{presentation === 'royal-mail'
            ? <span>{result ? 'Letter delivered · +120 points' : 'Check the corrected letter.'}</span>
            : <><span>{result ? '+120 points · ' : 'Correct answer shown · '}</span><span className="adventure-feedback-explanation">{puzzle.explanation}</span></>}</> : actorPhase ? 'Choose who does the action, not what receives it.' : puzzle.kind === 'span' ? `${selected.length} word${selected.length === 1 ? '' : 's'} marked · Tap again to undo` : puzzle.kind === 'sort' ? `${Object.keys(placements).length}/${puzzle.tokens.length} sorted · Drag a word or tap it, then a tower.` : puzzle.kind === 'repair' ? presentation === 'royal-mail' ? 'Drag a phrase onto the letter, or tap one.' : 'Drag a phrase onto the letter, or tap to preview. Then Submit.' : loaded.length ? `${loaded.length}/${puzzle.tokens.length} phrases fitted · Tap to undo` : 'Drag a phrase to a lock or tap the phrases in order.'}</p>
        {drag ? <div className="adventure-drag-token" style={{ left: drag.x, top: drag.y }} aria-hidden="true">{puzzle.tokens[drag.token]}</div> : null}
      </div>
    </div>}
    bottom={<div className="revision-footer"><PrimaryActionButton onClick={submit} disabled={!ready || resolved}>{presentation === 'royal-mail' ? 'Send letter' : puzzle.kind === 'sort' ? 'Fire towers' : puzzle.kind === 'order' && puzzle.actorCheck ? actorPhase ? 'Unlock vault' : 'Check action' : 'Submit'}</PrimaryActionButton><button type="button" data-button-skin="none" className="adventure-reset-action" aria-label="Reset puzzle" disabled={resolved || (!selected.length && !Object.keys(placements).length && !actorPhase)} onClick={() => { setSelected([]); setPlacements({}); setActorPhase(false); setActor(null); setResetVersion(previous => previous + 1); }}><ChoiceArtwork/><RotateCcw /></button>{puzzle.kind === 'order' && actorPhase ? <button type="button" data-button-skin="none" className="adventure-reset-action" disabled={resolved} aria-label="Edit sentence" onClick={() => { setActorPhase(false); setActor(null); }}><ChoiceArtwork/><Pencil /></button> : null}{onSkills ? <SecondaryActionButton onClick={onSkills} disabled={resolved}>Skills</SecondaryActionButton> : null}<SecondaryActionButton onClick={props.onBack}>Exit</SecondaryActionButton></div>} />;
};

export default AdventurePuzzleGame;
