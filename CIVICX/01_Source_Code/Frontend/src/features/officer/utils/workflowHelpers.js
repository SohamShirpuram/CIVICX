/**
 * Shared pure helpers for Officer Portal assignment, forwarding, and work-order UI.
 * Kept framework-agnostic so both React components and Node.js integration tests reuse them.
 */

export function filterEligibleAssignees(assignableOfficers = [], complaint = null, currentOfficer = null) {
  if (!Array.isArray(assignableOfficers) || assignableOfficers.length === 0) {
    return [];
  }
  const targetDept = complaint?.departmentCode || '';
  const targetWard = complaint?.wardNumber ?? null;
  const isOfficerActor = currentOfficer?.role === 'ROLE_OFFICER';

  return assignableOfficers.filter((staff) => {
    if (!staff?.staffId) return false;
    if (staff.role !== 'ROLE_OFFICER' && staff.role !== 'ROLE_SUPERVISOR') return false;
    if (targetDept && staff.departmentCode && staff.departmentCode !== targetDept) return false;

    if (staff.role === 'ROLE_OFFICER' && targetWard != null) {
      const scope = Array.isArray(staff.wardScope) ? staff.wardScope : [];
      if (scope.length > 0 && !scope.includes(Number(targetWard))) {
        return false;
      }
    }

    // Align UI with backend Extension 03 Phase 1 self-assign policy for ROLE_OFFICER
    if (isOfficerActor && currentOfficer?.staffId && staff.staffId !== currentOfficer.staffId) {
      return false;
    }
    return true;
  });
}

export function filterForwardDepartments(departments = [], currentDepartmentCode = '') {
  if (!Array.isArray(departments)) return [];
  const current = String(currentDepartmentCode || '').trim();
  return departments.filter((dept) => {
    const code = typeof dept === 'string' ? dept : (dept?.code || '');
    return Boolean(code) && code !== current;
  });
}

export function formatWorkOrderRow(wo = {}) {
  return {
    id: wo.workOrderNumber || wo.id || '—',
    complaintId: wo.referenceId || wo.complaintId || '—',
    title: `${wo.departmentCode || '—'} — ${wo.subCategoryCode || 'Grievance'}`,
    dispatchMode: wo.dispatchMode || 'SYNTHETIC_LOCAL_ONLY',
    assignedOfficer: wo.defaultAssignee || 'Not set',
    slaLabel: wo.slaDays != null ? `${wo.slaDays} day(s)` : '—',
    dueDate: wo.slaDueAt ? String(wo.slaDueAt).slice(0, 10) : (wo.dueDate || '—'),
    status: wo.status || 'Submitted',
  };
}

export function formatWorkflowActionError(err) {
  if (!err) return 'Action failed. Please try again.';
  if (err.code === 'STALE_VERSION' || err.status === 409) {
    return err.message || 'This complaint was updated by another user. Refreshing latest data.';
  }
  if (err.status === 403) {
    return err.message || 'You are not authorized to perform this action on this complaint.';
  }
  if (err.code === 'ASSIGNEE_WARD_MISMATCH' || err.code === 'ASSIGNEE_DEPARTMENT_MISMATCH') {
    return err.message || 'Selected officer does not match the complaint department or ward scope.';
  }
  if (err.fieldErrors?.departmentCode === 'SAME_DEPARTMENT_FORWARD') {
    return 'Select a different department to forward this complaint.';
  }
  return err.message || 'Action failed. Please try again.';
}

export function getAssignmentStatusLabel(complaint = {}) {
  if (complaint?.assignedOfficerId) {
    return complaint.assignedTo && complaint.assignedTo !== 'Unassigned'
      ? complaint.assignedTo
      : `Officer ${String(complaint.assignedOfficerId).slice(0, 8)}`;
  }
  return 'Unassigned';
}
