import React, { useEffect, useState } from 'react';
import { OFFICIAL_MUNICIPAL_LOGO } from './MunicipalBrand.jsx';
import { ROUTES } from '../navigation.js';

/**
 * Professional dark-navy government footer with verified platform information,
 * verified facilitation contact notice, quick links, and accessible legal modals.
 * Contains zero fabricated phone numbers, emails, or addresses.
 */
export default function HomeFooter({
  t,
  pt,
  redesignCopy,
  onNavigate,
}) {
  const [activeLegalKey, setActiveLegalKey] = useState(null);

  useEffect(() => {
    if (!activeLegalKey) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setActiveLegalKey(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeLegalKey]);

  const quickLinks = [
    { label: pt.nav.home, path: ROUTES.HOME },
    { label: pt.nav.about, path: ROUTES.ABOUT },
    { label: pt.nav.departments, path: ROUTES.DEPARTMENTS },
    { label: pt.nav.services, path: ROUTES.SERVICES },
    { label: pt.nav.rules, path: ROUTES.RULES },
    { label: pt.nav.rti, path: ROUTES.RTI },
    { label: pt.nav.notices || 'Notice Board', path: ROUTES.NOTICES },
    { label: 'Citizen Guidance & FAQ', path: ROUTES.GUIDANCE },
    { label: pt.nav.contact, path: ROUTES.CONTACTS },
  ];

  const legalItems = [
    { key: 'privacy', label: redesignCopy.footer.privacy },
    { key: 'terms', label: redesignCopy.footer.terms },
    { key: 'accessibility', label: redesignCopy.footer.accessibility },
    { key: 'disclaimer', label: redesignCopy.footer.disclaimer },
  ];

  const activeModal = activeLegalKey ? redesignCopy.legalModals[activeLegalKey] : null;

  return (
    <footer className="ns-footer">
      <div className="ns-footer-container">
        <div className="ns-footer-grid">
          {/* Column 1: Platform Information */}
          <div className="ns-footer-col ns-footer-brand-col">
            <div className="ns-footer-brand-head">
              <img
                src={OFFICIAL_MUNICIPAL_LOGO}
                alt={t.header.logoAlt}
                className="ns-footer-logo"
              />
              <div>
                <h2>Nanded SevaSetu</h2>
                <p className="ns-footer-brand-sub">{t.footer.brandTitle}</p>
              </div>
            </div>
            <p className="ns-footer-desc">{redesignCopy.footer.platformDesc}</p>
            <span className="ns-footer-motto">{t.footer.motto}</span>
          </div>

          {/* Column 2: Important Contact Information */}
          <div className="ns-footer-col">
            <h3>{redesignCopy.footer.contactTitle}</h3>
            <dl className="ns-footer-contact-list">
              <div>
                <dt>{redesignCopy.footer.officeLabel}</dt>
                <dd>{redesignCopy.footer.officeValue}</dd>
              </div>
              <div>
                <dt>{redesignCopy.footer.hoursLabel}</dt>
                <dd>{redesignCopy.footer.hoursValue}</dd>
              </div>
            </dl>
            <p className="ns-footer-verify-note">{redesignCopy.footer.verificationNote}</p>
          </div>

          {/* Column 3: Quick Links */}
          <div className="ns-footer-col">
            <h3>{redesignCopy.footer.quickLinksTitle}</h3>
            <ul className="ns-footer-links">
              {quickLinks.map((item) => (
                <li key={`footer-link-${item.path}`}>
                  <a href={item.path} onClick={(e) => onNavigate(e, item.path)}>
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Legal & Information Links */}
          <div className="ns-footer-col">
            <h3>{redesignCopy.footer.legalTitle}</h3>
            <ul className="ns-footer-links">
              {legalItems.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    className="ns-footer-link-btn"
                    onClick={() => setActiveLegalKey(item.key)}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="ns-footer-bottom">
        <div className="ns-footer-bottom-inner">
          <p>{t.footer.copyright}</p>
          <p>{redesignCopy.footer.copyrightNote}</p>
        </div>
      </div>

      {activeModal && (
        <div
          className="ns-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ns-legal-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveLegalKey(null);
          }}
        >
          <div className="ns-lightbox-dialog ns-legal-dialog">
            <button
              type="button"
              className="ns-lightbox-close"
              aria-label="Close"
              onClick={() => setActiveLegalKey(null)}
            >
              ×
            </button>
            <div className="ns-lightbox-body">
              <span className="ns-section-tag">Nanded SevaSetu</span>
              <h3 id="ns-legal-modal-title">{activeModal.title}</h3>
              <p>{activeModal.body}</p>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
