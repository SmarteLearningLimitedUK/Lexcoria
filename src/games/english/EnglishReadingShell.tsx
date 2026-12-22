import Folio from '../../folio/Folio';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { clearGameplayTimeout, setGameplayTimeout } from '../../platform/gameplayTimeout';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard, FeedbackStrip } from '../../components/game-ui/GameUiKit';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { GameplaySessionEventHandlers, GameplaySessionState } from '../../app/gameplaySessionContract';
import { shuffle, shuffleOptionsWithAnswerIndex } from '../../utils/questionShuffle';
import ReadingBookOverlay from '../../components/game-ui/ReadingBookOverlay';
import PassageQuotePicker from '../../components/game-ui/PassageQuotePicker';
import { paginatePassage } from '../../utils/paginatePassage';
import { splitPassageSentences } from '../../utils/splitPassageSentences';
import { containsPassageQuote, normalizePassageQuote } from '../../utils/exactPassageQuote';
import { useDragCast } from '../../components/game-ui/useDragCast';
import { Archive, Check } from 'lucide-react';
import './campaign-setpieces.css';

export type EnglishReadingQuestion = {
  id: string;
  prompt: string;
  question: string;
  choices: string[];
  answerIndex: number;
};

export type EnglishReadingShellLayoutPreset = 'standard' | 'text-detective';

type EnglishReadingShellProps = {
  title: string;
  levelId: number;
  storyTitle: string;
  storyPages: string[];
  questions: EnglishReadingQuestion[];
  layoutPreset?: EnglishReadingShellLayoutPreset;
  onVictory: (stars: number, xpGained: number) => void;
  onGameOver: (xpGained: number) => void;
  onBack: () => void;
  sessionState?: GameplaySessionState;
  sessionEvents?: GameplaySessionEventHandlers;
};

const MAX_LIVES = 3;
const starsForAccuracy = (correct: number, total: number, lives: number) => {
  const accuracy = total > 0 ? correct / total : 0;
  if (accuracy >= 0.9 && lives >= 2) return 3;
  if (accuracy >= 0.7) return 2;
  return 1;
};

