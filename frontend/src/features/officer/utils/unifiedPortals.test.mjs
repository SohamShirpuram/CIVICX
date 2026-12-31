import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { canAccessPage, getWorkspaceScopeDescriptor, ROLES } from './rbac.js';
import {
  getDepartmentCodeFromPath,
  getNoticeIdFromPath,
  getPortalHomeForRole,
  isRegisterRoute,
  isTrackRoute,
  normalizePath,
  ROUTES,
} from '../../../navigation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('ROLE_COLLECTOR is isolated to executive read-only oversight pages', () => {
  assert.equal(canAccessPage(ROLES.COLLECTOR, 'collector_portal'), true);
  assert.equal(canAccessPage(ROLES.COLLECTOR, 'analytics'), true);
  assert.equal(canAccessPage(ROLES.COLLECTOR, 'admin_portal'), false);
  assert.equal(canAccessPage(ROLES.COLLECTOR, 'complaints'), false);
  assert.equal(canAccessPage(ROLES.COLLECTOR, 'work_orders'), false);
  assert.equal(canAccessPage(ROLES.ADMIN, 'collector_portal'), true);
  assert.equal(canAccessPage(ROLES.OFFICER, 'collector_portal'), false);
  assert.equal(canAccessPage(ROLES.SUPERVISOR, 'collector_portal'), false);

  const scope = getWorkspaceScopeDescriptor({ role: 'ROLE_COLLECTOR' });
  assert.equal(scope.crossDepartment, true);
  assert.match(scope.badge, /Read-Only/);

  assert.equal(getPortalHomeForRole('ROLE_CITIZEN'), ROUTES.HOME);
  assert.equal(getPortalHomeForRole('ROLE_OFFICER'), ROUTES.OFFICER);
  assert.equal(getPortalHomeForRole('ROLE_ADMIN'), ROUTES.ADMIN);
  assert.equal(getPortalHomeForRole('ROLE_COLLECTOR'), ROUTES.COLLECTOR);
});

test('Unified routing wires /admin, /collector, /officer, and /citizen cleanly', () => {
  const mainSrc = fs.readFileSync(path.resolve(__dirname, '../../../main.jsx'), 'utf8');
  assert.equal(mainSrc.includes("normalized === '/admin'"), true);
  assert.equal(mainSrc.includes("normalized === '/collector'"), true);
  assert.equal(mainSrc.includes("initialPortal = normalized.startsWith('/collector')"), true);

  const headerSrc = fs.readFileSync(path.resolve(__dirname, '../components/OfficerHeader.jsx'), 'utf8');
  assert.equal(headerSrc.includes('Collector Executive Portal'), true);
  assert.equal(headerSrc.includes('Central Admin Portal'), true);
  assert.equal(headerSrc.includes('Nanded SevaSetu –'), true);
});

test('CollectorConsolePage enforces read-only oversight, CSV export, and upward escalation', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../pages/CollectorConsolePage.jsx'), 'utf8');
  assert.equal(src.includes('ROLE_COLLECTOR'), true);
  assert.equal(src.includes('Export Compliance CSV'), true);
  assert.equal(src.includes('Escalate to Admin Oversight'), true);
  assert.equal(src.includes('mockData'), false);
  assert.equal(src.includes('read-only oversight'), true);

  const adminSrc = fs.readFileSync(path.resolve(__dirname, '../pages/AdminConsolePage.jsx'), 'utf8');
  assert.equal(adminSrc.includes("id: 'departments'"), true);
  assert.equal(adminSrc.includes('Register New Municipal Department'), true);
  assert.equal(adminSrc.includes('fetchAdminDashboard'), true);
  assert.equal(adminSrc.includes('createAdminDepartment'), true);
});

