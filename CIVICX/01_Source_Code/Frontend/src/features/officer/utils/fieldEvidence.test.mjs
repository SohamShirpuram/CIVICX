import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const officerDir = path.resolve(import.meta.dirname, '..');
const srcDir = path.resolve(officerDir, '..', '..');

test('staffApi sends field evidence metadata safely and keeps video clip uploads disabled', () => {
  const apiSrc = fs.readFileSync(path.join(srcDir, 'api', 'staffApi.js'), 'utf8');
  assert.match(apiSrc, /export async function uploadOfficerFieldEvidence/);
  assert.match(apiSrc, /\/api\/v1\/officer\/evidence\/metadata/);
  assert.match(apiSrc, /\/api\/v1\/officer\/evidence\/capture-session/);
  assert.match(apiSrc, /DOCUMENT_UPLOAD_DISABLED/);
});

test('ConfirmActionModal supports BEFORE/AFTER uploads and graceful optional GPS denial', () => {
  const modalSrc = fs.readFileSync(path.join(officerDir, 'components', 'ConfirmActionModal.jsx'), 'utf8');
  assert.match(modalSrc, /modal-before-evidence-file/);
  assert.match(modalSrc, /isBeforeAfterMode/);
  assert.match(modalSrc, /hasExistingBefore/);
  assert.match(modalSrc, /navigator\.geolocation/);
  assert.match(modalSrc, /permission denied or unavailable/i);
  assert.match(modalSrc, /beforeEvidenceFile:/);
  assert.doesNotMatch(modalSrc, /video\//i);
});

test('ComplaintDetail and TrackPage render evidence stage, receipt time, and shortened SHA-256 without staff/GPS leakage', () => {
  const detailSrc = fs.readFileSync(path.join(officerDir, 'components', 'ComplaintDetail.jsx'), 'utf8');
  assert.match(detailSrc, /ev\.evidenceStage/);
  assert.match(detailSrc, /ev\.contentSha256/);
  assert.match(detailSrc, /Received:/);

  const trackSrc = fs.readFileSync(path.join(srcDir, 'components', 'TrackPage.jsx'), 'utf8');
  assert.match(trackSrc, /ev\.evidenceStage/);
  assert.match(trackSrc, /ev\.contentSha256/);
  assert.match(trackSrc, /Received:/);
  assert.doesNotMatch(trackSrc, /ev\.uploadedByStaffId/);
  assert.doesNotMatch(trackSrc, /ev\.latitude/);
  assert.doesNotMatch(trackSrc, /ev\.longitude/);
});

test('ConfirmActionModal embeds LiveEvidenceRecorder with 10s start window, multi-clip, and scoped camera=(self)', () => {
  const modalSrc = fs.readFileSync(path.join(officerDir, 'components', 'ConfirmActionModal.jsx'), 'utf8');
  const recSrc = fs.readFileSync(path.join(officerDir, 'components', 'LiveEvidenceRecorder.jsx'), 'utf8');
  const netlifySrc = fs.readFileSync(path.resolve(srcDir, '..', 'netlify.toml'), 'utf8');
  assert.match(modalSrc, /<LiveEvidenceRecorder/);
  assert.match(recSrc, /START_WINDOW_SECONDS = 10/);
  assert.match(recSrc, /MAX_VIDEO_CLIPS = 5/);
  assert.match(recSrc, /Recording was not started within 10 seconds/);
  assert.match(recSrc, /Retry Capture/);
  assert.match(recSrc, /I confirm that these videos and location details/);
  assert.match(netlifySrc, /camera=\(self\)/);
});
