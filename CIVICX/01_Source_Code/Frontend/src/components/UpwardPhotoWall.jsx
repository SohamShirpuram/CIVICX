import React, { useEffect, useMemo, useState } from 'react';
import { getLangCode, HOMEPAGE_FACILITIES_GALLERY } from '../data/homepageContent.js';

/**
 * Continuous seamless upward-scrolling vertical photograph wall using strictly
 * verified repository photographs from frontend/public/images/.
 *
 * Features:
 * - 3 staggered columns on desktop (2 tablet, 1 mobile), calm independent speeds.
 * - Seamless duplicated sequences so zero blank gaps appear between loops.
 * - Pause on hover/focus + accessible Pause/Play toggle + reduced-motion support.
 * - Click any card to inspect the full verified photo detail modal.
 */
export default function UpwardPhotoWall({
  language = 'English',
  items = HOMEPAGE_FACILITIES_GALLERY,
}) {
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const langKey = getLangCode(language);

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

  useEffect(() => {
    if (!selectedItem) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setSelectedItem(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedItem]);

  const localize = (map) => (map && typeof map === 'object' ? map[langKey] || map.en || '' : '');

  // Distribute verified photos across 3 slightly staggered columns.
  const columns = useMemo(() => {
    if (!Array.isArray(items) || items.length === 0) return [];
    const safe = items;
    const colA = [safe[0], safe[1], safe[2]].filter(Boolean);
    const colB = [safe[3 % safe.length], safe[4 % safe.length], safe[0]].filter(Boolean);
    const colC = [safe[2 % safe.length], safe[4 % safe.length], safe[1 % safe.length]].filter(Boolean);
    return [
      { id: 'col-a', speedClass: 'is-slow', entries: colA },
      { id: 'col-b', speedClass: 'is-med', entries: colB },
      { id: 'col-c', speedClass: 'is-calm', entries: colC },
    ];
  }, [items]);

  const shouldAnimate = !isPaused && !prefersReducedMotion;

  return (
    <section
      className="ns-section ns-photowall-section"
      aria-labelledby="upward-photo-wall-heading"
    >
      <div className="ns-container">
        <header className="ns-photowall-header">
          <div>
            <span className="ns-section-tag">NANDED IN FOCUS</span>
            <h2 id="upward-photo-wall-heading">Municipal Landmarks &amp; Civic Spaces</h2>
            <p>
              Seamless upward-scrolling wall showcasing verified Nanded civic and municipal
              building photographs from repository assets. Hover or use the button to pause.
            </p>
          </div>
          {!prefersReducedMotion && (
            <button
              type="button"
              className="pd-btn-secondary pd-btn-sm"
              aria-pressed={isPaused}
              onClick={() => setIsPaused((prev) => !prev)}
            >
              {isPaused ? 'Resume Wall' : 'Pause Wall'}
            </button>
          )}
        </header>

        <div
          className={`ns-photowall-viewport${shouldAnimate ? ' is-scrolling' : ''}`}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocusCapture={() => setIsPaused(true)}
          onBlurCapture={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) {
              setIsPaused(false);
            }
          }}
        >
          <div className="ns-photowall-fade ns-photowall-fade--top" aria-hidden="true" />
          <div className="ns-photowall-fade ns-photowall-fade--bottom" aria-hidden="true" />

          <div className="ns-photowall-grid">
            {columns.map((col) => {
              const stream = shouldAnimate ? [...col.entries, ...col.entries] : col.entries;
              return (
                <div key={col.id} className="ns-photowall-col">
                  <div
                    className={`ns-photowall-track ${col.speedClass}${shouldAnimate ? ' is-animating' : ''}`}
                  >
                    {stream.map((item, idx) => {
                      const isDup = shouldAnimate && idx >= col.entries.length;
                      const title = localize(item.title);
                      const category = localize(item.categoryLabel);
                      return (
                        <button
                          key={`${col.id}-${item.id}-${idx}`}
                          type="button"
                          className="ns-photowall-tile"
                          aria-hidden={isDup || undefined}
                          tabIndex={isDup ? -1 : undefined}
                          onClick={() => setSelectedItem(item)}
                        >
                          <img
                            src={item.imageSrc}
                            alt={title}
                            loading="lazy"
                            decoding="async"
                          />
                          <div className="ns-photowall-caption">
                            <span>{category}</span>
                            <strong>{title}</strong>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {selectedItem && (
        <div
          className="ns-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ns-wall-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedItem(null);
          }}
        >
          <div className="ns-lightbox-dialog">
            <button
              type="button"
              className="ns-lightbox-close"
              aria-label="Close preview"
              onClick={() => setSelectedItem(null)}
            >
              ×
            </button>
            <div className="ns-lightbox-img-wrap">
              <img
                src={selectedItem.imageSrc}
                alt={localize(selectedItem.title)}
                className="ns-lightbox-img"
              />
            </div>
            <div className="ns-lightbox-body">
              <span className="ns-section-tag">{localize(selectedItem.categoryLabel)}</span>
              <h3 id="ns-wall-modal-title">{localize(selectedItem.title)}</h3>
              <p>{localize(selectedItem.description)}</p>
              <p className="ns-lightbox-location">
                <strong>{localize(selectedItem.location)}</strong>
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