test('Public homepage is default / with Citizen & Officer/Admin login dropdowns and profile-only auth header', () => {
  const mainSrc = fs.readFileSync(path.resolve(__dirname, '../../../main.jsx'), 'utf8');
  assert.equal(mainSrc.includes('PortalLandingPage'), false);
  assert.equal(mainSrc.includes('initialLoginMode'), true);
  assert.equal(mainSrc.includes('return <Dashboard />'), true);

  const dashSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/Dashboard.jsx'), 'utf8');
  assert.equal(dashSrc.includes('Citizen Login'), true);
  assert.equal(dashSrc.includes('New User (Register)'), true);
  assert.equal(dashSrc.includes('Already Have an Account'), true);
  assert.equal(dashSrc.includes('Officer Login'), true);
  assert.equal(dashSrc.includes('Department Officer Login'), true);
  assert.equal(dashSrc.includes('Admin Login'), true);
  assert.equal(dashSrc.includes('Collector Oversight Login'), true);
  assert.equal(dashSrc.includes('My Complaints / History'), true);
  assert.equal(dashSrc.includes('{authSession.authenticated && ('), true);

  const citizenLoginSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/LoginPage.jsx'), 'utf8');
  assert.equal(citizenLoginSrc.includes("param === 'signup'"), true);

  const officerLoginSrc = fs.readFileSync(path.resolve(__dirname, '../pages/LoginPage.jsx'), 'utf8');
  assert.equal(officerLoginSrc.includes('Department Officer Login'), true);
  assert.equal(officerLoginSrc.includes('Admin Login'), true);
  assert.equal(officerLoginSrc.includes('Collector Login'), true);
  assert.equal(officerLoginSrc.includes('portalMode'), true);
  assert.equal(officerLoginSrc.includes('Public Homepage'), true);

  const profileMenuSrc = fs.readFileSync(path.resolve(__dirname, '../components/ProfileMenu.jsx'), 'utf8');
  assert.equal(profileMenuSrc.includes('Department:'), true);
  assert.equal(profileMenuSrc.includes('Public Homepage'), true);
});

test('Multi-page public navigation uses independent routes, detail paths, 404 fallback, and zero scrollIntoView nav', () => {
  assert.equal(normalizePath('/'), ROUTES.HOME);
  assert.equal(normalizePath('/about'), ROUTES.ABOUT);
  assert.equal(normalizePath('/departments'), ROUTES.DEPARTMENTS);
  assert.equal(normalizePath('/departments/WATER_SUPPLY'), '/departments/WATER_SUPPLY');
  assert.equal(getDepartmentCodeFromPath('/departments/WATER_SUPPLY'), 'WATER_SUPPLY');
  assert.equal(normalizePath('/rules'), ROUTES.RULES);
  assert.equal(normalizePath('/services'), ROUTES.SERVICES);
  assert.equal(normalizePath('/rti'), ROUTES.RTI);
  assert.equal(normalizePath('/notices'), ROUTES.NOTICES);
  assert.equal(normalizePath('/notices/N-101'), '/notices/N-101');
  assert.equal(getNoticeIdFromPath('/notices/N-101'), 'N-101');
  assert.equal(normalizePath('/contacts'), ROUTES.CONTACTS);
  assert.equal(normalizePath('/citizen/register-complaint'), ROUTES.REGISTER);
  assert.equal(normalizePath('/citizen/track-complaint'), ROUTES.TRACK);
  assert.equal(isRegisterRoute('/citizen/register-complaint'), true);
  assert.equal(isRegisterRoute('/register'), true);
  assert.equal(isTrackRoute('/citizen/track-complaint'), true);
  assert.equal(isTrackRoute('/track'), true);
  assert.equal(normalizePath('/does-not-exist'), ROUTES.NOT_FOUND);

  const dashSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/Dashboard.jsx'), 'utf8');
  assert.equal(dashSrc.includes('scrollIntoView('), false);
  assert.equal(dashSrc.includes('AboutPage'), true);
  assert.equal(dashSrc.includes('DepartmentsPage'), true);
  assert.equal(dashSrc.includes('RulesPage'), true);
  assert.equal(dashSrc.includes('ServicesPage'), true);
  assert.equal(dashSrc.includes('RtiPage'), true);
  assert.equal(dashSrc.includes('NoticeBoardPage'), true);
  assert.equal(dashSrc.includes('ContactsPage'), true);
  assert.equal(dashSrc.includes('NotFoundPage'), true);

  const homeSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/HomePage.jsx'), 'utf8');
  assert.equal(homeSrc.includes('NewsTicker'), true);
  assert.equal(homeSrc.includes('OfficialLeadershipSection'), true);
  assert.equal(homeSrc.includes('FloatingNoticeBoard'), true);
  assert.equal(homeSrc.includes('ImportantOfficialsDirectory'), true);
  assert.equal(homeSrc.includes('AchievementsGallery'), true);
  assert.equal(homeSrc.includes('HOME_SECTIONS.'), false);

  const footerSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/HomeFooter.jsx'), 'utf8');
  assert.equal(footerSrc.includes('ROUTES.ABOUT'), true);
  assert.equal(footerSrc.includes('ROUTES.DEPARTMENTS'), true);
  assert.equal(footerSrc.includes('ROUTES.SERVICES'), true);
  assert.equal(footerSrc.includes('ROUTES.NOTICES'), true);
  assert.equal(footerSrc.includes('ROUTES.CONTACTS'), true);
});

