import React, { useEffect, useRef, useState } from 'react';
import { getCatalogUiText, getLocalizedLabel } from '../api/referenceDepartments.js';
import { HOME_SECTIONS, ROUTES } from '../navigation.js';
import PortalServiceIcon from './PortalServiceIcon.jsx';

const STATE_LEADERSHIP = [
  {
    id: 'governor',
    name: 'Shri. Jishnu Varma',
    roleLine1: 'Hon. Governor,',
    roleLine2: 'Government of Maharashtra',
    imageSrc: '/images/leadership/governor-jishnu-varma.jpg'
  },
  {
    id: 'chief-minister',
    name: 'Shri. Devendra Fadnavis',
    roleLine1: 'Hon. Chief Minister,',
    roleLine2: 'Government of Maharashtra',
    imageSrc: '/images/leadership/cm-devendra-fadnavis.jpg'
  },
  {
    id: 'deputy-cm-shinde',
    name: 'Shri. Eknath Shinde',
    roleLine1: 'Hon. Deputy Chief Minister,',
    roleLine2: 'Government of Maharashtra',
    imageSrc: '/images/leadership/dcm-eknath-shinde.jpg'
  },
  {
    id: 'deputy-cm-pawar',
    name: 'Smt. Sunetra Pawar',
    roleLine1: 'Hon. Deputy Chief Minister,',
    roleLine2: 'Government of Maharashtra',
    imageSrc: '/images/leadership/dcm-sunetra-pawar.jpg'
  }
];

