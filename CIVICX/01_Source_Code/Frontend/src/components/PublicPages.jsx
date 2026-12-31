import React, { useEffect, useMemo, useState } from 'react';
import { fetchPublicNoticeDetail, fetchPublicNotices } from '../api/citizenApi.js';
import { ALL_DEMO_NOTICES, findDemoNoticeById } from '../data/demoNoticeFeed.js';
import { OFFICIAL_PORTAL_SOURCES } from '../data/municipalDirectoryData.js';
import { ROUTES } from '../navigation.js';
import AboutPortalPage from './AboutPortalPage.jsx';
import DepartmentsDirectoryPage from './DepartmentsDirectoryPage.jsx';
import RulesDirectoryPage from './RulesDirectoryPage.jsx';
import ServicesDirectoryPage from './ServicesDirectoryPage.jsx';
import CitizenGuidancePage from './CitizenGuidancePage.jsx';

export function AboutPage(props) {
  return <AboutPortalPage {...props} />;
}

export function DepartmentsPage(props) {
  return <DepartmentsDirectoryPage {...props} />;
}

export function ServicesPage(props) {
  return <ServicesDirectoryPage {...props} />;
}

export function RulesPage(props) {
  return <RulesDirectoryPage {...props} />;
}

export function GuidancePage(props) {
  return <CitizenGuidancePage {...props} />;
}

export function RtiPage({ pt, onNavigate }) {
  const data = pt.infoSections.rti;
  return (
    <div className="pd-page">
      <div className="pd-container">
        <nav className="pd-breadcrumb" aria-label="Breadcrumb">
          <a href={ROUTES.HOME} onClick={(e) => onNavigate(e, ROUTES.HOME)}>Home</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">RTI &amp; RTS</span>
        </nav>

        <header className="pd-page-header">
          <span className="ns-section-tag">{data.tag}</span>
          <h1>Right to Information &amp; Right to Public Services</h1>
          <p>
            Official statutory overview of the <strong>Right to Information Act, 2005</strong> (Central
            Act No. 22 of 2005) and the <strong>Maharashtra Right to Public Services Act, 2015</strong>.
            Online RTI filing is not directly integrated inside Nanded SevaSetu; use the official
            government portals linked below.
          </p>
        </header>

        <div className="pd-two-col" style={{ marginBottom: 24 }}>
          <article className="pd-card pd-card--blue-tint">
            <span className="pd-status-pill is-live">Verified Central Statute</span>
            <h2 style={{ marginTop: 10 }}>Right to Information Act, 2005</h2>
            <ul className="pd-list">
              <li>Empowers citizens to seek official information held by public authorities.</li>
              <li>Requires specifying requested records clearly and addressing the designated Public Information Officer (PIO).</li>
              <li>Provides First Appeal and Second Appeal remedies under statutory provisions.</li>
              <li>Current prescribed fees and exemptions should be verified directly on official portals.</li>
            </ul>
            <a href={OFFICIAL_PORTAL_SOURCES.mahaRti.url} target="_blank" rel="noopener noreferrer" className="pd-inline-link">
              {OFFICIAL_PORTAL_SOURCES.mahaRti.name} ↗
            </a>
          </article>

          <article className="pd-card">
            <span className="pd-status-pill is-live">Verified State Statute</span>
            <h2 style={{ marginTop: 10 }}>Maharashtra Right to Public Services Act, 2015</h2>
            <ul className="pd-list">
              <li>Protects citizens’ right to transparent, time-bound delivery of notified public services.</li>
              <li>Overseen by the Maharashtra State Commission for Right to Public Service.</li>
              <li>Allows statutory appeals when notified service deadlines are missed or requests are denied.</li>
            </ul>
            <a href={OFFICIAL_PORTAL_SOURCES.mahaRts.url} target="_blank" rel="noopener noreferrer" className="pd-inline-link">
              {OFFICIAL_PORTAL_SOURCES.mahaRts.name} ↗
            </a>
          </article>
        </div>

        <article className="pd-card">
          <h2>Public Information Officer (PIO) Directory Status</h2>
          <p>
            Verified individual PIO names, contact numbers, and proactive Section 4 disclosures for
            NWCMC are pending official administrative verification before publication inside this portal.
            Never rely on unverified third-party contact lists.
          </p>
          <div className="pd-hero-actions" style={{ marginTop: 14 }}>
            <a href={ROUTES.RULES} className="pd-btn-primary pd-btn-sm" onClick={(e) => onNavigate(e, ROUTES.RULES)}>
              View Municipal Rules →
            </a>
            <a href={ROUTES.CONTACTS} className="pd-btn-secondary pd-btn-sm" onClick={(e) => onNavigate(e, ROUTES.CONTACTS)}>
              Important Contacts
            </a>
          </div>
        </article>
      </div>
    </div>
  );
}

