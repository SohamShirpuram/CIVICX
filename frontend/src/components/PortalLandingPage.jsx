import React, { useEffect, useState } from 'react';
import { fetchSession } from '../api/citizenApi.js';
import { isCitizenRole, isStaffRole, ROUTES } from '../navigation.js';
import '../styles/portal-landing.css';

const LANGUAGE_STORAGE_KEY = 'janaSevaLanguage';
const SUPPORTED_LANGUAGES = new Set(['English', 'Hindi', 'Marathi']);

const LANDING_COPY = {
  English: {
    govStrip: 'Nanded Waghala City Municipal Corporation • Official Digital Service Gateway',
    brandTitle: 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड',
    brandSubtitle: 'नागरिक सेवा पोर्टल',
    tagline: 'आपली महानगरपालिका, आपल्या सेवेसाठी',
    welcomeBadge: 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड — आपले स्वागत आहे',
    heading: 'One Secure Gateway for Citizens & Municipal Officers',
    subtitle:
      'Choose your designated portal below to submit and track civic grievances or manage official departmental redressal workflows.',
    citizenCardTitle: 'Citizen Portal',
    citizenCardSub: 'नागरिक सेवा',
    citizenCardDesc:
      'Register new complaints in English, Hindi, or Marathi, upload supporting photos, track live status, and verify resolutions.',
    citizenCta: 'Continue as Citizen',
    citizenActiveNote: 'Active citizen session detected — continue to your Citizen Dashboard.',
    citizenResumeCta: 'Open Citizen Dashboard',
    officerCardTitle: 'Officer Portal',
    officerCardSub: 'अधिकारी सेवा',
    officerCardDesc:
      'Official municipal staff workspace for department officers, supervisors, and administrators to review, assign, and resolve grievances.',
    officerCta: 'Officer Login',
    officerActiveNote: 'Active officer session detected — continue to your Officer Dashboard.',
    officerResumeCta: 'Open Officer Dashboard',
    securityNote: 'Role-based access is enforced by the server using secure HTTP sessions and CSRF protection.',
    footerLine: 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड — नागरिक सेवा पोर्टल | आपली महानगरपालिका, आपल्या सेवेसाठी',
    footerDisclaimer: 'Prototype • Not an official Government website | Nanded Waghala City Municipal Corporation',
    skipToPortals: 'Skip to portal selection',
    selectLangAria: 'Select language',
  },
  Marathi: {
    govStrip: 'नांदेड वाघाळा शहर महानगरपालिका • अधिकृत डिजिटल सेवा प्रवेशद्वार',
    brandTitle: 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड',
    brandSubtitle: 'नागरिक सेवा पोर्टल',
    tagline: 'आपली महानगरपालिका, आपल्या सेवेसाठी',
    welcomeBadge: 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड — आपले स्वागत आहे',
    heading: 'नागरिक आणि महापालिका अधिकाऱ्यांसाठी एक सुरक्षित प्रवेशद्वार',
    subtitle:
      'नागरी तक्रारी नोंदवण्यासाठी व स्थिती तपासण्यासाठी किंवा विभागीय निवारण कार्यवाहीसाठी आपले योग्य पोर्टल निवडा.',
    citizenCardTitle: 'नागरिक पोर्टल',
    citizenCardSub: 'नागरिक सेवा',
    citizenCardDesc:
      'मराठी, हिंदी किंवा इंग्रजीमध्ये नवीन तक्रार नोंदवा, फोटो जोडा, तक्रारीची सद्यस्थिती तपासा आणि निवारणाची पडताळणी करा.',
    citizenCta: 'नागरिक म्हणून पुढे जा',
    citizenActiveNote: 'सक्रिय नागरिक सत्र आढळले — तुमच्या नागरिक डॅशबोर्डवर जा.',
    citizenResumeCta: 'नागरिक डॅशबोर्ड उघडा',
    officerCardTitle: 'अधिकारी पोर्टल',
    officerCardSub: 'अधिकारी सेवा',
    officerCardDesc:
      'विभागीय अधिकारी, पर्यवेक्षक आणि प्रशासकांसाठी तक्रार तपासणी, नेमणूक आणि निवारण कार्यवाहीचे अधिकृत कार्यक्षेत्र.',
    officerCta: 'अधिकारी लॉगिन',
    officerActiveNote: 'सक्रिय अधिकारी सत्र आढळले — तुमच्या अधिकारी डॅशबोर्डवर जा.',
    officerResumeCta: 'अधिकारी डॅशबोर्ड उघडा',
    securityNote: 'भूमिका-आधारित प्रवेश सुरक्षित HTTP सत्र आणि CSRF संरक्षणासह सर्व्हरद्वारे लागू केला जातो.',
    footerLine: 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड — नागरिक सेवा पोर्टल | आपली महानगरपालिका, आपल्या सेवेसाठी',
    footerDisclaimer: 'प्रोटोटाइप • अधिकृत शासकीय संकेतस्थळ नाही | नांदेड वाघाळा शहर महानगरपालिका',
    skipToPortals: 'पोर्टल निवडीकडे जा',
    selectLangAria: 'भाषा निवडा',
  },
  Hindi: {
    govStrip: 'नांदेड़ वाघाला शहर महानगरपालिका • आधिकारिक डिजिटल सेवा प्रवेशद्वार',
    brandTitle: 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड',
    brandSubtitle: 'नागरिक सेवा पोर्टल',
    tagline: 'आपली महानगरपालिका, आपल्या सेवेसाठी',
    welcomeBadge: 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड — आपका स्वागत है',
    heading: 'नागरिकों और नगर निगम अधिकारियों के लिए एक सुरक्षित प्रवेशद्वार',
    subtitle:
      'नागरिक शिकायत दर्ज करने व स्थिति देखने के लिए अथवा विभागीय निवारण कार्यप्रवाह संचालित करने के लिए अपना पोर्टल चुनें।',
    citizenCardTitle: 'नागरिक पोर्टल',
    citizenCardSub: 'नागरिक सेवा',
    citizenCardDesc:
      'हिंदी, मराठी या अंग्रेजी में नई शिकायत दर्ज करें, फोटो संलग्न करें, लाइव स्थिति ट्रैक करें और समाधान की पुष्टि करें।',
    citizenCta: 'नागरिक के रूप में आगे बढ़ें',
    citizenActiveNote: 'सक्रिय नागरिक सत्र पाया गया — अपने नागरिक डैशबोर्ड पर जाएं।',
    citizenResumeCta: 'नागरिक डैशबोर्ड खोलें',
    officerCardTitle: 'अधिकारी पोर्टल',
    officerCardSub: 'अधिकारी सेवा',
    officerCardDesc:
      'विभागीय अधिकारियों, पर्यवेक्षकों और प्रशासकों द्वारा शिकायत समीक्षा, आवंटन और समाधान हेतु आधिकारिक कार्यक्षेत्र।',
    officerCta: 'अधिकारी लॉगिन',
    officerActiveNote: 'सक्रिय अधिकारी सत्र पाया गया — अपने अधिकारी डैशबोर्ड पर जाएं।',
    officerResumeCta: 'अधिकारी डैशबोर्ड खोलें',
    securityNote: 'भूमिका-आधारित पहुँच सुरक्षित HTTP सत्र और CSRF सुरक्षा के साथ सर्वर द्वारा लागू की जाती है।',
    footerLine: 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड — नागरिक सेवा पोर्टल | आपली महानगरपालिका, आपल्या सेवेसाठी',
    footerDisclaimer: 'प्रोटोटाइप • आधिकारिक सरकारी वेबसाइट नहीं | नांदेड़ वाघाला शहर महानगरपालिका',
    skipToPortals: 'पोर्टल चयन पर जाएं',
    selectLangAria: 'भाषा चुनें',
  },
};

