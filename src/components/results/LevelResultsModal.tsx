import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import AnimatedStarDisplay from '../progression/AnimatedStarDisplay';
import BonusBreakdown from '../progression/BonusBreakdown';
import LevelBadge from '../progression/LevelBadge';
import XpBar, { XpSegment } from '../progression/XpBar';
import { getXpRequiredForLevel } from '../../lib/progression/getXpRequiredForLevel';
import { BonusBreakdown as BonusBreakdownType, StarCount } from '../../lib/progression/types';
import ShellOverlay from '../game-ui/ShellOverlay';
import { useDialogFocus } from '../game-ui/useDialogFocus';
import ArtworkFrame from '../../../variants/matharia-shell/src/ArtworkFrame';
import ResultArtwork from '../../../variants/matharia-shell/src/ResultArtwork';

interface LevelResultsModalProps {
  avatarId?: string;
  gameKey?: string;
  islandName?: string;
  isOpen: boolean;
  result: {
    type: 'victory' | 'gameover';
    title: string;
    subtitle: string;
    stars: StarCount;
    xpGained: number;
    practice?: boolean;
    bonuses: BonusBreakdownType[];
    previousLevel: number;
    newLevel: number;
    previousXp: number;
    currentXp: number;
    xpRequiredForNextLevel: number;
    leveledUp: boolean;
    accuracy: number;
    timeMs: number;
  } | null;
  onRetry: () => void;
  onNext?: () => void;
  onMap: () => void;
  onClose: () => void;
  calmBreakLabel?: string;
  onCalmBreak?: () => void;
}

const useReducedMotion = () => {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return reduced;
};

const buildXpSegments = (
  previousLevel: number,
  previousXp: number,
  xpGained: number,
): XpSegment[] => {
  const segments: XpSegment[] = [];
  let remaining = Math.max(0, xpGained);
  let level = previousLevel;
  let current = previousXp;

  if (remaining === 0) {
    const requiredXp = getXpRequiredForLevel(level);
    return [{ level, fromXp: current, toXp: current, requiredXp }];
  }

  while (remaining > 0) {
    const requiredXp = getXpRequiredForLevel(level);
    const space = requiredXp - current;
    const gain = Math.min(space, remaining);
    segments.push({
      level,
      fromXp: current,
      toXp: current + gain,
      requiredXp,
    });
    remaining -= gain;
    if (current + gain >= requiredXp) {
      level += 1;
      current = 0;
    } else {
      current += gain;
    }
  }

  // If a run ends exactly on a threshold the new level starts at zero.
  // The final visual state must match the saved level and the map.
  if (current === 0 && level > previousLevel) {
    segments.push({ level, fromXp: 0, toXp: 0, requiredXp: getXpRequiredForLevel(level) });
  }
  return segments;
};

const formatAccuracy = (accuracy: number): string => `${Math.round(Math.max(0, Math.min(1, accuracy)) * 100)}%`;

