import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import AnswerReviewDialog from '../../components/game-ui/AnswerReviewDialog';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import { makeSpellingRun, SPELLING_RULES } from '../../systems/content/english/spellingBank';
import { recordRevisionAttempt, readRevisionProgress } from '../../systems/content/english/revisionProgress';
import type { RevisionGameProps } from '../../systems/content/english/assessment';

type Props = RevisionGameProps & { paper?: boolean; alternateMode?: { label: string; onClick: () => void } };
const SpellingDictationGame: React.FC<Props> = ({ paper = false, alternateMode, ...props }) => {
  const [domain, setDomain] = useState('all');
  const [menu, setMenu] = useState(false);
  const [page, setPage] = useState(0);
  const [round, setRound] = useState(0);
  const [answer, setAnswer] = useState('');
  const [correct, setCorrect] = useState(0);
  const [resolved, setResolved] = useState(false);
  const [reader, setReader] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [replay, setReplay] = useState(0);
  const [complete, setComplete] = useState(false);
  const [history, setHistory] = useState<{ word: string; correct: boolean }[]>([]);
  const [reportPage, setReportPage] = useState(0);
  const [localLives, setLocalLives] = useState(3);
  const submittedRef = useRef(false);
  const finishedRef = useRef(false);
  const failedRef = useRef(false);
  const questions = useMemo(() => makeSpellingRun(paper ? 'all' : domain, paper ? 20 : 10), [domain, paper, replay]);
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
    utterance.onerror = event => { setSpeaking(false); if (event.error !== 'canceled' && event.error !== 'interrupted') setAudioError('Audio could not play. Use Reader mode with an adult.'); };
    setAudioError(''); setSpeaking(true);
    try { window.speechSynthesis.speak(utterance); }
    catch { setSpeaking(false); setAudioError('Audio could not play. Use Reader mode with an adult.'); }
  };
  const next = () => {
    if (!resolved || !submittedRef.current) return;
    submittedRef.current = false;
    silence(); setReader(false);
    if (round + 1 === questions.length) {
      setComplete(true);
      return;
    }
    setRound(previous => previous + 1); setAnswer(''); setResolved(false); submittedRef.current = false;
  };
  const submit = () => {
    if (submittedRef.current || resolved || !answer.trim()) return;
    submittedRef.current = true;
    silence(); setReader(false); setResolved(true);
    const score = correct + Number(isCorrect);
    setCorrect(score); recordRevisionAttempt(active.domain, isCorrect);
    if (!paper && !isCorrect && !props.sessionState) setLocalLives(previous => Math.max(0, previous - 1));
    setHistory(previous => [...previous, { word: active.word, correct: isCorrect }]);
    emitMiniGameSessionEvent(props.sessionEvents, isCorrect ? 'correct_answer' : 'incorrect_answer', { score: score * 120, metadata: { questionId: active.id, spelling: true, paper, revision: paper } });
  };
  const choices = [...SPELLING_RULES.map(rule => ({ domain: rule.domain, label: rule.label })), { domain: 'Y34', label: 'Years 3–4 statutory words' }, { domain: 'Y56', label: 'Years 5–6 statutory words' }];
  const progress = readRevisionProgress();
  const collect = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const accuracy = correct / questions.length;
    const stars = accuracy >= .8 ? 3 : accuracy >= .6 ? 2 : accuracy >= .4 ? 1 : 0;
    emitMiniGameSessionEvent(props.sessionEvents, 'game_complete', { score: correct * 120, stars, metadata: { marks: correct, maximum: questions.length, paper } });
    props.onVictory(stars, correct * 120);
  };
  if (complete) return <GameScreenLayout className="english-game-layout english-assessment-layout"
    top={<GameQuestionCard title="Spelling · Complete" subtitle="Raw practice marks · not a scaled SATs score"><p>{correct}/{questions.length} marks</p></GameQuestionCard>}
    main={<div className="revision-results" data-workbench><h2>Your spellings</h2>{history.slice(reportPage * 3, reportPage * 3 + 3).map(item => <p key={item.word}><strong>{item.word}</strong><span>{item.correct ? 'Correct' : 'Practise again'}</span></p>)}</div>}
    bottom={<div className="revision-footer"><SecondaryActionButton disabled={reportPage === 0} onClick={() => setReportPage(previous => previous - 1)}>Previous</SecondaryActionButton><PrimaryActionButton onClick={collect}>Collect XP</PrimaryActionButton><SecondaryActionButton disabled={(reportPage + 1) * 3 >= history.length} onClick={() => setReportPage(previous => previous + 1)}>Next</SecondaryActionButton></div>} />;
  if (menu) return <GameScreenLayout className="english-game-layout english-topic-layout"
    top={<GameQuestionCard title="Spellbound Forge · Trails"><p>Choose a rule or statutory word list.</p></GameQuestionCard>}
    main={<div className="revision-topic-grid grid grid-cols-2 gap-2">{choices.slice(page * 4, page * 4 + 4).map(rule => <button key={rule.domain} className="sats-answer-btn" onClick={() => {
      silence(); submittedRef.current = false; setHistory([]); setDomain(rule.domain); setReplay(previous => previous + 1); setRound(0); setCorrect(0); setResolved(false); setAnswer(''); setReader(false); setMenu(false);
    }}><small>{rule.domain}</small><strong>{rule.label}</strong><span>{progress[rule.domain]?.attempts ? `${progress[rule.domain].correct}/${progress[rule.domain].attempts} correct` : 'New trail'}</span></button>)}</div>}
    bottom={<div className="flex gap-2"><SecondaryActionButton disabled={page === 0} onClick={() => setPage(previous => previous - 1)}>Previous</SecondaryActionButton><PrimaryActionButton onClick={() => {
      submittedRef.current = false; setHistory([]); setDomain('all'); setReplay(previous => previous + 1); setRound(0); setCorrect(0); setResolved(false); setAnswer(''); setMenu(false);
    }}>Mixed</PrimaryActionButton><SecondaryActionButton disabled={(page + 1) * 4 >= choices.length} onClick={() => setPage(previous => previous + 1)}>Next</SecondaryActionButton><SecondaryActionButton onClick={() => setMenu(false)}>Back</SecondaryActionButton></div>} />;

  return <GameScreenLayout className="english-game-layout english-dictation-layout" sceneMode="forge"
    quest={{ current: round, total: questions.length, correct }}
    top={<GameQuestionCard title={paper ? 'GPS Paper 2 · Spelling' : 'Spellbound Forge · Dictation'} subtitle={`Word ${round + 1}/${questions.length} · ${correct} mark${correct === 1 ? '' : 's'}`}>
      <p>{resolved ? `${isCorrect ? 'Correct!' : 'Correct spelling:'} ${active.word}` : 'Listen to the word, then forge its spelling.'}</p>
    </GameQuestionCard>}
    main={<div className="revision-written-main flex h-full min-h-0 flex-col gap-3">
      <div data-workbench data-word-id={active.id} className="revision-dictation-bench">
        <p className="revision-rule-label">{active.rule}</p>
        <p>{domain === 'Y34' || domain === 'Y56' ? 'Single-word statutory practice' : active.sentence.replace(new RegExp(`\\b${active.word}\\b`, 'ig'), '___')}</p>
        <button type="button" aria-label={speaking ? 'Stop audio' : 'Listen again'} className="sats-answer-btn revision-listen" onClick={speaking ? silence : listen}><Volume2 aria-hidden="true" />{speaking ? 'Stop audio' : 'Listen again'}</button>
        <button type="button" className="revision-reader-toggle" onClick={() => { silence(); setReader(previous => !previous); }} disabled={resolved}>Adult reader</button>
        <label className="revision-answer-label">Your spelling<input aria-label="Your spelling" maxLength={40} autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="none" value={answer} disabled={resolved}
          onChange={event => setAnswer(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') resolved ? next() : submit(); }}
          className={`revision-written-input ${resolved ? isCorrect ? 'sats-answer-btn--correct' : 'sats-answer-btn--incorrect' : ''}`} /></label>
        <div className="adventure-spelling-runes" aria-hidden="true" data-speaking={speaking}>{answer ? answer.slice(-14).split('').map((letter, index) => <span key={index}>{letter}</span>) : <><i /><i /><i /><i /><i /></>}</div>
        {resolved ? <p role="status" className="revision-rule-tip">{active.tip}</p> : null}
        {audioError || !supported ? <p role="status">{audioError || 'Use Reader mode with an adult if this browser has no speech.'}</p> : null}
      </div>
      <p className="revision-paper-note">{paper ? '20 dictated words · 20 marks · untimed practice' : 'Listen, spell, check the rule and try again.'}</p>
    </div>}
    bottom={<div className="revision-footer">
      <PrimaryActionButton disabled={!resolved && !answer.trim()} onClick={resolved ? next : submit}>{resolved ? 'Next' : 'Submit'}</PrimaryActionButton>
      {!paper ? <SecondaryActionButton onClick={() => { silence(); setMenu(true); }} disabled={resolved}>Rules</SecondaryActionButton> : null}
      {alternateMode ? <SecondaryActionButton onClick={() => { silence(); alternateMode.onClick(); }}>{alternateMode.label}</SecondaryActionButton> : null}
      <SecondaryActionButton onClick={() => { silence(); props.onBack(); }}>Exit</SecondaryActionButton>
    </div>}
    overlay={reader && !resolved ? <AnswerReviewDialog title="Adult reader · hide from the learner" onClose={() => setReader(false)}><p>{active.word}. {active.sentence} {active.word}.</p></AnswerReviewDialog> : null}
  />;
};
export default SpellingDictationGame;