export function NoticeBoardPage({ pt, noticeId = '', onNavigate }) {
  const data = pt.infoSections.notices;
  const tenders = pt.infoSections.tenders;
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [listState, setListState] = useState({ loading: !noticeId, items: [] });
  const [detailState, setDetailState] = useState({ loading: Boolean(noticeId), item: null });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    if (noticeId) {
      const demoMatch = findDemoNoticeById(noticeId);
      if (demoMatch) {
        setDetailState({ loading: false, item: demoMatch });
        return undefined;
      }
      setDetailState({ loading: true, item: null });
      fetchPublicNoticeDetail(noticeId, { signal: controller.signal })
        .then((res) => {
          if (!active || controller.signal.aborted) return;
          setDetailState({ loading: false, item: res || null });
        })
        .catch(() => {
          if (!active || controller.signal.aborted) return;
          setDetailState({ loading: false, item: null });
        });
    } else {
      setListState((prev) => ({ ...prev, loading: true }));
      fetchPublicNotices({ signal: controller.signal })
        .then((res) => {
          if (!active || controller.signal.aborted) return;
          setListState({ loading: false, items: Array.isArray(res?.items) ? res.items : [] });
        })
        .catch(() => {
          if (!active || controller.signal.aborted) return;
          setListState({ loading: false, items: [] });
        });
    }

    return () => {
      active = false;
      controller.abort();
    };
  }, [noticeId]);

  const effectiveItems = listState.items.length > 0 ? listState.items : ALL_DEMO_NOTICES;
  const isShowingDemoList = !listState.loading && listState.items.length === 0;

  const filteredNotices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return effectiveItems.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return `${item.title || ''} ${item.summary || ''} ${item.referenceLabel || ''} ${item.topic || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [categoryFilter, effectiveItems, search]);

  if (noticeId) {
    const item = detailState.item;
    const publishedDate = item?.publishedAt
      ? new Date(item.publishedAt).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '';
    return (
      <div className="nwcmc-home">
        <section className="nwcmc-section nwcmc-info-band">
          <div className="nwcmc-container">
            <a
              href={ROUTES.NOTICES}
              className="nwcmc-btn-outline"
              style={{ marginBottom: 16, display: 'inline-block' }}
              onClick={(e) => onNavigate(e, ROUTES.NOTICES)}
            >
              ← Back to Notice Board
            </a>
            {detailState.loading ? (
              <div className="nwcmc-state-banner" role="status">
                Loading official notice details…
              </div>
            ) : item ? (
              <article className="nwcmc-info-card">
                <div className="nwcmc-info-card-top">
                  <span className="ns-section-tag">
                    {item.category === 'ADMINISTRATION' ? 'Administration Notice' : 'Citizen Notice'}
                  </span>
                  {item.isDemo && <span className="ns-demo-pill">DEMO SAMPLE · NOT OFFICIAL</span>}
                  {!item.isDemo && publishedDate && <span className="ns-notice-ref">{publishedDate}</span>}
                </div>
                <h1 style={{ marginTop: 8 }}>{item.title}</h1>
                {item.issuedBy && (
                  <p style={{ fontWeight: 600, color: '#0f4c9c' }}>Issued by: {item.issuedBy}</p>
                )}
                {item.referenceLabel && (
                  <p>
                    <strong>Reference:</strong> {item.referenceLabel}
                  </p>
                )}
                <p style={{ marginTop: 12 }}>{item.details || item.summary}</p>
              </article>
            ) : (
              <article className="nwcmc-info-card">
                <span className="ns-section-tag">Notice #{noticeId}</span>
                <h1>Notice Not Published</h1>
                <p>
                  No verified official notice matching identifier <strong>{noticeId}</strong> is currently
                  published in the database. No placeholder announcements are fabricated on this portal.
                </p>
              </article>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="nwcmc-home">
      <section className="nwcmc-section nwcmc-info-band">
        <div className="nwcmc-container">
          <div className="nwcmc-section-header">
            <span className="ns-section-tag">{data.tag}</span>
            <h1>{data.heading}</h1>
            <p>{data.body}</p>
          </div>
          <div className="ns-notice-tabs" role="tablist" aria-label="Filter notices by category">
            {[
              { id: 'ALL', label: 'All Notices' },
              { id: 'CITIZEN', label: 'Citizen Notices' },
              { id: 'ADMINISTRATION', label: 'Administration Notices' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={categoryFilter === tab.id}
                className={`ns-notice-tab${categoryFilter === tab.id ? ' is-active' : ''}`}
                onClick={() => setCategoryFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div style={{ marginBottom: 18, maxWidth: 420 }}>
            <input
              type="search"
              aria-label="Filter notices"
              placeholder="Search published notices…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="nwcmc-auth-input"
              style={{ width: '100%' }}
            />
          </div>
          {listState.loading && (
            <div className="nwcmc-state-banner" role="status" style={{ marginBottom: 16 }}>
              Loading verified notices from server…
            </div>
          )}
          {isShowingDemoList && (
            <div className="ns-demo-banner is-demo" role="status" style={{ marginBottom: 16 }}>
              <span>
                <strong>DEMO PREVIEW:</strong> No live published notices were returned from the server.
                Entries below are clearly marked <span className="ns-demo-pill">DEMO</span> and are not official municipal notices.
              </span>
            </div>
          )}
          {!listState.loading && filteredNotices.length > 0 && (
            <div className="nwcmc-info-grid" style={{ marginBottom: 20 }}>
              {filteredNotices.map((item) => {
                const href = `${ROUTES.NOTICES}/${encodeURIComponent(item.id)}`;
                const dateLabel = item.publishedAt
                  ? new Date(item.publishedAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : '';
                return (
                  <article key={item.id} className="nwcmc-info-card">
                    <div className="nwcmc-info-card-top">
                      <span className="ns-section-tag">
                        {item.category === 'ADMINISTRATION' ? 'Administration' : 'Citizen'}
                      </span>
                      {item.isDemo && <span className="ns-demo-pill">DEMO</span>}
                      {!item.isDemo && dateLabel && <span className="ns-notice-ref">{dateLabel}</span>}
                    </div>
                    <h2>{item.title}</h2>
                    <p>{item.summary}</p>
                    <a
                      href={href}
                      className="ns-notice-item-link"
                      style={{ marginTop: 10 }}
                      onClick={(e) => onNavigate(e, href)}
                    >
                      View Details →
                    </a>
                  </article>
                );
              })}
            </div>
          )}
          <div className="nwcmc-info-grid">
            {!listState.loading && filteredNotices.length === 0 && (
              <article className="nwcmc-info-card">
                <div className="nwcmc-info-card-top">
                  <span className="ns-section-tag">{data.tag}</span>
                  <span className="nwcmc-service-badge is-soon">{data.badge}</span>
                </div>
                <h2>Official Notices &amp; Circulars</h2>
                <p>
                  No verified municipal notices match your current filter in the live database.
                  Official notices appear here automatically once published through an authorized admin workflow.
                </p>
              </article>
            )}
            <article className="nwcmc-info-card">
              <div className="nwcmc-info-card-top">
                <span className="ns-section-tag">{tenders.tag}</span>
                <span className="nwcmc-service-badge is-soon">{tenders.badge}</span>
              </div>
              <h2>{tenders.heading}</h2>
              <p>{tenders.body}</p>
            </article>
          </div>
        </div>
      </section>
    </div>
  );
}

export function ContactsPage({ t, onNavigate, onOpenAssistant }) {
  return (
    <div className="pd-page">
      <div className="pd-container">
        <nav className="pd-breadcrumb" aria-label="Breadcrumb">
          <a href={ROUTES.HOME} onClick={(e) => onNavigate(e, ROUTES.HOME)}>Home</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Important Contacts</span>
        </nav>

        <header className="pd-page-header">
          <span className="ns-section-tag">{t.contact.tag}</span>
          <h1>Important Contacts &amp; Citizen Helpdesk</h1>
          <p>{t.contact.subtitle}</p>
        </header>

        <div className="pd-two-col" style={{ marginBottom: 24 }}>
          <article className="pd-card pd-card--blue-tint">
            <h2>{t.contact.deskTitle}</h2>
            <p className="pd-lead-sm">{t.contact.deskDescription}</p>
            <dl className="pd-detail-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div>
                <dt>Official Municipal Body</dt>
                <dd>Nanded-Waghala City Municipal Corporation, Nanded, Maharashtra</dd>
              </div>
              <div>
                <dt>{t.contact.hoursLabel}</dt>
                <dd>{t.contact.hoursValue}</dd>
              </div>
              <div>
                <dt>Direct Phone / Email Verification Status</dt>
                <dd>
                  Individual officer phone numbers and email addresses are omitted until officially
                  verified in the municipal directory. Never rely on unverified contact details.
                </dd>
              </div>
            </dl>
            <div className="pd-hero-actions" style={{ marginTop: 16 }}>
              <a href={ROUTES.REGISTER} className="pd-btn-primary pd-btn-sm" onClick={(e) => onNavigate(e, ROUTES.REGISTER)}>
                {t.contact.registerAction}
              </a>
              <a href={ROUTES.TRACK} className="pd-btn-secondary pd-btn-sm" onClick={(e) => onNavigate(e, ROUTES.TRACK)}>
                {t.contact.trackAction}
              </a>
              <button type="button" className="pd-btn-secondary pd-btn-sm" onClick={onOpenAssistant}>
                {t.contact.assistantAction}
              </button>
            </div>
          </article>

          <article className="pd-card">
            <h2>Verified Official Government Portals</h2>
            <p className="pd-lead-sm">
              Use these authoritative external portals for official online payments, RTI, and
              Right to Public Services filings.
            </p>
            <ul className="pd-list">
              <li>
                <a href={OFFICIAL_PORTAL_SOURCES.nwcmc.url} target="_blank" rel="noopener noreferrer" className="pd-inline-link" style={{ marginTop: 0 }}>
                  {OFFICIAL_PORTAL_SOURCES.nwcmc.name} ↗
                </a>
              </li>
              <li>
                <a href={OFFICIAL_PORTAL_SOURCES.mahaRti.url} target="_blank" rel="noopener noreferrer" className="pd-inline-link" style={{ marginTop: 0 }}>
                  {OFFICIAL_PORTAL_SOURCES.mahaRti.name} ↗
                </a>
              </li>
              <li>
                <a href={OFFICIAL_PORTAL_SOURCES.mahaRts.url} target="_blank" rel="noopener noreferrer" className="pd-inline-link" style={{ marginTop: 0 }}>
                  {OFFICIAL_PORTAL_SOURCES.mahaRts.name} ↗
                </a>
              </li>
              <li>
                <a href={OFFICIAL_PORTAL_SOURCES.mahaFire.url} target="_blank" rel="noopener noreferrer" className="pd-inline-link" style={{ marginTop: 0 }}>
                  {OFFICIAL_PORTAL_SOURCES.mahaFire.name} ↗
                </a>
              </li>
              <li>
                <a href={OFFICIAL_PORTAL_SOURCES.indiaCode.url} target="_blank" rel="noopener noreferrer" className="pd-inline-link" style={{ marginTop: 0 }}>
                  {OFFICIAL_PORTAL_SOURCES.indiaCode.name} ↗
                </a>
              </li>
            </ul>
            <div className="pd-info-block" style={{ marginTop: 16 }}>
              <strong>{t.contact.noticeLabel}</strong> {t.contact.noticeValue}
            </div>
          </article>
        </div>

        <article className="pd-card">
          <h2>Need Department-Specific Help?</h2>
          <p className="pd-lead-sm">
            Browse all 14 active grievance-routing departments and 4 verified NWCMC administrative
            divisions for responsibilities, complaint categories, and filing steps.
          </p>
          <a href={ROUTES.DEPARTMENTS} className="pd-btn-primary pd-btn-sm" onClick={(e) => onNavigate(e, ROUTES.DEPARTMENTS)}>
            Open Departments Directory →
          </a>
        </article>
      </div>
    </div>
  );
}

export function NotFoundPage({ onNavigate }) {
  return (
    <div className="nwcmc-home">
      <section className="nwcmc-section">
        <div className="nwcmc-container">
          <article className="nwcmc-info-card" style={{ maxWidth: 620, margin: '24px auto', textAlign: 'center' }}>
            <span className="nwcmc-section-tag">HTTP 404</span>
            <h1>Page Not Found</h1>
            <p>
              The requested Nanded SevaSetu page does not exist or may have moved.
              Use the navigation menu above or return to the public homepage.
            </p>
            <div style={{ marginTop: 18 }}>
              <a href={ROUTES.HOME} className="nwcmc-btn-primary" onClick={(e) => onNavigate(e, ROUTES.HOME)}>
                ← Return to Home
              </a>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
