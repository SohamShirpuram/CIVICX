import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SECTION_PATH = path.resolve(__dirname, 'DocumentVerificationSection.jsx');
const ADMIN_PATH = path.resolve(__dirname, '../features/officer/pages/AdminConsolePage.jsx');
const CITIZEN_API_PATH = path.resolve(__dirname, '../api/citizenApi.js');
const STAFF_API_PATH = path.resolve(__dirname, '../api/staffApi.js');

test('DocumentVerificationSection enforces explicit consent, disclaimer, trilingual copy, and safe rendering', () => {
  const src = fs.readFileSync(SECTION_PATH, 'utf8');
  assert.equal(src.includes('consentExternalOcr: true'), true);
  assert.equal(src.includes('dangerouslySetInnerHTML'), false);
  assert.equal(src.includes('Full document page'), true);
  assert.equal(src.includes('Cropped text line'), true);
  assert.equal(src.includes('Auto / Multilingual'), true);
  assert.equal(src.includes('Marathi'), true);
  assert.equal(src.includes('Hindi'), true);
  assert.equal(src.includes('English'), true);
  assert.equal(src.includes('BIRTH_CERTIFICATE'), true);
  assert.equal(src.includes('PERSONAL_LICENCE'), true);
  assert.equal(src.includes('BUSINESS_LICENCE'), true);
  assert.equal(src.includes('manually verified'), true);
  assert.equal(src.includes('submitDocumentCorrections'), true);
});

test('AdminConsolePage integrates Document Verification tab with storage-mode honesty and override reason', () => {
  const src = fs.readFileSync(ADMIN_PATH, 'utf8');
  assert.equal(src.includes("id: 'documents'"), true);
  assert.equal(src.includes('Document Verification'), true);
  assert.equal(src.includes('TEMPORARY_IN_MEMORY_UNTIL_V8'), true);
  assert.equal(src.includes('OVERRIDE_ASSESSMENT'), true);
  assert.equal(src.includes('fetchDocumentVerificationSummary'), true);
  assert.equal(src.includes('reviewStaffDocumentVerification'), true);
});

test('API helpers keep citizen and officer document uploads disabled until ClamAV scanning is enabled', () => {
  const citizenSrc = fs.readFileSync(CITIZEN_API_PATH, 'utf8');
  const staffSrc = fs.readFileSync(STAFF_API_PATH, 'utf8');
  assert.equal(citizenSrc.includes('DOCUMENT_UPLOAD_DISABLED'), true);
  assert.equal(citizenSrc.includes('export async function submitDocumentCorrections'), true);
  assert.equal(staffSrc.includes('export async function fetchDocumentVerificationSummary'), true);
  assert.equal(staffSrc.includes('DOCUMENT_UPLOAD_DISABLED'), true);
});
