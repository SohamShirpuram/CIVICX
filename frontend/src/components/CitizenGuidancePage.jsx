import React, { useMemo, useState } from 'react';
import {
  CITIZEN_FAQS,
  CITIZEN_RIGHTS_RESPONSIBILITIES,
  COMPLAINT_PROCESS_STEPS,
  REGISTRATION_GUIDE_SECTIONS,
} from '../data/portalKnowledgeData.js';
import { ROUTES } from '../navigation.js';

/**
 * Dedicated Citizen Information & Guidance Portal page covering:
 *  A. Citizen Registration & Account Security
 *  B. 14-Stage Complaint Redressal Process
 *  C. Citizen Rights & Responsibilities
 *  D. Searchable Citizen Frequently Asked Questions
 */
export default function CitizenGuidancePage({ onNavigate }) {
  const [activeTab, setActiveTab] = useState('process');
  const [faqQuery, setFaqQuery] = useState('');
  const [faqCategory, setFaqCategory] = useState('ALL');
  const [openFaqId, setOpenFaqId] = useState(CITIZEN_FAQS[0]?.id || '');

  const faqCategories = useMemo(
    () => ['ALL', ...Array.from(new Set(CITIZEN_FAQS.map((f) => f.category)))],
    []
  );

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    return CITIZEN_FAQS.filter((faq) => {
      if (faqCategory !== 'ALL' && faq.category !== faqCategory) return false;
      if (!q) return true;
      return `${faq.q} ${faq.a} ${faq.category}`.toLowerCase().includes(q);
    });
  }, [faqCategory, faqQuery]);

  return (
    <div className="pd-page">
      <div className="pd-container">
        <nav className="pd-breadcrumb" aria-label="Breadcrumb">
          <a href={ROUTES.HOME} onClick={(e) => onNavigate(e, ROUTES.HOME)}>Home</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Citizen Guidance &amp; FAQ</span>
        </nav>

        <header className="pd-page-header">
          <span className="ns-section-tag">CITIZEN INFORMATION &amp; GUIDANCE</span>
          <h1>Step-by-Step Guide to Using Nanded SevaSetu</h1>
          <p>
            Clear, practical guidance covering citizen registration, the complete 14-stage grievance
            lifecycle, civic rights &amp; responsibilities, and answers to common questions based strictly
            on implemented portal features.
          </p>
        </header>

        <div className="pd-filter-pills" role="tablist" aria-label="Citizen guidance sections" style={{ marginBottom: 24 }}>
          {[
            { id: 'process', label: '14-Stage Complaint Process' },
            { id: 'registration', label: 'Registration & Security' },
            { id: 'rights', label: 'Rights & Responsibilities' },
            { id: 'faq', label: `FAQ (${CITIZEN_FAQS.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`pd-filter-pill${activeTab === tab.id ? ' is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'registration' && (
          <div className="pd-module-grid">
            {REGISTRATION_GUIDE_SECTIONS.map((sec) => (
              <article key={sec.id} className="pd-card pd-card--blue-tint">
                <h2>{sec.title}</h2>
                <ul className="pd-list">
                  {sec.points.map((pt) => (
                    <li key={pt}>{pt}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        )}

        {activeTab === 'process' && (
          <section className="pd-section" style={{ marginTop: 0 }}>
            <div className="pd-flow-grid pd-flow-grid--wide">
              {COMPLAINT_PROCESS_STEPS.map((item) => (
                <article key={item.step} className="pd-flow-step">
                  <span className="pd-flow-num">{String(item.step).padStart(2, '0')}</span>
                  <h3>{item.title}</h3>
                  <p>{item.desc}</p>
                </article>
              ))}
            </div>
            <div className="pd-hero-actions" style={{ marginTop: 22 }}>
              <a href={ROUTES.REGISTER} className="pd-btn-primary" onClick={(e) => onNavigate(e, ROUTES.REGISTER)}>
                Register a Complaint →
              </a>
              <a href={ROUTES.TRACK} className="pd-btn-secondary" onClick={(e) => onNavigate(e, ROUTES.TRACK)}>
                Track Existing Complaint
              </a>
            </div>
          </section>
        )}

        {activeTab === 'rights' && (
          <div className="pd-two-col">
            <article className="pd-card pd-card--blue-tint">
              <span className="ns-section-tag">CITIZEN RIGHTS</span>
              <h2>Your Civic Rights</h2>
              <ul className="pd-list">
                {CITIZEN_RIGHTS_RESPONSIBILITIES.rights.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </article>
            <article className="pd-card">
              <span className="ns-section-tag">CITIZEN RESPONSIBILITIES</span>
              <h2>Shared Civic Duties</h2>
              <ul className="pd-list">
                {CITIZEN_RIGHTS_RESPONSIBILITIES.responsibilities.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </article>
          </div>
        )}

        {activeTab === 'faq' && (
          <section>
            <div className="pd-toolbar">
              <input
                type="search"
                className="pd-search-input"
                aria-label="Search frequently asked questions"
                placeholder="Search FAQs (e.g., offline, tracking, documents, RTI, password)…"
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
              />
              <select
                className="pd-select"
                aria-label="Filter FAQ category"
                value={faqCategory}
                onChange={(e) => setFaqCategory(e.target.value)}
              >
                {faqCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'ALL' ? 'All Topics' : cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="pd-accordion-list">
              {filteredFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <article key={faq.id} className={`pd-accordion-card${isOpen ? ' is-open' : ''}`}>
                    <button
                      type="button"
                      className="pd-accordion-trigger"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqId(isOpen ? '' : faq.id)}
                    >
                      <div>
                        <span className="ns-section-tag">{faq.category}</span>
                        <h3>{faq.q}</h3>
                      </div>
                      <span className="pd-accordion-caret" aria-hidden="true">{isOpen ? '−' : '+'}</span>
                    </button>
                    {isOpen && (
                      <div className="pd-accordion-body">
                        <p className="pd-lead-sm" style={{ marginBottom: 0 }}>{faq.a}</p>
                      </div>
                    )}
                  </article>
                );
              })}
              {filteredFaqs.length === 0 && (
                <div className="pd-card" style={{ textAlign: 'center' }}>
                  No FAQs matched your search query.
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
