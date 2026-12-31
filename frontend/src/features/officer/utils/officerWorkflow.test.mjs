import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  filterEligibleAssignees,
  filterForwardDepartments,
  formatWorkflowActionError,
  formatWorkOrderRow,
  getAssignmentStatusLabel,
} from './workflowHelpers.js';

const officerDir = path.resolve(import.meta.dirname, '..');

test('getAssignmentStatusLabel returns real assignee name or Unassigned', () => {
  assert.equal(getAssignmentStatusLabel({ assignedOfficerId: null, assignedTo: 'Unassigned' }), 'Unassigned');
  assert.equal(
    getAssignmentStatusLabel({ assignedOfficerId: '11111111-2222-3333-4444-555555555555', assignedTo: 'Eng. Deshmukh' }),
    'Eng. Deshmukh',
  );
  assert.equal(
    getAssignmentStatusLabel({ assignedOfficerId: 'abcdef12-2222-3333-4444-555555555555', assignedTo: 'Unassigned' }),
    'Officer abcdef12',
  );
});

test('filterEligibleAssignees filters by department, ward scope, role, and self-assign policy', () => {
  const officers = [
    { staffId: 'off-w4', fullName: 'Water W4', role: 'ROLE_OFFICER', departmentCode: 'WATER_SUPPLY', wardScope: [4, 5] },
    { staffId: 'off-w9', fullName: 'Water W9', role: 'ROLE_OFFICER', departmentCode: 'WATER_SUPPLY', wardScope: [9] },
    { staffId: 'off-roads', fullName: 'Roads W4', role: 'ROLE_OFFICER', departmentCode: 'ROADS_WORKS', wardScope: [4] },
    { staffId: 'sup-water', fullName: 'Water Sup', role: 'ROLE_SUPERVISOR', departmentCode: 'WATER_SUPPLY', wardScope: [] },
    { staffId: 'admin-1', fullName: 'Admin', role: 'ROLE_ADMIN', departmentCode: null, wardScope: [] },
  ];
  const complaint = { departmentCode: 'WATER_SUPPLY', wardNumber: 4 };

  const forSupervisor = filterEligibleAssignees(officers, complaint, { staffId: 'sup-water', role: 'ROLE_SUPERVISOR' });
  assert.deepEqual(forSupervisor.map((o) => o.staffId), ['off-w4', 'sup-water']);

  const forOfficerW4 = filterEligibleAssignees(officers, complaint, { staffId: 'off-w4', role: 'ROLE_OFFICER' });
  assert.deepEqual(forOfficerW4.map((o) => o.staffId), ['off-w4']);

  const forOfficerW9 = filterEligibleAssignees(officers, complaint, { staffId: 'off-w9', role: 'ROLE_OFFICER' });
  assert.deepEqual(forOfficerW9, []);
});

test('filterForwardDepartments excludes current department', () => {
  const depts = [
    { code: 'WATER_SUPPLY', label: 'Water Supply' },
    { code: 'ROADS_WORKS', label: 'Roads & Works' },
    { code: 'SOLID_WASTE', label: 'Solid Waste' },
  ];
  const filtered = filterForwardDepartments(depts, 'WATER_SUPPLY');
  assert.deepEqual(filtered.map((d) => d.code), ['ROADS_WORKS', 'SOLID_WASTE']);
});

test('formatWorkOrderRow exposes truthful SLA and dispatch fields without fake contractor/budget labels', () => {
  const row = formatWorkOrderRow({
    workOrderNumber: 'WO-NMC-2026-0001',
    referenceId: 'NMC-2026-0001',
    departmentCode: 'WATER_SUPPLY',
    subCategoryCode: 'Water leakage',
    dispatchMode: 'SYNTHETIC_LOCAL_ONLY',
    defaultAssignee: 'Duty Officer',
    slaDays: 3,
    slaDueAt: '2026-12-31T10:00:00Z',
    status: 'ASSIGNED',
  });
  assert.equal(row.dispatchMode, 'SYNTHETIC_LOCAL_ONLY');
  assert.equal(row.assignedOfficer, 'Duty Officer');
  assert.equal(row.slaLabel, '3 day(s)');
  assert.equal(row.dueDate, '2026-12-31');
  assert.equal('contractor' in row, false);
  assert.equal('budgetEstimate' in row, false);
});

