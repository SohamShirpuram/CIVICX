import React, { useEffect, useState } from 'react';
import { getLangCode, HOMEPAGE_FACILITIES_GALLERY } from '../data/homepageContent.js';

/**
 * Achievements & Development Gallery showcasing genuine, verified municipal and
 * public-service photographs from frontend/public/images/.
 * Supports an accessible click-to-open image detail modal with keyboard close.
 */
export default function AchievementsGallery({
  language = 'English',
  copy,
  items = HOMEPAGE_FACILITIES_GALLERY,
}) {
  const [selectedItem, setSelectedItem] = useState(null);
  const [failedImages, setFailedImages] = useState({});
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const langKey = getLangCode(language);

  const categories = ['ALL', ...Array.from(new Set(items.map((it) => it.categoryLabel?.en).filter(Boolean)))];
  const visibleItems = categoryFilter === 'ALL'
    ? items
    : items.filter((it) => it.categoryLabel?.en === categoryFilter);

  useEffect(() => {
    if (!selectedItem) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSelectedItem(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedItem]);

  const localize = (map) => {
    if (!map || typeof map !== 'object') return '';
    return map[langKey] || map.en || '';
  };

  return (
    <section
      className="ns-section ns-gallery-section"
      aria-labelledby="achievements-gallery-heading"
    >
      <div className="ns-container">
        <header className="ns-section-header">
          <span className="ns-section-tag">{copy.tag}</span>
          <h2 id="achievements-gallery-heading">{copy.heading}</h2>
          <p>{copy.subtitle}</p>
        </header>

        <div className="pd-filter-pills" role="tablist" aria-label="Filter photographs by category" style={{ justifyContent: 'center', marginBottom: 24 }}>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={categoryFilter === cat}
              className={`pd-filter-pill${categoryFilter === cat ? ' is-active' : ''}`}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat === 'ALL' ? `All (${items.length})` : cat}
            </button>
          ))}
        </div>

        <div className="ns-gallery-grid">
          {visibleItems.map((item) => {
            const title = localize(item.title);
            const description = localize(item.description);
            const category = localize(item.categoryLabel);
            const location = localize(item.location);
            const failed = Boolean(failedImages[item.id]);

            return (
              <button
                key={item.id}
                type="button"
                className="ns-gallery-card"
                aria-label={`${title} — ${copy.openPreview}`}
                onClick={() => setSelectedItem(item)}
              >
                <div className="ns-gallery-img-wrap">
                  {failed ? (
                    <div className="ns-gallery-img-fallback" aria-hidden="true">
                      <svg viewBox="0 0 64 64" width="44" height="44" fill="none" stroke="currentColor" strokeWidth="2.2">
                        <rect x="8" y="14" width="48" height="36" rx="4" />
                        <circle cx="22" cy="26" r="4" />
                        <path d="M12 46l12-12 9 9 8-7 11 10" />
                      </svg>
                    </div>
                  ) : (
                    <img
                      src={item.imageSrc}
                      alt={title}
                      className="ns-gallery-img"
                      loading="lazy"
                      decoding="async"
                      onError={() =>
                        setFailedImages((prev) => ({
                          ...prev,
                          [item.id]: true,
                        }))
                      }
                    />
                  )}
                  <span className="ns-gallery-badge">{category}</span>
                </div>
                <div className="ns-gallery-card-body">
                  <h3>{title}</h3>
                  <p>{description}</p>
                  <div className="ns-gallery-card-meta">
                    <span className="ns-gallery-location">
                      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0Z" />
                        <circle cx="12" cy="10" r="3" />
                      </svg>
                      {location}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <p className="ns-section-note">{copy.statusNote}</p>
        <p className="ns-section-note" style={{ marginTop: 6, fontSize: '0.78rem' }}>
          Additional operational photography categories (Water Tank Maintenance, Road Paving,
          Waste Collection, Drainage Operations, Public Health Camps, Parks, Streetlights, and
          Service Counters) will be published here once officially licensed NWCMC photographs are supplied.
        </p>
      </div>

      {selectedItem && (
        <div
          className="ns-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ns-lightbox-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedItem(null);
          }}
        >
          <div className="ns-lightbox-dialog">
            <button
              type="button"
              className="ns-lightbox-close"
              aria-label={copy.closeModal}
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
              <h3 id="ns-lightbox-title">{localize(selectedItem.title)}</h3>
              <p>{localize(selectedItem.description)}</p>
              <p className="ns-lightbox-location">
                <strong>{localize(selectedItem.location)}</strong>
              </p>
              <p className="ns-lightbox-note">{copy.statusNote}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
