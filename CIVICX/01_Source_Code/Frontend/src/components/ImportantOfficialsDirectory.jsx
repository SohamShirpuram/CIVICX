import React, { useState } from 'react';
import { ROUTES } from '../navigation.js';

/**
 * Important Officials Directory displaying strictly the three existing verified
 * Nanded-Waghala City Municipal Corporation officials configured in translations.js.
 * No fabricated contacts or duplicate state-level leadership entries.
 */
export default function ImportantOfficialsDirectory({
  members = [],
  tag,
  heading,
  subtitle,
  officeLabel,
  detailsLinkLabel,
  verifiedNote,
  onNavigate,
}) {
  const [failedPortraits, setFailedPortraits] = useState({});

  if (!Array.isArray(members) || members.length === 0) {
    return null;
  }

  return (
    <section
      className="ns-section ns-officials-section"
      aria-labelledby="important-officials-heading"
    >
      <div className="ns-container">
        <header className="ns-section-header">
          <span className="ns-section-tag">{tag}</span>
          <h2 id="important-officials-heading">{heading}</h2>
          <p>{subtitle}</p>
        </header>

        <div className="ns-officials-grid">
          {members.map((member) => {
            const showFallback = !member.imageSrc || Boolean(failedPortraits[member.id]);
            return (
              <article key={member.id} className="ns-official-card">
                <div className="ns-official-photo-wrap">
                  {showFallback ? (
                    <div
                      className="ns-official-fallback"
                      role="img"
                      aria-label={member.designation}
                    >
                      <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
                        <circle cx="32" cy="23" r="12" fill="currentColor" opacity="0.55" />
                        <path
                          d="M12 56c0-11 9-18 20-18s20 7 20 18"
                          fill="currentColor"
                          opacity="0.55"
                        />
                      </svg>
                    </div>
                  ) : (
                    <img
                      src={member.imageSrc}
                      alt={member.imageAlt}
                      className="ns-official-photo"
                      loading="lazy"
                      decoding="async"
                      onError={() =>
                        setFailedPortraits((prev) => ({
                          ...prev,
                          [member.id]: true,
                        }))
                      }
                    />
                  )}
                </div>
                <div className="ns-official-body">
                  <span className="ns-official-designation">{member.designation}</span>
                  <h3 className="ns-official-name">{member.name}</h3>
                  <p className="ns-official-office">{officeLabel}</p>
                  <a
                    href={ROUTES.CONTACTS}
                    className="ns-official-details-link"
                    onClick={(e) => onNavigate(e, ROUTES.CONTACTS)}
                  >
                    {detailsLinkLabel} <span aria-hidden="true">→</span>
                  </a>
                </div>
              </article>
            );
          })}
        </div>

        {verifiedNote && <p className="ns-section-note">{verifiedNote}</p>}
      </div>
    </section>
  );
}