test('formatWorkflowActionError formats 403, 409 STALE_VERSION, 422, and same-department errors', () => {
  assert.match(formatWorkflowActionError({ status: 403, message: 'Already assigned.' }), /Already assigned/);
  assert.match(formatWorkflowActionError({ status: 409, code: 'STALE_VERSION' }), /updated by another user/);
  assert.match(formatWorkflowActionError({ code: 'ASSIGNEE_WARD_MISMATCH' }), /ward scope/);
  assert.match(formatWorkflowActionError({ fieldErrors: { departmentCode: 'SAME_DEPARTMENT_FORWARD' } }), /different department/);
});

test('Officer Portal components have truthful labels, states, and zero mockData imports', () => {
  const workOrdersSrc = fs.readFileSync(path.join(officerDir, 'pages', 'WorkOrdersPage.jsx'), 'utf8');
  assert.doesNotMatch(workOrdersSrc, /Contractor \/ Squad/);
  assert.doesNotMatch(workOrdersSrc, /Est\. Budget/);
  assert.match(workOrdersSrc, /Dispatch Mode &amp; Default Assignee/);
  assert.match(workOrdersSrc, /SLA Target/);
  assert.match(workOrdersSrc, /Loading work orders/);
  assert.match(workOrdersSrc, /No persisted work orders/);

  const assignmentsSrc = fs.readFileSync(path.join(officerDir, 'pages', 'AssignmentsPage.jsx'), 'utf8');
  assert.match(assignmentsSrc, /getAssignmentStatusLabel/);
  assert.match(assignmentsSrc, /Human Attention/);
  assert.match(assignmentsSrc, /Reopened/);
  assert.match(assignmentsSrc, /Loading assignments/);
  assert.match(assignmentsSrc, /No active assignments/);

  const modalSrc = fs.readFileSync(path.join(officerDir, 'components', 'ConfirmActionModal.jsx'), 'utf8');
  assert.match(modalSrc, /filterEligibleAssignees/);
  assert.match(modalSrc, /filterForwardDepartments/);
  assert.match(modalSrc, /actionError/);

  // Confirm no active component imports mockData.js
  for (const sub of ['', 'pages', 'components', 'services']) {
    const dir = path.join(officerDir, sub);
    for (const entry of fs.readdirSync(dir)) {
      if (!entry.endsWith('.js') && !entry.endsWith('.jsx')) continue;
      const content = fs.readFileSync(path.join(dir, entry), 'utf8');
      assert.doesNotMatch(content, /from\s+['"][^'"]*mockData/, `Unexpected mockData import in ${entry}`);
    }
  }
});

test('Extension 3 wires relationship, DAG dependency, and transfer-loop UI without fake durability', () => {
  const staffApi = fs.readFileSync(path.resolve(officerDir, '../../api/staffApi.js'), 'utf8');
  const card = fs.readFileSync(path.join(officerDir, 'components/DepartmentDependenciesCard.jsx'), 'utf8');
  const detail = fs.readFileSync(path.join(officerDir, 'components/ComplaintDetail.jsx'), 'utf8');
  assert.match(staffApi, /export async function fetchComplaintRelationships/);
  assert.match(staffApi, /\/api\/v1\/officer\/work-orders/);
  assert.match(card, /Related Complaints \(Advisory — Never Auto-Merged\)/);
  assert.match(card, /Ready Tasks/);
  assert.match(card, /Blocked Tasks/);
  assert.match(card, /transferLoopDetected/);
  assert.match(detail, /fetchComplaintRelationships/);
});