const EnglishReadingShell: React.FC<EnglishReadingShellProps> = ({
  title,
  storyTitle,
  storyPages,
  questions,
  layoutPreset = 'standard',
  onVictory,
  onGameOver,
  onBack,
  sessionState,
  sessionEvents,
}) => {
  const [status, setStatus] = useState<'playing' | 'resolved' | 'complete' | 'gameover'>('playing');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState<string>('');
  const [localLives, setLocalLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const pendingAdvance=useRef<number | undefined>(undefined);
  const submitted=useRef(false);
  useEffect(()=>()=>clearGameplayTimeout(pendingAdvance.current),[]);
  const [isBookOpen, setIsBookOpen] = useState(false);
  const [highlightedLines, setHighlightedLines] = useState<number[]>([]);
  const [copyMode, setCopyMode] = useState(false);
  const [copiedAnswer, setCopiedAnswer] = useState('');
  const [lastCorrect, setLastCorrect] = useState(false);

  const sessionQuestions = useMemo(() => {
    const randomized = shuffle<EnglishReadingQuestion>(questions);
    return randomized.map((question) => {
      const shuffled = shuffleOptionsWithAnswerIndex(question.choices, question.answerIndex);
      return { ...question, choices: shuffled.options, answerIndex: shuffled.answerIndex };
    });
  }, [questions]);

  const activeQuestion = sessionQuestions[Math.min(questionIndex, Math.max(0, sessionQuestions.length - 1))];
  const expectedQuote = activeQuestion ? activeQuestion.choices[activeQuestion.answerIndex] : '';
  const detective = layoutPreset === 'text-detective';
  const quoteWords = expectedQuote.trim().split(/\s+/).length;
  const canCopy = layoutPreset === 'text-detective' && Boolean(expectedQuote) && quoteWords <= 12 && containsPassageQuote(storyPages.join(' '), expectedQuote);
  const lives = sessionState?.lives ?? localLives;
  const timeLeft = sessionState?.timeLeft;

  useEffect(() => {
    if (sessionState) {
      if (sessionState.lives <= 0) {
        setStatus('gameover');
        emitMiniGameSessionEvent(sessionEvents, 'game_failed', {
          score,
          reason: 'lives',
          metadata: { questionId: activeQuestion?.id, questionIndex },
        });
        onGameOver(score);
      }
      return;
    }

    if (lives <= 0) {
      setStatus('gameover');
      emitMiniGameSessionEvent(sessionEvents, 'game_failed', {
        score,
        reason: 'lives',
        metadata: { questionId: activeQuestion?.id, questionIndex },
      });
      onGameOver(score);
    }
  }, [activeQuestion?.id, lives, onGameOver, questionIndex, score, sessionEvents, sessionState]);

  const resetForNext = useCallback(() => {
    submitted.current = false;
    setSelectedIndex(null);
    setLocked(false);
    setFeedback('');
    setCopyMode(false);
    setCopiedAnswer('');
    setLastCorrect(false);
    setStatus('playing');
  }, []);

  const queueAdvance = useCallback((nextQuestionIndex: number, nextCorrect: number, nextScore: number, nextLives: number) => {
    pendingAdvance.current = setGameplayTimeout(() => {
      if (nextLives <= 0) return;

      if (nextQuestionIndex >= questions.length) {
        setStatus('complete');
        const earnedStars = starsForAccuracy(nextCorrect, questions.length, nextLives);
        emitMiniGameSessionEvent(sessionEvents, 'game_complete', {
          score: nextScore,
          stars: earnedStars,
          metadata: { correct: nextCorrect, total: questions.length },
        });
        onVictory(earnedStars, nextScore);
        return;
      }

      setQuestionIndex(nextQuestionIndex);
      resetForNext();
    }, 1200);
  }, [onVictory, questions.length, resetForNext, sessionEvents]);

  const handleSubmit = useCallback((submittedIndex?: number) => {
    const answerIndex = submittedIndex ?? selectedIndex;
    if (!activeQuestion || locked || submitted.current || isBookOpen || (copyMode ? !copiedAnswer.trim() : answerIndex === null)) return;
    if (copyMode && normalizePassageQuote(copiedAnswer) !== normalizePassageQuote(expectedQuote) && containsPassageQuote(storyPages.join(' '), copiedAnswer)) {
      setFeedback('That quote is in the passage. Check whether it answers the question, or switch to Choices.');
      return;
    }
    submitted.current = true;
    setLocked(true);

    const isCorrect = copyMode ? normalizePassageQuote(copiedAnswer) === normalizePassageQuote(expectedQuote) : answerIndex === activeQuestion.answerIndex;
    setLastCorrect(isCorrect);
    const nextScore = score + (isCorrect ? 140 : 0);
    setScore(nextScore);

    const nextCorrect = correctCount + (isCorrect ? 1 : 0);
    const nextLives = Math.max(0, lives - (isCorrect ? 0 : 1));
    const nextQuestionIndex = questionIndex + 1;

    if (isCorrect) {
      setCorrectCount((prev) => prev + 1);
      setFeedback(layoutPreset === 'text-detective' ? 'Clue solved! The answer is in the case file.' : 'Good reading.');
      emitMiniGameSessionEvent(sessionEvents, 'correct_answer', {
        score: nextScore,
        metadata: { questionId: activeQuestion.id, questionIndex },
      });
    } else {
      setFeedback(`Not quite. The correct answer was ${activeQuestion.choices[activeQuestion.answerIndex]}.`);
      emitMiniGameSessionEvent(sessionEvents, 'incorrect_answer', {
        score: nextScore,
        metadata: { questionId: activeQuestion.id, questionIndex },
      });
      if (!sessionState) {
        setLocalLives((prev) => Math.max(0, prev - 1));
      }
    }

    emitMiniGameSessionEvent(sessionEvents, 'puzzle_complete', {
      score: nextScore,
      metadata: { questionId: activeQuestion.id, questionIndex, correct: isCorrect },
    });

    setStatus('resolved');
    queueAdvance(nextQuestionIndex, nextCorrect, nextScore, sessionState ? lives : nextLives);
  }, [activeQuestion, copiedAnswer, copyMode, correctCount, expectedQuote, isBookOpen, layoutPreset, lives, locked, questionIndex, queueAdvance, score, selectedIndex, sessionEvents, sessionState, storyPages]);

  const headerSubtitle = useMemo(() => (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="font-black text-white/90">
        Question {Math.min(questionIndex + 1, sessionQuestions.length)}/{sessionQuestions.length}
      </span>
      <span className="font-black text-white/80">
        Lives: {lives}
      </span>
    </div>
  ), [lives, questionIndex, sessionQuestions.length]);

  const isResolved = status === 'resolved' || status === 'complete' || status === 'gameover';
  const canSubmit = status === 'playing' && (copyMode ? Boolean(copiedAnswer.trim()) : selectedIndex !== null) && !locked;
  const passagePages = storyPages.flatMap((page) => paginatePassage(page));
  const { bindChoice, dragToken } = useDragCast({
    targetSelector: detective ? '.detective-file-slot' : '.lexcoria-scene-book',
    disabled: status !== 'playing' || locked || isBookOpen || copyMode,
    onSelect: setSelectedIndex,
    onCast: (index) => {
      setSelectedIndex(index);
      handleSubmit(index);
    },
  });

  return (
    <GameScreenLayout
      className={`english-game-layout english-reading-layout${copyMode ? ' detective-quote-layout' : ''}`}
      production={<Folio action={canSubmit && !isBookOpen && {label:"Focus the lens",move:'lift',perform:handleSubmit}} load={selectedIndex !== null || copiedAnswer ? 1 : 0} choice={selectedIndex ?? -1}
        progress={correctCount / sessionQuestions.length} paused={isBookOpen} />}
      showEncounter={!copyMode}
      quest={{ current: questionIndex, total: sessionQuestions.length, correct: correctCount }}
      onCast={copyMode ? undefined : () => handleSubmit()}
      castReady={canSubmit && !isBookOpen}
      main={(
        <div data-drag-stage data-question-id={activeQuestion?.id} className={`relative flex h-full min-h-0 flex-col gap-3 overflow-hidden pb-1 md:gap-4 ${detective ? 'detective-case' : ''}`}>
          <ReadingBookOverlay
            title={storyTitle}
            isOpen={isBookOpen}
            onOpen={() => setIsBookOpen(true)}
            onClose={() => setIsBookOpen(false)}
            markedCount={highlightedLines.length}
            launchLabel={layoutPreset === 'text-detective' ? 'Open case file' : undefined}
            progressLabel={layoutPreset === 'text-detective' ? `${correctCount}/${sessionQuestions.length} clues solved` : undefined}
            pages={passagePages.map((page, pageIndex) => (
              <div key={`${storyTitle}-${pageIndex}`}>
                <p className="english-passage-guide">Tap a sentence to mark a clue. Your marks stay as you turn pages.</p>
                {page.split('\n').flatMap(line => line.trim() ? splitPassageSentences(line) : ['']).map((line, lineIndex) => {
                  const markIndex = pageIndex * 1000 + lineIndex;
                  return line.trim() ? (
                    <button
                      key={markIndex}
                      type="button"
                      data-button-skin="none"
                      className={`english-passage-line ${highlightedLines.includes(markIndex) ? 'english-passage-line--marked' : ''}`}
                      aria-pressed={highlightedLines.includes(markIndex)}
                      onClick={() => setHighlightedLines((previous) => (
                        previous.includes(markIndex) ? previous.filter((entry) => entry !== markIndex) : [...previous, markIndex]
                      ))}
                    >
                      {line}
                    </button>
                  ) : <div key={markIndex} className="english-passage-break" aria-hidden="true" />;
                })}
              </div>
            ))}
          />

          <GameQuestionCard title={title} subtitle={headerSubtitle}>
            <div className="space-y-2">
              {!detective ? <div className="text-[10px] font-black uppercase tracking-[0.22em] text-cyan-100/75">
                {activeQuestion?.prompt}
              </div> : null}
              <div className="text-base font-semibold text-white md:text-lg">
                {activeQuestion?.question}
              </div>
              {copyMode && feedback ? <p className="detective-quote-feedback" role="status">{feedback}</p> : null}
            </div>
          </GameQuestionCard>
          {detective && !copyMode ? <div className="detective-file-slot" data-file-state={isResolved ? lastCorrect ? 'filed' : 'rejected' : selectedIndex !== null ? 'loaded' : 'empty'} data-workbench>
            <Archive aria-hidden="true" /><strong>{isResolved ? lastCorrect ? 'Clue filed!' : 'Check the ticked clue' : selectedIndex === null ? 'Drop clue here' : 'Clue ready'}</strong>
            <span className="sr-only" role="status">{feedback}</span>
            <div className="detective-case-tabs" aria-label={`${correctCount} clues filed`}>{sessionQuestions.map((question, index) => <i key={question.id} data-filed={index < correctCount}>{index < correctCount ? <Check aria-hidden="true" /> : null}</i>)}</div>
          </div> : null}

          {copyMode ? <PassageQuotePicker key={activeQuestion.id} passage={storyPages.join('\n\n')} quote={expectedQuote} disabled={locked || isBookOpen} onSelect={setCopiedAnswer} /> : <div className="grid grid-cols-2 gap-2 md:gap-3">
            {(activeQuestion?.choices ?? []).map((choice, index) => {
              const isSelected = selectedIndex === index;
              const isCorrect = activeQuestion ? index === activeQuestion.answerIndex : false;
              const showCorrect = isResolved && isCorrect;
              const showIncorrect = isResolved && isSelected && !isCorrect;

              const surfaceClass = showCorrect
                ? 'sats-answer-btn--correct'
                : showIncorrect
                  ? 'sats-answer-btn--incorrect'
                  : isSelected
                    ? 'sats-answer-btn--selected'
                    : '';

              return (
                <button
                  key={`${activeQuestion?.id ?? 'q'}-${choice}`}
                  type="button"
                  disabled={locked || status !== 'playing'}
                  {...bindChoice(index, choice)}
                  className={[
                    'sats-answer-btn',
                    'lexcoria-draggable-choice',
                    'transition-[transform,filter] duration-150',
                    'disabled:cursor-not-allowed disabled:opacity-70',
                    surfaceClass,
                  ].join(' ')}
                >
                  {!detective ? <div className="text-xs font-black uppercase tracking-[0.18em] text-cyan-100/70">
                    Option {index + 1}
                  </div> : null}
                  <div className="mt-1 text-lg font-black text-white md:text-xl">
                    {detective && showCorrect ? <Check className="detective-proof" aria-label="Correct" /> : null}{choice}
                  </div>
                </button>
              );
            })}
          </div>}
          {dragToken}

          {feedback && !copyMode && !detective ? (
            <FeedbackStrip tone={status === 'resolved' && lastCorrect ? 'success' : 'neutral'}>
              {feedback}
            </FeedbackStrip>
          ) : null}
        </div>
      )}
      bottom={(
        <div className="flex w-full flex-col gap-2 md:flex-row md:gap-3">
          <PrimaryActionButton
            onClick={status === 'playing' ? handleSubmit : undefined}
            disabled={!canSubmit || isBookOpen}
            className="h-14 w-full rounded-2xl text-base md:h-16 md:flex-1 md:text-lg"
          >
            {status === 'playing' ? detective ? 'File clue' : 'Submit' : detective ? lastCorrect ? 'Solved!' : 'Clue missed' : '...'}
          </PrimaryActionButton>
          {canCopy ? <SecondaryActionButton disabled={locked || isBookOpen} onClick={() => {
            setCopiedAnswer('');
            setFeedback('');
            setCopyMode(previous => !previous);
          }}>{copyMode ? 'Choices' : 'Copy answer'}</SecondaryActionButton> : null}
          <SecondaryActionButton
            onClick={onBack}
            className="h-14 w-full rounded-2xl text-base md:h-16 md:w-auto md:px-8 md:text-lg"
          >
            Exit
          </SecondaryActionButton>
        </div>
      )}
    />
  );
};

export default EnglishReadingShell;
