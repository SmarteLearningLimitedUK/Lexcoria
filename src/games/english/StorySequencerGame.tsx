import Folio from '../../folio/Folio';
import ChoiceArtwork from '../../../variants/matharia-shell/src/ChoiceArtwork';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { setGameplayTimeout, clearGameplayTimeout } from '../../platform/gameplayTimeout';
import GameScreenLayout from '../../components/game-ui/GameScreenLayout';
import { GameQuestionCard } from '../../components/game-ui/GameUiKit';
import { PrimaryActionButton, SecondaryActionButton } from '../../layout/ScreenPrimitives';
import { emitMiniGameSessionEvent } from '../../app/gameplaySessionContract';
import type { GameplaySessionEventHandlers, GameplaySessionState } from '../../app/gameplaySessionContract';
import { shuffle, shuffleAvoidingOrder } from '../../utils/questionShuffle';
import { STORY_SEQUENCER_QUESTIONS } from '../../systems/content/english/satsSpec';
import ReadingBookOverlay from '../../components/game-ui/ReadingBookOverlay';
import { paginatePassage } from '../../utils/paginatePassage';
import { useMissionDrag } from '../../components/game-ui/useMissionDrag';
import './campaign-setpieces.css';

type StorySequencerGameProps = {
  levelId: number;
  avatarId: string;
  useSharedTopHud?: boolean;
  isPractice?: boolean;
  gameTitle?: string;
  onVictory: (stars: number, xpGained: number) => void;
  onGameOver: (xpGained: number) => void;
  onBack: () => void;
  sessionState?: GameplaySessionState;
  sessionEvents?: GameplaySessionEventHandlers;
};

const MAX_LIVES = 3;
const emptyTimeline = () => Array<number | null>(4).fill(null);

const starsForAccuracy = (correct: number, total: number, lives: number) => {
  const accuracy = total > 0 ? correct / total : 0;
  if (accuracy >= 0.9 && lives >= 2) return 3;
  if (accuracy >= 0.7) return 2;
  return 1;
};

type SessionSequencerQuestion = {
  id: string;
  passageTitle: string;
  passageText: string;
  prompt: string;
  questionText: string;
  events: string[];
  correctOrderByEventId: number[];
  causeQuestion: string;
  causeOptions: string[];
  correctCause: string;
  difficulty: number;
};

