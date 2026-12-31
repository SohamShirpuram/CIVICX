import React, { useMemo, useState } from 'react';
import { getCatalogUiText, getLocalizedLabel } from '../api/referenceDepartments.js';
import {
  DEPARTMENT_DIRECTORY_META,
  resolveCanonicalDeptCode,
  VERIFIED_ADMIN_DIVISIONS,
} from '../data/municipalDirectoryData.js';
import { ROUTES } from '../navigation.js';
import PortalServiceIcon from './PortalServiceIcon.jsx';

/**
 * Comprehensive Municipal Departments Directory & Dedicated Detail View.
 * Uses the live backend /api/v1/reference/departments catalog (14 canonical
 * complaint-routing departments / 106 sub-categories) paired with verified
 * NWCMC administrative divisions from nwcmc.gov.in (informational only).
 */
export default function DepartmentsDirectoryPage({
  pt,
  language = 'English',
  departmentCatalog = [],
  catalogStatus = 'loading',
  selectedCode = '',
  onRetryCatalog,
  onSelectDepartment,
  onNavigate,
}) {
  const [query, setQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState('ALL');
  const [expandedSectionIdx, setExpandedSectionIdx] = useState(0);
  const catalogText = getCatalogUiText(language);

  const canonicalCode = useMemo(() => resolveCanonicalDeptCode(selectedCode), [selectedCode]);

  const activeDepartments = useMemo(() => {
    return departmentCatalog.map((dept) => {
      const meta = DEPARTMENT_DIRECTORY_META[dept.departmentCode] || {};
      const label = getLocalizedLabel(dept.labels, language, dept.departmentCode);
      const subCategories = Array.isArray(dept.subCategories) ? dept.subCategories : [];
      return {
        code: dept.departmentCode,
        slug: meta.slug || String(dept.departmentCode).toLowerCase().replace(/_/g, '-'),
        title: label,
        icon: meta.icon || 'building',
        categoryGroup: meta.categoryGroup || 'Municipal Services',
        shortDesc: meta.shortDesc || 'Municipal department serving citizens of Nanded-Waghala.',
        responsibilities: meta.responsibilities || [],
        functionalSections: meta.functionalSections || [],
        services: meta.services || [],
        requiredDocuments: meta.requiredDocuments || [],
        procedure: meta.procedure || '',
        officialSource: meta.officialSource || null,
        isComplaintEnabled: true,
        subCategories,
      };
    });
  }, [departmentCatalog, language]);

  const allEntries = useMemo(() => {
    const adminItems = VERIFIED_ADMIN_DIVISIONS.map((div) => ({
      ...div,
      services: [],
      requiredDocuments: [],
      procedure: '',
      subCategories: [],
    }));
    return [...activeDepartments, ...adminItems];
  }, [activeDepartments]);

  const totalSubCategories = useMemo(
    () => activeDepartments.reduce((sum, d) => sum + d.subCategories.length, 0),
    [activeDepartments]
  );

  // Dedicated Department Detail View
  if (selectedCode) {
    const selected =
      activeDepartments.find((d) => d.code === canonicalCode || d.slug === selectedCode.toLowerCase()) ||
      allEntries.find((d) => d.code === selectedCode || d.slug === selectedCode.toLowerCase()) ||
      null;

    return (
      <div className="pd-page">
        <div className="pd-container">
          <nav className="pd-breadcrumb" aria-label="Breadcrumb">
            <a href={ROUTES.HOME} onClick={(e) => onNavigate(e, ROUTES.HOME)}>Home</a>
            <span aria-hidden="true">/</span>
            <a href={ROUTES.DEPARTMENTS} onClick={(e) => onNavigate(e, ROUTES.DEPARTMENTS)}>Departments</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{selected ? selected.title : selectedCode}</span>
          </nav>

          {catalogStatus === 'loading' && !selected && (
            <div className="nwcmc-state-banner" role="status">{catalogText.loading}</div>
          )}

          {catalogStatus === 'ready' && !selected && (
            <article className="pd-card" style={{ maxWidth: 680 }}>
              <h1>Department Not Found</h1>
              <p>
                No verified department matching <strong>{selectedCode}</strong> was found in the active
                Nanded SevaSetu catalog or verified NWCMC administrative divisions.
              </p>
              <a
                href={ROUTES.DEPARTMENTS}
                className="pd-btn-primary"
                onClick={(e) => onNavigate(e, ROUTES.DEPARTMENTS)}
              >
                ← Back to Departments Directory
              </a>
            </article>
          )}

          {selected && (
            <>
              <header className="pd-detail-hero">
                <div className="pd-detail-hero-top">
                  <span className="pd-dept-icon-lg">
                    <PortalServiceIcon name={selected.icon} size={28} />
                  </span>
                  <div>
                    <div className="pd-badge-row">
                      <span className="ns-section-tag">{selected.categoryGroup}</span>
                      <span className={`pd-status-pill${selected.isComplaintEnabled ? ' is-live' : ' is-info'}`}>
                        {selected.isComplaintEnabled ? 'Online Grievance Routing Active' : 'Administrative Division · Informational Only'}
                      </span>
                    </div>
                    <h1>{selected.title}</h1>
                    <p className="pd-lead">{selected.shortDesc}</p>
                  </div>
                </div>

                {selected.isComplaintEnabled && (
                  <div className="pd-hero-actions">
                    <a
                      href={ROUTES.REGISTER}
                      className="pd-btn-primary"
                      onClick={(e) => {
                        onSelectDepartment?.(selected.code);
                        onNavigate(e, ROUTES.REGISTER);
                      }}
                    >
                      Register Complaint for {selected.title} →
                    </a>
                    <a
                      href={ROUTES.SERVICES}
                      className="pd-btn-secondary"
                      onClick={(e) => onNavigate(e, ROUTES.SERVICES)}
                    >
                      View Citizen Services
                    </a>
                  </div>
                )}
              </header>

              {/* Blue Sub-Department / Functional Section Cards */}
              {selected.functionalSections.length > 0 && (
                <section className="pd-section" aria-labelledby="sub-sections-heading">
                  <div className="pd-section-head">
                    <h2 id="sub-sections-heading">Functional Sections &amp; Service Areas</h2>
                    <p>
                      Key operational sections under this department (subject to formal NWCMC organizational
                      notification). Click a panel to expand details.
                    </p>
                  </div>
                  <div className="pd-subdept-grid">
                    {selected.functionalSections.map((sec, idx) => {
                      const isExpanded = expandedSectionIdx === idx;
                      return (
                        <button
                          key={sec.name}
                          type="button"
                          className={`pd-subdept-card${isExpanded ? ' is-expanded' : ''}`}
                          aria-expanded={isExpanded}
                          onClick={() => setExpandedSectionIdx(isExpanded ? -1 : idx)}
                        >
                          <div className="pd-subdept-card-top">
                            <span className="pd-subdept-index">{String(idx + 1).padStart(2, '0')}</span>
                            <h3>{sec.name}</h3>
                          </div>
                          <p>{sec.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              <div className="pd-two-col">
                {selected.responsibilities.length > 0 && (
                  <article className="pd-card">
                    <h2>Core Responsibilities</h2>
                    <ul className="pd-list">
                      {selected.responsibilities.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </article>
                )}

                {selected.isComplaintEnabled ? (
                  <article className="pd-card">
                    <h2>Services &amp; Filing Guidance</h2>
                    {selected.services.length > 0 && (
                      <ul className="pd-chip-list">
                        {selected.services.map((srv) => (
                          <li key={srv} className="pd-chip">{srv}</li>
                        ))}
                      </ul>
                    )}
                    {selected.procedure && (
                      <div className="pd-info-block">
                        <strong>Procedure:</strong> {selected.procedure}
                      </div>
                    )}
                    {selected.requiredDocuments.length > 0 && (
                      <div className="pd-info-block">
                        <strong>Helpful Details / Documents:</strong>
                        <ul className="pd-list" style={{ marginTop: 6 }}>
                          {selected.requiredDocuments.map((doc) => (
                            <li key={doc}>{doc}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </article>
                ) : (
                  <article className="pd-card">
                    <h2>Official Administrative Scope</h2>
                    <p>
                      This division is verified from the official NWCMC portal structure for internal
                      municipal governance and administration. Citizen grievance filing is routed only
                      through the 14 active operational departments.
                    </p>
                  </article>
                )}
              </div>

              {/* Live Backend Complaint Categories for this Department */}
              {selected.isComplaintEnabled && selected.subCategories.length > 0 && (
                <section className="pd-section" aria-labelledby="dept-categories-heading">
                  <div className="pd-section-head">
                    <h2 id="dept-categories-heading">
                      Active Complaint Categories ({selected.subCategories.length})
                    </h2>
                    <p>
                      Loaded directly from the backend department catalog. Click any category to start
                      a pre-filled complaint draft.
                    </p>
                  </div>
                  <div className="pd-category-grid">
                    {selected.subCategories.map((sub) => {
                      const subLabel = getLocalizedLabel(sub.labels, language, sub.subCategoryCode);
                      return (
                        <a
                          key={sub.subCategoryCode}
                          href={ROUTES.REGISTER}
                          className="pd-category-chip-card"
                          onClick={(e) => {
                            onSelectDepartment?.(selected.code, sub.subCategoryCode);
                            onNavigate(e, ROUTES.REGISTER);
                          }}
                        >
                          <span>{subLabel}</span>
                          <span aria-hidden="true">→</span>
                        </a>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Source & Notices Info */}
              <div className="pd-two-col">
                <article className="pd-card pd-card--blue-tint">
                  <h2>Relevant Public Notices</h2>
                  <p>
                    Check official department circulars and published policy revisions inside the
                    live Notice Board.
                  </p>
                  <a
                    href={ROUTES.NOTICES}
                    className="pd-inline-link"
                    onClick={(e) => onNavigate(e, ROUTES.NOTICES)}
                  >
                    Open Notice Board →
                  </a>
                </article>
                <article className="pd-card pd-card--blue-tint">
                  <h2>Official Source &amp; Verification</h2>
                  <p>
                    Departmental contacts and fee schedules are published only after official administrative
                    verification.
                  </p>
                  {selected.officialSource && (
                    <a
                      href={selected.officialSource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pd-inline-link"
                    >
                      {selected.officialSource.name} ↗
                    </a>
                  )}
                </article>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // Main Directory Listing View
  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allEntries.filter((entry) => {
      if (scopeFilter === 'COMPLAINT' && !entry.isComplaintEnabled) return false;
      if (scopeFilter === 'ADMIN' && entry.isComplaintEnabled) return false;
      if (!q) return true;
      const haystack = `${entry.title} ${entry.code} ${entry.shortDesc} ${entry.categoryGroup}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [allEntries, query, scopeFilter]);

  return (
    <div className="pd-page">
      <div className="pd-container">
        <nav className="pd-breadcrumb" aria-label="Breadcrumb">
          <a href={ROUTES.HOME} onClick={(e) => onNavigate(e, ROUTES.HOME)}>Home</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Departments</span>
        </nav>

        <header className="pd-page-header">
          <span className="ns-section-tag">{pt.departmentsSection.tag}</span>
          <h1>Municipal Departments Directory</h1>
          <p>
            Explore all active Nanded SevaSetu grievance-routing departments loaded directly from the
            server, alongside verified NWCMC administrative divisions. Select any department to view
            blue-highlighted functional sections, complaint categories, and service guidance.
          </p>
        </header>

        {/* Verified Catalog KPIs */}
        <div className="pd-stats-row">
          <div className="pd-stat-card">
            <strong>{catalogStatus === 'ready' ? activeDepartments.length : '14'}</strong>
            <span>Active Grievance Departments</span>
          </div>
          <div className="pd-stat-card">
            <strong>{catalogStatus === 'ready' ? totalSubCategories : '106'}</strong>
            <span>Verified Complaint Categories</span>
          </div>
          <div className="pd-stat-card">
            <strong>{VERIFIED_ADMIN_DIVISIONS.length}</strong>
            <span>NWCMC Admin Divisions (Info)</span>
          </div>
          <div className="pd-stat-card">
            <strong>EN / HI / MR</strong>
            <span>Supported Portal Languages</span>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="pd-toolbar">
          <input
            type="search"
            className="pd-search-input"
            aria-label="Search municipal departments"
            placeholder="Search departments, responsibilities, or service areas…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="pd-filter-pills" role="tablist" aria-label="Filter departments">
            {[
              { id: 'ALL', label: `All (${allEntries.length})` },
              { id: 'COMPLAINT', label: `Online Grievance (${activeDepartments.length})` },
              { id: 'ADMIN', label: `Admin Divisions (${VERIFIED_ADMIN_DIVISIONS.length})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                role="tab"
                aria-selected={scopeFilter === pill.id}
                className={`pd-filter-pill${scopeFilter === pill.id ? ' is-active' : ''}`}
                onClick={() => setScopeFilter(pill.id)}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {catalogStatus === 'loading' && (
          <div className="nwcmc-state-banner" role="status" style={{ marginBottom: 18 }}>
            {catalogText.loading}
          </div>
        )}
        {catalogStatus === 'error' && (
          <div className="nwcmc-state-banner is-error" role="alert" style={{ marginBottom: 18 }}>
            <span>{catalogText.error}</span>
            {onRetryCatalog && (
              <button type="button" className="nwcmc-btn-outline" onClick={onRetryCatalog}>
                {catalogText.retry}
              </button>
            )}
          </div>
        )}

        <div className="pd-dept-grid">
          {filteredEntries.map((dept) => {
            const href = `${ROUTES.DEPARTMENTS}/${encodeURIComponent(dept.slug)}`;
            return (
              <article
                key={dept.code}
                className={`pd-dept-card${dept.isComplaintEnabled ? '' : ' is-admin-info'}`}
              >
                <div className="pd-dept-card-top">
                  <span className="pd-dept-icon">
                    <PortalServiceIcon name={dept.icon} size={22} />
                  </span>
                  <span className={`pd-status-pill${dept.isComplaintEnabled ? ' is-live' : ' is-info'}`}>
                    {dept.isComplaintEnabled ? 'Online Queue' : 'Info Only'}
                  </span>
                </div>
                <span className="pd-dept-group">{dept.categoryGroup}</span>
                <h2>{dept.title}</h2>
                <p className="pd-dept-desc">{dept.shortDesc}</p>
                <div className="pd-dept-meta">
                  <span>{dept.functionalSections.length} functional sections</span>
                  {dept.isComplaintEnabled && (
                    <span>{dept.subCategories.length} categories</span>
                  )}
                </div>
                <div className="pd-dept-actions">
                  <a
                    href={href}
                    className="pd-btn-secondary pd-btn-sm"
                    onClick={(e) => onNavigate(e, href)}
                  >
                    View Details →
                  </a>
                  {dept.isComplaintEnabled && (
                    <a
                      href={ROUTES.REGISTER}
                      className="pd-btn-primary pd-btn-sm"
                      onClick={(e) => {
                        onSelectDepartment?.(dept.code);
                        onNavigate(e, ROUTES.REGISTER);
                      }}
                    >
                      Register Complaint
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <p className="pd-footnote">
          Source note: The 14 grievance-routing departments are loaded live from the backend catalog
          (<code>DepartmentCatalog</code>). The 4 additional administrative divisions are verified from
          official <code>nwcmc.gov.in</code> structure and labelled Informational Only until backend
          workflows are configured. No officer phone numbers or emails are fabricated.
        </p>
      </div>
    </div>
  );
}
