import { Dispatch, SetStateAction, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GAME_HUD_MUTE_EVENT, GAME_HUD_MUTE_SYNC_EVENT } from '../gameHudEvents';
import { maxHearts, moveCaption, playMove, startRun, type HeroRun } from './heroRun';
import { clearGameplayTimeout, setGameplayTimeout } from '../platform/gameplayTimeout';
import { GAME_AUDIO_STORAGE_KEY } from '../gameHudEvents';
import { GameScreen, LevelData } from '../types';
import { LEVEL_TIMERS_DISABLED } from './testingFlags';
import { isNativeAppBackgrounded } from '../platform/nativeApp';

export const GLOBAL_MINIGAME_HUD_DURATION_SECONDS = 90;
export const GLOBAL_MINIGAME_LIVES = maxHearts;

interface GameplaySessionArgs {
  screen: GameScreen;
  selectedLevel: LevelData | null;
  attemptKey: string;
  paused: boolean;
  onLifeDepleted: () => void;
  onTimeDepleted: () => void;
}

export interface GameplaySessionController {
  globalMiniGameHudTimeLeft: number;
  globalMiniGameLives: number;
  isMuted: boolean;
  setIsMuted: Dispatch<SetStateAction<boolean>>;
  resolveMove: (hit:boolean) => void;
  adventure: HeroRun;
  answerFeedback: ReturnType<typeof moveCaption>;
  getElapsedMs: () => number;
  getLives: () => number;
}

const initialAttempt = (key: string) => ({ key, timeLeft: GLOBAL_MINIGAME_HUD_DURATION_SECONDS, ...startRun() });

export const useGameplaySession = ({
  screen,
  selectedLevel,
  attemptKey,
  paused,
  onLifeDepleted,
  onTimeDepleted,
}: GameplaySessionArgs): GameplaySessionController => {
  const [storedAttempt, setAttempt] = useState(() => initialAttempt(attemptKey));
  const attempt = storedAttempt.key === attemptKey ? storedAttempt : initialAttempt(attemptKey);
  const { lives: globalMiniGameLives, timeLeft: globalMiniGameHudTimeLeft } = attempt;
  const [isMuted, setIsMuted] = useState(() => localStorage.getItem(GAME_AUDIO_STORAGE_KEY) === 'true');
  const isUntimedGameplay = screen === 'gameplay' && Boolean(selectedLevel?.isPractice);
  // Keep the event-side snapshot synchronous for last-answer settlements.
  // React state also contains the independent, pause-aware game clock.
  const current = useRef<{key:string; run:HeroRun}>({key:attemptKey,run:startRun()});
  const getLives = useCallback(()=>current.current.run.lives,[]);
  const resolveMove = useCallback((hit:boolean) => {
    const active = current.current;
    if (active.key !== attemptKey || active.run.lives <= 0) return;
    const next = playMove(active.run, hit);
    active.run = next;
    setAttempt(previous => previous.key === attemptKey ? { ...previous, ...next } : previous);
  }, [attemptKey]);
  const [dismissed, setDismissed] = useState({ key: attemptKey, beat: 0 });
  useEffect(() => {
    if(!attempt.beat) return;
    const task = setGameplayTimeout(() => setDismissed({key:attemptKey, beat:attempt.beat}), 1050);
    return () => clearGameplayTimeout(task);
  }, [attempt.beat, attemptKey]);
  const answerFeedback = dismissed.key === attemptKey && dismissed.beat === attempt.beat
    ? null : moveCaption(attempt);

  const elapsed = useRef({ accumulated: 0, started: null as number | null });
  const getElapsedMs = useCallback(() => {
    const { accumulated, started } = elapsed.current;
    return Math.round(accumulated + (started === null ? 0 : performance.now() - started));
  }, []);

  useLayoutEffect(() => {
    elapsed.current = { accumulated: 0, started: null };
    if (current.current.key !== attemptKey) current.current = {key:attemptKey,run:startRun()};
    setAttempt(previous => previous.key === attemptKey ? previous : initialAttempt(attemptKey));
  }, [attemptKey]);

  useLayoutEffect(() => {
    if (screen !== 'gameplay' || paused) return;
    const clock = elapsed.current;
    const started = performance.now();
    clock.started = started;
    return () => {
      clock.accumulated += performance.now() - started;
      clock.started = null;
    };
  }, [attemptKey, paused, screen]);

  useEffect(() => {
    if (screen !== 'gameplay' || !selectedLevel) return undefined;
    if (isUntimedGameplay || LEVEL_TIMERS_DISABLED) return undefined;
    const timerId = window.setInterval(() => {
      if (isNativeAppBackgrounded()) return;
      setAttempt(previous => previous.key === attemptKey && previous.timeLeft > 0 ? { ...previous, timeLeft: previous.timeLeft - 1 } : previous);
    }, 1000);
    return () => {
      window.clearInterval(timerId);
    };
  }, [attemptKey, isUntimedGameplay, screen, selectedLevel?.id]);

  useEffect(() => {
    if (screen !== 'gameplay' || globalMiniGameLives > 0) return;
    const timeout = window.setTimeout(onLifeDepleted, 160);
    return () => window.clearTimeout(timeout);
  }, [attemptKey, globalMiniGameLives, onLifeDepleted, screen]);

  useEffect(() => {
    if (screen !== 'gameplay' || isUntimedGameplay || LEVEL_TIMERS_DISABLED || globalMiniGameHudTimeLeft > 0) return;
    const timeout = window.setTimeout(onTimeDepleted, 140);
    return () => window.clearTimeout(timeout);
  }, [attemptKey, globalMiniGameHudTimeLeft, isUntimedGameplay, onTimeDepleted, screen]);

  useEffect(() => {
    localStorage.setItem(GAME_AUDIO_STORAGE_KEY, String(isMuted));
    window.dispatchEvent(new CustomEvent(GAME_HUD_MUTE_SYNC_EVENT, { detail: { muted: isMuted } }));
    document.querySelectorAll<HTMLMediaElement>('audio, video').forEach((media) => {
      media.muted = isMuted;
    });
  }, [isMuted, screen]);

  useEffect(() => {
    const handleMuteChange = (event: Event) => {
      const detail = (event as CustomEvent<{ muted?: boolean }>).detail;
      setIsMuted((prev) => (typeof detail?.muted === 'boolean' ? detail.muted : !prev));
    };

    window.addEventListener(GAME_HUD_MUTE_EVENT, handleMuteChange as EventListener);
    return () => {
      window.removeEventListener(GAME_HUD_MUTE_EVENT, handleMuteChange as EventListener);
    };
  }, []);

  return {
    globalMiniGameHudTimeLeft,
    globalMiniGameLives,
    isMuted,
    setIsMuted,
    resolveMove,
    adventure: attempt,
    answerFeedback,
    getElapsedMs,
    getLives,
  };
};