function readInitialLanguage() {
  if (typeof window === 'undefined') return 'English';
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return SUPPORTED_LANGUAGES.has(saved) ? saved : 'English';
  } catch {
    return 'English';
  }
}

export default function PortalLandingPage({ onEnterCitizen, onEnterOfficer }) {
  const [language, setLanguage] = useState(readInitialLanguage);
  const [session, setSession] = useState({ checked: false, authenticated: false, role: null });

  const copy = LANDING_COPY[language] || LANDING_COPY.English;

  useEffect(() => {
    let active = true;
    document.title = 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड — नागरिक सेवा पोर्टल';
    fetchSession()
      .then((res) => {
        if (!active) return;
        setSession({
          checked: true,
          authenticated: Boolean(res?.authenticated),
          role: res?.role || null,
        });
      })
      .catch(() => {
        if (!active) return;
        setSession({ checked: true, authenticated: false, role: null });
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLanguageChange = (nextLang) => {
    const safe = SUPPORTED_LANGUAGES.has(nextLang) ? nextLang : 'English';
    setLanguage(safe);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, safe);
    } catch {
      // Ignore storage errors; preference is UI-only.
    }
  };

  const hasCitizenSession = session.checked && session.authenticated && isCitizenRole(session.role);
  const hasOfficerSession = session.checked && session.authenticated && isStaffRole(session.role);

  const handleCitizenClick = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    const target = hasCitizenSession ? ROUTES.CITIZEN : ROUTES.LOGIN;
    if (onEnterCitizen) onEnterCitizen(target);
    else window.location.assign(target);
  };

  const handleOfficerClick = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (onEnterOfficer) onEnterOfficer();
    else window.location.assign(ROUTES.OFFICER);
  };

  return (
    <div className="ps-page">
      <a href="#portal-selection" className="ps-skip-link">{copy.skipToPortals}</a>

      <div className="ps-tricolor" aria-hidden="true">
        <span className="ps-tri-saffron" />
        <span className="ps-tri-white" />
        <span className="ps-tri-green" />
      </div>

      <header className="ps-header">
        <div className="ps-gov-bar">
          <div className="ps-container ps-gov-bar-inner">
            <span>{copy.govStrip}</span>
            <label className="ps-lang-wrap">
              <span className="sr-only">{copy.selectLangAria}</span>
              <select
                aria-label={copy.selectLangAria}
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="ps-lang-select"
              >
                <option value="English">English</option>
                <option value="Marathi">मराठी</option>
                <option value="Hindi">हिंदी</option>
              </select>
            </label>
          </div>
        </div>

        <div className="ps-brand-bar">
          <div className="ps-container ps-brand-inner">
            <div className="ps-brand-group">
              <img
                src="/images/nanded-municipal-logo.png.jpeg"
                alt="Nanded-Waghala City Municipal Corporation emblem"
                className="ps-brand-logo"
              />
              <div>
                <h1 className="ps-brand-title">{copy.brandTitle}</h1>
                <p className="ps-brand-tagline">{copy.brandSubtitle} • {copy.tagline}</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="ps-main" id="portal-selection" tabIndex={-1}>
        <section className="ps-hero" aria-labelledby="ps-hero-heading">
          <div className="ps-container">
            <span className="ps-welcome-badge">{copy.welcomeBadge}</span>
            <h2 id="ps-hero-heading" className="ps-hero-heading">{copy.heading}</h2>
            <p className="ps-hero-subtitle">{copy.subtitle}</p>
          </div>
        </section>

        <section className="ps-cards-section" aria-label="Select Portal">
          <div className="ps-container">
            <div className="ps-cards-grid">
              {/* Card 1: Citizen Portal */}
              <article className="ps-portal-card ps-portal-citizen">
                <div className="ps-card-icon-wrap ps-icon-citizen" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </div>
                <span className="ps-card-marathi">{copy.citizenCardSub}</span>
                <h3 className="ps-card-title">{copy.citizenCardTitle}</h3>
                <p className="ps-card-desc">{copy.citizenCardDesc}</p>
                {hasCitizenSession && (
                  <p className="ps-session-note" role="status">{copy.citizenActiveNote}</p>
                )}
                <a
                  href={hasCitizenSession ? ROUTES.CITIZEN : ROUTES.LOGIN}
                  className="ps-card-btn ps-btn-citizen"
                  onClick={handleCitizenClick}
                >
                  <span>{hasCitizenSession ? copy.citizenResumeCta : copy.citizenCta}</span>
                  <span aria-hidden="true">→</span>
                </a>
              </article>

              {/* Card 2: Officer Portal */}
              <article className="ps-portal-card ps-portal-officer">
                <div className="ps-card-icon-wrap ps-icon-officer" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                </div>
                <span className="ps-card-marathi">{copy.officerCardSub}</span>
                <h3 className="ps-card-title">{copy.officerCardTitle}</h3>
                <p className="ps-card-desc">{copy.officerCardDesc}</p>
                {hasOfficerSession && (
                  <p className="ps-session-note ps-session-officer" role="status">{copy.officerActiveNote}</p>
                )}
                <a
                  href={ROUTES.OFFICER}
                  className="ps-card-btn ps-btn-officer"
                  onClick={handleOfficerClick}
                >
                  <span>{hasOfficerSession ? copy.officerResumeCta : copy.officerCta}</span>
                  <span aria-hidden="true">→</span>
                </a>
              </article>
            </div>

            <p className="ps-security-note">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              <span>{copy.securityNote}</span>
            </p>
          </div>
        </section>
      </main>

      <footer className="ps-footer" role="contentinfo">
        <div className="ps-container ps-footer-inner">
          <p className="ps-footer-brand">{copy.footerLine}</p>
          <p className="ps-footer-disclaimer">{copy.footerDisclaimer}</p>
        </div>
      </footer>
    </div>
  );
}