const formatTime = (timeMs: number): string => {
  const totalSeconds = Math.max(0, Math.round(timeMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
};

const ResultStatTile: React.FC<{ label: string; value: React.ReactNode; tone?: 'cyan' | 'emerald' | 'amber' }> = ({
  label,
  value,
  tone = 'cyan',
}) => {
  const toneClass =
    tone === 'emerald'
      ? 'border-emerald-200/25 bg-emerald-400/8 text-emerald-100'
      : tone === 'amber'
        ? 'border-amber-200/25 bg-amber-400/8 text-amber-100'
        : 'border-cyan-200/25 bg-cyan-400/8 text-cyan-100';

  return (
    <div className={`legend-result-stat rounded-[1rem] border px-3 py-2.5 text-center ${toneClass}`}>
      <div className="result-stat-label text-sm font-semibold text-white/80">{label}</div>
      <div className="mt-1 text-base font-black md:text-lg">{value}</div>
    </div>
  );
};

const LevelResultsModal: React.FC<LevelResultsModalProps> = ({
  isOpen,
  result,
  onRetry,
  onNext,
  onMap,
  onClose,
  calmBreakLabel,
  onCalmBreak,
  avatarId,
  gameKey,
  islandName,
}) => {
  const reducedMotion = useReducedMotion();
  const dialogRef = useDialogFocus(isOpen, onClose);
  const [playStars, setPlayStars] = useState(false);
  const [playXp, setPlayXp] = useState(false);
  const [showButtons, setShowButtons] = useState(false);
  const [levelUpPulse, setLevelUpPulse] = useState(false);
  const isPractice = Boolean(result?.practice);
  const handleXpComplete = useCallback(() => setShowButtons(true), []);
  const handleXpLevelUp = useCallback(() => setLevelUpPulse(true), []);

  useEffect(() => {
    if (!isOpen || !result) return;
    setPlayStars(false);
    setPlayXp(false);
    setShowButtons(reducedMotion);
    setLevelUpPulse(false);

    if (reducedMotion) return;
    if (isPractice) {
      const buttonsTimer = window.setTimeout(() => setShowButtons(true), 220);
      return () => window.clearTimeout(buttonsTimer);
    }

    const timers = [
      window.setTimeout(() => setPlayStars(true), 180),
      window.setTimeout(() => setPlayXp(true), 540),
    ];

    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [isOpen, isPractice, reducedMotion, result]);

  const xpSegments = useMemo(() => {
    if (!result) return [];
    return buildXpSegments(result.previousLevel, result.previousXp, result.xpGained);
  }, [result]);

  if (!result) return null;

  const isVictory = result.type === 'victory';
  return (
    <ShellOverlay fullScreen><AnimatePresence>
      {isOpen && <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="shell-overlay-scrim results-overlay matharia-result-overlay"
        data-result-outcome={result.type}
      >
        <ResultArtwork gameKey={gameKey} avatarId={avatarId} victory={isVictory} practice={isPractice} xpGained={result.xpGained}/>
        <motion.div
          initial={reducedMotion ? false : { scale: 0.98, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
          exit={{ opacity: 0 }} transition={{ duration: reducedMotion ? 0 : 0.22, ease: 'easeOut' }}
          ref={dialogRef} role="dialog" aria-modal="true" aria-label="Level results" tabIndex={-1}
          className="legend-dialog level-result-card"
        >
          <ArtworkFrame name="frames/glacier_panel_v3" corner={.12}/>
          <div className="level-result-toolbar">
            <span className="level-result-location">{islandName || 'Lexcoria'}</span>
            <span className="level-result-status">{isPractice ? (isVictory ? 'Practice Complete' : 'Practice Run Over') : isVictory ? 'Level Complete' : 'Try Again'}</span>
            <button type="button" className="ui-close-button" onClick={onClose} aria-label="Close results">
              <ArtworkFrame name="buttons/scale_key_v4" corner={.1} fit="height"/><span aria-hidden="true">×</span>
            </button>
            <h2 className="level-result-title">{result.title}</h2>
          </div>
          <div className="level-result-layout">
            <div className="level-result-content" tabIndex={0} aria-label={isPractice ? "Practice results" : "Results, rewards and XP"}>
              <div className="level-result-stats">
                <ResultStatTile label="Accuracy" value={formatAccuracy(result.accuracy)} tone="emerald"/>
                <ResultStatTile label="Time Taken" value={isVictory ? formatTime(result.timeMs) : 'N/A'} tone="amber"/>
                <ResultStatTile label="Tokens" value={`${result.stars}/3`} tone="emerald"/>
              </div>
              {!isPractice && <div className="level-result-heading"><p>{result.subtitle}</p></div>}
              {isPractice ? <div className="level-result-practice-note">{result.subtitle}</div> :
                <div className="level-result-rewards">
                  <div className="level-result-medals"><AnimatedStarDisplay stars={result.stars} play={playStars} waitForPlay/></div>
                  <div className="level-result-progression">
                    <div className="flex items-center justify-between"><span>XP Earned</span><span>+{result.xpGained} XP</span></div>
                    <div className="level-result-level-row flex items-center justify-between">
                      <LevelBadge level={result.newLevel} highlight={levelUpPulse}/>
                      {result.leveledUp && <span>Level Up!</span>}
                    </div>
                    <div className="level-result-progress-meter"><XpBar segments={xpSegments} instant={reducedMotion} play={playXp} onLevelUp={handleXpLevelUp} onComplete={handleXpComplete}/></div>
                  </div>
                  <div className="level-result-bonuses"><BonusBreakdown bonuses={result.bonuses}/></div>
                </div>}
            </div>
            <div className={`level-result-actions ${showButtons ? 'opacity-100' : 'pointer-events-none opacity-0'}`} inert={!showButtons || undefined}>
              <button type="button" className="ui-button-primary" onClick={isPractice || !isVictory ? onRetry : onNext || onMap}>
                <ArtworkFrame name="buttons/paper_gold_v3" corner={.1} fit="height"/>
                {isPractice ? 'Retry Practice' : isVictory ? onNext ? 'Next Level' : 'Return to Map' : 'Retry'}
              </button>
              <button type="button" className="ui-button-secondary" onClick={onMap}>
                <ArtworkFrame name="buttons/scale_key_v4" corner={.1} fit="height"/>Map
              </button>
              {calmBreakLabel && onCalmBreak && <button type="button" className="ui-button-secondary" onClick={onCalmBreak}>
                <ArtworkFrame name="buttons/scale_key_v4" corner={.1} fit="height"/>{calmBreakLabel}
              </button>}
            </div>
          </div>
        </motion.div>
      </motion.div>}
    </AnimatePresence></ShellOverlay>
  );
};

export default LevelResultsModal;
