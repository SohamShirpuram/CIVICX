import React from 'react';
import {
  ABOUT_PLATFORM_MODULES,
  PLANNED_ENHANCEMENTS,
  PORTAL_WORKFLOW_STEPS,
} from '../data/portalKnowledgeData.js';
import { ROUTES } from '../navigation.js';

/**
 * Comprehensive About Us page detailing Nanded SevaSetu, its vision, mission,
 * 12 platform modules (with honest Live vs Configurable/Gated status), portal
 * coordination workflow, benefits, and clearly separated planned enhancements.
 */
export default function AboutPortalPage({ onNavigate }) {
  return (
    <div className="pd-page">
      <div className="pd-container">
        <nav className="pd-breadcrumb" aria-label="Breadcrumb">
          <a href={ROUTES.HOME} onClick={(e) => onNavigate(e, ROUTES.HOME)}>Home</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">About Us</span>
        </nav>

        <header className="pd-page-header">
          <span className="ns-section-tag">ABOUT NANDED SEVASETU</span>
          <h1>A Unified Digital Governance Platform for Nanded</h1>
          <p>
            Nanded SevaSetu brings citizens, municipal departments, officers, central administrators,
            and executive oversight together inside one structured, transparent, multilingual civic
            governance platform for Nanded-Waghala City Municipal Corporation.
          </p>
        </header>

        {/* Vision & Mission */}
        <div className="pd-two-col" style={{ marginBottom: 32 }}>
          <article className="pd-card pd-card--blue-tint">
            <span className="ns-section-tag">VISION</span>
            <h2>Accessible, Transparent &amp; Responsive Governance</h2>
            <p>
              To make municipal public information, civic grievance redressal, and departmental
              accountability simple, verifiable, and accessible to every resident of Nanded in
              Marathi, Hindi, and English.
            </p>
          </article>
          <article className="pd-card pd-card--blue-tint">
            <span className="ns-section-tag">MISSION</span>
            <h2>Service Accountability Through Structured Workflows</h2>
            <ul className="pd-list">
              <li>Digital grievance registration with explicit citizen confirmation and backend validation.</li>
              <li>Transparent end-to-end complaint tracking using unique Reference IDs.</li>
              <li>Role-based department and ward isolation for secure officer accountability.</li>
              <li>Evidence-based resolution and data-driven municipal oversight.</li>
            </ul>
          </article>
        </div>

        {/* How Portals Work Together */}
        <section className="pd-section" aria-labelledby="workflow-heading">
          <div className="pd-section-head">
            <h2 id="workflow-heading">How All Portals Work Together</h2>
            <p>
              Every action enforces role-based access control and department-level isolation on
              the backend server.
            </p>
          </div>
          <div className="pd-flow-grid">
            {PORTAL_WORKFLOW_STEPS.map((step, idx) => (
              <div key={step.role} className="pd-flow-step">
                <span className="pd-flow-num">{idx + 1}</span>
                <h3>{step.role}</h3>
                <p>{step.action}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 12 Platform Architecture Modules */}
        <section className="pd-section" aria-labelledby="modules-heading">
          <div className="pd-section-head">
            <h2 id="modules-heading">Platform Architecture &amp; Modules</h2>
            <p>
              Capabilities marked <strong>Live</strong> are active in the application codebase.
              Items marked <strong>Configurable / Gated</strong> remain safely disabled by default
              until explicitly approved for production activation.
            </p>
          </div>
          <div className="pd-module-grid">
            {ABOUT_PLATFORM_MODULES.map((mod) => {
              const isGated = mod.status.includes('Gated');
              return (
                <article key={mod.name} className="pd-card">
                  <div className="pd-badge-row">
                    <span className={`pd-status-pill${isGated ? ' is-warn' : ' is-live'}`}>
                      {mod.status}
                    </span>
                  </div>
                  <h3 style={{ margin: '8px 0 6px', fontSize: '1.02rem' }}>{mod.name}</h3>
                  <p style={{ margin: 0, fontSize: '0.88rem', color: '#475e7b', lineHeight: 1.55 }}>
                    {mod.desc}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Digital Governance Benefits & Planned Enhancements */}
        <div className="pd-two-col">
          <article className="pd-card">
            <span className="ns-section-tag">GOVERNANCE BENEFITS</span>
            <h2>Why Digital Governance Matters</h2>
            <ul className="pd-list">
              <li>Improved transparency through auditable timestamps and status history.</li>
              <li>Reduced paperwork via structured multilingual intake and digital evidence.</li>
              <li>Clear department ownership with ward-level authorization checks.</li>
              <li>Better citizen trust via explicit confirmation and feedback loops.</li>
              <li>Real-time monitoring of SLA health and recurring civic hotspots.</li>
            </ul>
          </article>
          <article className="pd-card pd-card--blue-tint">
            <span className="ns-section-tag">ROADMAP · NOT YET OPERATIONAL</span>
            <h2>Planned Future Enhancements</h2>
            <ul className="pd-list">
              {PLANNED_ENHANCEMENTS.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
        </div>

        <div className="pd-callout" style={{ marginTop: 28 }}>
          <strong>Explore Nanded SevaSetu</strong>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
            <a href={ROUTES.DEPARTMENTS} className="pd-btn-primary pd-btn-sm" onClick={(e) => onNavigate(e, ROUTES.DEPARTMENTS)}>
              Browse Departments →
            </a>
            <a href={ROUTES.SERVICES} className="pd-btn-secondary pd-btn-sm" onClick={(e) => onNavigate(e, ROUTES.SERVICES)}>
              Citizen Services →
            </a>
            <a href={ROUTES.GUIDANCE} className="pd-btn-secondary pd-btn-sm" onClick={(e) => onNavigate(e, ROUTES.GUIDANCE)}>
              Citizen Guidance &amp; FAQ →
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