test('Redesigned premium government homepage follows exact section order, live API wiring, and zero fabricated content', () => {
  const homeSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/HomePage.jsx'), 'utf8');
  const tickerIdx = homeSrc.indexOf('<NewsTicker');
  const leadershipIdx = homeSrc.indexOf('<OfficialLeadershipSection');
  const noticeIdx = homeSrc.indexOf('<FloatingNoticeBoard');
  const officialsIdx = homeSrc.indexOf('<ImportantOfficialsDirectory');
  const galleryIdx = homeSrc.indexOf('<AchievementsGallery');
  assert.equal(tickerIdx > 0 && leadershipIdx > tickerIdx && noticeIdx > leadershipIdx && officialsIdx > noticeIdx && galleryIdx > officialsIdx, true);
  assert.equal(homeSrc.includes('fetchPublicNotices'), true);

  const tickerSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/NewsTicker.jsx'), 'utf8');
  assert.equal(tickerSrc.includes('prefers-reduced-motion'), true);
  assert.equal(tickerSrc.includes('aria-pressed={isPaused}'), true);
  assert.equal(tickerSrc.includes('onMouseEnter'), true);

  const noticeSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/CitizenNoticeList.jsx'), 'utf8');
  assert.equal(noticeSrc.includes('prefers-reduced-motion'), true);
  assert.equal(noticeSrc.includes('onMouseEnter'), true);
  assert.equal(noticeSrc.includes('ROUTES.NOTICES'), true);

  const cssSrc = fs.readFileSync(path.resolve(__dirname, '../../../styles/homepage-redesign.css'), 'utf8');
  assert.equal(cssSrc.includes('ns-ticker-marquee'), true);
  assert.equal(cssSrc.includes('ns-notice-vertical-float'), true);
  assert.equal(cssSrc.includes('prefers-reduced-motion: reduce'), true);

  const dashSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/Dashboard.jsx'), 'utf8');
  assert.equal(dashSrc.includes('<HomeFooter'), true);
  assert.equal(dashSrc.includes('portal-footer'), false);

  const contentSrc = fs.readFileSync(path.resolve(__dirname, '../../../data/homepageContent.js'), 'utf8');
  assert.equal(contentSrc.includes('nanded-nwcmc-hq.jpg'), true);
  assert.equal(contentSrc.includes('nanded-municipal-corporation-building.jpg'), true);
  assert.equal(contentSrc.includes('nanded-admin-building.jpg'), true);
  assert.equal(contentSrc.includes('nanded-social-justice-bhavan.jpg'), true);
  assert.equal(contentSrc.includes('nanded-zilla-parishad.jpg'), true);
  assert.equal(contentSrc.includes('nanded-municipal-building.png.jpeg'), false);
  // Zero fabricated phone numbers or email addresses in homepageContent.js
  assert.equal(/\+91[\s-]?\d{5}/.test(contentSrc), false);
  assert.equal(/@nanded\.gov\.in|@nwcmc\.gov\.in/i.test(contentSrc), false);
});

