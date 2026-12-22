import React, { useLayoutEffect, useRef, useState } from 'react';
import { containsPassageQuote } from '../../utils/exactPassageQuote';
import './passage-quote-picker.css';

type Props = { passage: string; quote: string; disabled: boolean; onSelect: (value: string) => void };

const PassageQuotePicker: React.FC<Props> = ({ passage, quote, disabled, onSelect }) => {
  const excerpt = passage.split(/\n\n+/).find(paragraph => containsPassageQuote(paragraph, quote)) ?? passage;
  const words = excerpt.trim().split(/\s+/);
  const count = quote.trim().split(/\s+/).length;
  const [first, setFirst] = useState<number | null>(null);
  const [last, setLast] = useState<number | null>(null);

  const passageBox = useRef<HTMLDivElement>(null);

  // Keep whole lines in view at rest, including on a short landscape phone.
  // Size the word targets, never the surrounding controls or the passage.
  useLayoutEffect(() => {
    const box = passageBox.current;
    if (!box) return;
    const track = box.parentElement!;
    let lastRow = 0;
    const updateMarker = () => {
      const distance = box.scrollHeight - box.clientHeight;
      track.toggleAttribute('data-scrollable', distance > 1);
      if (distance <= 1) return;
      const position = Math.max(0, Math.min(1, box.scrollTop / distance));
      const length = Math.max(14, box.clientHeight ** 2 / box.scrollHeight);
      track.style.setProperty('--marker-height', length + 'px');
      track.style.setProperty('--marker-top', (box.offsetTop + position * (box.clientHeight - length)) + 'px');
    };
    const fitRows = () => {
      const style = getComputedStyle(box);
      const gap = parseFloat(style.rowGap) || 0;
      const room = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      if (room < 1) return;
      const minHeight = parseFloat(style.getPropertyValue('--quote-target')) || 48;
      const rows = Math.max(1, Math.floor((room + gap) / (minHeight + gap)));
      const row = Math.max(minHeight, (room + gap) / rows - gap);
      if (row !== lastRow) {
        lastRow = row;
        box.style.setProperty('--quote-line', row + 'px');
      }
      updateMarker();
    };
    const observer = new ResizeObserver(fitRows);
    observer.observe(box);
    box.addEventListener('scroll', updateMarker, { passive: true });
    fitRows();
    return () => {
      observer.disconnect();
      box.removeEventListener('scroll', updateMarker);
    };
  }, [excerpt]);

  function pick(index: number) {
    if (first === null || last !== null || index < first) {
      setFirst(index);
      setLast(count === 1 ? index : null);
      onSelect(count === 1 ? words[index] : '');
      return;
    }
    setLast(index);
    onSelect(words.slice(first, index + 1).join(' '));
  }

  return <section className="passage-quote-picker revision-writing-bench" aria-label="Select the exact words">
    <p role="status">{first === null ? (count === 1 ? 'Tap one word.' : 'Tap the first word of your quote.')
      : last === null ? 'Now tap the last word.'
      : last === first ? '1 word selected' : `${last - first + 1} words selected`}</p>
    <div ref={passageBox} className="passage-quote-words" role="group" aria-label="Passage words">
      {words.map((word, index) => <button
        key={index} type="button" data-button-skin="none" data-word-index={index}
        aria-pressed={first !== null && index >= first && index <= (last ?? first)}
        disabled={disabled} onClick={() => pick(index)}
      >{word}</button>)}
    </div>
  </section>;
};

export default PassageQuotePicker;
