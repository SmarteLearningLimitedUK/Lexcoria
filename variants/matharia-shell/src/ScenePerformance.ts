import { createContext, useLayoutEffect, useState, type RefObject } from 'react';
export type ScenePerformance = { key: string; cue: 'idle' | 'reward' | 'error'; sequence: number; paused: boolean };
export const VisionSceneContext = createContext<ScenePerformance>({ key: '', cue: 'idle', sequence: 0, paused: false });

/** Presentation follows the English controller; it never marks an answer. */
export function useScenePerformance(root: RefObject<HTMLElement | null>, key = '') {
  const [state, setState] = useState<ScenePerformance>({ key, cue: 'idle', sequence: 0, paused: false });
  useLayoutEffect(() => {
    const stage = root.current;
    if (!stage) return;
    let previous = '';
    const update = () => {
      const main = stage.querySelector('.game-screen-main');
      const cue: ScenePerformance['cue'] = main?.querySelector('[data-result="miss"],[data-result="incorrect"],[data-phase="shorted"],[data-outcome="miss"],.sats-answer-btn--incorrect') ? 'error'
        : main?.querySelector('[data-result="success"],[data-result="correct"],[data-phase="powered"],[data-outcome="success"],.sats-answer-btn--correct') ? 'reward' : 'idle';
      const round = main?.querySelector('[data-round-id],[data-question-id],[data-puzzle-id]');
      const loaded = [...(main?.querySelectorAll('.sats-answer-btn--selected,.adventure-order-slot.is-filled,[aria-pressed="true"]') ?? [])].map(node=>node.textContent).join('|');
      const stamp = `${cue}:${round?.getAttribute('data-round-id') ?? round?.getAttribute('data-question-id') ?? round?.getAttribute('data-puzzle-id') ?? ''}:${loaded}`;
      const paused = document.documentElement.dataset.nativePaused === 'true' || Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));
      if (stamp !== previous) { previous = stamp; setState(old => ({ key, cue, sequence: old.sequence + 1, paused })); }
      else setState(old => old.paused === paused ? old : { ...old, paused });
    };
    const observer = new MutationObserver(update);
    observer.observe(stage, { subtree: true, childList: true, attributes: true, attributeFilter: ['class','aria-pressed','data-phase','data-result','data-outcome','data-round-id','data-question-id','data-puzzle-id'] });
    const dialogs = new MutationObserver(update);
    dialogs.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-native-paused'] });
    update();
    return () => { observer.disconnect(); dialogs.disconnect(); };
  }, [root, key]);
  return state;
}
