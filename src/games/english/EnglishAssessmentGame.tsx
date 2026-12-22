import Folio from '../../folio/Folio';
import { Circle, CircleCheck, CircleX } from 'lucide-react';
import PaperChoiceList from '../../folio/PaperChoiceList';
import ChoiceArtwork from '../../../variants/matharia-shell/src/ChoiceArtwork';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import ReadingBookOverlay from '../../components/game-ui/ReadingBookOverlay';
import AnswerReviewDialog from '../../components/game-ui/AnswerReviewDialog';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import { normalizePassageQuote } from '../../utils/exactPassageQuote';
import PassageQuotePicker from '../../components/game-ui/PassageQuotePicker';
import type { RevisionGameProps, AssessmentQuestion } from '../../systems/content/english/assessment';
import { recordRevisionAttempt } from '../../systems/content/english/revisionProgress';
import { GPS_TOPICS } from '../../systems/content/english/gpsBank';
import { READING_TOPICS } from '../../systems/content/english/assessmentQuestions';
import { shuffle, shuffleOptionsWithAnswerIndex } from '../../utils/questionShuffle';
import { paginatePassage } from '../../utils/paginatePassage';
import { selectRepairQuestions } from '../../systems/content/english/repairExpedition';

type Props = RevisionGameProps & {
  title: string; questions: AssessmentQuestion[]; paper?: boolean;
  alternateMode?: { label: string; onClick: () => void };
  extraAction?: { label: string; onClick: () => void };
  repairPool?: AssessmentQuestion[]; practiceOnly?: boolean;
  onSectionComplete?: (marks: number, maximum: number) => void;
};
const starsFor = (ratio: number) => ratio >= .8 ? 3 : ratio >= .6 ? 2 : ratio >= .4 ? 1 : 0;

