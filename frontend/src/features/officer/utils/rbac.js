/**
 * UI-level navigation guards aligned strictly with Spring Security backend roles.
 * Backend @PreAuthorize and department/ward checks remain authoritative.
 */
export const ROLES = {
  CITIZEN: 'ROLE_CITIZEN',
  OFFICER: 'ROLE_OFFICER',
  SUPERVISOR: 'ROLE_SUPERVISOR',
  ADMIN: 'ROLE_ADMIN',
};

const ALL_STAFF_PAGES = [
  'dashboard',
  'complaints',
  'complaint_detail',
  'incidents',
  'assignments',
  'work_orders',
  'analytics',
  'map',
  'notifications',
  'profile',
  'settings',
];

const ROLE_ALLOWED_PAGES = {
  ROLE_CITIZEN: [],
  ROLE_OFFICER: ALL_STAFF_PAGES,
  ROLE_SUPERVISOR: [...ALL_STAFF_PAGES, 'approvals'],
  ROLE_ADMIN: [...ALL_STAFF_PAGES, 'approvals'],
};

export function normalizeRole(role) {
  const raw = String(role || '').trim().toUpperCase();
  if (!raw) return ROLES.OFFICER;
  const prefixed = raw.startsWith('ROLE_') ? raw : `ROLE_${raw}`;
  return ROLE_ALLOWED_PAGES[prefixed] ? prefixed : ROLES.OFFICER;
}

export function canAccessPage(role, pageId) {
  const normalized = normalizeRole(role);
  return ROLE_ALLOWED_PAGES[normalized].includes(pageId);
}

export function canApproveOrReject(role) {
  const normalized = normalizeRole(role);
  return normalized === ROLES.SUPERVISOR || normalized === ROLES.ADMIN;
}

export function formatRoleLabel(role) {
  return normalizeRole(role).replace(/^ROLE_/, '');
}
