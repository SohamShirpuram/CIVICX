/**
 * UI-level navigation guards aligned strictly with Spring Security backend roles.
 * Backend @PreAuthorize and department/ward checks remain authoritative.
 */
export const ROLES = {
  CITIZEN: 'ROLE_CITIZEN',
  OFFICER: 'ROLE_OFFICER',
  SUPERVISOR: 'ROLE_SUPERVISOR',
  ADMIN: 'ROLE_ADMIN',
  COLLECTOR: 'ROLE_COLLECTOR',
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

const COLLECTOR_PAGES = [
  'collector_portal',
  'analytics',
  'profile',
  'settings',
];

const ROLE_ALLOWED_PAGES = {
  ROLE_CITIZEN: [],
  ROLE_OFFICER: ALL_STAFF_PAGES,
  ROLE_SUPERVISOR: [...ALL_STAFF_PAGES, 'approvals'],
  ROLE_ADMIN: [...ALL_STAFF_PAGES, 'approvals', 'admin_portal', 'collector_portal'],
  ROLE_COLLECTOR: COLLECTOR_PAGES,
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

export function getWorkspaceScopeDescriptor(actor) {
  const role = normalizeRole(actor?.role);
  const dept = actor?.departmentCode || actor?.department || '';
  const wards = Array.isArray(actor?.wardScope) ? actor.wardScope : [];

  if (role === ROLES.ADMIN) {
    return {
      role,
      crossDepartment: true,
      departmentLabel: 'All Departments',
      wardLabel: 'All Wards (1–20)',
      badge: 'Admin · Consolidated Cross-Department',
    };
  }
  if (role === ROLES.COLLECTOR) {
    return {
      role,
      crossDepartment: true,
      departmentLabel: 'All Departments (Oversight)',
      wardLabel: 'District / Municipal Oversight',
      badge: 'Collector · Executive Oversight (Read-Only)',
    };
  }
  if (role === ROLES.SUPERVISOR) {
    return {
      role,
      crossDepartment: false,
      departmentLabel: dept || 'Unassigned',
      wardLabel: 'All Wards (1–20)',
      badge: `Supervisor · ${dept || 'Unassigned'} · Dept-wide`,
    };
  }
  return {
    role,
    crossDepartment: false,
    departmentLabel: dept || 'Unassigned',
    wardLabel: wards.length > 0 ? `Wards ${wards.join(', ')}` : 'No wards assigned',
    badge: `Officer · ${dept || 'Unassigned'} · ${wards.length > 0 ? `Wards ${wards.join(', ')}` : 'Scoped'}`,
  };
}