const EnglishAssessmentGame: React.FC<Props> = ({ title, questions, paper = false, alternateMode, extraAction, repairPool, practiceOnly = false, onSectionComplete, ...props }) => {
  const run = useMemo<AssessmentQuestion[]>(() => {
    const ordered: AssessmentQuestion[] = paper && questions.every(question => question.passage)
      ? shuffle<string>([...new Set<string>(questions.map(question => question.passage!.title))]).flatMap(title => shuffle<AssessmentQuestion>(questions.filter(question => question.passage?.title === title)))
      : shuffle<AssessmentQuestion>(questions);
    return ordered.map(question => {
      if (question.type === 'mcq') {
        const mixed = shuffleOptionsWithAnswerIndex(question.choices, question.answerIndex);
        return { ...question, choices: mixed.options, answerIndex: mixed.answerIndex };
      }
      if (question.type === 'evidence') {
        const order = shuffle(question.sentences.map((_, position) => position));
        return {
          ...question,
          sentences: order.map(position => question.sentences[position]),
          answerIndices: order.flatMap((position, newPosition) => question.answerIndices.includes(position) ? [newPosition] : []),
        };
      }
      return question;
    });
  }, [questions, paper]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [quote, setQuote] = useState('');
  const [marks, setMarks] = useState(0);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [result, setResult] = useState<number | null>(null);
  const [book, setBook] = useState(false);
  const [review, setReview] = useState(false);
  const [complete, setComplete] = useState(false);
  const [localLives, setLocalLives] = useState(3);
  const [summaryPage, setSummaryPage] = useState(0);
  const [highlights, setHighlights] = useState<Record<string, string[]>>({});
  const [breakdown, setBreakdown] = useState<Record<string, { earned: number; total: number }>>({});
  const [repairRun, setRepairRun] = useState<AssessmentQuestion[] | null>(null);
  const submitted = useRef(false);
  const finished = useRef(false);
  const failed = useRef(false);
  const question = run[index];
  const maximum = run.reduce((total, item) => total + item.marks, 0);
  const resolved = result !== null;
  const lives = props.sessionState?.lives ?? localLives;
  useEffect(() => {
    if (paper || complete || lives > 0 || failed.current) return;
    failed.current = true;
    emitMiniGameSessionEvent(props.sessionEvents, 'game_failed', { score: marks * 120, reason: 'lives' });
    props.onGameOver(marks * 120);
  }, [paper, complete, lives, marks, props.onGameOver, props.sessionEvents]);
  const toggle = (choice: number) => {
    if (resolved) return;
    if (question.type !== 'evidence') { setSelected([choice]); return; }
    setSelected(previous => previous.includes(choice) ? previous.filter(item => item !== choice)
      : previous.length < question.answerIndices.length ? [...previous, choice] : previous);
  };
  const model = question.type === 'mcq'
    ? `${question.choices[question.answerIndex]}\n\n${question.explanation ?? 'Check the supporting detail in the passage.'}`
    : question.type === 'quote' ? `Your selection: ${quote}\n\nExact quote: ${question.quote}`
      : question.answerIndices.map(answer => question.sentences[answer]).join('\n\n');
  const submit = () => {
    if (submitted.current || resolved) return;
    submitted.current = true;
    let earned = 0;
    if (question.type === 'mcq') earned = selected[0] === question.answerIndex ? question.marks : 0;
    else if (question.type === 'quote') earned = normalizePassageQuote(quote) === normalizePassageQuote(question.quote) ? question.marks : 0;
    else {
      const right = selected.filter(choice => question.answerIndices.includes(choice)).length;
      const wrong = selected.length - right;
      earned = Math.max(0, Math.min(question.marks, right - wrong));
    }
    const correct = earned === question.marks;
    setResult(earned);
    setMarks(previous => previous + earned);
    if (correct) setCorrectAnswers(previous => previous + 1);
    setBreakdown(previous => ({ ...previous, [question.domain]: {
      earned: (previous[question.domain]?.earned ?? 0) + earned,
      total: (previous[question.domain]?.total ?? 0) + question.marks,
    } }));
    if (!practiceOnly) recordRevisionAttempt(question.domain, correct);
    if (!paper && !props.sessionState && !correct) setLocalLives(previous => Math.max(0, previous - 1));
    emitMiniGameSessionEvent(props.sessionEvents, correct ? 'correct_answer' : 'incorrect_answer', {
      score: (marks + earned) * 120, metadata: { questionId: question.id, paper, revision: paper, marks: earned, maximum: question.marks },
    });
    emitMiniGameSessionEvent(props.sessionEvents, 'puzzle_complete', { score: (marks + earned) * 120, metadata: { questionId: question.id, marks: earned } });
  };
  const next = () => {
    if (!resolved || !submitted.current) return;
    submitted.current = false;
    if (index + 1 === run.length) { setComplete(true); return; }
    setIndex(previous => previous + 1); setSelected([]); setQuote(''); setResult(null); setReview(false); setBook(false); submitted.current = false;
  };
  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    if (onSectionComplete) { onSectionComplete(marks, maximum); return; }
    const stars = starsFor(marks / maximum);
    emitMiniGameSessionEvent(props.sessionEvents, 'game_complete', { score: marks * 120, stars, metadata: { marks, maximum, paper } });
    props.onVictory(stars, marks * 120);
  };
  const summary = Object.entries(breakdown) as [string, { earned: number; total: number }][];
  if (repairRun) return <EnglishAssessmentGame {...props} title="Repair expedition" questions={repairRun} paper practiceOnly sessionState={undefined} sessionEvents={undefined} onVictory={() => setRepairRun(null)} onGameOver={() => setRepairRun(null)} onBack={() => setRepairRun(null)} />;
  const availableRepairs = complete && paper && !practiceOnly && repairPool ? selectRepairQuestions(run, repairPool, breakdown) : [];
  if (complete) return <GameScreenLayout className="english-game-layout english-assessment-layout"
    top={<GameQuestionCard title={`${title} · Complete`} subtitle={practiceOnly ? 'Separate repair practice · paper mark unchanged' : 'Raw practice marks · not a scaled SATs score'}><p>{marks}/{maximum} marks · {Math.round(marks / maximum * 100)}%</p></GameQuestionCard>}
    main={<div className="revision-results" data-workbench><h2>Your revision report</h2>{summary.slice(summaryPage * 3, summaryPage * 3 + 3).map(([domain, value]) => <p key={domain}><strong>{READING_TOPICS[domain] ?? GPS_TOPICS[domain] ?? domain}</strong><span>{value.earned}/{value.total} marks</span></p>)}<p className="revision-result-advice">Replay to practise the areas you found difficult.</p></div>}
    bottom={<div className="revision-footer"><SecondaryActionButton disabled={summaryPage === 0} onClick={() => setSummaryPage(previous => previous - 1)}>Previous</SecondaryActionButton><PrimaryActionButton onClick={finish}>{practiceOnly ? 'Return to paper' : onSectionComplete ? 'Begin spelling' : 'Collect XP'}</PrimaryActionButton>{availableRepairs.length ? <SecondaryActionButton onClick={() => setRepairRun(availableRepairs)}>Repair</SecondaryActionButton> : null}<SecondaryActionButton disabled={(summaryPage + 1) * 3 >= summary.length} onClick={() => setSummaryPage(previous => previous + 1)}>Next</SecondaryActionButton></div>} />;

  const options = question.type === 'mcq' ? question.choices : question.type === 'evidence' ? question.sentences : [];
  const marked = question.passage ? highlights[question.passage.title] ?? [] : [];
  return <GameScreenLayout className="english-game-layout english-assessment-layout"
    quest={{ current: index, total: run.length, correct: correctAnswers }}
    top={<div key={question.id} style={book ? { visibility: 'hidden' } : undefined} className="revision-question-reader" role="region" aria-label="Current question and marks" tabIndex={0}><GameQuestionCard title={title} subtitle={`Question ${index + 1}/${run.length} · ${marks}/${maximum} marks`}>
      <p className="revision-question" data-length={question.question.length > 74 ? 'long' : undefined}>{question.question}</p>
      <p className="revision-question-meta" role="status">{resolved ? `${result}/${question.marks} mark${question.marks === 1 ? '' : 's'} · ${result === question.marks ? 'Correct!' : 'Tap Review.'}` : `${question.type === 'evidence' ? `Select ${question.answerIndices.length} ${question.answerIndices.length === 1 ? 'detail' : 'details'}` : question.prompt.replace(/ · \d marks?$/, '')} · ${question.marks} mark${question.marks === 1 ? '' : 's'}`}</p>
    </GameQuestionCard></div>}
    main={<div className="revision-assessment-main" data-question-id={question.id}>
      {question.passage ? <ReadingBookOverlay title={question.passage.title} isOpen={book} onOpen={() => setBook(true)} onClose={() => setBook(false)}
        markedCount={marked.length}
        pages={paginatePassage(question.passage.text, 105).map((text, page) => <div key={page} className="whitespace-pre-line"><p className="english-passage-guide">Tap a paragraph to mark evidence. Marks stay as you turn pages.</p>{text.split('\n\n').map((paragraph, paragraphIndex) => {
          const id = `${page}-${paragraphIndex}`;
          const selected = marked.includes(id);
          return <button key={id} type="button" data-button-skin="none" aria-pressed={selected} className={`english-passage-line block w-full text-left ${selected ? 'english-passage-line--marked' : ''}`} onClick={() => setHighlights(previous => ({ ...previous, [question.passage!.title]: selected ? marked.filter(mark => mark !== id) : [...marked, id] }))}>{paragraph}</button>;
        })}</div>)} /> : null}
      {question.type === 'quote' ? <PassageQuotePicker key={question.id} passage={question.passage.text}
        quote={question.quote} disabled={resolved || book || review} onSelect={setQuote} /> : <PaperChoiceList key={question.id} long={question.type === 'evidence' || options.some(option => option.length > 42)}>
        {options.map((option, choice) => {
          const correct = question.type === 'mcq' ? question.answerIndex === choice : question.type === 'evidence' && question.answerIndices.includes(choice);
          const state = resolved ? correct ? 'correct' : selected.includes(choice) ? 'incorrect' : '' : selected.includes(choice) ? 'selected' : '';
          const Mark = !state ? Circle : state === 'incorrect' ? CircleX : CircleCheck;
          return <button key={`${question.id}-${choice}`} type="button" aria-label={option} disabled={resolved || book || review}
            aria-description={resolved ? (correct ? 'Correct answer' : selected.includes(choice) ? 'Incorrect answer' : undefined) : undefined}
            aria-pressed={selected.includes(choice)} onClick={() => toggle(choice)}
            className={`sats-answer-btn ${state ? `sats-answer-btn--${state}` : ''}`}>
            <ChoiceArtwork fit="contain" />
            <Mark className="paper-answer-mark" size={18} strokeWidth={2.5} aria-hidden="true" />
            <span className="paper-answer-label">{option}</span>
          </button>;
        })}
      </PaperChoiceList>}
      {question.type === 'evidence' ? <p className="revision-paper-note">{selected.length} of {question.answerIndices.length} {question.answerIndices.length === 1 ? 'detail' : 'details'} selected</p> : null}
      <Folio className="folio-paper" progress={(index + Number(resolved)) / run.length}
        load={question.type === 'quote' ? Number(Boolean(quote)) : selected.length / (question.type === 'evidence' ? question.answerIndices.length : 1)}
        paused={book || review} outcome={resolved ? result === question.marks : null} sequence={index} />
      {paper ? <p className="revision-paper-note">Untimed practice · mistakes do not end the paper</p> : null}
    </div>}
    bottom={<div className="revision-footer">
      <PrimaryActionButton disabled={book || review || (!resolved && (question.type === 'quote' ? !quote : selected.length === 0))} onClick={resolved ? next : submit}>{resolved ? index + 1 === run.length ? 'Results' : 'Next' : 'Submit'}</PrimaryActionButton>
      {resolved ? <SecondaryActionButton disabled={book} onClick={() => setReview(true)}>Review</SecondaryActionButton> : alternateMode ? <SecondaryActionButton disabled={book} onClick={alternateMode.onClick}>{alternateMode.label}</SecondaryActionButton> : null}
      {extraAction ? <SecondaryActionButton disabled={book || review} onClick={extraAction.onClick}>{extraAction.label}</SecondaryActionButton> : null}
      <SecondaryActionButton onClick={props.onBack}>{practiceOnly ? 'Paper report' : 'Exit'}</SecondaryActionButton>
    </div>}
    overlay={review ? <AnswerReviewDialog title="Answer review" onClose={() => setReview(false)}>{model}</AnswerReviewDialog> : null}
  />;
};
export default EnglishAssessmentGame;
