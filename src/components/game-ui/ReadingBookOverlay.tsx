import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, BookmarkCheck, ChevronLeft, ChevronRight, X } from 'lucide-react';

type ReadingBookOverlayProps = {
  title: string;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  children?: React.ReactNode;
  pages?: React.ReactNode[];
  markedCount?: number;
};

const ReadingBookOverlay: React.FC<ReadingBookOverlayProps> = ({
  title,
  isOpen,
  onOpen,
  onClose,
  children,
  pages,
  markedCount = 0,
}) => {
  const [pageIndex, setPageIndex] = useState(0);
  const [turning, setTurning] = useState<'next' | 'previous' | null>(null);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const turnTimeoutRef = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const wasOpenRef = useRef(false);
  const bookPages = pages?.length ? pages : [children];
  const currentPage = Math.min(pageIndex, bookPages.length - 1);
  const hasMultiplePages = bookPages.length > 1;
  const overlayHost = openButtonRef.current?.closest('.game-screen-layout');

  useEffect(() => {
    if (turnTimeoutRef.current !== null) window.clearTimeout(turnTimeoutRef.current);
    turnTimeoutRef.current = null;
    setPageIndex(0);
    setTurning(null);
  }, [title]);

  useEffect(() => {
    if (isOpen) closeButtonRef.current?.focus();
    else if (wasOpenRef.current) {
      if (turnTimeoutRef.current !== null) window.clearTimeout(turnTimeoutRef.current);
      turnTimeoutRef.current = null;
      setTurning(null);
      openButtonRef.current?.focus();
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => () => {
    if (turnTimeoutRef.current !== null) window.clearTimeout(turnTimeoutRef.current);
  }, []);

  const turnPage = (direction: 'next' | 'previous') => {
    if (turning || (direction === 'next' && currentPage >= bookPages.length - 1)
      || (direction === 'previous' && currentPage <= 0)) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPageIndex(currentPage + (direction === 'next' ? 1 : -1));
      scrollRef.current?.scrollTo(0, 0);
      return;
    }

    setTurning(direction);
    turnTimeoutRef.current = window.setTimeout(() => {
      setPageIndex(currentPage + (direction === 'next' ? 1 : -1));
      setTurning(null);
      scrollRef.current?.scrollTo(0, 0);
      turnTimeoutRef.current = null;
    }, 240);
  };

  return (
    <>
      <div className="lexcoria-book-launch">
        <button
          ref={openButtonRef}
          type="button"
          data-button-skin="none"
          onClick={onOpen}
          className="lexcoria-book-open"
          aria-label="Open passage"
          title={`Open passage: ${title}`}
        >
          <span className="lexcoria-book-open-icon"><BookOpen aria-hidden="true" /></span>
          <span className="lexcoria-book-open-copy"><strong>Open the story</strong><small>{title}</small></span>
          <span className="lexcoria-book-open-arrow" aria-hidden="true">›</span>
          {markedCount > 0 ? (
            <span className="lexcoria-book-mark-count" aria-hidden="true"><BookmarkCheck />{markedCount}</span>
          ) : null}
        </button>
      </div>

      {isOpen && overlayHost ? createPortal(
        <div
          className="reading-book-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`${title} passage`}
          onKeyDown={(event) => {
            if (event.key === 'Tab') {
              const focusable = Array.from(event.currentTarget.querySelectorAll('button:not(:disabled)')) as HTMLButtonElement[];
              const first = focusable[0];
              const last = focusable[focusable.length - 1];
              if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last?.focus();
              } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first?.focus();
              }
            }
            if (event.key === 'Escape') onClose();
            if (event.key === 'ArrowRight') turnPage('next');
            if (event.key === 'ArrowLeft') turnPage('previous');
          }}
        >
          <div className="lexcoria-book-cover-top">
            <span className="lexcoria-book-eyebrow">THE READING ROOM<span className="lexcoria-book-cover-title">{title}</span></span>
            <button ref={closeButtonRef} type="button" data-button-skin="none" onClick={onClose} className="lexcoria-book-close" aria-label="Close passage">
              <X aria-hidden="true" />
            </button>
          </div>
          <div className="lexcoria-book-paper" data-turning={turning || 'none'}>
            <div className="lexcoria-book-paper-header">
              <BookOpen aria-hidden="true" />
              <div><small>PASSAGE</small><h2>{title}</h2></div>
            </div>
            <div
              key={currentPage}
              ref={scrollRef}
              className="reading-scroll-panel"
              onTouchStart={(event) => {
                touchStartRef.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
              }}
              onTouchEnd={(event) => {
                const start = touchStartRef.current;
                if (!start) return;
                const deltaX = event.changedTouches[0].clientX - start.x;
                const deltaY = event.changedTouches[0].clientY - start.y;
                if (Math.abs(deltaX) > 65 && Math.abs(deltaX) > Math.abs(deltaY) * 1.4) {
                  turnPage(deltaX < 0 ? 'next' : 'previous');
                }
                touchStartRef.current = null;
              }}
            >
              {bookPages[currentPage]}
            </div>
          </div>
          {hasMultiplePages ? (
            <div className="lexcoria-book-controls">
              <button type="button" data-button-skin="none" onClick={() => turnPage('previous')} disabled={currentPage === 0 || Boolean(turning)} aria-label="Previous page">
                <ChevronLeft aria-hidden="true" /><span>Previous</span>
              </button>
              <div className="lexcoria-book-pagination" aria-live="polite">Page {currentPage + 1} of {bookPages.length}</div>
              <button type="button" data-button-skin="none" onClick={() => turnPage('next')} disabled={currentPage >= bookPages.length - 1 || Boolean(turning)} aria-label="Next page">
                <span>Next</span><ChevronRight aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>, overlayHost
      ) : null}
    </>
  );
};

export default ReadingBookOverlay;