test('Redesigned Officer Login removes side panel, remembers email only (never password), and supports friendly dept slugs', () => {
  const loginSrc = fs.readFileSync(path.resolve(__dirname, '../pages/LoginPage.jsx'), 'utf8');
  assert.equal(loginSrc.includes('nwcmc-auth-side-panel'), false);
  assert.equal(loginSrc.includes('nwcmc-auth-illustration'), false);
  assert.equal(loginSrc.includes('fetchDepartmentCatalog'), true); // Live DB department selector
  assert.equal(loginSrc.includes('value="WATER_SUPPLY"'), false); // Zero hardcoded departments
  assert.equal(loginSrc.includes('Remember Email ID'), true);
  assert.equal(loginSrc.includes('nandedSevaSetuRememberedStaffEmail'), true);
  assert.equal(loginSrc.includes('setItem(REMEMBER_EMAIL_STORAGE_KEY, trimmedEmail)'), true);
  assert.equal(/setItem\([^,]+,\s*password\)/.test(loginSrc), false);
  assert.equal(loginSrc.includes('No account status is disclosed here'), true);

  const publicSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/PublicPages.jsx'), 'utf8');
  assert.equal(publicSrc.includes('DepartmentsDirectoryPage'), true);
  assert.equal(publicSrc.includes('RulesDirectoryPage'), true);
  assert.equal(publicSrc.includes('ServicesDirectoryPage'), true);
  assert.equal(publicSrc.includes('AboutPortalPage'), true);
  assert.equal(publicSrc.includes('CitizenGuidancePage'), true);

  const dirDataSrc = fs.readFileSync(path.resolve(__dirname, '../../../data/municipalDirectoryData.js'), 'utf8');
  assert.equal(dirDataSrc.includes("water: 'WATER_SUPPLY'"), true);
  assert.equal(dirDataSrc.includes("roads: 'ROADS_WORKS'"), true);
  assert.equal(dirDataSrc.includes("sanitation: 'PUBLIC_HEALTH'"), true);
  assert.equal(dirDataSrc.includes('ADMIN_GENERAL_ESTABLISHMENT'), true);
  assert.equal(dirDataSrc.includes('ADMIN_ACCOUNTS_FINANCE'), true);
  assert.equal(dirDataSrc.includes('ADMIN_MUNICIPAL_SECRETARY'), true);
  assert.equal(dirDataSrc.includes('ADMIN_IT_EGOVERNANCE'), true);
  assert.equal(/\+91[\s-]?\d{5}/.test(dirDataSrc), false);
});

