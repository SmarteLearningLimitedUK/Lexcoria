import { GAME_AUDIO_STORAGE_KEY, GAME_HUD_MUTE_EVENT, GAME_HUD_MUTE_SYNC_EVENT } from '../gameHudEvents';
import { isNativeAppBackgrounded, NATIVE_APP_STATE_EVENT } from '../platform/nativeApp';
import { scheduleMaterialContact, type SoundMaterial } from '../../variants/matharia-shell/src/materialContact';

export type GameSoundEffect = 'tap' | 'correct' | 'incorrect' | 'complete' | 'fail' | 'place' | 'cast' | 'page';

const clips: Record<GameSoundEffect, { url: string; gain: number; seconds: number }> = {
  tap: { url: new URL('../../sounds/tap.wav', import.meta.url).href, gain: .3, seconds: .22 },
  correct: { url: new URL('../../sounds/correct.mp3', import.meta.url).href, gain: .45, seconds: 1.2 },
  incorrect: { url: new URL('../../sounds/incorrect.wav', import.meta.url).href, gain: .25, seconds: .6 },
  complete: { url: new URL('../../sounds/complete.mp3', import.meta.url).href, gain: .45, seconds: 3.5 },
  fail: { url: new URL('../../sounds/levelfail.mp3', import.meta.url).href, gain: .35, seconds: 3 },
  place: { url: new URL('../../sounds/place.wav', import.meta.url).href, gain: .35, seconds: .4 },
  cast: { url: new URL('../../sounds/cast.wav', import.meta.url).href, gain: .3, seconds: .6 },
  page: { url: new URL('../../sounds/page.wav', import.meta.url).href, gain: .25, seconds: .45 },
};
const buffers = new Map<GameSoundEffect, Promise<AudioBuffer | null>>();
const voices = new Set<AudioScheduledSourceNode>();
const materialContacts = new Set<() => void>();
let lastContactAt = -Infinity;
let requestId = 0;
let warmed = false;
let lastEffect: GameSoundEffect | null = null;
let lastPlayedAt = 0;

type ToneStep = {
  frequency: number;
  durationMs: number;
  gain?: number;
  type?: OscillatorType;
  delayMs?: number;
};

let audioContext: AudioContext | null = null;

const getAudioContext = () => {
  if (typeof window === 'undefined') return null;

  if (audioContext && audioContext.state !== 'closed') {
    return audioContext;
  }

  const Ctor = window.AudioContext
    || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!Ctor) return null;

  audioContext = new Ctor();
  return audioContext;
};

const isMuted = (muted?: boolean) => {
  if (typeof muted === 'boolean') return muted;
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem(GAME_AUDIO_STORAGE_KEY) === 'true';
};

const tonePatterns: Record<Exclude<GameSoundEffect, 'place' | 'cast' | 'page'>, ToneStep[]> = {
  tap: [
    { frequency: 680, durationMs: 55, gain: 0.06, type: 'triangle' },
  ],
  correct: [
    { frequency: 660, durationMs: 80, gain: 0.085, type: 'sine' },
    { frequency: 880, durationMs: 110, gain: 0.085, type: 'sine', delayMs: 78 },
  ],
  incorrect: [
    { frequency: 220, durationMs: 120, gain: 0.08, type: 'square' },
    { frequency: 164, durationMs: 150, gain: 0.07, type: 'square', delayMs: 105 },
  ],
  complete: [
    { frequency: 523.25, durationMs: 90, gain: 0.08, type: 'triangle' },
    { frequency: 659.25, durationMs: 100, gain: 0.09, type: 'triangle', delayMs: 86 },
    { frequency: 783.99, durationMs: 130, gain: 0.095, type: 'triangle', delayMs: 184 },
  ],
  fail: [
    { frequency: 180, durationMs: 120, gain: 0.085, type: 'square' },
    { frequency: 112, durationMs: 180, gain: 0.075, type: 'square', delayMs: 118 },
  ],
};

const scheduleTone = (ctx: AudioContext, step: ToneStep, startAt: number) => {
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.type = step.type ?? 'sine';
  oscillator.frequency.setValueAtTime(step.frequency, startAt);

  const attack = Math.max(0.008, step.durationMs / 1000 * 0.15);
  const release = Math.max(0.02, step.durationMs / 1000 * 0.55);
  const peak = Math.max(0.0001, step.gain ?? 0.08);
  const endAt = startAt + step.durationMs / 1000;

  gainNode.gain.setValueAtTime(0.0001, startAt);
  gainNode.gain.linearRampToValueAtTime(peak, startAt + attack);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, Math.max(startAt + attack + 0.001, endAt - release));
  gainNode.gain.setValueAtTime(0.0001, endAt);

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);

  oscillator.start(startAt);
  voices.add(oscillator);
  oscillator.stop(endAt + 0.02);
  oscillator.onended = () => {
    voices.delete(oscillator);
    oscillator.disconnect();
    gainNode.disconnect();
  };
};

