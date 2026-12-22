import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import PresentationScreenFrame from '../variants/matharia-shell/src/PresentationScreenFrame';
import { DockTile } from '../variants/matharia-shell/src/GameActionDock';
import { campaignFor } from './games/english/englishCampaign';
import { TreePine } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { IS_IOS_APP, useNativeAppBackgrounded } from './platform/nativeApp';
import { clearGameplayTimeouts, setGameplayPaused } from './platform/gameplayTimeout';
import { useSafeViewport } from './platform/useSafeViewport';
import { GAME_META, GameRuleSet } from './gameMeta';
import { getLevelGameTitle } from './utils/gameNames';
import { getEarlierIslandLevels, getNextIslandLevel } from './utils/islandLevelOrder';
import { GAME_HUD_RESTART_EVENT } from './gameHudEvents';
import { triggerHaptic } from './haptics';
import { getBlueprintRuleSet } from './systems/content/islandBlueprint';
import {
  ISLANDS,
} from './constants';
import DailyQuestsModal from './components/modals/DailyQuestsModal';
import AchievementsModal from './components/modals/AchievementsModal';
import LevelResultsModal from './components/results/LevelResultsModal';
import UnifiedMiniGameHud from './components/UnifiedMiniGameHud';
import PracticeIntroPopup from './components/game-ui/PracticeIntroPopup';
import GlobalWorkpadDialog from './components/game-ui/GlobalWorkpadDialog';
import { useShellMusic } from './audio/useShellMusic';
import AssetIcon from './components/AssetIcon';
import { CHARACTER_AVATARS, DEFAULT_AVATAR_ID } from './assets/characters';
import { IslandData, LevelData, PlayerData } from './types';
import { AppRouter } from './app/AppRouter';
import { useScreenFlow } from './app/useScreenFlow';
import { useOverlayState } from './app/useOverlayState';
import { usePlayerProgression } from './app/usePlayerProgression';
import {
  GLOBAL_MINIGAME_HUD_DURATION_SECONDS,
  useGameplaySession,
} from './app/useGameplaySession';
import { runLength } from './app/heroRun';
import { GameplaySessionEventHandlers, GameplaySessionEventPayload, GameplaySessionState } from './app/gameplaySessionContract';
import { useMiniGameLifecycle } from './app/useMiniGameLifecycle';
import { LevelResultState } from './app/types';
import {
  IPHONE_STAGE_HEIGHT,
  IPHONE_STAGE_WIDTH,
  IPAD_STAGE_HEIGHT,
  IPAD_STAGE_WIDTH,
  MAP_LAYOUT_SCREENS,
  QUESTION_MATCH_FRAME_GAMES,
  SCREEN_BEHAVIOR,
} from './app/screenConfig';
import { LEVEL_TIMERS_DISABLED } from './app/testingFlags';
import { WellbeingActivityId, WellbeingCompletionState, WellbeingLaunchContext } from './wellbeing/types';
import { createWellbeingRewardLabel } from './wellbeing/integration/wellbeingRewards';
import { shouldSuggestWellbeing, WellbeingSignals } from './wellbeing/integration/wellbeingSuggestion';
import WellbeingCompleteModal from './wellbeing/WellbeingCompleteModal';
import { WELLBEING_BY_ID } from './wellbeing/data';
import { applyTelemetryEvent } from './systems/progression/telemetry';
import { reconcileAchievementState } from './systems/progression/achievementCatalog';
import { useProgressionStore } from './store/useProgressionStore';
import { LevelProgress } from './lib/progression/types';
import { getXpRequiredForLevel } from './lib/progression/getXpRequiredForLevel';
import { CACHE_BUSTER } from './cacheBuster';
import { attachGameSoundLifecycle, playGameSound, stopGameSounds } from './audio/gameAudio';

