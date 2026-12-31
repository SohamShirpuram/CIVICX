export const ROUTES = {
  HOME: '/',
  CITIZEN: '/citizen',
  ABOUT: '/about',
  DEPARTMENTS: '/departments',
  RULES: '/rules',
  SERVICES: '/services',
  RTI: '/rti',
  NOTICES: '/notices',
  GUIDANCE: '/guidance',
  CONTACTS: '/contacts',
  LOGIN: '/login',
  PROFILE: '/profile',
  REGISTER: '/citizen/register-complaint',
  REGISTER_LEGACY: '/register',
  TRACK: '/citizen/track-complaint',
  TRACK_LEGACY: '/track',
  HISTORY: '/history',
  STAFF_ACTIVATE: '/staff/activate',
  STAFF_LOGIN: '/staff/login',
  OFFICER: '/officer',
  ADMIN: '/admin',
  ADMIN_DATASETS: '/admin/datasets',
  COLLECTOR: '/collector',
  NOT_FOUND: '/404',
};

export const STAFF_ROLES = new Set(['ROLE_OFFICER', 'ROLE_SUPERVISOR', 'ROLE_ADMIN', 'ROLE_COLLECTOR']);

export function isStaffRole(role) {
  return STAFF_ROLES.has(role);
}

export function isCitizenRole(role) {
  return role === 'ROLE_CITIZEN';
}

export function getPortalHomeForRole(role) {
  if (isCitizenRole(role)) return ROUTES.HOME;
  if (role === 'ROLE_COLLECTOR') return ROUTES.COLLECTOR;
  if (role === 'ROLE_ADMIN') return ROUTES.ADMIN;
  if (isStaffRole(role)) return ROUTES.OFFICER;
  return ROUTES.HOME;
}

export const HOME_SECTIONS = {
  SERVICES: 'services',
  DEPARTMENTS: 'departments',
  RULES: 'rules',
  RTI: 'rti',
  CHARTER: 'charter',
  NOTICES: 'notices',
  TENDERS: 'tenders',
  ABOUT: 'about',
  CONTACT: 'contact',
};

const VALID_ROUTES = new Set(Object.values(ROUTES));
const VALID_SECTIONS = new Set(Object.values(HOME_SECTIONS));

/**
 * Normalizes a URL pathname to a supported route or parameterized detail route.
 * Unknown routes resolve to ROUTES.NOT_FOUND so the app renders a real 404 page.
 */
export function normalizePath(pathname) {
  if (!pathname || pathname === '/') return ROUTES.HOME;
  const trimmed = pathname.replace(/\/+$/, '');
  if (VALID_ROUTES.has(trimmed)) return trimmed;
  if (/^\/departments\/[A-Za-z0-9_-]+$/.test(trimmed)) return trimmed;
  if (/^\/notices\/[A-Za-z0-9_-]+$/.test(trimmed)) return trimmed;
  return ROUTES.NOT_FOUND;
}

export function getDepartmentCodeFromPath(pathname) {
  const m = String(pathname || '').replace(/\/+$/, '').match(/^\/departments\/([A-Za-z0-9_-]+)$/);
  return m ? m[1] : '';
}

export function getNoticeIdFromPath(pathname) {
  const m = String(pathname || '').replace(/\/+$/, '').match(/^\/notices\/([A-Za-z0-9_-]+)$/);
  return m ? m[1] : '';
}

export function isRegisterRoute(path) {
  return path === ROUTES.REGISTER || path === ROUTES.REGISTER_LEGACY;
}

export function isTrackRoute(path) {
  return path === ROUTES.TRACK || path === ROUTES.TRACK_LEGACY;
}

export function normalizeSectionHash(hash) {
  if (!hash) return '';
  const id = hash.replace(/^#/, '').trim();
  return VALID_SECTIONS.has(id) ? id : '';
}

export function getTrackIdFromSearch(search) {
  if (!search) return '';
  const params = new URLSearchParams(search);
  return (params.get('id') || '').trim();
}

export function getInitialLocation() {
  if (typeof window === 'undefined') {
    return { path: ROUTES.HOME, sectionId: '', trackId: '' };
  }
  const path = normalizePath(window.location.pathname);
  const trackId = isTrackRoute(path) ? getTrackIdFromSearch(window.location.search) : '';
  return { path, sectionId: '', trackId };
}
