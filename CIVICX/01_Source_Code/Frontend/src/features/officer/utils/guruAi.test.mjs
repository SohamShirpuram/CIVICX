import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..', '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('staffApi and officerApi expose GURU AI advisory, override, and admin summary helpers', () => {
  const staffApi = read('src/api/staffApi.js');
  const officerApi = read('src/features/officer/services/officerApi.js');
  assert.match(staffApi, /\/api\/v1\/ai\/classify/);
  assert.match(staffApi, /export async function recordOfficerGuruAiOverride/);
  assert.match(staffApi, /\/api\/v1\/admin\/ai\/observability\/status/);
  assert.match(officerApi, /fetchGuruAiAdvisory/);
  assert.match(officerApi, /recordGuruAiOverride/);
  assert.match(officerApi, /fetchGuruAiSummary/);
});

test('GuruAiAdvisoryCard never invents confidence and supports human override', () => {
  const card = read('src/features/officer/components/GuruAiAdvisoryCard.jsx');
  assert.match(card, /Not provided by \/predict/);
  assert.match(card, /Record Human Override/);
  assert.doesNotMatch(card, /\blocalStorage\.(?:setItem|getItem|removeItem)\b/);
  assert.doesNotMatch(card, /HF_TOKEN/);
});

test('RegisterPage shows trilingual advisory-only GURU AI status when returned', () => {
  const reg = read('src/components/RegisterPage.jsx');
  assert.match(reg, /submissionResult\.guruAiAdvisory/);
  assert.match(reg, /GURU AI सल्लागार वर्गीकरण/);
  assert.match(reg, /GURU AI सलाहकार वर्गीकरण/);
  assert.match(reg, /GURU AI Advisory Classification/);
});

test('AdminConsolePage renders real PostgreSQL GURU AI summary KPIs', () => {
  const admin = read('src/features/officer/pages/AdminConsolePage.jsx');
  assert.match(admin, /GURU AI Engine Monitoring \(PostgreSQL Audit Summary\)/);
  assert.match(admin, /fetchGuruAiSummary/);
  assert.doesNotMatch(admin, /HF_TOKEN/);
});