export default function HomePage({
  t,
  pt,
  language = 'English',
  departmentCatalog = [],
  catalogStatus = 'loading',
  onRetryCatalog,
  onNavigate,
  onOpenAssistant,
  onSelectDepartment,
  requestedComingSoonId = null,
  onClearRequestedComingSoon
}) {
  const [failedPortraits, setFailedPortraits] = useState({});
  const [comingSoonService, setComingSoonService] = useState(null);
  const modalCloseBtnRef = useRef(null);
  const lastTriggerRef = useRef(null);

  const catalogText = getCatalogUiText(language);

  useEffect(() => {
    if (!requestedComingSoonId) return;
    const match = pt.services.items.find((item) => item.id === requestedComingSoonId && !item.live);
    if (match) {
      setComingSoonService(match);
    }
    onClearRequestedComingSoon?.();
  }, [requestedComingSoonId, pt.services.items, onClearRequestedComingSoon]);

  useEffect(() => {
    if (!comingSoonService) return undefined;
    const frameId = window.requestAnimationFrame(() => {
      modalCloseBtnRef.current?.focus();
    });
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setComingSoonService(null);
        lastTriggerRef.current?.focus?.();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frameId);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [comingSoonService]);

  const closeComingSoonModal = () => {
    setComingSoonService(null);
    lastTriggerRef.current?.focus?.();
  };

  const handlePortraitError = (memberId) => {
    setFailedPortraits((prev) => ({
      ...prev,
      [memberId]: true
    }));
  };

  const handleServiceActivate = (event, item) => {
    if (!item.live) {
      event.preventDefault();
      lastTriggerRef.current = event.currentTarget;
      setComingSoonService(item);
      return;
    }
    if (item.action === 'assistant') {
      event.preventDefault();
      onOpenAssistant();
      return;
    }
    if (item.section) {
      onNavigate(event, ROUTES.CITIZEN, item.section);
      return;
    }
    if (item.route === 'register') {
      onNavigate(event, ROUTES.REGISTER);
    } else if (item.route === 'track') {
      onNavigate(event, ROUTES.TRACK);
    }
  };

  const infoSectionOrder = [
    { id: HOME_SECTIONS.RULES, data: pt.infoSections.rules },
    { id: HOME_SECTIONS.RTI, data: pt.infoSections.rti },
    { id: HOME_SECTIONS.CHARTER, data: pt.infoSections.charter },
    { id: HOME_SECTIONS.NOTICES, data: pt.infoSections.notices },
    { id: HOME_SECTIONS.TENDERS, data: pt.infoSections.tenders }
  ];

  return (
    <div className="nwcmc-home">
      {/* 0. Official State Leadership Section */}
      <section className="nwcmc-state-leadership" aria-label="Official Leadership, Government of Maharashtra">
        <div className="nwcmc-container">
          <div className="nwcmc-state-leadership-grid">
            {STATE_LEADERSHIP.map((leader) => (
              <article key={leader.id} className="nwcmc-state-leader-card">
                <div className="nwcmc-state-leader-avatar">
                  <img
                    src={leader.imageSrc}
                    alt={`${leader.name}, ${leader.roleLine1} ${leader.roleLine2}`}
                    loading="eager"
                  />
                </div>
                <h2 className="nwcmc-state-leader-name">{leader.name}</h2>
                <p className="nwcmc-state-leader-role">
                  <span>{leader.roleLine1}</span>
                  <span>{leader.roleLine2}</span>
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 1. Full-Width Hero with Original NWCMC Building Photo as Background */}
      <section className="nwcmc-hero" id="home" aria-label={pt.hero.title}>
        <div className="nwcmc-hero-overlay" aria-hidden="true" />
        <div className="nwcmc-hero-inner">
          <div className="nwcmc-hero-content">
            <span className="nwcmc-hero-badge">{pt.hero.badge}</span>
            <h2>{pt.hero.title}</h2>
            <p>{pt.hero.subtitle}</p>
            <div className="nwcmc-hero-actions">
              <a
                href={ROUTES.REGISTER}
                className="nwcmc-btn-primary nwcmc-btn-lg"
                onClick={(event) => onNavigate(event, ROUTES.REGISTER)}
              >
                {pt.hero.primaryCta}
              </a>
              <a
                href={ROUTES.TRACK}
                className="nwcmc-btn-hero-secondary nwcmc-btn-lg"
                onClick={(event) => onNavigate(event, ROUTES.TRACK)}
              >
                {pt.hero.secondaryCta}
              </a>
              <a
                href={`${ROUTES.CITIZEN}#${HOME_SECTIONS.SERVICES}`}
                className="nwcmc-btn-hero-ghost nwcmc-btn-lg"
                onClick={(event) => onNavigate(event, ROUTES.CITIZEN, HOME_SECTIONS.SERVICES)}
              >
                {pt.hero.tertiaryCta}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Verified Municipal Officials / Leadership */}
      <section className="nwcmc-section nwcmc-officials-section" aria-labelledby="officials-heading">
        <div className="nwcmc-container">
          <div className="nwcmc-section-header">
            <span className="nwcmc-section-tag">{pt.officials.tag}</span>
            <h2 id="officials-heading">{pt.officials.heading}</h2>
            <p>{pt.officials.subtitle}</p>
          </div>

          <div className="nwcmc-officials-grid">
            {t.leadership.members.map((member) => {
              const showFallback = !member.imageSrc || Boolean(failedPortraits[member.id]);
              return (
                <article key={member.id} className="nwcmc-official-card">
                  <div className="nwcmc-official-photo-wrap">
                    {showFallback ? (
                      <div
                        className="nwcmc-official-fallback"
                        role="img"
                        aria-label={member.designation}
                      >
                        <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
                          <circle cx="32" cy="23" r="12" fill="currentColor" opacity="0.55" />
                          <path d="M12 56c0-11 9-18 20-18s20 7 20 18" fill="currentColor" opacity="0.55" />
                        </svg>
                      </div>
                    ) : (
                      <img
                        src={member.imageSrc}
                        alt={member.imageAlt}
                        className="nwcmc-official-photo"
                        loading="eager"
                        onError={() => handlePortraitError(member.id)}
                      />
                    )}
                  </div>
                  <div className="nwcmc-official-meta">
                    <span className="nwcmc-official-role">{member.designation}</span>
                    <h3>{member.name}</h3>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Citizen Services — Clean Consistent Design System */}
      <section className="nwcmc-section nwcmc-services-section" id={HOME_SECTIONS.SERVICES} aria-labelledby="services-heading">
        <div className="nwcmc-container">
          <header className="cs-section-header">
            <span className="cs-section-eyebrow">{pt.services.tag}</span>
            <h2 id="services-heading" className="cs-section-title">{pt.services.heading}</h2>
            <p className="cs-section-desc">{pt.services.subtitle}</p>
          </header>

          {(() => {
            const liveServices = pt.services.items.filter((item) => item.live);
            const upcomingServices = pt.services.items.filter((item) => !item.live);

            const renderServiceCard = (item) => {
              const href = item.live
                ? item.route === 'register'
                  ? ROUTES.REGISTER
                  : item.route === 'track'
                    ? ROUTES.TRACK
                    : item.section
                      ? `${ROUTES.CITIZEN}#${item.section}`
                      : undefined
                : undefined;

              const inner = (
                <>
                  <div className="cs-card-top">
                    <span className="cs-card-icon">
                      <PortalServiceIcon name={item.icon} size={20} />
                    </span>
                    <span className={`cs-status-badge${item.live ? ' is-live' : ' is-soon'}`}>
                      {item.live ? pt.services.liveBadge : pt.services.comingSoonBadge}
                    </span>
                  </div>
                  <h4 className="cs-card-title">{item.title}</h4>
                  <p className="cs-card-desc">{item.description}</p>
                  <span className={`cs-card-action${item.live ? ' is-live' : ' is-soon'}`}>
                    {item.live ? pt.services.openAction : pt.services.infoAction}
                    <span aria-hidden="true"> →</span>
                  </span>
                </>
              );

              if (href) {
                return (
                  <a
                    key={item.id}
                    href={href}
                    className={`cs-card${item.live ? ' is-live' : ' is-soon'}`}
                    onClick={(event) => handleServiceActivate(event, item)}
                  >
                    {inner}
                  </a>
                );
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  className={`cs-card cs-card-btn${item.live ? ' is-live' : ' is-soon'}`}
                  onClick={(event) => handleServiceActivate(event, item)}
                >
                  {inner}
                </button>
              );
            };

            return (
              <>
                <div className="cs-group" aria-labelledby="services-available-heading">
                  <div className="cs-group-header">
                    <h3 id="services-available-heading" className="cs-group-title">
                      {pt.services.availableHeading}
                    </h3>
                    <span className="cs-group-count">{liveServices.length}</span>
                  </div>
                  <div className="cs-grid">{liveServices.map(renderServiceCard)}</div>
                </div>

                <div className="cs-group" aria-labelledby="services-upcoming-heading">
                  <div className="cs-group-header">
                    <h3 id="services-upcoming-heading" className="cs-group-title">
                      {pt.services.upcomingHeading}
                    </h3>
                    <span className="cs-group-count">{upcomingServices.length}</span>
                  </div>
                  <div className="cs-grid">{upcomingServices.map(renderServiceCard)}</div>
                </div>
              </>
            );
          })()}
        </div>
      </section>

      {/* 4. Live Municipal Departments Directory */}
      <section className="nwcmc-section nwcmc-dept-section" id={HOME_SECTIONS.DEPARTMENTS} aria-labelledby="departments-heading">
        <div className="nwcmc-container">
          <div className="nwcmc-section-header">
            <span className="nwcmc-section-tag">{pt.departmentsSection.tag}</span>
            <h2 id="departments-heading">{pt.departmentsSection.heading}</h2>
            <p>{pt.departmentsSection.subtitle}</p>
          </div>

          {catalogStatus === 'loading' && (
            <div className="nwcmc-state-banner" role="status">{catalogText.loading}</div>
          )}

          {catalogStatus === 'error' && (
            <div className="nwcmc-state-banner is-error" role="alert">
              <span>{catalogText.error}</span>
              {onRetryCatalog && (
                <button type="button" className="nwcmc-btn-outline" onClick={onRetryCatalog}>
                  {catalogText.retry}
                </button>
              )}
            </div>
          )}

          {catalogStatus === 'ready' && departmentCatalog.length === 0 && (
            <div className="nwcmc-state-banner" role="status">{pt.departmentsSection.empty}</div>
          )}

          {catalogStatus === 'ready' && departmentCatalog.length > 0 && (
            <div className="nwcmc-dept-grid">
              {departmentCatalog.map((dept) => {
                const label = getLocalizedLabel(dept.labels, language, dept.departmentCode);
                const subCount = Array.isArray(dept.subCategories) ? dept.subCategories.length : 0;
                return (
                  <button
                    key={dept.departmentCode}
                    type="button"
                    className="nwcmc-dept-card"
                    onClick={(event) => {
                      if (onSelectDepartment) {
                        onSelectDepartment(dept.departmentCode);
                      }
                      onNavigate(event, ROUTES.REGISTER);
                    }}
                  >
                    <span className="nwcmc-dept-icon">
                      <PortalServiceIcon name="building" size={18} />
                    </span>
                    <div className="nwcmc-dept-info">
                      <strong>{label}</strong>
                      <span>{subCount} {pt.departmentsSection.subCategoriesLabel}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
          <p className="nwcmc-section-footnote">{pt.departmentsSection.officerDirectoryNote}</p>
        </div>
      </section>

      {/* 5. Official Reference Sections (Honest "Coming Soon" placeholders) */}
      <section className="nwcmc-section nwcmc-info-band" aria-label="Municipal governance sections">
        <div className="nwcmc-container nwcmc-info-grid">
          {infoSectionOrder.map(({ id, data }) => (
            <article key={id} id={id} className="nwcmc-info-card">
              <div className="nwcmc-info-card-top">
                <span className="nwcmc-section-tag">{data.tag}</span>
                <span className="nwcmc-service-badge is-soon">{data.badge}</span>
              </div>
              <h3>{data.heading}</h3>
              <p>{data.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 6. About Us */}
      <section className="nwcmc-section nwcmc-about-section" id={HOME_SECTIONS.ABOUT}>
        <div className="nwcmc-container">
          <div className="nwcmc-section-header">
            <span className="nwcmc-section-tag">{t.about.tag}</span>
            <h2>{t.about.heading}</h2>
            <p>{t.about.subtitle}</p>
          </div>
          <div className="nwcmc-about-grid">
            {t.about.cards.map((card) => (
              <div key={card.title} className="nwcmc-about-card">
                <h3>{card.title}</h3>
                <p>{card.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Contact Helpdesk */}
      <section className="nwcmc-section nwcmc-contact-section" id={HOME_SECTIONS.CONTACT}>
        <div className="nwcmc-container">
          <div className="nwcmc-section-header">
            <span className="nwcmc-section-tag">{t.contact.tag}</span>
            <h2>{t.contact.heading}</h2>
            <p>{t.contact.subtitle}</p>
          </div>
          <div className="nwcmc-contact-card">
            <div className="nwcmc-contact-info">
              <h3>{t.contact.deskTitle}</h3>
              <p>{t.contact.deskDescription}</p>
              <p className="nwcmc-contact-meta">
                <strong>{t.contact.hoursLabel}</strong> {t.contact.hoursValue}
              </p>
              <p className="nwcmc-contact-notice">
                <strong>{t.contact.noticeLabel}</strong> {t.contact.noticeValue}
              </p>
            </div>
            <div className="nwcmc-contact-actions">
              <a
                href={ROUTES.REGISTER}
                className="nwcmc-btn-primary"
                onClick={(event) => onNavigate(event, ROUTES.REGISTER)}
              >
                {t.contact.registerAction}
              </a>
              <a
                href={ROUTES.TRACK}
                className="nwcmc-btn-outline"
                onClick={(event) => onNavigate(event, ROUTES.TRACK)}
              >
                {t.contact.trackAction}
              </a>
              <button type="button" className="nwcmc-btn-outline" onClick={onOpenAssistant}>
                {t.contact.assistantAction}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Accessible "Coming Soon" dialog for unavailable services */}
      {comingSoonService && (
        <div
          className="nwcmc-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeComingSoonModal();
          }}
        >
          <div className="nwcmc-modal" role="dialog" aria-modal="true" aria-labelledby="soon-modal-title">
            <div className="nwcmc-modal-header">
              <div>
                <span className="nwcmc-service-badge is-soon">{pt.services.comingSoonBadge}</span>
                <h3 id="soon-modal-title">{comingSoonService.title}</h3>
              </div>
              <button
                ref={modalCloseBtnRef}
                type="button"
                className="nwcmc-modal-close"
                aria-label={pt.services.closeModal}
                onClick={closeComingSoonModal}
              >
                ×
              </button>
            </div>
            <p className="nwcmc-modal-body">{pt.services.comingSoonBody}</p>
            <p className="nwcmc-modal-note">{pt.services.comingSoonAlt}</p>
            <div className="nwcmc-modal-actions">
              <a
                href={ROUTES.REGISTER}
                className="nwcmc-btn-primary"
                onClick={(event) => {
                  setComingSoonService(null);
                  onNavigate(event, ROUTES.REGISTER);
                }}
              >
                {pt.hero.primaryCta}
              </a>
              <button
                type="button"
                className="nwcmc-btn-outline"
                onClick={closeComingSoonModal}
              >
                {pt.services.closeModal}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