test('Complete Municipal Information Portal exposes verified rules, 14-stage flow, FAQs, services, and blue sub-department UI', () => {
  assert.equal(normalizePath('/guidance'), ROUTES.GUIDANCE);

  const rulesData = fs.readFileSync(path.resolve(__dirname, '../../../data/municipalRulesData.js'), 'utf8');
  assert.equal(rulesData.includes('Maharashtra Municipal Corporations Act, 1949'), true);
  assert.equal(rulesData.includes('Right to Information Act, 2005'), true);
  assert.equal(rulesData.includes('Maharashtra Right to Public Services Act, 2015'), true);
  assert.equal(rulesData.includes('Solid Waste Management Rules, 2016'), true);
  assert.equal(rulesData.includes('PENDING_LOCAL_VERIFICATION'), true);
  assert.equal(/\bRs\.?\s*\d{2,}/.test(rulesData), false);

  const knowledgeData = fs.readFileSync(path.resolve(__dirname, '../../../data/portalKnowledgeData.js'), 'utf8');
  assert.equal(knowledgeData.includes('step: 14'), true);
  assert.equal(knowledgeData.includes('CITIZEN_FAQS'), true);
  assert.equal(knowledgeData.includes('ABOUT_PLATFORM_MODULES'), true);
  assert.equal(knowledgeData.includes('PLANNED_ENHANCEMENTS'), true);
  assert.equal(knowledgeData.includes('EXPANDED_CITIZEN_SERVICES'), true);

  const deptPage = fs.readFileSync(path.resolve(__dirname, '../../../components/DepartmentsDirectoryPage.jsx'), 'utf8');
  assert.equal(deptPage.includes('pd-subdept-card'), true);
  assert.equal(deptPage.includes('Functional Sections'), true);
  assert.equal(deptPage.includes('onSelectDepartment'), true);

  const homeSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/HomePage.jsx'), 'utf8');
  assert.equal(homeSrc.includes('<PortalOverviewSection'), true);

  const dirCss = fs.readFileSync(path.resolve(__dirname, '../../../styles/portal-directory.css'), 'utf8');
  assert.equal(dirCss.includes('.pd-subdept-card'), true);
  assert.equal(dirCss.includes('.pd-accordion-card'), true);
});

test('Advanced homepage adds DEMO-labelled notices, seamless upward photo wall, gallery filters, and Jai Hind closing signature', () => {
  const demoFeed = fs.readFileSync(path.resolve(__dirname, '../../../data/demoNoticeFeed.js'), 'utf8');
  assert.equal(demoFeed.includes('isDemo: true'), true);
  assert.equal(demoFeed.includes('DEMO_CITIZEN_NOTICES'), true);
  assert.equal(demoFeed.includes('DEMO_ADMIN_NOTICES'), true);
  assert.equal(/\+91[\s-]?\d{5}/.test(demoFeed), false);
  assert.equal(/@nanded\.gov\.in|@nwcmc\.gov\.in/i.test(demoFeed), false);

  const wallSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/UpwardPhotoWall.jsx'), 'utf8');
  assert.equal(wallSrc.includes('prefers-reduced-motion'), true);
  assert.equal(wallSrc.includes('Pause Wall'), true);
  assert.equal(wallSrc.includes('HOMEPAGE_FACILITIES_GALLERY'), true);

  const sigSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/ClosingSignature.jsx'), 'utf8');
  assert.equal(sigSrc.includes('जय हिंद!'), true);
  assert.equal(sigSrc.includes('A Digital Step Towards Better Governance'), true);
  assert.equal(sigSrc.includes('IntersectionObserver'), true);
  assert.equal(sigSrc.includes('prefers-reduced-motion'), true);

  const homeSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/HomePage.jsx'), 'utf8');
  assert.equal(homeSrc.includes('<UpwardPhotoWall'), true);
  assert.equal(homeSrc.includes('<ClosingSignature'), true);

  const cssSrc = fs.readFileSync(path.resolve(__dirname, '../../../styles/homepage-redesign.css'), 'utf8');
  assert.equal(cssSrc.includes('ns-photowall-up'), true);
  assert.equal(cssSrc.includes('ns-signature-text'), true);
  assert.equal(cssSrc.includes('.ns-demo-pill'), true);
});

