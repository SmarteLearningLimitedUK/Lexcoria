import Folio from '../../folio/Folio';
import ChoiceArtwork from '../../../variants/matharia-shell/src/ChoiceArtwork';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { useSafeViewport } from '../../platform/useSafeViewport';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import AnswerReviewDialog from '../../components/game-ui/AnswerReviewDialog';
import WritingApplicationDialog from '../../components/game-ui/WritingApplicationDialog';
import { wordApplication } from '../../systems/content/english/writingApplications';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import { makeSpellingRevisionRun, makeSpellingRun, SPELLING_RULE_ENTRIES } from '../../systems/content/english/spellingBank';
import type { SpellingEntry } from '../../systems/content/english/spellingBank';
import { shuffle } from '../../utils/questionShuffle';
import { readRevisionProgress, recordRevisionAttempt } from '../../systems/content/english/revisionProgress';
import type { RevisionGameProps } from '../../systems/content/english/assessment';

type Props = RevisionGameProps & { paper?: boolean; practiceEntries?: SpellingEntry[]; practiceOnly?: boolean; previousPaper?: { marks: number; maximum: number }; onSectionComplete?: (marks: number, maximum: number) => void };
const SpellingDictationGame: React.FC<Props> = ({ paper = false, practiceEntries, practiceOnly = false, previousPaper, onSectionComplete, ...props }) => {
  const [round, setRound] = useState(0);
  const [answer, setAnswer] = useState('');
  // On iOS the visible viewport can shrink without the CSS orientation or
  // layout viewport changing. Retain the input node, selection and draft.
  const viewport = useSafeViewport();
  const field = useRef<HTMLInputElement>(null);
  const [focusSize, setFocusSize] = useState<{ width: number; height: number } | null>(null);
  const keyboard = focusSize !== null && (
    window.innerHeight - viewport.height > 72 ||
    (focusSize.width === viewport.width && focusSize.height - viewport.height > 72) ||
    viewport.height < 300 || (viewport.width < 480 && viewport.height < 560)
  );
  const dismissKeys = () => {
    setFocusSize(null);
    field.current?.blur();
  };
  // WebKit sends a compatibility mousedown after touchend. Keep the field
  // focused through both so a blur cannot move the tapped button before click.
  const keepTyping = (event: React.MouseEvent) => {
    if (keyboard && event.target instanceof Element && event.target.closest('button')) event.preventDefault();
  };
  const [correct, setCorrect] = useState(0);
  const [resolved, setResolved] = useState(false);
  const [repairing, setRepairing] = useState(false);
  const [repairAnswer, setRepairAnswer] = useState('');
  const [repairStatus, setRepairStatus] = useState<'correct' | 'incorrect' | null>(null);
  const [reader, setReader] = useState(false);
  const [applying, setApplying] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [complete, setComplete] = useState(false);
  const [history, setHistory] = useState<{ word: string; correct: boolean }[]>([]);
  const [repairRun, setRepairRun] = useState<SpellingEntry[] | null>(null);
  const [reportPage, setReportPage] = useState(0);
  const [localLives, setLocalLives] = useState(3);
  const submittedRef = useRef(false);
  const finishedRef = useRef(false);
  const failedRef = useRef(false);
  const questions = useMemo<SpellingEntry[]>(() => {
    if (practiceEntries) return practiceEntries;
    if (paper) return makeSpellingRun('all', 20);
    return makeSpellingRevisionRun(readRevisionProgress());
  }, [paper, practiceEntries]);
  const active = questions[round];
  const isCorrect = answer.trim().toLowerCase() === active?.word.toLowerCase();
  const supported = typeof window !== 'undefined' && typeof window.speechSynthesis?.speak === 'function' && typeof window.SpeechSynthesisUtterance === 'function';
  useEffect(() => () => { if (supported) window.speechSynthesis.cancel(); }, [supported]);
  const lives = props.sessionState?.lives ?? localLives;
  useEffect(() => {
    if (paper || complete || lives > 0 || failedRef.current) return;
    failedRef.current = true;
    emitMiniGameSessionEvent(props.sessionEvents, 'game_failed', { score: correct * 120, reason: 'lives' });
    props.onGameOver(correct * 120);
  }, [paper, complete, lives, correct, props.onGameOver, props.sessionEvents]);
  const silence = () => { if (supported) window.speechSynthesis.cancel(); setSpeaking(false); };
  const listen = () => {
    if (!supported || !active) { setAudioError('Audio is unavailable. A parent or teacher can read the word using Reader mode.'); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(`${active.word}. ${active.sentence} ${active.word}.`);
    utterance.lang = 'en-GB'; utterance.rate = .82;
    const voice = window.speechSynthesis.getVoices().find(item => item.lang.toLowerCase() === 'en-gb');
    if (voice) utterance.voice = voice;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = event => { setSpeaking(false); if (event.error !== 'canceled' && event.error !== 'interrupted') setAudioError('No audio. Ask an adult to read.'); };
    setAudioError(''); setSpeaking(true);
    try { window.speechSynthesis.speak(utterance); }
    catch { setSpeaking(false); setAudioError('No audio. Ask an adult to read.'); }
  };
  const next = () => {
    if (!resolved || !submittedRef.current) return;
    submittedRef.current = false;
    silence(); setReader(false);
    if (round + 1 === questions.length) {
      setComplete(true);
      return;
    }
    setRound(previous => previous + 1); setAnswer(''); setResolved(false); setRepairing(false); setRepairAnswer(''); setRepairStatus(null); submittedRef.current = false;
  };
  const submit = () => {
    if (submittedRef.current || resolved || !answer.trim()) return;
    dismissKeys();
    submittedRef.current = true;
    silence(); setReader(false); setResolved(true);
    const score = correct + Number(isCorrect);
    setCorrect(score); if (!practiceOnly) recordRevisionAttempt(active.domain, isCorrect);
    if (!paper && !isCorrect && !props.sessionState) setLocalLives(previous => Math.max(0, previous - 1));
    setHistory(previous => [...previous, { word: active.word, correct: isCorrect }]);
    emitMiniGameSessionEvent(props.sessionEvents, isCorrect ? 'correct_answer' : 'incorrect_answer', { score: score * 120, metadata: { questionId: active.id, spelling: true, paper, revision: paper } });
  };
  const checkRepair = () => {
    if (!repairing || !repairAnswer.trim() || repairStatus === 'correct') return;
    dismissKeys();
    setRepairStatus(repairAnswer.trim().toLowerCase() === active.word.toLowerCase() ? 'correct' : 'incorrect');
  };
  const mismatch = [...active.word].findIndex((letter, index) => letter.toLowerCase() !== answer[index]?.toLowerCase());
  const firstDifference = Math.min(mismatch < 0 ? active.word.length : mismatch, answer.length) + 1;
  const visualAnswer = repairing ? repairAnswer : answer;
  const application = wordApplication(active.word, active.sentence);
  const collect = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (onSectionComplete) { onSectionComplete(correct, questions.length); return; }
    const accuracy = correct / questions.length;
    const stars = accuracy >= .8 ? 3 : accuracy >= .6 ? 2 : accuracy >= .4 ? 1 : 0;
    emitMiniGameSessionEvent(props.sessionEvents, 'game_complete', { score: correct * 120, stars, metadata: { marks: correct, maximum: questions.length, paper } });
    props.onVictory(stars, correct * 120);
  };
  const unseenRepairs = complete && paper && !practiceOnly ? shuffle<SpellingEntry>(questions.filter((_, index) => !history[index]?.correct)).flatMap(entry => {
    const candidate = shuffle(SPELLING_RULE_ENTRIES.filter(item => item.domain === entry.domain && !questions.some(original => original.word.toLowerCase() === item.word.toLowerCase())))[0];
    return candidate ? [candidate] : [];
  }).slice(0, 3) : [];
  if (repairRun) return <SpellingDictationGame {...props} paper practiceOnly practiceEntries={repairRun} sessionState={undefined} sessionEvents={undefined} onVictory={() => setRepairRun(null)} onGameOver={() => setRepairRun(null)} onBack={() => setRepairRun(null)} />;
  if (complete) return <GameScreenLayout className="english-game-layout english-assessment-layout"
    top={<GameQuestionCard title="Spelling · Complete" subtitle={practiceOnly ? 'Separate repair practice · paper mark unchanged' : 'Raw practice marks · not a scaled SATs score'}><p>{correct}/{questions.length} marks</p></GameQuestionCard>}
    main={<div className="revision-results" data-workbench><h2>{previousPaper ? `Combined: ${previousPaper.marks + correct}/${previousPaper.maximum + questions.length} marks` : paper ? 'Your spellings' : 'Your forged runes'}</h2>{history.slice(reportPage * 3, reportPage * 3 + 3).map(item => <p key={item.word}><strong>{item.word}</strong><span>{item.correct ? 'Correct' : 'Practise again'}</span></p>)}</div>}
    bottom={<div className="revision-footer"><SecondaryActionButton disabled={reportPage === 0} onClick={() => setReportPage(previous => previous - 1)}>Previous</SecondaryActionButton><PrimaryActionButton onClick={collect}>{practiceOnly ? 'Return to paper' : 'Collect XP'}</PrimaryActionButton>{unseenRepairs.length ? <SecondaryActionButton onClick={() => setRepairRun(unseenRepairs)}>Repair</SecondaryActionButton> : null}<SecondaryActionButton disabled={(reportPage + 1) * 3 >= history.length} onClick={() => setReportPage(previous => previous + 1)}>Next</SecondaryActionButton></div>} />;

  const layout = keyboard ? ` spelling-compose${viewport.height < 390 || viewport.width < 350 ? ' spelling-short' : ''}${viewport.height < 244 && viewport.width >= 500 ? ' spelling-strip' : ''}` : '';
  return <GameScreenLayout className={`english-game-layout english-dictation-layout${layout}`} sceneMode="forge"
    quest={{ current: round, total: questions.length, correct }}
    production={<Folio action={!paper && !keyboard && !resolved && !applying && Boolean(answer.trim()) && {label:'Strike the anvil',move:'strike',perform:submit}} scene="spellbound_forge" paused={keyboard} progress={correct / questions.length} choice={answer.length}
      load={answer.trim() ? Math.min(.85, .2 + answer.length * .08) : 0} outcome={resolved ? isCorrect : null} />}
    top={<GameQuestionCard title={practiceOnly ? 'Spelling repair' : paper ? 'GPS Paper 2 · Spelling' : 'Spellbound Forge · Dictation'} subtitle={`Word ${round + 1}/${questions.length} · ${correct} mark${correct === 1 ? '' : 's'}`}>
      <p>{resolved ? `${isCorrect ? 'Correct!' : 'Correct spelling:'} ${active.word}` : 'Listen to the word, then forge its spelling.'}</p>
    </GameQuestionCard>}
    main={<div className="revision-written-main flex h-full min-h-0 flex-col gap-3">
      <div onPointerDown={keepTyping} onMouseDown={keepTyping} data-workbench data-word-id={active.id} data-forge-state={paper ? undefined : repairStatus === 'correct' ? 'forged' : resolved ? isCorrect ? 'forged' : 'retry' : answer.trim() ? 'ready' : 'waiting'} className="revision-dictation-bench">
        {!paper || resolved ? <p className="revision-rule-label">{active.rule}</p> : null}
        <p className="spelling-context">{keyboard && repairing ? `Compare with “${active.word}” from letter ${firstDifference}.` : active.domain === 'Y34' || active.domain === 'Y56' ? 'Listen for the whole word' : active.sentence.replace(new RegExp(`\\b${active.word}\\b`, 'ig'), '___')}</p>
        <button type="button" aria-label={speaking ? 'Stop audio' : 'Listen again'} className="sats-answer-btn revision-listen" onClick={speaking ? silence : listen}><ChoiceArtwork/><Volume2 aria-hidden="true" />{speaking ? 'Stop audio' : 'Listen again'}</button>
        <button type="button" className="sats-answer-btn revision-reader-toggle" onClick={() => { silence(); setReader(previous => !previous); }} disabled={resolved}><ChoiceArtwork />Adult reader</button>
        <label className="revision-answer-label"><span>{repairing ? (keyboard ? 'Repair your spelling' : `Compare from letter ${firstDifference}. Your first mark stays the same.`) : 'Your spelling'}</span><input ref={field} enterKeyHint="done"
          onFocus={() => setFocusSize(viewport)} onBlur={() => setFocusSize(null)} aria-label={repairing ? 'Repair your spelling' : 'Your spelling'} maxLength={40} autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="none" value={repairing ? repairAnswer : answer} disabled={repairing ? repairStatus === 'correct' : resolved}
          onChange={event => { if (repairing) { setRepairAnswer(event.target.value); setRepairStatus(null); } else setAnswer(event.target.value); }} onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) repairing ? checkRepair() : resolved ? next() : submit(); }}
          className={`revision-written-input ${repairing ? repairStatus ? repairStatus === 'correct' ? 'sats-answer-btn--correct' : 'sats-answer-btn--incorrect' : '' : resolved ? isCorrect ? 'sats-answer-btn--correct' : 'sats-answer-btn--incorrect' : ''}`} /></label>
        <div className="adventure-spelling-runes" aria-hidden="true" data-speaking={speaking}>{visualAnswer ? visualAnswer.slice(-14).split('').map((letter, index) => <span key={index}>{letter}</span>) : <><i /><i /><i /><i /><i /></>}</div>
        {resolved ? <p role="status" className="revision-rule-tip">{active.tip}</p> : null}
        {repairing && repairStatus ? <p role="status" className="revision-rule-tip">{repairStatus === 'correct' ? 'Repair complete. Your first-attempt mark is unchanged.' : 'Compare with the model and try again.'}</p> : null}
        {audioError || !supported ? <p role="status">{keyboard ? 'Hide keys to use Adult reader.' : audioError || 'No audio. Ask an adult to read.'}</p> : null}
      </div>
      <p className="revision-paper-note">{paper ? '20 dictated words · 20 marks · untimed practice' : 'Listen, spell, check the rule and try again.'}</p>
    </div>}
    bottom={<div className="revision-footer" onPointerDown={keepTyping} onMouseDown={keepTyping}>
      {keyboard ? <>
        <SecondaryActionButton onClick={dismissKeys}>Hide keys</SecondaryActionButton>
        <PrimaryActionButton disabled={!visualAnswer.trim()} onClick={repairing ? checkRepair : submit}>{repairing ? 'Check repair' : paper ? 'Submit' : 'Strike anvil'}</PrimaryActionButton>
      </> : <>
      <PrimaryActionButton disabled={applying || (!resolved && !answer.trim())} onClick={resolved ? next : submit}>{resolved ? paper ? 'Next' : 'Next rune' : paper ? 'Submit' : 'Strike anvil'}</PrimaryActionButton>
      {!paper && resolved && (isCorrect || repairStatus === 'correct') ? <SecondaryActionButton onClick={() => { silence(); setApplying(true); }}>Use word</SecondaryActionButton> : null}
      {!paper && resolved && !isCorrect ? <SecondaryActionButton onClick={() => { if (repairing) checkRepair(); else { setRepairAnswer(answer); setRepairing(true); setRepairStatus(null); } }} disabled={repairing && (!repairAnswer.trim() || repairStatus === 'correct')}>{repairing ? 'Check repair' : 'Repair'}</SecondaryActionButton> : null}
      <SecondaryActionButton onClick={() => { silence(); props.onBack(); }}>{practiceOnly ? 'Paper report' : 'Exit'}</SecondaryActionButton>
      </>}
    </div>}
    overlay={applying ? <WritingApplicationDialog title="Put your word to work" purpose={application.purpose} model={application.model} targetWord={active.word} onClose={() => setApplying(false)} />
      : reader && !resolved ? <AnswerReviewDialog title="Adult reader · hide from the learner" onClose={() => setReader(false)}><p>{active.word}. {active.sentence} {active.word}.</p></AnswerReviewDialog> : null}
  />;
};
export default SpellingDictationGame;