const StorySequencerGame: React.FC<StorySequencerGameProps> = ({
  onVictory,
  onGameOver,
  onBack,
  sessionState,
  sessionEvents,
}) => {
  const sessionQuestions = useMemo<SessionSequencerQuestion[]>(() => (
    shuffle(STORY_SEQUENCER_QUESTIONS).slice(0, 3).map((q) => {
      const ids = [0, 1, 2, 3];
      const shuffledIds = shuffleAvoidingOrder(ids, q.correctOrder);
      const events = shuffledIds.map((id) => q.events[id]);
      const correctOrderByEventId = q.correctOrder.map((id) => shuffledIds.indexOf(id));
      return {
        id: q.id,
        passageTitle: q.passageTitle,
        passageText: q.passageText,
        prompt: q.prompt,
        questionText: q.questionText,
        events,
        correctOrderByEventId,
        causeQuestion: q.causeQuestion,
        causeOptions: shuffle(q.causeOptions),
        correctCause: q.causeOptions[0],
        difficulty: q.difficulty,
      };
    })
  ), []);

  const [status, setStatus] = useState<'playing' | 'resolved' | 'complete' | 'gameover'>('playing');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOrder, setSelectedOrder] = useState(emptyTimeline);
  const [pickedEvent, setPickedEvent] = useState<number | null>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState<string>('');
  const [localLives, setLocalLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [isBookOpen, setIsBookOpen] = useState(false);
  const [reasoning, setReasoning] = useState(false);
  const [cause, setCause] = useState<string | null>(null);
  const advanceRef = useRef<number | null>(null);
  useEffect(() => () => { if (advanceRef.current !== null) clearGameplayTimeout(advanceRef.current); }, []);

  const activeQuestion = sessionQuestions[Math.min(questionIndex, Math.max(0, sessionQuestions.length - 1))];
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
    setSelectedOrder(emptyTimeline());
    setPickedEvent(null);
    setLocked(false);
    setFeedback('');
    setReasoning(false);
    setCause(null);
    setStatus('playing');
  }, []);

  const queueAdvance = useCallback((nextQuestionIndex: number, nextCorrect: number, nextScore: number, nextLives: number) => {
    advanceRef.current = setGameplayTimeout(() => {
      if (nextLives <= 0) return;

      if (nextQuestionIndex >= sessionQuestions.length) {
        setStatus('complete');
        const earnedStars = starsForAccuracy(nextCorrect, sessionQuestions.length, nextLives);
        emitMiniGameSessionEvent(sessionEvents, 'game_complete', {
          score: nextScore,
          stars: earnedStars,
          metadata: { correct: nextCorrect, total: sessionQuestions.length },
        });
        onVictory(earnedStars, nextScore);
        return;
      }

      setQuestionIndex(nextQuestionIndex);
      resetForNext();
    }, 1200);
  }, [onVictory, resetForNext, sessionEvents, sessionQuestions.length]);

  const isResolved = status === 'resolved' || status === 'complete' || status === 'gameover';
  const canSubmit = status === 'playing' && (reasoning ? cause !== null : selectedOrder.every(event => event !== null)) && !locked;

  const placeEvent = (eventIndex: number, slot: number) => {
    setSelectedOrder(previous => {
      const next = [...previous];
      const oldSlot = next.indexOf(eventIndex);
      if (oldSlot !== -1) next[oldSlot] = slot === -1 ? null : next[slot];
      if (slot !== -1) next[slot] = eventIndex;
      return next;
    });
    setPickedEvent(null);
  };

  const { bind, overlay } = useMissionDrag(
    timelineRef, locked || status !== 'playing' || reasoning || isBookOpen, placeEvent,
  );

  const handleSubmit = useCallback(() => {
    if (!activeQuestion || !canSubmit) return;
    if (!reasoning) { setReasoning(true); setPickedEvent(null); return; }
    setLocked(true);

    const expected = activeQuestion.correctOrderByEventId.join(',');
    const actual = selectedOrder.join(',');
    const isCorrect = expected === actual && cause === activeQuestion.correctCause;

    const nextScore = score + (isCorrect ? 200 : 0);
    setScore(nextScore);
    const nextCorrect = correctCount + (isCorrect ? 1 : 0);
    setCorrectCount(nextCorrect);

    const nextLives = sessionState ? lives : Math.max(0, lives - (isCorrect ? 0 : 1));
    if (!sessionState && !isCorrect) setLocalLives(nextLives);

    setFeedback(isCorrect ? 'Correct order and cause!' : `Check the timeline and clue: ${activeQuestion.correctCause}`);
    setStatus('resolved');

    emitMiniGameSessionEvent(sessionEvents, isCorrect ? 'correct_answer' : 'incorrect_answer', {
      score: nextScore,
      metadata: { questionId: activeQuestion.id, questionIndex },
    });
    emitMiniGameSessionEvent(sessionEvents, 'puzzle_complete', {
      score: nextScore,
      metadata: { questionId: activeQuestion.id, questionIndex, correct: isCorrect },
    });

    queueAdvance(questionIndex + 1, nextCorrect, nextScore, nextLives);
  }, [activeQuestion, canSubmit, cause, correctCount, lives, questionIndex, queueAdvance, reasoning, score, selectedOrder, sessionEvents, sessionState]);

  return (
    <GameScreenLayout
      quest={{ current: questionIndex, total: sessionQuestions.length, correct: correctCount }}
      showEncounter={false}
      mainClassName="h-full"
      main={(
        <div ref={timelineRef} data-sequence-stage={reasoning ? 'cause' : 'order'} className="story-dispatch-field">
          <div className="story-dispatch-mission">
          <GameQuestionCard title={`Dispatch ${questionIndex + 1} of ${sessionQuestions.length}`}>
            <p role={feedback ? 'status' : undefined}>
              {feedback || (reasoning ? activeQuestion?.causeQuestion : 'Load the events in order.')}
            </p>
          </GameQuestionCard>
          <Folio action={canSubmit && !isBookOpen && {label:reasoning?'Lock the cargo':'Launch the ship',move:reasoning?'pull':'launch',perform:handleSubmit}}
            className="folio-flex" progress={correctCount / sessionQuestions.length} paused={isBookOpen}
            load={selectedOrder.filter(event => event !== null).length / selectedOrder.length} choice={pickedEvent ?? -1} />
          </div>

          <div className="story-dispatch-workspace">
          <div data-workbench className="lexcoria-sequence-rail story-playback-rail" data-playback={reasoning} data-outcome={isResolved ? selectedOrder.join(',') === activeQuestion?.correctOrderByEventId.join(',') ? 'correct' : 'incorrect' : 'playing'} role="group" aria-label="Story timeline">
            {Array.from({ length: 4 }, (_, position) => {
              const eventIndex = isResolved ? activeQuestion.correctOrderByEventId[position] : selectedOrder[position];
              const event = eventIndex === null ? null : activeQuestion.events[eventIndex];
              const tapSlot = () => {
                if (pickedEvent === eventIndex && eventIndex !== null) placeEvent(eventIndex, -1);
                else if (pickedEvent !== null) placeEvent(pickedEvent, position);
                else setPickedEvent(eventIndex);
              };
              return (
                <button
                  key={position}
                  type="button"
                  data-button-skin="none"
                  data-placement-target={position}
                  disabled={locked || status !== 'playing' || reasoning}
                  {...(eventIndex === null ? { onClick: tapSlot } : bind(eventIndex, event!, tapSlot))}
                  aria-pressed={eventIndex !== null && pickedEvent === eventIndex}
                  className={`lexcoria-sequence-slot ${event ? isResolved ? 'sats-answer-btn--correct' : 'lexcoria-sequence-slot--filled' : ''}`}
                  aria-label={`Position ${position + 1}: ${event ?? 'empty'}`}
                ><ChoiceArtwork/>
                  <b className="story-slot-number">{position + 1}</b>
                  <small>{event ?? 'Drop event'}</small>
                </button>
              );
            })}
          </div>

          <div className="story-dispatch-bank" data-placement-target={-1} aria-label={reasoning ? 'Causes' : 'Events to load'} role="group">
            {reasoning ? activeQuestion.causeOptions.map(option => (
              <button key={option} type="button" disabled={locked || isBookOpen} aria-pressed={cause === option}
                onClick={() => setCause(option)} className={`sats-answer-btn ${isResolved ? option === activeQuestion.correctCause ? 'sats-answer-btn--correct' : cause === option ? 'sats-answer-btn--incorrect' : '' : cause === option ? 'sats-answer-btn--selected' : ''}`}>
                <ChoiceArtwork />{option}
              </button>
            )) : activeQuestion.events.map((event, index) => selectedOrder.includes(index) ? null : (
              <button key={event} type="button" disabled={locked}
                {...bind(index, event, () => setPickedEvent(pickedEvent === index ? null : index))}
                aria-pressed={pickedEvent === index} className="sats-answer-btn story-dispatch-event">
                <ChoiceArtwork />{event}
              </button>
            ))}
          </div>
          </div>
          {overlay}

        </div>
      )}
      bottom={(
        <div className="story-tools">
          <ReadingBookOverlay
            title={activeQuestion?.passageTitle ?? 'Passage'}
            isOpen={isBookOpen}
            onOpen={() => setIsBookOpen(true)}
            onClose={() => setIsBookOpen(false)}
            pages={paginatePassage(activeQuestion?.passageText ?? '', 45).map((page, index) => (
              <p key={index} className="whitespace-pre-line">{page}</p>
            ))}
          />
          <PrimaryActionButton
            onClick={status === 'playing' ? handleSubmit : undefined}
            disabled={!canSubmit || isBookOpen}
            className="h-14 w-full rounded-2xl text-base md:h-16 md:flex-1 md:text-lg"
          >
            {status === 'playing' ? reasoning ? 'Lock the cause' : 'Play the sequence' : '...'}
          </PrimaryActionButton>
          {reasoning && status === 'playing' ? <SecondaryActionButton onClick={() => setReasoning(false)} disabled={isBookOpen}>Edit order</SecondaryActionButton> : null}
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

export default StorySequencerGame;
