import React, { useEffect, useState } from 'react';
import { ROUTES } from '../navigation.js';

function formatNoticeDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Shared floating-items notice list used inside CitizenNoticeList and AdministrationNoticeList.
 * Only inner items smoothly scroll; the surrounding board card remains completely stationary.
 */
export function NoticeStreamCard({
  id,
  variant = 'citizen',
  title,
  subtitle,
  icon,
  items = [],
  copy,
  emptyTitle,
  emptyBody,
  isLoading = false,
  onNavigate,
  quickLinks = [],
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
  // Scroll smoothly when there are multiple items and user hasn't paused or requested reduced motion.
  const canAnimate = hasItems && items.length > 1 && !prefersReducedMotion;
  const shouldAnimate = canAnimate && !isPaused;
  const renderedItems = shouldAnimate ? [...items, ...items] : items;

  return (
    <article
      id={id}
      className={`ns-notice-card ns-notice-card--${variant}`}
      aria-labelledby={`${id}-heading`}
    >
      <header className="ns-notice-card-header">
        <div className="ns-notice-card-title-group">
          <span className="ns-notice-card-icon" aria-hidden="true">{icon}</span>
          <div>
            <h3 id={`${id}-heading`}>{title}</h3>
            <p>{subtitle}</p>
          </div>
        </div>
        <div className="ns-notice-card-controls">
          <span className="ns-notice-count-badge" aria-label={`${items.length} published notices`}>
            {items.length}
          </span>
          {canAnimate && (
            <button
              type="button"
              className="ns-notice-pause-btn"
              aria-pressed={isPaused}
              aria-label={isPaused ? copy.play : copy.pause}
              onClick={() => setIsPaused((prev) => !prev)}
            >
              {isPaused ? copy.play : copy.pause}
            </button>
          )}
        </div>
      </header>

      <div
        className={`ns-notice-viewport${shouldAnimate ? ' is-scrolling' : ''}`}
        tabIndex={0}
        aria-label={title}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocusCapture={() => setIsPaused(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            setIsPaused(false);
          }
        }}
      >
        {isLoading ? (
          <div className="ns-notice-empty" role="status">
            <p>{copy.loading}</p>
          </div>
        ) : hasItems ? (
          <ul className={`ns-notice-list${shouldAnimate ? ' is-animating' : ''}`}>
            {renderedItems.map((notice, idx) => {
              const isDuplicate = shouldAnimate && idx >= items.length;
              const detailHref = `${ROUTES.NOTICES}/${encodeURIComponent(notice.id)}`;
              const dateLabel = formatNoticeDate(notice.publishedAt);
              return (
                <li
                  key={`${notice.id}-${idx}`}
                  className="ns-notice-item"
                  aria-hidden={isDuplicate || undefined}
                >
                  <div className="ns-notice-item-meta">
                    {notice.isDemo && (
                      <span className="ns-demo-pill">DEMO</span>
                    )}
                    {!notice.isDemo && notice.latest && (
                      <span className="ns-notice-latest-pill">{copy.latestBadge}</span>
                    )}
                    {notice.topic && (
                      <span className="ns-notice-topic">{notice.topic}</span>
                    )}
                    {!notice.isDemo && dateLabel && <time dateTime={notice.publishedAt}>{dateLabel}</time>}
                    {!notice.isDemo && notice.referenceLabel && (
                      <span className="ns-notice-ref">{notice.referenceLabel}</span>
                    )}
                  </div>
                  <a
                    href={detailHref}
                    className="ns-notice-item-title"
                    tabIndex={isDuplicate ? -1 : undefined}
                    onClick={(e) => onNavigate(e, detailHref)}
                  >
                    {notice.title}
                  </a>
                  {notice.summary && (
                    <p className="ns-notice-item-summary">{notice.summary}</p>
                  )}
                  <a
                    href={detailHref}
                    className="ns-notice-item-link"
                    tabIndex={isDuplicate ? -1 : undefined}
                    onClick={(e) => onNavigate(e, detailHref)}
                  >
                    {copy.viewDetails} <span aria-hidden="true">→</span>
                  </a>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="ns-notice-empty" role="status">
            <span className="ns-notice-empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="8" y1="13" x2="16" y2="13" />
                <line x1="8" y1="17" x2="13" y2="17" />
              </svg>
            </span>
            <h4>{emptyTitle}</h4>
            <p>{emptyBody}</p>
            {quickLinks.length > 0 && (
              <div className="ns-notice-empty-links">
                {quickLinks.map((ql) => (
                  <a
                    key={ql.href}
                    href={ql.href}
                    className="ns-notice-quick-link"
                    onClick={(e) => onNavigate(e, ql.href)}
                  >
                    {ql.label}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <footer className="ns-notice-card-footer">
        <a
          href={ROUTES.NOTICES}
          className="ns-notice-view-all"
          onClick={(e) => onNavigate(e, ROUTES.NOTICES)}
        >
          {copy.viewAll} <span aria-hidden="true">→</span>
        </a>
      </footer>
    </article>
  );
}

export default function CitizenNoticeList({ items = [], copy, isLoading = false, onNavigate }) {
  return (
    <NoticeStreamCard
      id="citizen-notice-board"
      variant="citizen"
      title={copy.citizenTitle}
      subtitle={copy.citizenSubtitle}
      icon={
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
      }
      items={items}
      copy={copy}
      emptyTitle={copy.citizenEmptyTitle}
      emptyBody={copy.citizenEmptyBody}
      isLoading={isLoading}
      onNavigate={onNavigate}
      quickLinks={[
        { label: copy.quickRegister, href: ROUTES.REGISTER },
        { label: copy.quickTrack, href: ROUTES.TRACK },
      ]}
    />
  );
}