const loadClip = (ctx: AudioContext, effect: GameSoundEffect) => {
  const cached = buffers.get(effect);
  if (cached) return cached;
  const pending = fetch(clips[effect].url).then(response => {
    if (!response.ok) throw new Error('Sound clip unavailable');
    return response.arrayBuffer();
  }).then(data => ctx.decodeAudioData(data)).catch(() => null);
  buffers.set(effect, pending);
  return pending;
};

export const stopGameSounds = () => {
  requestId++;
  for (const stop of materialContacts) stop();
  materialContacts.clear();
  voices.forEach(voice => { try { voice.stop(); } catch {} });
  voices.clear();
};

/** Matharia's dry prop contact, sharing Lexcoria's mute/pause/audio lifecycle. */
export function playGameContact(material: SoundMaterial) {
  if (isMuted() || document.hidden || isNativeAppBackgrounded() || performance.now()-lastContactAt<90) return;
  let ctx: AudioContext | null;
  try { ctx=getAudioContext(); } catch { return; }
  if(!ctx || ctx.state!=='running')return;
  lastContactAt=performance.now();
  const stop=scheduleMaterialContact(ctx,ctx.destination,material,ctx.currentTime+.01,.65,()=>materialContacts.delete(stop));
  materialContacts.add(stop);
}

export const attachGameSoundLifecycle = () => {
  const mute = (event: Event) => { if ((event as CustomEvent<{ muted?: boolean }>).detail?.muted) stopGameSounds(); };
  const hidden = () => { if (document.hidden) stopGameSounds(); };
  const nativeState = () => {
    if (!isNativeAppBackgrounded()) return;
    stopGameSounds();
    window.speechSynthesis?.cancel();
    document.querySelectorAll<HTMLMediaElement>('audio, video').forEach(media => media.pause());
  };
  const storage = (event: StorageEvent) => { if (event.key === GAME_AUDIO_STORAGE_KEY && event.newValue === 'true') stopGameSounds(); };
  window.addEventListener(GAME_HUD_MUTE_EVENT, mute);
  window.addEventListener(GAME_HUD_MUTE_SYNC_EVENT, mute);
  window.addEventListener('storage', storage);
  window.addEventListener('pagehide', stopGameSounds);
  document.addEventListener('visibilitychange', hidden);
  window.addEventListener(NATIVE_APP_STATE_EVENT, nativeState);
  return () => {
    stopGameSounds();
    window.removeEventListener(GAME_HUD_MUTE_EVENT, mute);
    window.removeEventListener(GAME_HUD_MUTE_SYNC_EVENT, mute);
    window.removeEventListener('storage', storage);
    window.removeEventListener('pagehide', stopGameSounds);
    document.removeEventListener('visibilitychange', hidden);
    window.removeEventListener(NATIVE_APP_STATE_EVENT, nativeState);
  };
};

export const playGameSound = (effect: GameSoundEffect, mutedOverride?: boolean) => {
  if (typeof window === 'undefined' || isMuted(mutedOverride)) return false;
  if (document.hidden) return false;
  const now = performance.now();
  if (lastEffect === effect && now - lastPlayedAt < 70) return false;
  let ctx: AudioContext | null;
  try { ctx = getAudioContext(); } catch { return false; }
  if (!ctx) return false;
  lastEffect = effect; lastPlayedAt = now;
  stopGameSounds();
  const identity = requestId;
  const ready = ctx.state === 'suspended' ? ctx.resume() : Promise.resolve();
  if (!warmed) {
    warmed = true;
    (Object.keys(clips) as GameSoundEffect[]).forEach(sound => { void loadClip(ctx!, sound); });
  }
  void Promise.all([ready, loadClip(ctx, effect)]).then(([, buffer]) => {
    if (identity !== requestId || isMuted() || document.hidden || ctx.state !== 'running') return;
    if (!buffer) {
      const fallback = effect === 'place' || effect === 'page' ? 'tap' : effect === 'cast' ? 'correct' : effect;
      tonePatterns[fallback].forEach(step => scheduleTone(ctx, step, ctx.currentTime + .01 + (step.delayMs ?? 0) / 1000));
      return;
    }
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    const duration = Math.min(buffer.duration, clips[effect].seconds);
    source.buffer = buffer; source.loop = false;
    gain.gain.setValueAtTime(clips[effect].gain, ctx.currentTime);
    gain.gain.setValueAtTime(clips[effect].gain, ctx.currentTime + Math.max(0, duration - .04));
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + duration);
    source.connect(gain); gain.connect(ctx.destination);
    voices.add(source);
    source.onended = () => { voices.delete(source); source.disconnect(); gain.disconnect(); };
    source.start(0, 0, duration);
  }).catch(() => {});
  return true;
};
