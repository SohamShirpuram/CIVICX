import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildHotspotQueryParams,
  buildQueueDrillDownTarget,
  buildRecurrenceQueryParams,
  computeWindowDates,
  formatClassificationLabel,
  formatHotspotRiskLabel,
  formatLifecycleLabel,
  formatReviewStatusLabel,
  formatTrendLabel,
  hasVerifiedCoordinates,
  normalizeHotspotsResponse,
  normalizeRecurrenceResponse,
} from './hotspotHelpers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAP_PAGE_PATH = path.resolve(__dirname, '../pages/MapPage.jsx');
const ADMIN_PAGE_PATH = path.resolve(__dirname, '../pages/AdminConsolePage.jsx');
const RECURRENCE_PANEL_PATH = path.resolve(__dirname, '../components/RecurrenceInsightsPanel.jsx');

test('buildHotspotQueryParams builds bounded query params and omits All/blank values', () => {
  const fixedNow = new Date('2026-12-30T12:00:00Z');
  const win = computeWindowDates(30, fixedNow);
  assert.deepEqual(win, { from: '2026-12-01', to: '2026-12-30' });

  const params = buildHotspotQueryParams(
    {
      windowDays: '30',
      departmentCode: 'All',
      categoryCode: 'C018',
      status: 'SUBMITTED',
      severity: 'ALL',
      wardNumber: '5',
      taluka: ' Nanded ',
    },
    fixedNow
  );
  assert.equal(params.get('from'), '2026-12-01');
  assert.equal(params.get('to'), '2026-12-30');
  assert.equal(params.get('departmentCode'), null);
  assert.equal(params.get('categoryCode'), 'C018');
  assert.equal(params.get('status'), 'SUBMITTED');
  assert.equal(params.get('severity'), null);
  assert.equal(params.get('wardNumber'), '5');
  assert.equal(params.get('taluka'), 'Nanded');
});

test('normalizeHotspotsResponse safely defaults empty payloads and never fabricates coordinates', () => {
  const empty = normalizeHotspotsResponse(null);
  assert.equal(empty.privacy.kThreshold, 3);
  assert.equal(empty.privacy.coordinatesAvailable, false);
  assert.equal(empty.privacy.geoJsonAvailable, false);
  assert.equal(empty.totals.publishedComplaints, 0);
  assert.deepEqual(empty.wardTalukaMatrix, []);
  assert.deepEqual(empty.rankedHotspots, []);

  assert.equal(hasVerifiedCoordinates({ coordinates: null }), false);
  assert.equal(hasVerifiedCoordinates({ coordinates: { lat: NaN, lng: 77.32 } }), false);
  assert.equal(hasVerifiedCoordinates({ coordinates: { lat: 19.16, lng: 77.32 } }), true);
});

test('formatHotspotRiskLabel and buildQueueDrillDownTarget return safe labels and drill-down filters', () => {
  assert.equal(formatHotspotRiskLabel('critical'), 'Critical Hotspot');
  assert.equal(formatHotspotRiskLabel('high'), 'High Activity');
  assert.equal(formatHotspotRiskLabel('medium'), 'Moderate');
  assert.equal(formatHotspotRiskLabel('low'), 'Low');
  assert.deepEqual(buildQueueDrillDownTarget({ wardNumber: 7, slaAtRisk: 1 }), {
    statusFilter: 'All',
    search: 'Ward 7',
  });
});

test('MapPage preserves safe DOM popups (no setHTML), privacy notice, retry state, and zero fake polygons', () => {
  const src = fs.readFileSync(MAP_PAGE_PATH, 'utf8');
  assert.equal(src.includes('.setHTML('), false);
  assert.equal(src.includes('.setDOMContent('), true);
  assert.equal(src.includes('no fabricated pins or polygons'), true);
  assert.equal(src.includes('Retry'), true);
  assert.equal(src.includes('View in Queue'), true);
  assert.equal(src.includes('hasVerifiedCoordinates'), true);
  assert.equal(src.includes('RecurrenceInsightsPanel'), true);
});

test('buildRecurrenceQueryParams and normalizeRecurrenceResponse handle filters and safe defaults', () => {
  const fixedNow = new Date('2026-12-30T12:00:00Z');
  const params = buildRecurrenceQueryParams(
    {
      windowDays: '90',
      departmentCode: 'WATER_SUPPLY',
      categoryCode: 'C018',
      wardNumber: '5',
      classification: 'RECURRING_INCIDENT_PATTERN',
      lifecycle: 'EMERGING',
    },
    fixedNow
  );
  assert.equal(params.get('departmentCode'), 'WATER_SUPPLY');
  assert.equal(params.get('classification'), 'RECURRING_INCIDENT_PATTERN');
  assert.equal(params.get('lifecycle'), 'EMERGING');

  const empty = normalizeRecurrenceResponse(null);
  assert.equal(empty.source, 'LIVE_POSTGRESQL_COMPUTED');
  assert.equal(empty.reviewPersistenceMode, 'POSTGRESQL_AI_AUDIT_LOG');
  assert.equal(empty.overview.totalHotspots, 0);
  assert.equal(empty.overview.recurringPatterns, 0);
  assert.equal(empty.dataQuality.coordinatesAvailable, false);
  assert.deepEqual(empty.patterns, []);
  assert.deepEqual(empty.trends.weekly, []);

  assert.equal(formatClassificationLabel('SAME_INCIDENT_CANDIDATE'), 'Same Incident Candidate');
  assert.equal(formatClassificationLabel('RECURRING_INCIDENT_PATTERN'), 'Recurring Incident Pattern');
  assert.equal(formatLifecycleLabel('EMERGING'), 'Emerging Hotspot');
  assert.equal(formatLifecycleLabel('PERSISTENT'), 'Persistent Hotspot');
  assert.equal(formatReviewStatusLabel('VERIFIED_BY_OFFICIAL'), 'Verified Finding');
  assert.equal(formatReviewStatusLabel('AWAITING_HUMAN_REVIEW'), 'Awaiting Human Review');
  assert.equal(formatTrendLabel('INCREASING', 50), 'Increasing (+50%)');
  assert.equal(formatTrendLabel('NEW', null), 'New in window');
});

test('AdminConsolePage and RecurrenceInsightsPanel expose honest advisory hypotheses, pagination, and review UI', () => {
  const adminSrc = fs.readFileSync(ADMIN_PAGE_PATH, 'utf8');
  assert.equal(adminSrc.includes("id: 'hotspots'"), true);
  assert.equal(adminSrc.includes('RecurrenceInsightsPanel'), true);
  assert.equal(adminSrc.includes('fetchAdminRecurrence'), true);
  assert.equal(adminSrc.includes('reviewAdminRecurrenceHypothesis'), true);

  const panelSrc = fs.readFileSync(RECURRENCE_PANEL_PATH, 'utf8');
  assert.equal(panelSrc.includes('Observed Facts'), true);
  assert.equal(panelSrc.includes('Unconfirmed / Advisory Only'), true);
  assert.equal(panelSrc.includes('Save Official Review'), true);
  assert.equal(panelSrc.includes('Supporting Complaints'), true);
  assert.equal(panelSrc.includes('Previous'), true);
  assert.equal(panelSrc.includes('Next'), true);
  assert.equal(panelSrc.includes('Retry'), true);
  assert.equal(panelSrc.includes('.setHTML('), false);
});
