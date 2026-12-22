import { useEffect, useState } from 'react';
import { GAME_HUD_MUSIC_EVENT, GAME_HUD_MUSIC_SYNC_EVENT, GAME_MUSIC_STORAGE_KEY } from '../gameHudEvents';

const SCORES = {
  map: { bpm: 82, chords: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]], bass: [45, 41, 43, 40], melody: [69, null, 72, null, 76, null, 72, null, 69, null, 67, null, 64, null, 67, null, 69, null, 72, null, 74, null, 72, null, 67, null, 64, null, 67, null, 69, null] },
  gameplay: { bpm: 106, chords: [[62, 65, 69], [58, 62, 65], [60, 64, 69], [60, 64, 67]], bass: [38, 34, 41, 36], melody: [74, null, 77, null, 81, null, 77, null, 74, null, 72, null, 69, null, 72, null, 74, null, 77, null, 79, null, 77, null, 72, null, 69, null, 72, null, 74, null] },
};

export function useShellMusic(active: boolean, muted: boolean, scene: keyof typeof SCORES) {
  const [enabled, setEnabled] = useState(() => {
    const saved = localStorage.getItem(GAME_MUSIC_STORAGE_KEY);
    return saved === null ? !window.matchMedia('(prefers-reduced-motion: reduce)').matches : saved === 'true';
  });
  useEffect(() => {
    const change = (event: Event) => {
      const next = (event as CustomEvent<{ enabled: boolean }>).detail?.enabled;
      if (typeof next === 'boolean') setEnabled(next);
    };
    window.addEventListener(GAME_HUD_MUSIC_EVENT, change);
    return () => window.removeEventListener(GAME_HUD_MUSIC_EVENT, change);
  }, []);
  useEffect(() => {
    localStorage.setItem(GAME_MUSIC_STORAGE_KEY, String(enabled));
    window.dispatchEvent(new CustomEvent(GAME_HUD_MUSIC_SYNC_EVENT, { detail: { enabled } }));
  }, [enabled]);
  useEffect(() => {
    if (!active || muted || !enabled) return;
    let context: AudioContext | null = null;
    let bus: GainNode | null = null;
    let timer: number | null = null;
    let nextTime = 0;
    let step = 0;
    const voices = new Set<OscillatorNode>();
    const score = SCORES[scene];
    const eighth = 30 / score.bpm;
    const note = (midi: number, start: number, length: number, level: number, wave: OscillatorType) => {
      if (!context || !bus) return;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = wave;
      oscillator.frequency.setValueAtTime(440 * 2 ** ((midi - 69) / 12), start);
      gain.gain.setValueAtTime(.0001, start);
      gain.gain.linearRampToValueAtTime(level, start + Math.min(.035, length * .2));
      gain.gain.exponentialRampToValueAtTime(.0001, start + length);
      oscillator.connect(gain);
      gain.connect(bus);
      voices.add(oscillator);
      oscillator.start(start);
      oscillator.stop(start + length + .01);
      oscillator.onended = () => { voices.delete(oscillator); oscillator.disconnect(); gain.disconnect(); };
    };
    const schedule = () => {
      if (!context || context.state !== 'running' || document.hidden) return;
      let scheduled = 0;
      while (nextTime < context.currentTime + .22 && scheduled++ < 4) {
        const index = step % 32;
        const bar = Math.floor(index / 8);
        if (index % 8 === 0) {
          score.chords[bar].forEach((pitch, offset) => note(pitch, nextTime + offset * .012, eighth * 7.5, .017, 'sine'));
          note(score.bass[bar], nextTime, eighth * 3.2, .052, 'triangle');
        }
        const melody = score.melody[index];
        if (melody !== null) note(melody, nextTime, eighth * 1.25, .026, 'triangle');
        nextTime += eighth;
        step++;
      }
    };
    const stop = () => {
      if (timer !== null) window.clearInterval(timer);
      timer = null;
      voices.forEach(voice => voice.stop());
      voices.clear();
    };
    const start = () => {
      if (document.hidden || timer !== null) return;
      const Context = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Context) return;
      context ??= new Context();
      if (!bus) { bus = context.createGain(); bus.gain.value = .3; bus.connect(context.destination); }
      void context.resume().catch(() => {});
      nextTime = context.currentTime + .07;
      timer = window.setInterval(schedule, 80);
    };
    const gesture = (event: Event) => { if (event.isTrusted) start(); };
    const visibility = () => { stop(); };
    window.addEventListener('pointerdown', gesture);
    window.addEventListener('keydown', gesture);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      stop();
      window.removeEventListener('pointerdown', gesture);
      window.removeEventListener('keydown', gesture);
      document.removeEventListener('visibilitychange', visibility);
      if (context && context.state !== 'closed') void context.close();
    };
  }, [active, muted, enabled, scene]);
}