test('Smart department email autocomplete uses live API, keyboard nav, autofill, and zero hardcoded emails', () => {
  const loginSrc = fs.readFileSync(path.resolve(__dirname, '../pages/LoginPage.jsx'), 'utf8');
  assert.equal(loginSrc.includes('fetchStaffEmailSuggestions'), true);
  assert.equal(loginSrc.includes('role="combobox"'), true);
  assert.equal(loginSrc.includes('role="listbox"'), true);
  assert.equal(loginSrc.includes('role="option"'), true);
  assert.equal(loginSrc.includes("e.key === 'ArrowDown'"), true);
  assert.equal(loginSrc.includes("e.key === 'ArrowUp'"), true);
  assert.equal(loginSrc.includes("e.key === 'Enter'"), true);
  assert.equal(loginSrc.includes("e.key === 'Escape'"), true);
  assert.equal(loginSrc.includes('Identified department:'), true);
  assert.equal(loginSrc.includes('autoComplete="username"'), true);
  assert.equal(loginSrc.includes('autoComplete="current-password"'), true);
  assert.equal(loginSrc.includes('fetchDepartmentCatalog'), true);
  assert.equal(loginSrc.includes('selectedDepartmentCode'), true);
  assert.equal(loginSrc.includes('id="login-department"'), true);
  assert.equal(loginSrc.includes('DEBOUNCE_MS'), true);
  assert.equal(loginSrc.includes('datasetDepartmentId'), true);
  assert.equal(loginSrc.includes("trimmedEmail.includes('@')"), true);
  assert.equal(loginSrc.includes('roleLabel'), true);
  assert.equal(loginSrc.includes('@nanded.gov.in'), false);
  assert.equal(loginSrc.includes('water@'), false);

  const staffApiSrc = fs.readFileSync(path.resolve(__dirname, '../../../api/staffApi.js'), 'utf8');
  assert.equal(staffApiSrc.includes('export async function fetchStaffEmailSuggestions'), true);
});


test('AI Assistant uses human Namaste mascot, separate Namaste-only greeting strip, and white/yellow theme', () => {
  assert.equal(fs.existsSync(path.resolve(__dirname, '../../../../public/images/guru-ai-mascot.png')), false);
  assert.equal(fs.existsSync(path.resolve(__dirname, '../../../../public/images/guru-human-mascot.png')), true);

  const avatarSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/AiAvatarIcon.jsx'), 'utf8');
  assert.equal(avatarSrc.includes('/images/guru-human-mascot.png'), true);
  assert.equal(avatarSrc.includes('guru-ai-mascot.png'), false);

  const stripSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/NamasteGreetingStrip.jsx'), 'utf8');
  assert.equal(stripSrc.includes('<span className="ai-greeting-hi">नमस्ते 🙏</span>'), true);
  assert.equal(stripSrc.includes('ai-greeting-sub'), false);
  const stripJsx = stripSrc.slice(stripSrc.indexOf('return ('));
  assert.equal(stripJsx.includes('Guru AI'), false);
  assert.equal(stripJsx.includes('गुरु AI'), false);

  const widgetSrc = fs.readFileSync(path.resolve(__dirname, '../../../components/ChatbotWidget.jsx'), 'utf8');
  assert.equal(widgetSrc.includes('<NamasteGreetingStrip'), true);
  assert.equal(widgetSrc.includes('queryAssistant'), true);
  assert.equal(widgetSrc.includes('ai-assistant-drawer'), true);
  assert.equal(widgetSrc.includes('createSpeechPlaybackController'), true);
  assert.equal(widgetSrc.includes('SpeechRecognition'), true);

  const cssSrc = fs.readFileSync(path.resolve(__dirname, '../../../styles/ai-assistant.css'), 'utf8');
  assert.equal(cssSrc.includes('width: min(50vw, 760px)'), true);
  assert.equal(cssSrc.includes('#facc15'), true);
  assert.equal(cssSrc.includes('#fef9c3'), true);
  assert.equal(cssSrc.includes('#22d3ee'), false); // Zero cyan
  assert.equal(cssSrc.includes('#0284c7'), false); // Zero blue
  assert.equal(cssSrc.includes('prefers-reduced-motion: reduce'), true);
});
