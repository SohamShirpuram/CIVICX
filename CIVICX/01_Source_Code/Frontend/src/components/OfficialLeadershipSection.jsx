import React, { useState } from 'react';
import { OFFICIAL_LEADERSHIP_PROFILES } from '../data/officialLeadership.js';
import '../styles/official-leadership.css';

function getInitials(name = '') {
  return name
    .replace(/^(Shri\.|Smt\.|Dr\.|Hon\.)\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

export default function OfficialLeadershipSection({
  profiles = OFFICIAL_LEADERSHIP_PROFILES,
  ariaLabel = 'Government of Maharashtra Official Leadership',
  eyebrow = 'GOVERNMENT OF MAHARASHTRA',
  heading = 'Official Leadership',
}) {
  const [failedImages, setFailedImages] = useState({});

  if (!Array.isArray(profiles) || profiles.length === 0) {
    return null;
  }

  return (
    <section className="official-leadership-section" aria-label={ariaLabel}>
      <div className="official-leadership-container">
        {(eyebrow || heading) && (
          <header className="official-leadership-header">
            {eyebrow && <span className="ns-section-tag">{eyebrow}</span>}
            {heading && <h2>{heading}</h2>}
          </header>
        )}
        <div className="official-leadership-grid">
          {profiles.map((profile) => {
            const showFallback = !profile.imageSrc || Boolean(failedImages[profile.id]);
            return (
              <article key={profile.id} className="official-leadership-card">
                <div className="official-leadership-portrait-wrap">
                  {showFallback ? (
                    <span className="official-leadership-fallback" aria-hidden="true">
                      {getInitials(profile.name)}
                    </span>
                  ) : (
                    <img
                      src={profile.imageSrc}
                      alt={profile.alt || `${profile.name}, ${profile.designation} ${profile.organization}`}
                      className="official-leadership-portrait"
                      width="112"
                      height="112"
                      loading="eager"
                      decoding="async"
                      onError={() =>
                        setFailedImages((prev) => ({
                          ...prev,
                          [profile.id]: true,
                        }))
                      }
                    />
                  )}
                </div>
                <h3 className="official-leadership-name">{profile.name}</h3>
                <p className="official-leadership-designation">{profile.designation}</p>
                <p className="official-leadership-org">{profile.organization}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
