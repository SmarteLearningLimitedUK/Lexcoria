import React, { Children, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

/**
 * Short choices use the ordinary two-column tray. When a tray would cut
 * through a line, make it a list of whole, snapping rows. Keep the original
 * buttons mounted so focus, marking and multiple selections survive paging.
 */
const PaperChoiceList: React.FC<{ children: ReactNode; long: boolean }> = ({ children, long }) => {
  const tray = useRef<HTMLDivElement>(null);
  const count = Children.count(children);
  const [position, setPosition] = useState({ first: 0, rows: count });
  const stride = useRef(0);

  function updatePosition() {
    if (!tray.current || !stride.current) return;
    const first = Math.max(0, Math.round(tray.current.scrollTop / stride.current));
    setPosition(old => old.first === first ? old : { ...old, first });
  }

  useLayoutEffect(() => {
    const box: HTMLDivElement = tray.current!;
    const choices = Array.from(box.querySelectorAll<HTMLElement>('.paper-answer-lines > button'));
    const gap = 6;
    let previous = '', frame = 0, disposed = false;
    function measure() {
      if (disposed || !box.clientWidth || !box.clientHeight) return;
      const signature = () => box.clientWidth + '/' + box.clientHeight;
      if (signature() === previous) return;
      const first = stride.current ? Math.round(box.scrollTop / stride.current) : 0;
      const focused = choices.indexOf(document.activeElement as HTMLElement);
      delete box.dataset.paged;
      box.style.removeProperty('--paper-choice-height');
      stride.current = 0;
      // Measure the grid in its own layout. A flex tray can change height
      // when the paging rail is present. Comparing the two states directly
      // makes borderline rows switch in and out on successive frames.
      if (box.scrollHeight <= box.clientHeight + 1) {
        previous = signature();
        box.scrollTop = 0;
        setPosition({ first: 0, rows: count });
        return;
      }
      // Measure the actual text with the rail in place, including iOS font
      // metrics. No question bank size or character limit drives this decision.
      box.style.setProperty('--paper-choice-window', box.clientHeight + 'px');
      box.style.setProperty('--paper-choice-gap', gap + 'px');
      box.dataset.paged = 'true';
      const height = box.clientHeight;
      box.style.setProperty('--paper-choice-window', height + 'px');
      const needed = Math.max(48, ...choices.map(b => Math.ceil(b.getBoundingClientRect().height)));
      const rows = Math.min(count, Math.max(1, Math.floor((height + gap) / (needed + gap))));
      stride.current = (height + gap) / rows;
      box.style.setProperty('--paper-choice-height', (stride.current - gap) + 'px');
      const index = Math.min(count - rows, Math.max(0, focused >= 0 ? focused : first));
      box.scrollTop = index * stride.current;
      previous = signature();
      setPosition({ first: index, rows });
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    }
    measure();
    const observer = new ResizeObserver(schedule);
    observer.observe(box, { box: 'border-box' });
    void document.fonts.ready.then(() => {
      if (!disposed) { previous = ''; schedule(); }
    });
    return () => { disposed = true; observer.disconnect(); cancelAnimationFrame(frame); };
  }, [count]);

  const { first, rows } = position;
  const last = Math.min(first + rows, count);
  const range = rows === 1 ? String(first + 1) : (first + 1) + '–' + last;
  function move(delta: number) {
    const el = tray.current;
    if (el) {
      el.scrollTop = stride.current * Math.max(0, Math.min(count - rows, first + delta * rows));
      updatePosition();
    }
  }
  return <div className={'revision-paper-options grid grid-cols-2 gap-2' + (long ? ' revision-paper-options--long' : '')}
    ref={tray} role="group" aria-label={rows < count ? 'Answer choices. Swipe up or down or use the arrows for more choices.' : 'Answer choices'} tabIndex={rows < count ? 0 : undefined}
    onScroll={updatePosition}>
    <div className="paper-answer-lines">{children}</div>
    <div className="paper-answer-rail">
      <button data-button-skin="none" type="button" aria-label="Previous choices" onClick={() => move(-1)} disabled={first === 0}>
        <ChevronUp aria-hidden="true" />
      </button>
      <span role="status" aria-label={'Choices ' + range + ' of ' + count}>{range}/{count}</span>
      <button data-button-skin="none" type="button" aria-label="Next choices" onClick={() => move(1)} disabled={last === count}>
        <ChevronDown aria-hidden="true" />
      </button>
    </div>
  </div>;
};

export default PaperChoiceList;
