export const ROUTES = {
  HOME: '/',
  CITIZEN: '/citizen',
  LOGIN: '/login',
  PROFILE: '/profile',
  REGISTER: '/register',
  TRACK: '/track',
  HISTORY: '/history',
  STAFF_ACTIVATE: '/staff/activate',
  STAFF_LOGIN: '/staff/login',
  OFFICER: '/officer',
  ADMIN: '/admin'
};

export const STAFF_ROLES = new Set(['ROLE_OFFICER', 'ROLE_SUPERVISOR', 'ROLE_ADMIN']);

export function isStaffRole(role) {
  return STAFF_ROLES.has(role);
}

export function isCitizenRole(role) {
  return role === 'ROLE_CITIZEN';
}

export function getPortalHomeForRole(role) {
  if (isCitizenRole(role)) return ROUTES.CITIZEN;
  if (role === 'ROLE_ADMIN') return ROUTES.OFFICER;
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
  CONTACT: 'contact'
};

const VALID_ROUTES = new Set(Object.values(ROUTES));
const VALID_SECTIONS = new Set(Object.values(HOME_SECTIONS));

/**
 * Normalizes a URL pathname to one of the supported portal routes.
 */
export function normalizePath(pathname) {
  if (!pathname || pathname === '/') return ROUTES.HOME;
  const trimmed = pathname.replace(/\/+$/, '');
  return VALID_ROUTES.has(trimmed) ? trimmed : ROUTES.HOME;
}

/**
 * Extracts a supported Home-page section ID from a URL hash string.
 */
export function normalizeSectionHash(hash) {
  if (!hash) return '';
  const id = hash.replace(/^#/, '').trim();
  return VALID_SECTIONS.has(id) ? id : '';
}

/**
 * Extracts a trimmed tracking reference ID query parameter from URL search.
 */
export function getTrackIdFromSearch(search) {
  if (!search) return '';
  const params = new URLSearchParams(search);
  return (params.get('id') || '').trim();
}

/**
 * Reads the initial route, optional Home scroll target, and optional track ID safely (SSR-safe).
 */
export function getInitialLocation() {
  if (typeof window === 'undefined') {
    return { path: ROUTES.HOME, sectionId: '', trackId: '' };
  }
  const path = normalizePath(window.location.pathname);
  const sectionId =
    path === ROUTES.HOME || path === ROUTES.CITIZEN ? normalizeSectionHash(window.location.hash) : '';
  const trackId =
    path === ROUTES.TRACK ? getTrackIdFromSearch(window.location.search) : '';
  return { path, sectionId, trackId };
}
