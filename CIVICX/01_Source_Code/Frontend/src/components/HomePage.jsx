import React, { useEffect, useState } from 'react';
import { ROUTES } from '../navigation.js';
import { fetchPublicNotices } from '../api/citizenApi.js';
import { DEMO_ADMIN_NOTICES, DEMO_CITIZEN_NOTICES } from '../data/demoNoticeFeed.js';
import { getHomepageRedesignText } from '../data/homepageContent.js';
import NewsTicker from './NewsTicker.jsx';
import OfficialLeadershipSection from './OfficialLeadershipSection.jsx';
import FloatingNoticeBoard from './FloatingNoticeBoard.jsx';
import ImportantOfficialsDirectory from './ImportantOfficialsDirectory.jsx';
import UpwardPhotoWall from './UpwardPhotoWall.jsx';
import AchievementsGallery from './AchievementsGallery.jsx';
import PortalOverviewSection from './PortalOverviewSection.jsx';
import ClosingSignature from './ClosingSignature.jsx';

/**
 * Premium Government Homepage for Nanded SevaSetu.
 *
 * Follows the exact required section order (Header & Footer rendered by Dashboard.jsx):
 *  1. Main Website Header and Navigation (Dashboard.jsx)
 *  2. Horizontal Live News Ticker
 *  3. Four Official Leadership Profiles (Government of Maharashtra)
 *  4. Floating Citizen and Administration Notice Board
 *  5. Important Officials Directory — Three Existing Members (NWCMC)
 *  6. Achievements and Development Image Gallery
 *  7. Professional Contact and Information Footer (Dashboard.jsx -> HomeFooter)
 */
export default function HomePage({
  t,
  pt,
  language = 'English',
  departmentCatalog = [],
  onNavigate,
}) {
  const redesignCopy = getHomepageRedesignText(language);
  const [showDemoSamples, setShowDemoSamples] = useState(true);
  const [noticesState, setNoticesState] = useState({
    loading: true,
    items: [],
    citizenNotices: [],
    administrationNotices: [],
  });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchPublicNotices({ signal: controller.signal })
      .then((res) => {
        if (!active || controller.signal.aborted) return;
        const items = Array.isArray(res?.items) ? res.items : [];
        const citizenNotices = Array.isArray(res?.citizenNotices)
          ? res.citizenNotices
          : items.filter((n) => n?.category === 'CITIZEN');
        const administrationNotices = Array.isArray(res?.administrationNotices)
          ? res.administrationNotices
          : items.filter((n) => n?.category === 'ADMINISTRATION');

        setNoticesState({
          loading: false,
          items,
          citizenNotices,
          administrationNotices,
        });
      })
      .catch(() => {
        if (!active || controller.signal.aborted) return;
        setNoticesState({
          loading: false,
          items: [],
          citizenNotices: [],
          administrationNotices: [],
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const usingDemoCitizen = noticesState.citizenNotices.length === 0 && showDemoSamples;
  const usingDemoAdmin = noticesState.administrationNotices.length === 0 && showDemoSamples;
  const displayedCitizenNotices = noticesState.citizenNotices.length > 0
    ? noticesState.citizenNotices
    : (showDemoSamples ? DEMO_CITIZEN_NOTICES : []);
  const displayedAdminNotices = noticesState.administrationNotices.length > 0
    ? noticesState.administrationNotices
    : (showDemoSamples ? DEMO_ADMIN_NOTICES : []);
  const displayedTickerItems = noticesState.items.length > 0
    ? noticesState.items
    : (showDemoSamples ? [...DEMO_CITIZEN_NOTICES.slice(0, 5), ...DEMO_ADMIN_NOTICES.slice(0, 3)] : []);

  return (
    <div className="ns-homepage">
      {/* 2. Horizontal Live News Ticker */}
      <NewsTicker
        items={displayedTickerItems}
        copy={redesignCopy.ticker}
        isLoading={noticesState.loading}
        onNavigate={onNavigate}
      />

      {/* 2b. Restored Original NWCMC Full-Width Hero Panel */}
      <section className="nwcmc-hero" aria-label={pt.hero.title}>
        <div className="nwcmc-hero-overlay" aria-hidden="true" />
        <div className="nwcmc-hero-inner">
          <div className="nwcmc-hero-content">
            <span className="nwcmc-hero-badge">{pt.hero.badge}</span>
            <h1>{pt.hero.title}</h1>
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
                href={ROUTES.SERVICES}
                className="nwcmc-btn-hero-ghost nwcmc-btn-lg"
                onClick={(event) => onNavigate(event, ROUTES.SERVICES)}
              >
                {pt.hero.tertiaryCta}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Four Official Leadership Profiles */}
      <OfficialLeadershipSection
        eyebrow={redesignCopy.leadership.eyebrow}
        heading={redesignCopy.leadership.heading}
      />

      {/* 4. Floating Citizen & Administration Notice Board */}
      <FloatingNoticeBoard
        citizenNotices={displayedCitizenNotices}
        administrationNotices={displayedAdminNotices}
        showingDemoCitizen={usingDemoCitizen}
        showingDemoAdmin={usingDemoAdmin}
        demoEnabled={showDemoSamples}
        onToggleDemo={() => setShowDemoSamples((prev) => !prev)}
        copy={redesignCopy.noticeBoard}
        isLoading={noticesState.loading}
        onNavigate={onNavigate}
      />

      {/* 5. Important Officials Directory — Three Existing Members */}
      <ImportantOfficialsDirectory
        members={t.leadership.members}
        tag={pt.officials.tag}
        heading={pt.officials.heading}
        subtitle={pt.officials.subtitle}
        officeLabel={redesignCopy.officials.officeLabel}
        detailsLinkLabel={redesignCopy.officials.detailsLink}
        verifiedNote={redesignCopy.officials.verifiedNote}
        onNavigate={onNavigate}
      />

      {/* 5b. Continuous Upward-Scrolling Municipal Photo Wall */}
      <UpwardPhotoWall language={language} />

      {/* 6. Achievements & Development Image Gallery */}
      <AchievementsGallery
        language={language}
        copy={redesignCopy.gallery}
      />

      {/* 6b. Verified Catalog Overview, Department Previews, Guidance & FAQ */}
      <PortalOverviewSection
        language={language}
        departmentCatalog={departmentCatalog}
        onNavigate={onNavigate}
      />

      {/* 6c. Decorative Animated Closing Signature */}
      <ClosingSignature language={language} />
    </div>
  );
}
