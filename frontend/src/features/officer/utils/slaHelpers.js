// Extension 07 — Unified SLA thresholds & escalation tiers matching backend SlaEscalationService.

export const DEFAULT_SLA_THRESHOLDS = {
  warningHours: 72,
  supervisorHours: 24,
  seniorHours: 12,
};

export const SLA_TIERS = {
  COMPLETED: 'COMPLETED',
  ON_TRACK: 'ON_TRACK',
  OFFICER_WARNING: 'OFFICER_WARNING',
  SUPERVISOR_ESCALATED: 'SUPERVISOR_ESCALATED',
  ADMIN_ESCALATED: 'ADMIN_ESCALATED',
};

export function classifySlaTier({
  hoursRemaining,
  status = '',
  severity = '',
  supervisorHours = DEFAULT_SLA_THRESHOLDS.supervisorHours,
  seniorHours = DEFAULT_SLA_THRESHOLDS.seniorHours,
  warningHours = DEFAULT_SLA_THRESHOLDS.warningHours,
} = {}) {
  const normStatus = String(status || '').toUpperCase();
  if (normStatus === 'RESOLVED' || normStatus === 'APPROVED' || normStatus === 'REJECTED') {
    return SLA_TIERS.COMPLETED;
  }
  if (typeof hoursRemaining !== 'number' || !Number.isFinite(hoursRemaining)) {
    return SLA_TIERS.ON_TRACK;
  }
  const supH = supervisorHours > 0 ? supervisorHours : DEFAULT_SLA_THRESHOLDS.supervisorHours;
  const rawSen = seniorHours > 0 ? seniorHours : DEFAULT_SLA_THRESHOLDS.seniorHours;
  const senH = Math.min(rawSen, supH);
  const warnH = Math.max(warningHours > 0 ? warningHours : DEFAULT_SLA_THRESHOLDS.warningHours, supH * 2);

  if (hoursRemaining <= 0) return SLA_TIERS.ADMIN_ESCALATED;
  if (hoursRemaining <= senH) return SLA_TIERS.ADMIN_ESCALATED;
  if (hoursRemaining <= supH) return SLA_TIERS.SUPERVISOR_ESCALATED;
  if (hoursRemaining <= warnH || String(severity || '').toUpperCase() === 'CRITICAL') {
    return SLA_TIERS.OFFICER_WARNING;
  }
  return SLA_TIERS.ON_TRACK;
}

export function getSlaTierMeta(tier, hoursRemaining) {
  switch (tier) {
    case SLA_TIERS.COMPLETED:
      return {
        label: 'Completed',
        badge: '',
        className: 'sla-ok',
        ariaLabel: 'SLA completed',
      };
    case SLA_TIERS.ADMIN_ESCALATED: {
      const breached = typeof hoursRemaining === 'number' && hoursRemaining <= 0;
      const text = breached
        ? `Breached (${Math.abs(hoursRemaining)}h ago)`
        : `${hoursRemaining}h left`;
      return {
        label: text,
        badge: 'L3 Admin',
        className: 'sla-breach',
        ariaLabel: breached
          ? `SLA breached by ${Math.abs(hoursRemaining)} hours, escalated to Admin`
          : `SLA critical: ${hoursRemaining} hours left, escalated to Admin`,
      };
    }
    case SLA_TIERS.SUPERVISOR_ESCALATED:
      return {
        label: `${hoursRemaining}h left`,
        badge: 'L2 Sup',
        className: 'sla-warning',
        ariaLabel: `SLA warning: ${hoursRemaining} hours left, escalated to Supervisor`,
      };
    case SLA_TIERS.OFFICER_WARNING:
      return {
        label: `${hoursRemaining}h left`,
        badge: 'L1 Warn',
        className: 'sla-warning',
        ariaLabel: `SLA approaching: ${hoursRemaining} hours left, Officer warning`,
      };
    default:
      return {
        label: typeof hoursRemaining === 'number' ? `${hoursRemaining}h left` : 'On track',
        badge: '',
        className: 'sla-ok',
        ariaLabel: typeof hoursRemaining === 'number' ? `${hoursRemaining} hours remaining` : 'SLA on track',
      };
  }
}

export function buildEscalationQueryParams({ tier = '', departmentCode = '' } = {}) {
  const params = new URLSearchParams();
  if (tier && tier !== 'ALL' && tier !== 'All') {
    params.set('tier', String(tier).trim());
  }
  if (departmentCode && departmentCode !== 'ALL' && departmentCode !== 'All') {
    params.set('departmentCode', String(departmentCode).trim());
  }
  return params;
}

export const SLA_LIFECYCLE_LABELS = {
  NOT_STARTED: 'Not Started',
  ACTIVE: 'Active',
  APPROACHING_DEADLINE: 'Approaching Deadline',
  OVERDUE: 'Overdue',
  ESCALATED: 'Escalated',
  REOPENED: 'Reopened (Dispute)',
  RESOLVED: 'Resolved',
};

export const MANUAL_ESCALATION_TARGETS = [
  { value: 'OFFICER_WARNING', label: 'L1 Officer Warning' },
  { value: 'SUPERVISOR_ESCALATED', label: 'L2 Department Supervisor' },
  { value: 'ADMIN_ESCALATED', label: 'L3 Admin / Collector Oversight' },
];

export function formatSlaLifecycleLabel(state) {
  return SLA_LIFECYCLE_LABELS[String(state || '').toUpperCase()] || 'Active';
}

export function normalizeSlaAnalytics(data) {
  if (!data || typeof data !== 'object') {
    return {
      source: 'LIVE_INDEXED_QUERY',
      autoEscalationSchedulerEnabledDefault: false,
      holidayCalendarApplied: false,
      silenceCountsAsSatisfied: false,
      summary: {
        activeTotal: 0,
        onTrack: 0,
        approachingDeadline: 0,
        overdue: 0,
        supervisorEscalated: 0,
        adminEscalated: 0,
        reopenedActive: 0,
        compliancePct: 100,
      },
      byDepartment: [],
    };
  }
  return {
    source: data.source || 'LIVE_INDEXED_QUERY',
    autoEscalationSchedulerEnabledDefault: Boolean(data.autoEscalationSchedulerEnabledDefault),
    holidayCalendarApplied: Boolean(data.holidayCalendarApplied),
    silenceCountsAsSatisfied: Boolean(data.silenceCountsAsSatisfied),
    summary: {
      activeTotal: Number(data.summary?.activeTotal ?? 0),
      onTrack: Number(data.summary?.onTrack ?? 0),
      approachingDeadline: Number(data.summary?.approachingDeadline ?? 0),
      overdue: Number(data.summary?.overdue ?? 0),
      supervisorEscalated: Number(data.summary?.supervisorEscalated ?? 0),
      adminEscalated: Number(data.summary?.adminEscalated ?? 0),
      reopenedActive: Number(data.summary?.reopenedActive ?? 0),
      compliancePct: Number(data.summary?.compliancePct ?? 100),
    },
    byDepartment: Array.isArray(data.byDepartment) ? data.byDepartment : [],
  };
}
