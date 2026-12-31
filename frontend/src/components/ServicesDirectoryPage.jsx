import React, { useMemo, useState } from 'react';
import { EXPANDED_CITIZEN_SERVICES } from '../data/portalKnowledgeData.js';
import { ROUTES } from '../navigation.js';

/**
 * Comprehensive, searchable Citizen Services Directory.
 * Clearly distinguishes services available online right now from services
 * that are currently informational only.
 */
export default function ServicesDirectoryPage({
  pt,
  onSelectDepartment,
  onNavigate,
  onOpenAssistant,
}) {
  const [query, setQuery] = useState('');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [expandedId, setExpandedId] = useState('srv-register-complaint');

  const onlineCount = EXPANDED_CITIZEN_SERVICES.filter((s) => s.online).length;
  const infoCount = EXPANDED_CITIZEN_SERVICES.length - onlineCount;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXPANDED_CITIZEN_SERVICES.filter((srv) => {
      if (modeFilter === 'ONLINE' && !srv.online) return false;
      if (modeFilter === 'INFO' && srv.online) return false;
      if (!q) return true;
      return `${srv.name} ${srv.department} ${srv.description}`.toLowerCase().includes(q);
    });
  }, [modeFilter, query]);

  return (
    <div className="pd-page">
      <div className="pd-container">
        <nav className="pd-breadcrumb" aria-label="Breadcrumb">
          <a href={ROUTES.HOME} onClick={(e) => onNavigate(e, ROUTES.HOME)}>Home</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Citizen Services</span>
        </nav>

        <header className="pd-page-header">
          <span className="ns-section-tag">{pt.services.tag}</span>
          <h1>Citizen Services Directory</h1>
          <p>
            Detailed overview of municipal services, eligibility, helpful documents, procedures,
            and tracking. Services marked <strong>Available Online</strong> operate directly on
            Nanded SevaSetu; items marked <strong>Informational Only</strong> are not yet integrated
            with live payment or certificate issuance gateways.
          </p>
        </header>

        <div className="pd-toolbar">
          <input
            type="search"
            className="pd-search-input"
            aria-label="Search citizen services"
            placeholder="Search services (e.g., Water, Property Tax, Birth Certificate, Roads)…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="pd-filter-pills" role="tablist" aria-label="Filter services">
            {[
              { id: 'ALL', label: `All (${EXPANDED_CITIZEN_SERVICES.length})` },
              { id: 'ONLINE', label: `Available Online (${onlineCount})` },
              { id: 'INFO', label: `Informational Only (${infoCount})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                role="tab"
                aria-selected={modeFilter === pill.id}
                className={`pd-filter-pill${modeFilter === pill.id ? ' is-active' : ''}`}
                onClick={() => setModeFilter(pill.id)}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pd-accordion-list">
          {filtered.map((srv) => {
            const isOpen = expandedId === srv.id;
            const targetHref = srv.route === 'track' ? ROUTES.TRACK : ROUTES.REGISTER;
            return (
              <article key={srv.id} className={`pd-accordion-card${isOpen ? ' is-open' : ''}`}>
                <button
                  type="button"
                  className="pd-accordion-trigger"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedId(isOpen ? '' : srv.id)}
                >
                  <div>
                    <div className="pd-badge-row">
                      <span className={`pd-status-pill${srv.online ? ' is-live' : ' is-info'}`}>
                        {srv.online ? 'Available Online' : 'Informational Only'}
                      </span>
                      <span className="pd-dept-inline">{srv.department}</span>
                    </div>
                    <h3>{srv.name}</h3>
                  </div>
                  <span className="pd-accordion-caret" aria-hidden="true">{isOpen ? '−' : '+'}</span>
                </button>
                {isOpen && (
                  <div className="pd-accordion-body">
                    <p className="pd-lead-sm">{srv.description}</p>
                    <dl className="pd-detail-grid">
                      <div>
                        <dt>Department</dt>
                        <dd>{srv.department}</dd>
                      </div>
                      <div>
                        <dt>Eligibility</dt>
                        <dd>{srv.eligibility}</dd>
                      </div>
                      <div>
                        <dt>Helpful Documents</dt>
                        <dd>{srv.documents}</dd>
                      </div>
                      <div>
                        <dt>Application Procedure</dt>
                        <dd>{srv.procedure}</dd>
                      </div>
                      <div>
                        <dt>Expected Processing Time</dt>
                        <dd>{srv.processingTime}</dd>
                      </div>
                      <div>
                        <dt>Applicable Charges</dt>
                        <dd>{srv.charges}</dd>
                      </div>
                      <div>
                        <dt>Tracking Instructions</dt>
                        <dd>{srv.tracking}</dd>
                      </div>
                    </dl>
                    <div className="pd-hero-actions" style={{ marginTop: 14 }}>
                      {srv.online && (
                        <a
                          href={targetHref}
                          className="pd-btn-primary pd-btn-sm"
                          onClick={(e) => {
                            if (srv.deptCode) onSelectDepartment?.(srv.deptCode);
                            onNavigate(e, targetHref);
                          }}
                        >
                          Open Service →
                        </a>
                      )}
                      <button
                        type="button"
                        className="pd-btn-secondary pd-btn-sm"
                        onClick={onOpenAssistant}
                      >
                        Ask Citizen Assistant
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
