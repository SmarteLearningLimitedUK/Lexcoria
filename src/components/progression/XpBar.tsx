import React, { useEffect, useState } from 'react';

export type XpSegment = {
  level: number;
  fromXp: number;
  toXp: number;
  requiredXp: number;
};

interface XpBarProps {
  segments: XpSegment[];
  play?: boolean;
  instant?: boolean;
  onComplete?: () => void;
  onLevelUp?: (level: number) => void;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const XpBar: React.FC<XpBarProps> = ({
  segments,
  play = true,
  instant = false,
  onComplete,
  onLevelUp,
}) => {
  const [frame, setFrame] = useState({ index: 0, amount: segments[0]?.fromXp ?? 0 });

  useEffect(() => {
    if (!play || instant || !segments.length) return;
    let animation = 0;
    let index = 0;
    let started = performance.now();
    const tick = (now: number) => {
      const {level, fromXp, toXp, requiredXp} = segments[index];
      const delta = toXp - fromXp;
      const duration = clamp(420 + Math.abs(delta) / requiredXp * 680, 420, 1100);
      const elapsed = clamp((now - started) / duration, 0, 1);
      const amount = Math.round(fromXp + delta * elapsed);
      setFrame({index, amount});
      if (elapsed === 1 || delta === 0) {
        if (toXp >= requiredXp) onLevelUp?.(level + 1);
        if (++index === segments.length) {
          onComplete?.();
          return;
        }
        started = now;
      }
      animation = requestAnimationFrame(tick);
    };
    animation = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animation);
  }, [play, instant, segments, onComplete, onLevelUp]);

  const currentSegment = segments[instant ? segments.length - 1 : play ? frame.index : 0];
  if (!currentSegment) return null;
  const displayXp = instant ? currentSegment.toXp : play ? frame.amount : currentSegment.fromXp;
  const displayLevel = currentSegment.level;
  const fillPercent = clamp(displayXp / currentSegment.requiredXp * 100, 0, 100);

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.14em] text-white/70">
        <span>Level {displayLevel}</span>
        {currentSegment ? (
          <span className="text-white/80">{displayXp}/{currentSegment.requiredXp} XP</span>
        ) : null}
      </div>
      <div role="progressbar" aria-label="Level progress" aria-valuenow={displayXp} aria-valuemin={0}
        aria-valuemax={currentSegment.requiredXp} className="relative h-4 w-full overflow-hidden rounded-full border border-white/10 bg-white/10">
        <div
          className="absolute left-0 top-0 h-full rounded-full bg-[linear-gradient(90deg,#4ade80,#22d3ee,#60a5fa)] shadow-[0_0_18px_rgba(59,130,246,0.65)]"
          style={{ width: `${fillPercent}%` }}
        />
      </div>
    </div>
  );
};

export default XpBar;
