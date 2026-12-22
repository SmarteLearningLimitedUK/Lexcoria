import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import ArtworkFrame from '../../../variants/matharia-shell/src/ArtworkFrame';
import Folio from '../../folio/Folio';
import WellbeingShell from '../WellbeingShell';
import { WellbeingActivityComponentProps } from '../types';
import { useActivityTimers } from '../useActivityTimers';
import { isNativeAppBackgrounded, useNativeAppBackgrounded } from '../../platform/nativeApp';

const feelingWords = [
  'worried',
  'frustrated',
  'tired',
  'nervous',
  'sad',
  'calm',
  'steady',
  'brave',
];

const ThoughtSort: React.FC<WellbeingActivityComponentProps> = ({ title, onComplete, onExit }) => {
  const quiet = useReducedMotion();
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState('Choose words that match how you feel');
  const [micReady, setMicReady] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [released, setReleased] = useState(false);
  const [balloonRise, setBalloonRise] = useState(false);
  const [micBusy, setMicBusy] = useState(false);
  const schedule = useActivityTimers();
  const backgrounded = useNativeAppBackgrounded();
  const mounted = useRef(true);
  const requestVersion = useRef(0);
  const completed = useRef(false);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const stableBlowRef = useRef(0);

  const balloonText = useMemo(() => selected.length > 2 ? selected.length + ' words' : selected.join(' · '), [selected]);
  const progress = released ? 100 : selected.length * 20;

  const handleSelectWord = (word: string) => {
    if (released) return;
    const removing = selected.includes(word);
    const next = removing ? selected.filter(item => item !== word) : [...selected, word].slice(0, 4);
    setSelected(next);
    setMessage(!removing && selected.length === 4 ? 'Four words fit. Tap one to remove it.' : removing ? 'Keep the balloon light' : next.length >= 3 ? 'The balloon is filling up nicely' : 'Add a few words to fill the balloon');
  };

  const stopMic = useCallback((update = true) => {
    requestVersion.current++;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    analyserRef.current = null;
    stableBlowRef.current = 0;
    if (update && mounted.current) { setMicReady(false); setMicBusy(false); setMicLevel(0); }
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; stopMic(false); };
  }, [stopMic]);
  useEffect(() => { if (backgrounded) stopMic(); }, [backgrounded, stopMic]);
  useEffect(() => { if (selected.length < 2 && micReady) stopMic(); }, [selected.length, micReady, stopMic]);

  const releaseBalloon = useCallback((delay: number) => {
    if (completed.current || selectedRef.current.length < 2) return;
    completed.current = true;
    stopMic();
    setReleased(true);
    setBalloonRise(true);
    setMessage('Let it float away');
    schedule(onComplete, delay);
  }, [onComplete, schedule, stopMic]);

  const startMic = async () => {
    if (released || micReady || micBusy || selected.length < 2) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage('Microphone not available. Use the words, then tap release.');
      return;
    }
    const version = ++requestVersion.current;
    setMicBusy(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current || requestVersion.current !== version || isNativeAppBackgrounded()) { stream.getTracks().forEach(track => track.stop()); return; }
      streamRef.current = stream;
      const AudioContextCtor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextCtor) {
        setMessage('Microphone not available. Use the words, then tap release.');
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        return;
      }
      const audioCtx = new AudioContextCtor();
      audioCtxRef.current = audioCtx;
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);
      streamRef.current = stream;
      audioCtxRef.current = audioCtx;
      analyserRef.current = analyser;
      setMicReady(true);
      setMessage('Blow to send the balloon away');

      const buffer = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (isNativeAppBackgrounded()) { stopMic(); return; }
        const node = analyserRef.current;
        if (!node) return;
        node.getByteTimeDomainData(buffer);
        let total = 0;
        for (let index = 0; index < buffer.length; index += 1) {
          const centered = buffer[index] - 128;
          total += centered * centered;
        }
        const rms = Math.sqrt(total / buffer.length) / 128;
        setMicLevel(rms);
        if (rms > 0.12) {
          stableBlowRef.current += 1;
        } else {
          stableBlowRef.current = 0;
        }
        if (stableBlowRef.current >= 10 && !released) {
          releaseBalloon(1600);
          return;
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      if (mounted.current && requestVersion.current === version) { setMessage('Microphone blocked. Use the words, then tap release.'); stopMic(); }
    } finally { if (mounted.current && requestVersion.current === version) setMicBusy(false); }
  };

  const handleRelease = () => {
    releaseBalloon(1200);
  };

  return (
    <WellbeingShell title={title} subtitle={message} type="Thought Reset" progress={progress} onExit={onExit}>
      <div className="thought-layout">
        <div className="thought-words">
          {feelingWords.map((word) => {
            const active = selected.includes(word);
            return (
              <motion.button
                key={word}
                type="button"
                data-button-skin="none"
                aria-pressed={active}
                disabled={released}
                onClick={() => handleSelectWord(word)}
                whileTap={{ scale: 0.95 }}
                className={`rounded-full border px-4 py-2 text-sm font-black uppercase tracking-[0.12em] transition ${
                  active
                    ? 'border-emerald-100/60 bg-emerald-300/25 text-emerald-50'
                    : 'border-white/12 bg-white/8 text-white/82 hover:bg-white/14'
                }`}
              >
                {word}
              </motion.button>
            );
          })}
        </div>

        <div className="thought-balloon-stage">
          <motion.div className="balloon-basket" initial={false}
            animate={{ y:balloonRise&&!quiet?'-110%':'0%', opacity:balloonRise?0:1 }}
            transition={{duration: quiet ? 0 : 1.15, ease:'easeInOut'}}>
            <Folio scene="streamer" load={Math.min(1,selected.length/3)} choice={selected.length}/>
          </motion.div>
          {!released && balloonText && <div className="balloon-words" role="status">{balloonText}</div>}
        </div>
        <div className="thought-actions">
          <p>{selected.length < 2 ? 'Choose two or more words.' : 'Release or blow with the mic on.'}</p>
          <div>
            <button type="button" aria-label={micBusy ? 'Connecting microphone' : micReady ? 'Microphone ready' : 'Turn on microphone'} onClick={startMic} disabled={released || micBusy || selected.length < 2} className="ui-button-secondary matharia-artwork-control"><ArtworkFrame name="buttons/scale_key_v4" corner={.1} fit="height"/>
              {micBusy ? 'Connecting…' : micReady ? 'Microphone ready' : 'Use mic'}
            </button>
            <button type="button" onClick={handleRelease} disabled={released || selected.length < 2} className="ui-button-primary matharia-artwork-control"><ArtworkFrame name="buttons/paper_gold_v3" corner={.1} fit="height"/>
              Release balloon
            </button>
          </div>
           <small hidden={!micReady}>
            Mic level {Math.round(micLevel * 100)}
          </small>
        </div>
      </div>
    </WellbeingShell>
  );
};

export default ThoughtSort;

