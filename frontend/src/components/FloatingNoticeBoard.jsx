import React from 'react';
import CitizenNoticeList from './CitizenNoticeList.jsx';
import AdministrationNoticeList from './AdministrationNoticeList.jsx';

/**
 * Two-column Floating Notice Board section separating Citizen Notices from
 * Administration Notices & Circulars.
 */
export default function FloatingNoticeBoard({
  citizenNotices = [],
  administrationNotices = [],
  showingDemoCitizen = false,
  showingDemoAdmin = false,
  demoEnabled = true,
  onToggleDemo,
  copy,
  isLoading = false,
  onNavigate,
}) {
  const anyDemo = showingDemoCitizen || showingDemoAdmin;
  return (
    <section
      className="ns-section ns-notice-board-section"
      aria-labelledby="floating-notice-board-heading"
    >
      <div className="ns-container">
        <header className="ns-section-header">
          <span className="ns-section-tag">{copy.tag}</span>
          <h2 id="floating-notice-board-heading">{copy.heading}</h2>
          <p>{copy.subtitle}</p>
        </header>

        {typeof onToggleDemo === 'function' && (
          <div className={`ns-demo-banner${anyDemo && demoEnabled ? ' is-demo' : ''}`} role="status">
            <span>
              {anyDemo && demoEnabled ? (
                <>
                  <strong>DEMO PREVIEW ACTIVE:</strong> No live announcements were returned for one or both
                  boards. Sample entries are clearly marked <span className="ns-demo-pill">DEMO</span> and
                  are <em>not</em> official government notices.
                </>
              ) : (
                <>
                  Showing strictly live server records. Enable Demo Preview to inspect sample notice scrolling.
                </>
              )}
            </span>
            <button type="button" className="pd-btn-secondary pd-btn-sm" onClick={onToggleDemo}>
              {demoEnabled ? 'Hide DEMO Samples' : 'Show DEMO Samples'}
            </button>
          </div>
        )}

        <div className="ns-notice-board-grid">
          <CitizenNoticeList
            items={citizenNotices}
            copy={copy}
            isLoading={isLoading}
            onNavigate={onNavigate}
          />
          <AdministrationNoticeList
            items={administrationNotices}
            copy={copy}
            isLoading={isLoading}
            onNavigate={onNavigate}
          />
        </div>
      </div>
    </section>
  );
}
