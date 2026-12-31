import React, { useEffect, useState } from 'react';
import { ROUTES } from '../navigation.js';

/**
 * Full-width horizontal Live News Ticker rendered immediately below the main
 * Nanded SevaSetu navigation bar.
 *
 * Displays strictly verified notices returned by the backend API.
 * Includes pause on hover/focus, accessible pause/play toggle, and reduced-motion support.
 */
export default function NewsTicker({
  items = [],
  copy,
  onNavigate,
  isLoading = false,
}) {
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPrefersReducedMotion(Boolean(mq.matches));
    sync();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    mq.addListener?.(sync);
    return () => mq.removeListener?.(sync);
  }, []);

  const hasItems = Array.isArray(items) && items.length > 0;
  const shouldScroll = hasItems && !isPaused && !prefersReducedMotion;
  const repeatedItems = shouldScroll ? [...items, ...items] : items;

  const formatDate = (value) => {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  return (
    <section className="ns-news-ticker" aria-label={copy.ariaLabel}>
      <div className="ns-news-ticker-inner">
        <div className="ns-news-ticker-badge">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z" />
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
          </svg>
          <span>{copy.label}</span>
        </div>

        <div
          className={`ns-news-ticker-viewport${shouldScroll ? ' is-scrolling' : ''}`}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocusCapture={() => setIsPaused(true)}
          onBlurCapture={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) {
              setIsPaused(false);
            }
          }}
        >
          {hasItems ? (
            <div className={`ns-news-ticker-track${shouldScroll ? ' is-animating' : ''}`}>
              {repeatedItems.map((item, idx) => {
                const isDuplicate = shouldScroll && idx >= items.length;
                const href = `${ROUTES.NOTICES}/${encodeURIComponent(item.id)}`;
                const dateLabel = formatDate(item.publishedAt);
                return (
                  <a
                    key={`${item.id}-${idx}`}
                    href={href}
                    className="ns-news-ticker-item"
                    aria-hidden={isDuplicate || undefined}
                    tabIndex={isDuplicate ? -1 : undefined}
                    onClick={(e) => onNavigate(e, href)}
                  >
                    <span className="ns-news-ticker-dot" aria-hidden="true" />
                    {item.isDemo && <span className="ns-demo-pill">DEMO</span>}
                    <span className="ns-news-ticker-text">{item.title}</span>
                    {!item.isDemo && dateLabel && <span className="ns-news-ticker-date">{dateLabel}</span>}
                  </a>
                );
              })}
            </div>
          ) : (
            <div className="ns-news-ticker-empty" role="status">
              <span>{isLoading ? 'Checking server for published official updates…' : copy.empty}</span>
              <a
                href={ROUTES.NOTICES}
                className="ns-news-ticker-link"
                onClick={(e) => onNavigate(e, ROUTES.NOTICES)}
              >
                {copy.viewAll} →
              </a>
            </div>
          )}
        </div>

        {hasItems && !prefersReducedMotion && (
          <button
            type="button"
            className="ns-news-ticker-toggle"
            aria-pressed={isPaused}
            aria-label={isPaused ? copy.play : copy.pause}
            onClick={() => setIsPaused((prev) => !prev)}
          >
            {isPaused ? (
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
                <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
              </svg>
            )}
          </button>
        )}
      </div>
    </section>
  );
}
