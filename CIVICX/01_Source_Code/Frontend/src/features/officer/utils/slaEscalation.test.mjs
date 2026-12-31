import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildEscalationQueryParams,
  classifySlaTier,
  DEFAULT_SLA_THRESHOLDS,
  formatSlaLifecycleLabel,
  getSlaTierMeta,
  MANUAL_ESCALATION_TARGETS,
  normalizeSlaAnalytics,
  SLA_TIERS,
} from './slaHelpers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('classifySlaTier aligns exactly with backend SlaEscalationService thresholds', () => {
  assert.deepEqual(DEFAULT_SLA_THRESHOLDS, { warningHours: 72, supervisorHours: 24, seniorHours: 12 });
  assert.equal(classifySlaTier({ hoursRemaining: -3, status: 'IN_PROGRESS' }), SLA_TIERS.ADMIN_ESCALATED);
  assert.equal(classifySlaTier({ hoursRemaining: 10, status: 'ASSIGNED' }), SLA_TIERS.ADMIN_ESCALATED);
  assert.equal(classifySlaTier({ hoursRemaining: 20, status: 'ASSIGNED' }), SLA_TIERS.SUPERVISOR_ESCALATED);
  assert.equal(classifySlaTier({ hoursRemaining: 60, status: 'SUBMITTED' }), SLA_TIERS.OFFICER_WARNING);
  assert.equal(classifySlaTier({ hoursRemaining: 120, status: 'SUBMITTED' }), SLA_TIERS.ON_TRACK);
  assert.equal(classifySlaTier({ hoursRemaining: 120, status: 'SUBMITTED', severity: 'CRITICAL' }), SLA_TIERS.OFFICER_WARNING);
  assert.equal(classifySlaTier({ hoursRemaining: -5, status: 'Resolved' }), SLA_TIERS.COMPLETED);
  // Inverted senior > supervisor clamped safely
  assert.equal(classifySlaTier({ hoursRemaining: 22, status: 'ASSIGNED', supervisorHours: 18, seniorHours: 30 }), SLA_TIERS.OFFICER_WARNING);
});

test('getSlaTierMeta produces accessible labels and escalation badges', () => {
  const breached = getSlaTierMeta(SLA_TIERS.ADMIN_ESCALATED, -4);
  assert.equal(breached.badge, 'L3 Admin');
  assert.match(breached.label, /Breached \(4h ago\)/);
  assert.match(breached.ariaLabel, /Admin/);

  const sup = getSlaTierMeta(SLA_TIERS.SUPERVISOR_ESCALATED, 18);
  assert.equal(sup.badge, 'L2 Sup');
  assert.equal(sup.label, '18h left');

  const warn = getSlaTierMeta(SLA_TIERS.OFFICER_WARNING, 50);
  assert.equal(warn.badge, 'L1 Warn');

  const done = getSlaTierMeta(SLA_TIERS.COMPLETED, 0);
  assert.equal(done.label, 'Completed');
  assert.equal(done.badge, '');
});

test('buildEscalationQueryParams omits All/blank values and SLATimer uses unified helpers', () => {
  const params = buildEscalationQueryParams({ tier: 'ADMIN_ESCALATED', departmentCode: 'All' });
  assert.equal(params.get('tier'), 'ADMIN_ESCALATED');
  assert.equal(params.get('departmentCode'), null);

  const timerSrc = fs.readFileSync(path.resolve(__dirname, '../components/SLATimer.jsx'), 'utf8');
  assert.equal(timerSrc.includes('classifySlaTier'), true);
  assert.equal(timerSrc.includes('getSlaTierMeta'), true);
  assert.equal(timerSrc.includes('hoursRemaining <= 8'), false);
});

test('formatSlaLifecycleLabel, normalizeSlaAnalytics, ComplaintSlaCard, and AdminConsolePage SLA integration', () => {
  assert.equal(formatSlaLifecycleLabel('ACTIVE'), 'Active');
  assert.equal(formatSlaLifecycleLabel('APPROACHING_DEADLINE'), 'Approaching Deadline');
  assert.equal(formatSlaLifecycleLabel('OVERDUE'), 'Overdue');
  assert.equal(formatSlaLifecycleLabel('ESCALATED'), 'Escalated');
  assert.equal(formatSlaLifecycleLabel('REOPENED'), 'Reopened (Dispute)');
  assert.equal(formatSlaLifecycleLabel('RESOLVED'), 'Resolved');
  assert.equal(MANUAL_ESCALATION_TARGETS.length, 3);

  const empty = normalizeSlaAnalytics(null);
  assert.equal(empty.summary.compliancePct, 100);
  assert.equal(empty.autoEscalationSchedulerEnabledDefault, false);
  assert.equal(empty.silenceCountsAsSatisfied, false);
  assert.deepEqual(empty.byDepartment, []);

  const cardSrc = fs.readFileSync(path.resolve(__dirname, '../components/ComplaintSlaCard.jsx'), 'utf8');
  assert.equal(cardSrc.includes('Original SLA Due'), true);
  assert.equal(cardSrc.includes('Citizen Dispute Reopen SLA'), true);
  assert.equal(cardSrc.includes('Authorized Manual Escalation'), true);
  assert.equal(cardSrc.includes('Recorded Escalation Events'), true);

  const detailSrc = fs.readFileSync(path.resolve(__dirname, '../components/ComplaintDetail.jsx'), 'utf8');
  assert.equal(detailSrc.includes('ComplaintSlaCard'), true);

  const adminSrc = fs.readFileSync(path.resolve(__dirname, '../pages/AdminConsolePage.jsx'), 'utf8');
  assert.equal(adminSrc.includes('Department-Wise SLA Compliance & Overdue Breakdown'), true);
  assert.equal(adminSrc.includes('Reopened Complaints (Citizen Disputes)'), true);
  assert.equal(adminSrc.includes('Recorded Escalation Audit History'), true);
  assert.equal(adminSrc.includes('fetchAdminSlaAnalytics'), true);
});