const App: React.FC = () => {
  const safeViewport = useSafeViewport();
  const nativeBackgrounded = useNativeAppBackgrounded();
  const navigate = useNavigate();
  const [stageScale, setStageScale] = useState(1);
  const [stageRenderMultiplier, setStageRenderMultiplier] = useState(1);
  const [questionCardScale, setQuestionCardScale] = useState(1);
  const [useUnboundedStageShell, setUseUnboundedStageShell] = useState(false);
  const [potionCauldronShift, setPotionCauldronShift] = useState('0px');
  const buildId = import.meta.env.VITE_BUILD_ID ?? CACHE_BUSTER;

  const {
    screen,
    selectedIsland,
    selectedLevel,
    setScreen,
    setSelectedLevel,
    goToHome,
    goToAvatarSelection,
    goToWorldMap,
    goToIslandLevels,
    goToGameplay,
    handleIslandSelect: selectIslandInFlow,
    handleLevelSelect: selectLevelInFlow,
    handleGlobalDockBack,
    goToAchievements,
    goToParentDashboard,
  } = useScreenFlow();

  const canonicalGameTitle = getLevelGameTitle(selectedLevel);

  const {
    player,
    setPlayer,
    draftName,
    setDraftName,
    hasCompletedProfile,
    saveProfileName,
    claimQuest,
    applyGameVictory,
  } = usePlayerProgression();

  const {
    player: progressionPlayer,
    levels: progressionLevels,
    completeLevel: completeProgressionLevel,
    hydrateFromLegacy,
    setAvatarId: setProgressionAvatarId,
  } = useProgressionStore();

  const mapProgressionToPlayer = useCallback((levels: Record<string, LevelProgress>) => {
    const completedLevels: Record<number, number[]> = {};
    const levelStars: Record<string, number> = {};
    let totalStars = 0;

    Object.values(levels).forEach((progress) => {
      const [islandIdRaw, levelIdRaw] = progress.levelId.split('-');
      const islandId = Number(islandIdRaw);
      const levelId = Number(levelIdRaw);
      if (!Number.isFinite(islandId) || !Number.isFinite(levelId)) return;

      if (progress.completed) {
        if (!completedLevels[islandId]) completedLevels[islandId] = [];
        if (!completedLevels[islandId].includes(levelId)) {
          completedLevels[islandId].push(levelId);
        }
      }

      levelStars[`${islandId}-${levelId}`] = progress.bestStars;
      totalStars += progress.bestStars;
    });

    return { completedLevels, levelStars, totalStars };
  }, []);

  const handleUpdatePlayer = useCallback((updater: (prev: PlayerData) => PlayerData) => {
    setPlayer((prev) => {
      const next = updater(prev);
      const achievementState = reconcileAchievementState(next);
      return {
        ...next,
        achievementState,
        achievements: achievementState.earned,
      };
    });
  }, [setPlayer]);

  const initialLegacyHydration = useMemo(() => ({
    levelStars: player.levelStars || {},
    completedLevels: player.completedLevels || {},
    playerLevel: player.level,
    playerXp: player.xp,
  }), [player.completedLevels, player.level, player.levelStars, player.xp]);

  useEffect(() => {
    if (legacyHydrationAppliedRef.current) return;
    legacyHydrationAppliedRef.current = true;
    hydrateFromLegacy(initialLegacyHydration);
  }, [hydrateFromLegacy, initialLegacyHydration]);

  useEffect(() => {
    if (player.avatarId && player.avatarId !== progressionPlayer.avatarId) {
      setProgressionAvatarId(player.avatarId);
    }
  }, [player.avatarId, progressionPlayer.avatarId, setProgressionAvatarId]);

  useEffect(() => {
    const mapped = mapProgressionToPlayer(progressionLevels);
    setPlayer((prev) => {
      const next = {
        ...prev,
        level: progressionPlayer.level,
        xp: progressionPlayer.currentXp,
        completedLevels: mapped.completedLevels,
        levelStars: mapped.levelStars,
        stats: {
          ...prev.stats,
          totalStars: mapped.totalStars,
        },
      };

      const shouldUpdate = (
        prev.level !== next.level
        || prev.xp !== next.xp
        || JSON.stringify(prev.completedLevels) !== JSON.stringify(next.completedLevels)
        || JSON.stringify(prev.levelStars) !== JSON.stringify(next.levelStars)
        || (prev.stats?.totalStars || 0) !== (next.stats?.totalStars || 0)
      );

      return shouldUpdate ? next : prev;
    });
  }, [mapProgressionToPlayer, progressionLevels, progressionPlayer.currentXp, progressionPlayer.level, setPlayer]);

  const {
    showQuests,
    showAchievements,
    levelResult,
    setShowQuests,
    setShowAchievements,
    setLevelResult,
  } = useOverlayState();

  const [wellbeingActivityId, setWellbeingActivityId] = useState<WellbeingActivityId | null>(null);
  const [wellbeingLaunchContext, setWellbeingLaunchContext] = useState<WellbeingLaunchContext>({ origin: 'manual' });
  const [wellbeingCompletion, setWellbeingCompletion] = useState<WellbeingCompletionState | null>(null);
  const [storedLevelResult, setStoredLevelResult] = useState<LevelResultState | null>(null);
  const [gameplayRestartKey, setGameplayRestartKey] = useState(0);
  const [gameplayHelpOpen, setGameplayHelpOpen] = useState(false);
  const [gameplayWorkpadOpen, setGameplayWorkpadOpen] = useState(false);
  useEffect(() => {
    setGameplayPaused('utility-dialog', gameplayHelpOpen || gameplayWorkpadOpen);
    return () => setGameplayPaused('utility-dialog', false);
  }, [gameplayHelpOpen, gameplayWorkpadOpen]);
  const [gameplayWorkpadValue, setGameplayWorkpadValue] = useState('');
  const [gameplayHelpPrompt, setGameplayHelpPrompt] = useState('');
  useEffect(() => {
    setGameplayHelpOpen(false);
    setGameplayWorkpadOpen(false);
    setGameplayWorkpadValue('');
  }, [screen, selectedLevel?.blueprintKey, selectedLevel?.id, gameplayRestartKey]);
  const legacyHydrationAppliedRef = useRef(false);
  const lastIncorrectLifeLossRef = useRef<{ signature: string; at: number }>({ signature: '', at: 0 });
  const gameplayAttemptKey = `${screen}:${selectedIsland?.id}:${selectedLevel?.id}:${Boolean(selectedLevel?.isPractice)}:${gameplayRestartKey}`;
  // A game can settle inside the same event as the last answer, or after
  // its animation. Both paths must see the last judgement exactly once.
  const attempt = useMemo(() => Symbol(gameplayAttemptKey), [gameplayAttemptKey]);
  const terminalRun = useRef({ attempt, result:false, telemetry:false, correct:0, incorrect:0, hintsUsed:0 });
  React.useLayoutEffect(() => {
    terminalRun.current = { attempt, result:false, telemetry:false, correct:0, incorrect:0, hintsUsed:0 };
    lastIncorrectLifeLossRef.current = { signature: '', at: 0 };
  }, [attempt]);
  const levelFailCountsRef = useRef<Record<string, number>>({});
  const handleGameOverRef = useRef<(XP: number) => void>(() => {});
  const settleExhaustedAttempt = useCallback(() => handleGameOverRef.current(0), []);
  const [wellbeingSignals, setWellbeingSignals] = useState<WellbeingSignals>({
    consecutiveFails: 0,
    gamesPlayedSinceBreak: 0,
    sessionStartTime: Date.now(),
    lastWellbeingTime: null,
    lastSuggestionTime: null,
  });

  const openWellbeingHub = useCallback((context: WellbeingLaunchContext) => {
    if (context.origin === 'post_fail' && levelResult) {
      setStoredLevelResult(levelResult);
      setLevelResult(null);
    }
    setWellbeingLaunchContext(context);
    setWellbeingActivityId(null);
    setScreen('wellbeing_hub');
  }, [levelResult, setLevelResult, setScreen]);

  const openWellbeingActivity = useCallback((activityId: WellbeingActivityId, context?: Partial<WellbeingLaunchContext>) => {
    const resolvedContext: WellbeingLaunchContext = {
      origin: context?.origin || wellbeingLaunchContext.origin || 'manual',
      islandId: context?.islandId ?? wellbeingLaunchContext.islandId ?? selectedIsland?.id ?? null,
      suggested: context?.suggested ?? wellbeingLaunchContext.suggested,
    };

    if (resolvedContext.origin === 'post_fail' && levelResult) {
      setStoredLevelResult(levelResult);
      setLevelResult(null);
    }

    setWellbeingLaunchContext(resolvedContext);
    setWellbeingActivityId(activityId);
    setScreen('wellbeing_activity');
  }, [levelResult, selectedIsland?.id, setLevelResult, setScreen, wellbeingLaunchContext]);

  const returnFromWellbeing = useCallback(() => {
    setWellbeingActivityId(null);
    setWellbeingCompletion(null);

    if (wellbeingLaunchContext.origin === 'post_fail' && storedLevelResult) {
      setScreen('gameplay');
      setLevelResult(storedLevelResult);
      setStoredLevelResult(null);
      return;
    }

    if (wellbeingLaunchContext.origin === 'island_levels' && selectedIsland) {
      setScreen('island_levels');
      return;
    }

    if (wellbeingLaunchContext.origin === 'gameplay_break') {
      setSelectedLevel(null);
      setScreen('island_levels');
      return;
    }

    setScreen('world_map');
  }, [selectedIsland, setLevelResult, setScreen, setSelectedLevel, storedLevelResult, wellbeingLaunchContext.origin]);

  const handleWellbeingComplete = useCallback(() => {
    if (!wellbeingActivityId) return;

    const nextCalmTokenCount = (player.calmTokens || 0) + 1;
    setPlayer((prev) => ({
      ...prev,
      calmTokens: nextCalmTokenCount,
    }));
    setWellbeingSignals((prev) => ({
      ...prev,
      consecutiveFails: 0,
      gamesPlayedSinceBreak: 0,
      lastWellbeingTime: Date.now(),
      lastSuggestionTime: null,
    }));
    setWellbeingCompletion({
      activityId: wellbeingActivityId,
      rewardLabel: createWellbeingRewardLabel(nextCalmTokenCount),
    });
  }, [player.calmTokens, setPlayer, wellbeingActivityId]);

  const {
    globalMiniGameHudTimeLeft,
    globalMiniGameLives,
    isMuted,
    resolveMove, adventure, answerFeedback, getLives,
    getElapsedMs,
  } = useGameplaySession({
    screen,
    selectedLevel,
    attemptKey: gameplayAttemptKey,
    paused: nativeBackgrounded || gameplayHelpOpen || gameplayWorkpadOpen || Boolean(levelResult),
    onLifeDepleted: settleExhaustedAttempt,
    onTimeDepleted: settleExhaustedAttempt,
  });

  useMiniGameLifecycle({ screen, selectedLevel });
  useEffect(() => attachGameSoundLifecycle(), []);
  useEffect(() => { stopGameSounds(); }, [screen]);
  useEffect(() => () => clearGameplayTimeouts(), [gameplayAttemptKey]);

  useEffect(() => {
    if (screen !== 'gameplay') return undefined;

    const handleGameplayClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const button = target.closest('button');
      if (!button) return;
      if (button.classList.contains('revision-listen')) { stopGameSounds(); return; }
      if (button.hasAttribute('data-ui-sound')) return;
      if (button.hasAttribute('disabled')) return;

      playGameSound(button.closest('.reading-book-overlay, .lexcoria-book-launch, .lexcoria-scene-book') ? 'page' : 'tap');
    };

    document.addEventListener('click', handleGameplayClick, true);
    return () => {
      document.removeEventListener('click', handleGameplayClick, true);
    };
  }, [screen]);

  const sessionState: GameplaySessionState = useMemo(() => ({
    timeLeft: globalMiniGameHudTimeLeft,
    totalTime: GLOBAL_MINIGAME_HUD_DURATION_SECONDS,
    lives: globalMiniGameLives,
    streak: adventure.streak,
  }), [globalMiniGameHudTimeLeft, globalMiniGameLives, adventure.streak]);

  const resolveLevelTitle = useCallback(() => {
    if (!selectedLevel) return 'Level over';
    if (canonicalGameTitle) return canonicalGameTitle;
    return 'Level over';
  }, [canonicalGameTitle]);

  const buildPracticeLevelResult = useCallback((
    type: 'victory' | 'gameover',
    score: number,
    accuracy: number,
    timeMs: number,
  ): LevelResultState | null => {
    if (!selectedIsland || !selectedLevel) return null;
    const sessionMetrics = terminalRun.current;

    return {
      type,
      title: resolveLevelTitle(),
      subtitle: type === 'victory'
        ? 'Practice complete. No XP or brainpower earned.'
        : 'Practice session over. No XP or brainpower earned.',
      score,
      practice: true,
      stars: 0,
      xpGained: 0,
      bonuses: [],
      previousLevel: progressionPlayer.level,
      newLevel: progressionPlayer.level,
      previousXp: progressionPlayer.currentXp,
      currentXp: progressionPlayer.currentXp,
      xpRequiredForNextLevel: getXpRequiredForLevel(progressionPlayer.level),
      leveledUp: false,
      accuracy,
      hintsUsed: sessionMetrics.hintsUsed,
      mistakes: sessionMetrics.incorrect,
      timeMs,
      completed: type === 'victory',
      coinsEarned: 0,
      xpEarned: 0,
      achievementsUnlocked: [],
      wellbeingSuggested: false,
    };
  }, [
    progressionPlayer.currentXp,
    progressionPlayer.level,
    resolveLevelTitle,
    selectedIsland,
    selectedLevel,
  ]);

  const handleGameOver = useCallback((XP: number) => {
    const sessionMetrics = terminalRun.current;
    if (!selectedIsland || !selectedLevel || sessionMetrics.attempt !== attempt || sessionMetrics.result) return;
    sessionMetrics.result = true;
    playGameSound('fail');
    triggerHaptic('error');
    if (selectedLevel?.isPractice) {
      const totalAttempts = sessionMetrics.correct + sessionMetrics.incorrect;
      const accuracy = totalAttempts > 0 ? sessionMetrics.correct / totalAttempts : 0;
      const timeMs = getElapsedMs();
      const practiceResult = buildPracticeLevelResult('gameover', XP, accuracy, timeMs);
      if (practiceResult) setLevelResult(practiceResult);
      return;
    }

    let wellbeingSuggested = false;
    const now = Date.now();
    const levelKey = `${selectedIsland.id}-${selectedLevel.id}`;
    const levelFailCount = (levelFailCountsRef.current[levelKey] || 0) + 1;
    levelFailCountsRef.current[levelKey] = levelFailCount;
    setWellbeingSignals((prev) => {
      const nextSignals = {
        ...prev,
        consecutiveFails: prev.consecutiveFails + 1,
        gamesPlayedSinceBreak: prev.gamesPlayedSinceBreak + 1,
      };
      wellbeingSuggested = levelFailCount >= 3 || shouldSuggestWellbeing(nextSignals, now);
      return wellbeingSuggested
        ? { ...nextSignals, lastSuggestionTime: now }
        : nextSignals;
    });
    const totalAttempts = sessionMetrics.correct + sessionMetrics.incorrect;
    const accuracy = totalAttempts > 0 ? sessionMetrics.correct / totalAttempts : 0;
    const timeMs = getElapsedMs();
    const progressionResult = completeProgressionLevel({
      levelId: levelKey,
      completed: false,
      score: XP,
      accuracy,
      hintsUsed: sessionMetrics.hintsUsed,
      livesRemaining: getLives(),
      mistakes: sessionMetrics.incorrect,
      timeMs,
    });

    const levelTitle = resolveLevelTitle();
    setLevelResult({
      type: 'gameover',
      title: levelTitle,
      subtitle: wellbeingSuggested
        ? 'Three tough failures in a row. Want to take a minute in a calm break?'
        : 'No rewards lost forever. Reset, tighten the route, and take another shot.',
      stars: progressionResult.stars,
      xpGained: progressionResult.xpGained,
      bonuses: progressionResult.bonuses,
      previousLevel: progressionResult.previousLevel,
      newLevel: progressionResult.newLevel,
      previousXp: progressionResult.previousXp,
      currentXp: progressionResult.currentXp,
      xpRequiredForNextLevel: progressionResult.xpRequiredForNextLevel,
      leveledUp: progressionResult.leveledUp,
      accuracy,
      hintsUsed: sessionMetrics.hintsUsed,
      mistakes: sessionMetrics.incorrect,
      timeMs,
      completed: false,
      coinsEarned: 0,
      xpEarned: progressionResult.xpGained,
      achievementsUnlocked: [],
      wellbeingSuggested,
    });
  }, [buildPracticeLevelResult, completeProgressionLevel, resolveLevelTitle, selectedIsland, selectedLevel, attempt, getLives, getElapsedMs, setLevelResult]);

  useEffect(() => {
    handleGameOverRef.current = handleGameOver;
  }, [handleGameOver]);

  const handleResetFailCount = useCallback(() => {
    if (!selectedIsland || !selectedLevel) return;
    const levelKey = `${selectedIsland.id}-${selectedLevel.id}`;
    levelFailCountsRef.current[levelKey] = 0;
  }, [selectedIsland, selectedLevel]);

  const selectedRuleSet = useMemo(
    () => (
      // Prefer blueprint rules because island mini-game packs often share engine "gameType" keys.
      getBlueprintRuleSet(selectedLevel?.blueprintKey)
      || (selectedLevel?.gameType ? GAME_META[selectedLevel.gameType]?.rules || null : null)
    ),
    [selectedLevel?.blueprintKey, selectedLevel?.gameType],
  );

  const buildKidRules = useCallback((rules: GameRuleSet | null) => {
    if (!rules) return null;
    if (rules.literalInstructions) return rules;
    const combined = `${rules.summary} ${rules.bullets.join(' ')}`.toLowerCase();
    const line1 = 'Read the question at the top.';
    let line2 = 'Use the tools on screen to find the answer.';
    let line3 = 'Tap the main button when you are ready.';

    if (combined.includes('drag') || combined.includes('drop') || combined.includes('place')) {
      line2 = 'Drag items to the right spot.';
    } else if (combined.includes('swap') || combined.includes('match')) {
      line2 = 'Swap tiles to make a match.';
    } else if (combined.includes('tap') && !combined.includes('drag')) {
      line2 = 'Tap the right choice.';
    }

    if (combined.includes('angle') || combined.includes('launch') || combined.includes('fire')) {
      line2 = 'Choose the angle, then fire.';
    }
    if (combined.includes('ratio')) {
      line2 = 'Use the ratio to build the correct mix.';
    }
    if (combined.includes('graph') || combined.includes('chart')) {
      line2 = 'Read the chart, then choose the correct answer.';
    }
    if (combined.includes('time')) {
      line2 = 'Set the time to match the question.';
    }
    if (combined.includes('measure') || combined.includes('scale') || combined.includes('weight')) {
      line2 = 'Add the right amounts to match the target.';
    }
    if (combined.includes('check')) {
      line3 = 'Tap Check when you are ready.';
    }

    return {
      title: rules.title,
      summary: `Here is how to play ${rules.title}.`,
      bullets: [line1, line2, line3],
    };
  }, []);

  const hintRuleSet = useMemo(
    () => {
      if (!selectedLevel?.isPractice) return null;
      const baseRules = selectedRuleSet || {
        title: canonicalGameTitle || 'Practice',
        summary: `This is the practice run for ${canonicalGameTitle || 'this game'}. Use it to learn the controls before the real level.`,
        bullets: [
          'Read the mission at the top before you begin.',
          'Use the on-screen tools to learn how the game works.',
          'Tap help any time you want a reminder.',
        ],
      };
      if (!baseRules) return null;
      const titleOverride = canonicalGameTitle?.trim();
      const resolvedRules = titleOverride
        ? { ...baseRules, title: titleOverride }
        : baseRules;
      const kidRules = buildKidRules(resolvedRules);
      if (!kidRules) return null;
      if (selectedLevel?.isPractice) {
        return {
          ...kidRules,
          summary: `Practice run for ${kidRules.title}. Learn the controls here, then skip or start level one.`,
        };
      }
      return kidRules;
    },
    [buildKidRules, canonicalGameTitle, selectedLevel?.isPractice, selectedRuleSet],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!buildId) return;
    try {
      window.localStorage.setItem('lexcoria_build_id', buildId);
    } catch { return; }
  }, [buildId]);

  useEffect(() => {
    if (screen === 'profile_setup') {
      setDraftName(player.playerName || '');
    }
  }, [player.playerName, screen, setDraftName]);

  useEffect(() => {
    const updateStageScale = () => {
      const viewportWidth = safeViewport.width;
      const viewportHeight = safeViewport.height;
      const baseWidth = IPHONE_STAGE_WIDTH;
      const baseHeight = IPHONE_STAGE_HEIGHT;
      const isTabletViewport = Math.min(viewportWidth, viewportHeight) >= 700;
      const isDesktopViewport = Math.min(viewportWidth, viewportHeight) >= 1100;
      const shouldUseUnboundedStage = IS_IOS_APP || !isTabletViewport && !isDesktopViewport
        || screen === 'splash' || screen === 'gameplay' || screen === 'world_map' || screen === 'island_levels';
      const renderMultiplier = isDesktopViewport ? 1.25 : isTabletViewport ? 1.12 : 1;
      const rawScale = Math.min(
        viewportWidth / (baseWidth * renderMultiplier),
        viewportHeight / (baseHeight * renderMultiplier),
      );
      const scale = rawScale * (isTabletViewport ? 0.95 : 1);
      setStageScale(Number.isFinite(scale) && scale > 0 ? scale : 1);
      setStageRenderMultiplier(renderMultiplier);
      setQuestionCardScale(isTabletViewport ? 0.92 : 1);
      setPotionCauldronShift(isTabletViewport ? '28px' : '0px');
      setUseUnboundedStageShell(shouldUseUnboundedStage);
    };

    updateStageScale();
  }, [screen, safeViewport]);

  useEffect(() => {
    const allowVerticalPan = screen === 'world_map' || screen === 'island_levels';
    document.body.style.touchAction = allowVerticalPan ? 'pan-y' : 'none';
    document.body.style.overscrollBehaviorY = allowVerticalPan ? 'contain' : 'none';
  }, [screen]);

  useEffect(() => {
    const handleRestart = () => {
      setGameplayRestartKey((prev) => prev + 1);
    };

    window.addEventListener(GAME_HUD_RESTART_EVENT, handleRestart as EventListener);
    return () => {
      window.removeEventListener(GAME_HUD_RESTART_EVENT, handleRestart as EventListener);
    };
  }, []);

  const handleStartAdventure = () => {
    triggerHaptic('tap');
    setDraftName(player.playerName.trim() || 'Explorer');
    goToAvatarSelection();
  };

  const handleAvatarConfirm = () => {
    triggerHaptic('success');
    saveProfileName();
    goToWorldMap();
  };

  const handleIslandSelect = (island: IslandData) => {
    triggerHaptic('selection');
    selectIslandInFlow(island);
  };

  const handleLevelSelect = (level: LevelData) => {
    triggerHaptic('selection');
    selectLevelInFlow(level);
  };

  const handleGameVictory = (stars: number, XP: number) => {
    const sessionMetrics = terminalRun.current;
    if (!selectedIsland || !selectedLevel || sessionMetrics.attempt !== attempt || sessionMetrics.result) return;
    if (!selectedLevel.isPractice && !selectedLevel.isBoss && (getLives() === 0 || (XP <= 0 && !sessionMetrics.correct && sessionMetrics.incorrect > 0))) {
      handleGameOver(XP);
      return;
    }
    sessionMetrics.result = true;
    playGameSound('complete');
    triggerHaptic('success');
    if (selectedLevel?.isPractice) {
      const totalAttempts = sessionMetrics.correct + sessionMetrics.incorrect;
      const fallbackAccuracy = stars >= 3 ? 1 : stars === 2 ? 0.85 : stars === 1 ? 0.65 : 0.5;
      const accuracy = totalAttempts > 0 ? sessionMetrics.correct / totalAttempts : fallbackAccuracy;
      const timeMs = getElapsedMs();
      const practiceResult = buildPracticeLevelResult('victory', XP, accuracy, timeMs);
      if (practiceResult) setLevelResult(practiceResult);
      return;
    }

    setWellbeingSignals((prev) => ({
      ...prev,
      consecutiveFails: 0,
      gamesPlayedSinceBreak: prev.gamesPlayedSinceBreak + 1,
    }));
    handleResetFailCount();
    const totalAttempts = sessionMetrics.correct + sessionMetrics.incorrect;
    const fallbackAccuracy = stars >= 3 ? 1 : stars === 2 ? 0.85 : stars === 1 ? 0.65 : 0.5;
    const accuracy = totalAttempts > 0 ? sessionMetrics.correct / totalAttempts : fallbackAccuracy;
    const timeMs = getElapsedMs();
    const levelKey = `${selectedIsland.id}-${selectedLevel.id}`;
    const progressionResult = completeProgressionLevel({
      levelId: levelKey,
      completed: true,
      score: XP,
      accuracy,
      hintsUsed: sessionMetrics.hintsUsed,
      livesRemaining: getLives(),
      mistakes: sessionMetrics.incorrect,
      timeMs,
    });

    const totalStarsEarned = useProgressionStore.getState().totalStars;
    const result = applyGameVictory(
      selectedIsland,
      selectedLevel,
      progressionResult,
      {
        score: XP,
        accuracy,
        hintsUsed: sessionMetrics.hintsUsed,
        mistakes: sessionMetrics.incorrect,
        timeMs,
      },
      totalStarsEarned,
    );

    if (result) setLevelResult(result);
  };

  const handleCloseLevelResult = () => {
    setLevelResult(null);
    setSelectedLevel(null);
    goToIslandLevels();
  };

  const handleRetryLevel = () => {
    setLevelResult(null);
    setGameplayRestartKey((prev) => prev + 1);
    goToGameplay();
  };

  const handleAdvanceAfterVictory = () => {
    if (!selectedIsland || !selectedLevel) {
      setLevelResult(null);
      goToHome();
      return;
    }

    const completedInIsland = player.completedLevels[selectedIsland.id] || [];
    const isSequentialIsland = selectedIsland.id === 1;
    const isLevelConsideredComplete = (levelId: number) => (
      completedInIsland.includes(levelId) || levelId === selectedLevel.id
    );

    const isPlaceValuePanic = selectedLevel.blueprintKey === 'place_value_panic';

    const placeValueNextLevel = isPlaceValuePanic
      ? selectedIsland.levels
          .filter((level) => level.blueprintKey === 'place_value_panic')
          .sort((a, b) => ((a.miniGameLevel || a.id) - (b.miniGameLevel || b.id)))
          .find((level) => (
            (level.miniGameLevel || level.id)
            > (selectedLevel.miniGameLevel || selectedLevel.id)
          ))
      : undefined;

    const nextLevel = placeValueNextLevel || getNextIslandLevel(selectedIsland.levels, selectedLevel);
    setLevelResult(null);

    if (nextLevel) {
      const canEnterNextLevel = nextLevel.isBoss
        ? selectedIsland.levels
            .filter(level => level.id < nextLevel.id)
            .every(level => isLevelConsideredComplete(level.id))
          && (player.stats?.totalCoinsEarned || 0) >= (nextLevel.bossUnlockCoins || 0)
        : isSequentialIsland
          ? getEarlierIslandLevels(selectedIsland.levels, nextLevel).every(level => isLevelConsideredComplete(level.id))
          : true;

      if (!canEnterNextLevel) {
        setSelectedLevel(null);
        goToIslandLevels();
        return;
      }

      setSelectedLevel(nextLevel);
      goToGameplay();
      return;
    }

    setSelectedLevel(null);
    goToHome();
  };

  const handleClaimQuest = (questId: string) => {
    const quest = player.dailyQuests.find(q => q.id === questId);
    if (!quest || quest.isClaimed || quest.current < quest.target) return;
    triggerHaptic('success');
    claimQuest(questId);
  };

  const buildTelemetryContext = useCallback((event?: GameplaySessionEventPayload) => {
    const durationSec = Math.round(getElapsedMs() / 1000);
    return {
      gameType: event?.gameType ?? selectedLevel?.gameType,
      levelId: event?.levelId ?? selectedLevel?.id,
      blueprintKey: selectedLevel?.blueprintKey,
      skillTags: selectedLevel?.skillTags,
      score: typeof event?.score === 'number' ? event?.score : undefined,
      durationSec,
    };
  }, [selectedLevel?.blueprintKey, selectedLevel?.gameType, selectedLevel?.id, selectedLevel?.skillTags, getElapsedMs]);

  const recordTelemetryEvent = useCallback((type: 'correct_answer' | 'incorrect_answer' | 'game_complete' | 'game_failed', event?: GameplaySessionEventPayload) => {
    if (type === 'game_complete' || type === 'game_failed') {
      if (terminalRun.current.telemetry) return;
      terminalRun.current.telemetry = true;
    }
    const context = buildTelemetryContext(event);
    setPlayer((prev) => {
      const next = applyTelemetryEvent(prev, type, context);
      const achievementState = reconcileAchievementState(next);
      return {
        ...next,
        achievementState,
        achievements: achievementState.earned,
      };
    });
  }, [buildTelemetryContext, setPlayer]);

  const sessionEvents: GameplaySessionEventHandlers = useMemo(() => ({
    onCorrectAnswer: (event) => {
      if (terminalRun.current.attempt !== attempt || terminalRun.current.result) return;
      terminalRun.current.correct++;
      playGameSound('correct');
      triggerHaptic('selection');
      if (screen === 'gameplay' && !selectedLevel?.isBoss && !selectedLevel?.isPractice && !event.metadata?.revision) {
        resolveMove(true);
      }
      recordTelemetryEvent('correct_answer', event);
    },
    onIncorrectAnswer: (event) => {
      if (terminalRun.current.attempt !== attempt || terminalRun.current.result) return;
      if (screen === 'gameplay' && !selectedLevel?.isBoss && !selectedLevel?.isPractice && !event?.metadata?.revision) {
        const metadataKey = JSON.stringify(event.metadata ?? {});
        const signature = `${event.gameType ?? 'unknown'}:${event.levelId ?? 'unknown'}:${metadataKey}`;
        const now = Date.now();
        const isDuplicateBurst =
          lastIncorrectLifeLossRef.current.signature === signature
          && now - lastIncorrectLifeLossRef.current.at < 300;

        if (isDuplicateBurst) return;

        lastIncorrectLifeLossRef.current = { signature, at: now };
        resolveMove(false);
      }
      terminalRun.current.incorrect++;
      playGameSound('incorrect');
      triggerHaptic('error');
      recordTelemetryEvent('incorrect_answer', event);
    },
    onPuzzleComplete: () => {
      triggerHaptic('selection');
    },
    onGameComplete: (event) => {
      if (terminalRun.current.attempt !== attempt) return;
      const failed = !selectedLevel?.isBoss && !selectedLevel?.isPractice &&
        (getLives() === 0 || (event?.score === 0 && !terminalRun.current.correct && terminalRun.current.incorrect > 0));
      recordTelemetryEvent(failed ? 'game_failed' : 'game_complete', event);
    },
    onGameFailed: (event) => {
      if (terminalRun.current.attempt === attempt) recordTelemetryEvent('game_failed', event);
    },
  }), [resolveMove, recordTelemetryEvent, screen, selectedLevel?.isPractice, selectedLevel?.isBoss, attempt, getLives]);

  const screenBehavior = SCREEN_BEHAVIOR[screen];
  const backgroundIntensityClass = screenBehavior.family === 'hub'
    ? 'bg-intensity-hub'
    : screenBehavior.family === 'game'
      ? 'bg-intensity-game'
      : 'bg-intensity-overlay';
  const isWellbeingScreen = screen === 'wellbeing_hub' || screen === 'wellbeing_activity';
  const isSplashScreen = screen === 'splash';
  const isStartScreen = isSplashScreen || screen === 'profile_setup' || screen === 'avatar_selection';
  const isAvatarSelectionScreen = screen === 'avatar_selection';
  const isGameplayScreen = screen === 'gameplay';
  const isMapLayoutScreen = MAP_LAYOUT_SCREENS.includes(screen);
  const isWorldMapScreen = screen === 'world_map';
  const selectedGameType = selectedLevel?.gameType;
  const gameplayTypeClass = selectedGameType ? `game-type-${selectedGameType.replace(/_/g, '-')}` : '';
  const usesQuestionMatchFrame = Boolean(selectedGameType && QUESTION_MATCH_FRAME_GAMES.includes(selectedGameType));
  const globalDockOffsetClass = screen !== 'splash' && !isGameplayScreen && !isWellbeingScreen && screen !== 'avatar_selection' && screen !== 'profile_setup'
    ? 'pb-[var(--shared-shell-bottom,76px)]'
    : '';
  const viewportShellClass = isGameplayScreen
    ? 'sat-shell-standard bg-transparent'
    : isWorldMapScreen
    ? 'sat-shell-map licensed-playfield-bg bg-transparent pt-3 pb-3'
    : useUnboundedStageShell
      ? 'sat-shell-standard licensed-playfield-bg bg-transparent'
      : isMapLayoutScreen
      ? 'sat-shell-map licensed-playfield-bg bg-transparent pt-3 pb-3'
      : 'sat-shell-standard licensed-playfield-bg bg-transparent px-3 pt-3 pb-3 md:px-8 md:pt-4 md:pb-4';
  const contentShellClass = isGameplayScreen
    ? 'sat-screen-full-bleed items-stretch'
    : useUnboundedStageShell
    ? 'sat-screen-full-bleed items-stretch'
    : isWorldMapScreen
      ? 'sat-screen-full-bleed items-stretch'
      : isMapLayoutScreen
      ? 'sat-screen-map-content'
      : 'sat-screen-standard-content items-stretch';
  // Fade straight into the measured playfield. Scaling the parent on mount
  // also scaled the hit areas before the HUD and game read their bounds.
  const useFlatScreenScaleTransition = isGameplayScreen || isAvatarSelectionScreen || screen === 'profile_setup';
  const screenEnterScale = useFlatScreenScaleTransition ? 1 : 0.98;
  const screenExitScale = useFlatScreenScaleTransition ? 1 : 1.02;
  // Preserve the completed run across shell renders. Rebuilding its object on
  // every rotation restarted the medals, XP animation and action delay.
  const resultForDisplay = useMemo(() => levelResult ? {
    ...levelResult,
    stars: levelResult.stars as 0 | 1 | 2 | 3,
    subtitle: levelResult.type === 'victory' && !levelResult.practice
      ? campaignFor(selectedLevel?.blueprintKey)?.success ?? levelResult.subtitle
      : levelResult.subtitle,
  } : null, [levelResult, selectedLevel?.blueprintKey]);
  const hideShellTimer = LEVEL_TIMERS_DISABLED || !isGameplayScreen || selectedLevel?.isPractice;
  useShellMusic(
    (screen === 'world_map' || screen === 'island_levels' || isGameplayScreen)
      && !gameplayHelpOpen && !gameplayWorkpadOpen && !levelResult && !nativeBackgrounded,
    isMuted,
    isGameplayScreen ? 'gameplay' : 'map',
  );
  const goToProfile = useCallback(() => {
    setScreen('profile');
  }, [setScreen]);
  const mapDockButtonClass = 'legend-map-dock-button';
  const mapDockIconClass = 'legend-map-dock-icon';
    const mapHudDock = screen === 'world_map'
      ? (
        <div className="mt-0.5 flex w-full max-w-[calc(100vw-0.7rem)] shrink-0 items-center justify-center overflow-hidden">
          <div className="legend-map-dock">
            <div className="relative flex flex-nowrap items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={goToProfile}
                className={`${mapDockButtonClass} shrink-0`}
                aria-label="Open player profile"
              >
                <DockTile/><AssetIcon name="user" className={mapDockIconClass} /><span>Profile</span>
              </button>
              <button
                type="button"
                onClick={goToAchievements}
                className={`${mapDockButtonClass} shrink-0`}
                aria-label="Open achievements"
              >
                <DockTile/><AssetIcon name="trophy" className={mapDockIconClass} /><span>Rewards</span>
              </button>
              <button
                type="button"
                onClick={IS_IOS_APP ? () => navigate('/account') : goToParentDashboard}
                className={`${mapDockButtonClass} shrink-0`}
                aria-label="Open parent portal"
              >
                <DockTile/><AssetIcon name="doc" className={mapDockIconClass} /><span>Parent</span>
              </button>
              <button
                type="button"
                onClick={() => openWellbeingHub({ origin: 'world_map', islandId: selectedIsland?.id ?? null })}
                className={`${mapDockButtonClass} shrink-0`}
                aria-label="Open Calm Grove"
                title="Open Calm Grove"
              >
                <DockTile/><TreePine className={mapDockIconClass} /><span>Calm</span>
              </button>
            </div>
          </div>
        </div>
      )
    : null;
  const stageWidth = IPHONE_STAGE_WIDTH;
  const stageHeight = IPHONE_STAGE_HEIGHT;
  const selectedAvatar = CHARACTER_AVATARS.find((avatar) => avatar.id === player.avatarId)
    ?? CHARACTER_AVATARS.find((avatar) => avatar.id === DEFAULT_AVATAR_ID);
  const selectedAvatarArt = selectedAvatar?.image;
  const stageStyle = {
    '--game-stage-width': `${Math.round(stageWidth * stageRenderMultiplier)}px`,
    '--game-stage-height': `${Math.round(stageHeight * stageRenderMultiplier)}px`,
    '--game-stage-scale': `${useUnboundedStageShell ? 1 : stageScale}`,
    '--question-card-scale': `${questionCardScale}`,
    '--potion-cauldron-shift': potionCauldronShift,
    '--lexcoria-character-art': selectedAvatarArt ? `url("${selectedAvatarArt}")` : 'none',
    '--lexcoria-character-thinking': `url("${selectedAvatar?.poses?.thinking?.[0] ?? selectedAvatarArt}")`,
    '--lexcoria-character-victory': `url("${selectedAvatar?.poses?.victory?.[0] ?? selectedAvatarArt}")`,
  } as React.CSSProperties;

  return (
    <div className="iphone-game-viewport" data-screen-orientation={safeViewport.width > safeViewport.height ? 'landscape' : 'portrait'}>
      <div className={`iphone-game-stage${useUnboundedStageShell ? ' iphone-game-stage-unbounded' : ''}`} style={stageStyle} data-stage-layout={useUnboundedStageShell ? 'responsive' : 'portrait'}>
        <div className="iphone-game-stage-inner">
          <AnimatePresence mode="wait"><PresentationScreenFrame
            key={screen}
            initial={{ opacity: 0, scale: screenEnterScale }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: screenExitScale }}
            data-screen-family={screenBehavior.family}
            data-native-shell={!isStartScreen || undefined}
            data-measured-scene={isGameplayScreen ? 'lexcoria' : undefined}
            data-move={isGameplayScreen ? adventure.move : undefined}
            data-primed={isGameplayScreen && adventure.streak % runLength === runLength-1 || undefined}
            data-last-heart={isGameplayScreen && adventure.lives===1 || undefined}
            data-active-game={isGameplayScreen ? selectedLevel?.blueprintKey : undefined}
            className={`app-viewport sat-theme-bluegold app-background-intensity ${backgroundIntensityClass} app-shell-family-${screenBehavior.family} screen-${screen.replace(/_/g, '-')} ${isGameplayScreen ? gameplayTypeClass : ''} relative w-full flex flex-col items-center overflow-hidden ${viewportShellClass}`}
          >
              <div
                data-qa-root="screen"
                data-qa-screen={screen}
                data-qa-scrollable={screenBehavior.scrollable ? 'true' : 'false'}
                inert={nativeBackgrounded ? true : undefined}
                data-native-paused={nativeBackgrounded}
                className={`app-screen-content relative z-10 flex min-h-0 w-full flex-1 justify-center pointer-events-auto ${screenBehavior.scrollable ? 'overflow-y-auto overflow-x-hidden' : 'overflow-hidden'} ${contentShellClass} ${globalDockOffsetClass}`}
                style={screenBehavior.scrollable ? { WebkitOverflowScrolling: 'touch' } : undefined}
              >
                <AppRouter
                  screen={screen}
                  player={player}
                  draftName={draftName}
                  setDraftName={setDraftName}
                  selectedIsland={selectedIsland}
                  selectedLevel={selectedLevel}
                  selectedRuleSet={selectedRuleSet}
                  hintRuleSet={hintRuleSet}
                  gameplayTypeClass={gameplayTypeClass}
                  gameplayRestartKey={gameplayRestartKey}
                  usesQuestionMatchFrame={usesQuestionMatchFrame}
                  globalMiniGameHudTimeLeft={globalMiniGameHudTimeLeft}
                  globalMiniGameLives={globalMiniGameLives}
                  globalMiniGameHudDurationSeconds={GLOBAL_MINIGAME_HUD_DURATION_SECONDS}
                  sessionState={sessionState}
                  sessionEvents={sessionEvents}
                  onStartAdventure={handleStartAdventure}
                  onAvatarSelect={(id) => setPlayer(prev => ({ ...prev, avatarId: id }))}
                  onAvatarConfirm={handleAvatarConfirm}
                  onGoHome={goToHome}
                  onSelectIsland={handleIslandSelect}
                  onSelectLevel={handleLevelSelect}
                  onBackToIslandLevels={goToIslandLevels}
                  onOpenWellbeingHub={() => openWellbeingHub({ origin: screen === 'world_map' ? 'world_map' : 'manual', islandId: selectedIsland?.id ?? null })}
                  onOpenWellbeingActivity={(activityId) => openWellbeingActivity(activityId, { origin: screen === 'island_levels' ? 'island_levels' : wellbeingLaunchContext.origin, islandId: selectedIsland?.id ?? null })}
                  onExitWellbeing={returnFromWellbeing}
                  onCompleteWellbeingActivity={handleWellbeingComplete}
                  wellbeingActivityId={wellbeingActivityId}
                  calmTokens={player.calmTokens || 0}
                  onGameplayVictory={handleGameVictory}
                  onGameplayOver={handleGameOver}
                  onUpdatePlayer={handleUpdatePlayer}
                />

                {null}
              </div>

            {!isStartScreen ? (
              <UnifiedMiniGameHud
                avatarId={player.avatarId}
                title={isGameplayScreen ? canonicalGameTitle : 'Lexcoria'}
                levelLabel={selectedLevel ? selectedLevel.isPractice ? 'Practice' : selectedLevel.isBoss ? 'Mock adventure' : `Level ${selectedLevel.difficultyTier ?? selectedLevel.miniGameLevel ?? 1}` : 'Adventure'}
                isPractice={Boolean(isGameplayScreen && selectedLevel?.isPractice)}
                assessment={Boolean(isGameplayScreen && selectedLevel?.isBoss)}
                onHelp={isGameplayScreen ? () => {
                  setGameplayHelpPrompt(document.querySelector('.game-screen-layout .game-question-card-copy')?.textContent?.trim() || selectedRuleSet?.summary || 'Read the mission and use the tools in the playfield.');
                  setGameplayWorkpadOpen(false);
                  setGameplayHelpOpen(true);
                } : undefined}
                onWork={isGameplayScreen && !selectedLevel?.isBoss ? () => { setGameplayHelpOpen(false); setGameplayWorkpadOpen(true); } : undefined}
                timeLeft={globalMiniGameHudTimeLeft}
                totalTime={GLOBAL_MINIGAME_HUD_DURATION_SECONDS}
                lives={globalMiniGameLives}
                streak={isGameplayScreen ? adventure.streak : 0}
                answerFeedback={isGameplayScreen ? answerFeedback : null}
                hideTimer={hideShellTimer}
                hideTopBar={screen === 'world_map' || screen === 'island_levels' || screen === 'profile' || screen === 'achievements_tracker' || screen === 'parent_dashboard'}
                onBack={isGameplayScreen ? goToIslandLevels : handleGlobalDockBack}
                variant={isGameplayScreen ? 'gameplay' : 'hub'}
                bottomContent={mapHudDock || undefined}
              />
            ) : null}

            <div className="shell-overlay-host" data-shell-overlay-host />
            <PracticeIntroPopup
              avatarId={player.avatarId}
              gameKey={selectedLevel?.blueprintKey}
              open={gameplayHelpOpen && isGameplayScreen}
              kind="help"
              title={canonicalGameTitle || 'Your mission'}
              body={gameplayHelpPrompt}
              briefing={{ title: canonicalGameTitle, summary: campaignFor(selectedLevel?.blueprintKey)?.story ?? gameplayHelpPrompt, bullets: selectedRuleSet?.bullets ?? [
                'Follow the mission instructions using the tools and choices in the playfield.',
                'Use the main action button when you are ready to check your choice.',
              ] }}
              actionLabel="Back to mission"
              onAction={() => setGameplayHelpOpen(false)}
            />
            <GlobalWorkpadDialog
              open={gameplayWorkpadOpen && isGameplayScreen}
              value={gameplayWorkpadValue}
              onChange={setGameplayWorkpadValue}
              onClose={() => setGameplayWorkpadOpen(false)}
            />

            <DailyQuestsModal
              isOpen={showQuests}
              onClose={() => setShowQuests(false)}
              quests={player.dailyQuests}
              onClaimQuest={handleClaimQuest}
            />

            <AchievementsModal
              isOpen={showAchievements}
              onClose={() => setShowAchievements(false)}
              player={player}
            />

            <LevelResultsModal
              avatarId={player.avatarId}
              gameKey={selectedLevel?.blueprintKey}
              islandName={selectedIsland?.name}
              isOpen={Boolean(levelResult)}
              result={resultForDisplay}
              onRetry={handleRetryLevel}
              onNext={levelResult?.type === 'victory' ? handleAdvanceAfterVictory : undefined}
              onClose={handleCloseLevelResult}
              onMap={() => {
                setLevelResult(null);
                goToHome();
              }}
              calmBreakLabel={levelResult?.type === 'gameover' && levelResult.wellbeingSuggested ? 'Take A Calm Break' : undefined}
              onCalmBreak={levelResult?.type === 'gameover' && levelResult.wellbeingSuggested
                ? () => openWellbeingHub({ origin: 'post_fail', islandId: selectedIsland?.id ?? null, suggested: true })
                : undefined}
            />

            <WellbeingCompleteModal
              isOpen={Boolean(wellbeingCompletion)}
              title={wellbeingCompletion ? WELLBEING_BY_ID[wellbeingCompletion.activityId]?.title || 'Calm break' : 'Calm break'}
              rewardLabel={wellbeingCompletion?.rewardLabel || ''}
              onContinue={returnFromWellbeing}
              onPlayAnother={() => {
                setWellbeingCompletion(null);
                setWellbeingActivityId(null);
                setScreen('wellbeing_hub');
              }}
              onBackToHub={() => {
                setWellbeingCompletion(null);
                setWellbeingActivityId(null);
                setScreen('wellbeing_hub');
              }}
            />

            {null}

          </PresentationScreenFrame></AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default App;





