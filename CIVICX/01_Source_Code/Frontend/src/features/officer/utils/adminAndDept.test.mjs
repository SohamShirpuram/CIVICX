import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { canAccessPage, getWorkspaceScopeDescriptor, ROLES } from './rbac.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('admin_portal page is restricted strictly to ROLE_ADMIN', () => {
  assert.equal(canAccessPage(ROLES.ADMIN, 'admin_portal'), true);
  assert.equal(canAccessPage(ROLES.SUPERVISOR, 'admin_portal'), false);
  assert.equal(canAccessPage(ROLES.OFFICER, 'admin_portal'), false);
  assert.equal(canAccessPage(ROLES.CITIZEN, 'admin_portal'), false);
});

test('getWorkspaceScopeDescriptor truthfully isolates Admin, Supervisor, and Officer scopes', () => {
  const adminScope = getWorkspaceScopeDescriptor({ role: 'ROLE_ADMIN' });
  assert.equal(adminScope.crossDepartment, true);
  assert.equal(adminScope.departmentLabel, 'All Departments');

  const supScope = getWorkspaceScopeDescriptor({ role: 'ROLE_SUPERVISOR', departmentCode: 'WATER_SUPPLY', wardScope: [] });
  assert.equal(supScope.crossDepartment, false);
  assert.equal(supScope.departmentLabel, 'WATER_SUPPLY');
  assert.equal(supScope.wardLabel, 'All Wards (1–20)');

  const offScope = getWorkspaceScopeDescriptor({ role: 'ROLE_OFFICER', departmentCode: 'ROADS', wardScope: [3, 4] });
  assert.equal(offScope.crossDepartment, false);
  assert.equal(offScope.departmentLabel, 'ROADS');
  assert.equal(offScope.wardLabel, 'Wards 3, 4');
});

test('AdminConsolePage uses real APIs, enforces ROLE_ADMIN guard, and never leaks activation links to storage/logs', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../pages/AdminConsolePage.jsx'), 'utf8');
  assert.equal(src.includes('mockData'), false);
  assert.equal(src.includes("officer?.role === 'ROLE_ADMIN'"), true);
  assert.equal(/\blocalStorage\.(?:setItem|getItem|removeItem)\b/.test(src), false);
  assert.equal(/\bconsole\.log\(/.test(src), false);
  assert.equal(src.includes('disabled by default'), true);
  assert.equal(src.includes('slaDueAt'), true);
  assert.equal(src.includes('fetchSlaEscalations'), true);
  assert.equal(src.includes('fetchAdminUsers'), true);
  assert.equal(src.includes('createAdminUser'), true);
  assert.equal(src.includes('updateAdminUser'), true);
  assert.equal(src.includes('reissueAdminActivation'), true);
  assert.equal(src.includes("escalationsReady ? escCounts.adminEscalated : '—'"), true);
  assert.equal(src.includes('role="tabpanel"'), true);
  assert.equal(src.includes('handleTabKeyDown'), true);
  assert.equal(src.includes('departments={[]}'), true);
  assert.equal(src.includes('Dismiss'), true);

  const appSrc = fs.readFileSync(path.resolve(__dirname, '../OfficerApp.jsx'), 'utf8');
  assert.equal(appSrc.includes('if (isAdmin) setActiveDepartment(dept)'), true);
  assert.equal(appSrc.includes('getWorkspaceScopeDescriptor(officer)'), true);
});

test('AdminStaff update/reissue contracts align with backend controller paths', () => {
  const staffApiSrc = fs.readFileSync(path.resolve(__dirname, '../../../api/staffApi.js'), 'utf8');
  assert.equal(staffApiSrc.includes('/api/v1/admin/users'), true);
  assert.equal(staffApiSrc.includes('/activation/reissue'), true);
  assert.equal(staffApiSrc.includes('/api/v1/officer/sla/escalations'), true);
  assert.equal(staffApiSrc.includes('DEV_PROVISION_DISABLED'), true);
  assert.equal(staffApiSrc.includes('/api/v1/auth/password/change'), true);

  const adminSrc = fs.readFileSync(path.resolve(__dirname, '../pages/AdminConsolePage.jsx'), 'utf8');
  assert.equal(adminSrc.includes('provisionDevDepartmentAccounts'), true);
  assert.equal(adminSrc.includes('coverageState.data.devProvisioningEnabled'), true);
  assert.equal(adminSrc.includes('Dismiss Report'), true);
  assert.equal(adminSrc.includes('Filter queue by category'), true);
  assert.equal(adminSrc.includes('Filter queue by priority'), true);
  assert.equal(adminSrc.includes('Filter queue by status'), true);
  assert.equal(adminSrc.includes('Filter queue from date'), true);
  assert.equal(adminSrc.includes('Filter queue to date'), true);
  assert.equal(/\blocalStorage\.(?:setItem|getItem|removeItem)\b/.test(adminSrc), false);
  assert.equal(/\bsessionStorage\.(?:setItem|getItem|removeItem)\b/.test(adminSrc), false);
  assert.equal(/\bconsole\.log\(/.test(adminSrc), false);

  const officerAppSrc = fs.readFileSync(path.resolve(__dirname, '../OfficerApp.jsx'), 'utf8');
  assert.equal(officerAppSrc.includes('scopedToDepartment: activeDepartment'), true);
});
