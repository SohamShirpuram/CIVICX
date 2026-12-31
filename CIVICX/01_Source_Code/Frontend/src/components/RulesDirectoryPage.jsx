import React, { useMemo, useState } from 'react';
import {
  JURISDICTION_TYPES,
  MUNICIPAL_RULES_RECORDS,
  RULE_CATEGORIES,
} from '../data/municipalRulesData.js';
import { ROUTES } from '../navigation.js';

/**
 * Categorized, searchable Municipal Rules & Regulations Directory.
 * Clearly separates Central Acts, Central Rules, Maharashtra State Acts,
 * and Local Municipal Bylaws (marked Pending Verification when local PDFs/rates
 * are unavailable). Zero invented penalties, fees, or deadlines.
 */
export default function RulesDirectoryPage({ pt, onNavigate }) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('ALL');
  const [openId, setOpenId] = useState(MUNICIPAL_RULES_RECORDS[0]?.id || '');

  const filteredRules = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MUNICIPAL_RULES_RECORDS.filter((rule) => {
      if (categoryFilter !== 'ALL' && rule.categoryId !== categoryFilter) return false;
      if (jurisdictionFilter !== 'ALL' && rule.jurisdictionType !== jurisdictionFilter) return false;
      if (!q) return true;
      return `${rule.title} ${rule.authority} ${rule.legalProvision} ${rule.plainSummary} ${rule.jurisdictionType}`
        .toLowerCase()
        .includes(q);
    });
  }, [categoryFilter, jurisdictionFilter, query]);

  const verifiedCount = MUNICIPAL_RULES_RECORDS.filter(
    (r) => r.verificationStatus === 'VERIFIED_STATUTE'
  ).length;
  const pendingCount = MUNICIPAL_RULES_RECORDS.length - verifiedCount;

  return (
    <div className="pd-page">
      <div className="pd-container">
        <nav className="pd-breadcrumb" aria-label="Breadcrumb">
          <a href={ROUTES.HOME} onClick={(e) => onNavigate(e, ROUTES.HOME)}>Home</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Rules &amp; Regulations</span>
        </nav>

        <header className="pd-page-header">
          <span className="ns-section-tag">{pt.infoSections.rules.tag}</span>
          <h1>Municipal Rules &amp; Regulations Directory</h1>
          <p>
            Searchable regulatory reference clearly distinguishing Central Acts, Central Rules,
            Maharashtra State Acts, and local NWCMC bylaws. Local fee schedules and penalties whose
            official PDFs are not yet verified inside this repository are explicitly marked Pending
            Verification — zero fabricated laws or penalties are published.
          </p>
        </header>

        <div className="pd-stats-row">
          <div className="pd-stat-card">
            <strong>{MUNICIPAL_RULES_RECORDS.length}</strong>
            <span>Indexed Regulatory Entries</span>
          </div>
          <div className="pd-stat-card">
            <strong>{verifiedCount}</strong>
            <span>Verified Central / State Statutes</span>
          </div>
          <div className="pd-stat-card">
            <strong>{pendingCount}</strong>
            <span>Local Bylaws Pending PDF Verification</span>
          </div>
          <div className="pd-stat-card">
            <strong>10</strong>
            <span>Civic Regulatory Domains</span>
          </div>
        </div>

        {/* Search + Filter Controls */}
        <div className="pd-toolbar">
          <input
            type="search"
            className="pd-search-input"
            aria-label="Search municipal rules and regulations"
            placeholder="Search by Act name, legal provision, authority, or topic…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className="pd-select"
            aria-label="Filter by legal source"
            value={jurisdictionFilter}
            onChange={(e) => setJurisdictionFilter(e.target.value)}
          >
            {JURISDICTION_TYPES.map((jt) => (
              <option key={jt.id} value={jt.id}>{jt.label}</option>
            ))}
          </select>
        </div>

        <div className="pd-filter-pills" role="tablist" aria-label="Rule categories" style={{ marginBottom: 22 }}>
          {RULE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={categoryFilter === cat.id}
              className={`pd-filter-pill${categoryFilter === cat.id ? ' is-active' : ''}`}
              onClick={() => setCategoryFilter(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Quick Regulatory Summary Table */}
        <section className="pd-card" style={{ marginBottom: 24, overflowX: 'auto' }} aria-label="Regulatory summary table">
          <h2 style={{ marginBottom: 12 }}>Official Regulatory Overview ({filteredRules.length})</h2>
          <table className="pd-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Legal Source</th>
                <th>Authority</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredRules.map((rule) => (
                <tr key={`row-${rule.id}`}>
                  <td>
                    <button
                      type="button"
                      className="pd-table-link"
                      onClick={() => setOpenId(rule.id)}
                    >
                      {rule.title}
                    </button>
                  </td>
                  <td>{rule.jurisdictionType}</td>
                  <td>{rule.authority}</td>
                  <td>
                    <span className={`pd-status-pill${rule.verificationStatus === 'VERIFIED_STATUTE' ? ' is-live' : ' is-warn'}`}>
                      {rule.verificationStatus === 'VERIFIED_STATUTE' ? 'Verified Statute' : 'Pending Local PDF'}
                    </span>
                  </td>
                </tr>
              ))}
              {filteredRules.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', color: '#536984', padding: 18 }}>
                    No matching regulations found. Try clearing your search filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        {/* Detailed Expandable Accordions */}
        <div className="pd-accordion-list">
          {filteredRules.map((rule) => {
            const isOpen = openId === rule.id;
            return (
              <article key={rule.id} className={`pd-accordion-card${isOpen ? ' is-open' : ''}`}>
                <button
                  type="button"
                  className="pd-accordion-trigger"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? '' : rule.id)}
                >
                  <div>
                    <div className="pd-badge-row">
                      <span className="ns-section-tag">{rule.jurisdictionType}</span>
                      <span className={`pd-status-pill${rule.verificationStatus === 'VERIFIED_STATUTE' ? ' is-live' : ' is-warn'}`}>
                        {rule.verificationStatus === 'VERIFIED_STATUTE' ? 'Verified Statute' : 'Local Verification Pending'}
                      </span>
                    </div>
                    <h3>{rule.title}</h3>
                  </div>
                  <span className="pd-accordion-caret" aria-hidden="true">{isOpen ? '−' : '+'}</span>
                </button>
                {isOpen && (
                  <div className="pd-accordion-body">
                    <p className="pd-lead-sm">{rule.plainSummary}</p>
                    <dl className="pd-detail-grid">
                      <div>
                        <dt>Relevant Authority</dt>
                        <dd>{rule.authority}</dd>
                      </div>
                      <div>
                        <dt>Legal Provision</dt>
                        <dd>{rule.legalProvision}</dd>
                      </div>
                      <div>
                        <dt>Applicability</dt>
                        <dd>{rule.applicability}</dd>
                      </div>
                      <div>
                        <dt>Procedure</dt>
                        <dd>{rule.procedure}</dd>
                      </div>
                      <div>
                        <dt>Required Documents</dt>
                        <dd>{rule.requiredDocuments}</dd>
                      </div>
                      <div>
                        <dt>Fees (Verification Status)</dt>
                        <dd>{rule.feesStatus}</dd>
                      </div>
                      <div>
                        <dt>Penalties (Verification Status)</dt>
                        <dd>{rule.penaltiesStatus}</dd>
                      </div>
                      <div>
                        <dt>Last Verified</dt>
                        <dd>{rule.lastVerifiedDate}</dd>
                      </div>
                    </dl>
                    {rule.source && (
                      <div style={{ marginTop: 14 }}>
                        <a
                          href={rule.source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="pd-inline-link"
                        >
                          Official Source: {rule.source.name} ↗
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>

        <div className="pd-callout" style={{ marginTop: 24 }}>
          <strong>Need citizen-friendly help understanding how complaints follow policy rules?</strong>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
            <a href={ROUTES.GUIDANCE} className="pd-btn-primary pd-btn-sm" onClick={(e) => onNavigate(e, ROUTES.GUIDANCE)}>
              Open Citizen Guidance &amp; FAQ →
            </a>
            <a href={ROUTES.REGISTER} className="pd-btn-secondary pd-btn-sm" onClick={(e) => onNavigate(e, ROUTES.REGISTER)}>
              Register a Complaint
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
