import React, { useState } from 'react';
import { submitDocumentCorrections, verifyCitizenDocument } from '../api/citizenApi.js';

const COPY = {
  en: {
    heading: 'Supporting Document Check (Optional, AI-Assisted)',
    disclaimer:
      'OCR output via GURU OCR V4 is advisory only and must be manually verified. It never proves government document authenticity or automatically approves/rejects an application.',
    consent:
      'I consent to sending this document image to the external GURU OCR V4 service for text extraction.',
    docType: 'Document Type',
    mode: 'OCR Mode',
    language: 'Document Language',
    uploadLabel: 'Select Document Image (JPEG, PNG, or WEBP, max 5 MB)',
    verifyBtn: 'Extract & Check Document',
    verifying: 'Checking Document…',
    correctionsBtn: 'Submit Field Corrections',
    correctionsSaved: 'Corrections submitted for manual review.',
    consentError: 'Please check the consent box before running external OCR.',
    fileError: 'Please select a valid JPEG, PNG, or WEBP image under 5 MB.',
  },
  hi: {
    heading: 'सहायक दस्तावेज़ जांच (वैकल्पिक, AI-सहायता प्राप्त)',
    disclaimer:
      'GURU OCR V4 द्वारा निकाला गया पाठ केवल सलाह के लिए है और इसकी मैन्युअल पुष्टि आवश्यक है। यह अकेले दस्तावेज़ की प्रामाणिकता सिद्ध नहीं करता।',
    consent:
      'मैं टेक्स्ट निकालने के लिए इस दस्तावेज़ छवि को बाहरी GURU OCR V4 सेवा में भेजने की सहमति देता/देती हूँ।',
    docType: 'दस्तावेज़ प्रकार',
    mode: 'OCR मोड',
    language: 'दस्तावेज़ भाषा',
    uploadLabel: 'दस्तावेज़ छवि चुनें (JPEG, PNG या WEBP, अधिकतम 5 MB)',
    verifyBtn: 'दस्तावेज़ जांचें',
    verifying: 'जांच हो रही है…',
    correctionsBtn: 'सुधार जमा करें',
    correctionsSaved: 'सुधार मैन्युअल समीक्षा के लिए सहेजे गए।',
    consentError: 'कृपया बाहरी OCR से पहले सहमति बॉक्स चुनें।',
    fileError: 'कृपया 5 MB से छोटी मान्य JPEG, PNG या WEBP छवि चुनें।',
  },
  mr: {
    heading: 'साहाय्यक दस्तऐवज तपासणी (ऐच्छिक, AI-साहाय्यित)',
    disclaimer:
      'GURU OCR V4 द्वारे काढलेला मजकूर केवळ सल्ल्यासाठी आहे आणि त्याची मॅन्युअल पडताळणी आवश्यक आहे. तो एकट्याने सरकारी दस्तऐवजाची अस्सलता सिद्ध करत नाही.',
    consent:
      'मजकूर काढण्यासाठी ही दस्तऐवज प्रतिमा बाह्य GURU OCR V4 सेवेकडे पाठवण्यास माझी संमती आहे.',
    docType: 'दस्तऐवज प्रकार',
    mode: 'OCR मोड',
    language: 'दस्तऐवज भाषा',
    uploadLabel: 'दस्तऐवज प्रतिमा निवडा (JPEG, PNG किंवा WEBP, कमाल 5 MB)',
    verifyBtn: 'दस्तऐवज तपासा',
    verifying: 'तपासणी सुरू आहे…',
    correctionsBtn: 'दुरुस्ती सबमिट करा',
    correctionsSaved: 'दुरुस्त्या मॅन्युअल पुनरावलोकनासाठी जतन झाल्या.',
    consentError: 'कृपया बाह्य OCR सुरू करण्यापूर्वी संमती निवडा.',
    fileError: 'कृपया 5 MB पेक्षा लहान वैध JPEG, PNG किंवा WEBP प्रतिमा निवडा.',
  },
};

export default function DocumentVerificationSection({
  language = 'English',
  applicantName = '',
  location = '',
}) {
  const langKey = language === 'Hindi' ? 'hi' : language === 'Marathi' ? 'mr' : 'en';
  const copy = COPY[langKey];

  const [documentType, setDocumentType] = useState('BIRTH_CERTIFICATE');
  const [mode, setMode] = useState('Full document page');
  const [ocrLanguage, setOcrLanguage] = useState('Auto / Multilingual');
  const [consent, setConsent] = useState(false);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [edits, setEdits] = useState({});
  const [corrMsg, setCorrMsg] = useState('');

  const handleFileChange = (e) => {
    const picked = e.target.files?.[0] || null;
    setError('');
    setCorrMsg('');
    if (!picked) {
      setFile(null);
      return;
    }
    const okType = ['image/jpeg', 'image/png', 'image/webp'].includes((picked.type || '').toLowerCase());
    if (!okType || picked.size > 5 * 1024 * 1024) {
      setFile(null);
      setError(copy.fileError);
      return;
    }
    setFile(picked);
  };

  const handleVerify = async () => {
    setError('');
    setCorrMsg('');
    if (!consent) {
      setError(copy.consentError);
      return;
    }
    if (!file) {
      setError(copy.fileError);
      return;
    }
    setBusy(true);
    try {
      const res = await verifyCitizenDocument({
        file,
        documentType,
        mode,
        language: ocrLanguage,
        consentExternalOcr: true,
        applicationFields: {
          ...(applicantName ? { applicantName } : {}),
          ...(location ? { address: location } : {}),
        },
      });
      setResult(res);
      const initialEdits = {};
      (res?.extractedFields || []).forEach((f) => {
        initialEdits[f.fieldName] = f.value || '';
      });
      setEdits(initialEdits);
    } catch (err) {
      setError(err?.message || 'Document verification request failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCorrections = async () => {
    if (!result?.verificationId) return;
    setError('');
    setCorrMsg('');
    setBusy(true);
    try {
      const updated = await submitDocumentCorrections(result.verificationId, {
        correctedFields: edits,
        comment: 'Citizen verified/corrected extracted fields.',
      });
      setResult(updated);
      setCorrMsg(copy.correctionsSaved);
    } catch (err) {
      setError(err?.message || 'Could not submit corrections.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="policy-dynamic-section" aria-label={copy.heading}>
      <div className="policy-dynamic-header">
        <div>
          <h3>{copy.heading}</h3>
          <p className="field-hint">{copy.disclaimer}</p>
        </div>
      </div>

      <div className="form-grid">
        <div className="form-group">
          <label htmlFor="docVerifyType">{copy.docType}</label>
          <select id="docVerifyType" value={documentType} onChange={(e) => setDocumentType(e.target.value)}>
            <option value="BIRTH_CERTIFICATE">Birth Certificate</option>
            <option value="PERSONAL_LICENCE">Personal Licence</option>
            <option value="BUSINESS_LICENCE">Business Licence</option>
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="docVerifyMode">{copy.mode}</label>
          <select id="docVerifyMode" value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="Full document page">Full document page</option>
            <option value="Cropped text line">Cropped text line</option>
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="docVerifyLang">{copy.language}</label>
          <select id="docVerifyLang" value={ocrLanguage} onChange={(e) => setOcrLanguage(e.target.value)}>
            <option value="Auto / Multilingual">Auto / Multilingual</option>
            <option value="English">English</option>
            <option value="Hindi">Hindi</option>
            <option value="Marathi">Marathi</option>
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="docVerifyFile">{copy.uploadLabel}</label>
          <input id="docVerifyFile" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={handleFileChange} />
        </div>
      </div>

      <label className="duplicate-ack-label" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13 }}>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ marginTop: 3 }} />
        <span>{copy.consent}</span>
      </label>

      {error && <p className="form-error-banner" role="alert">{error}</p>}
      {corrMsg && <p role="status" style={{ color: '#166534', fontWeight: 600 }}>{corrMsg}</p>}

      <div>
        <button type="button" className="secondary-btn" onClick={handleVerify} disabled={busy}>
          {busy ? copy.verifying : copy.verifyBtn}
        </button>
      </div>

      {result && (
        <div className="review-details" style={{ marginTop: 12 }}>
          <p>
            <strong>Status:</strong> {result.overallStatus} ·{' '}
            <strong>OCR:</strong> {result.ocrStatus}
            {result.ocrConfidenceLabel ? ` (${result.ocrConfidenceLabel})` : ''} ·{' '}
            <strong>Authenticity:</strong> {result.authenticityStatus}
          </p>
          {result.ocrProcessingDetails && (
            <p className="field-hint"><strong>Processing:</strong> {result.ocrProcessingDetails}</p>
          )}
          <div className="form-grid" style={{ marginTop: 10 }}>
            {(result.extractedFields || []).map((f) => (
              <div className="form-group" key={f.fieldName}>
                <label htmlFor={`docfield-${f.fieldName}`}>
                  {f.label} ({f.validationStatus})
                </label>
                <input
                  id={`docfield-${f.fieldName}`}
                  type="text"
                  value={edits[f.fieldName] ?? ''}
                  onChange={(e) => setEdits((p) => ({ ...p, [f.fieldName]: e.target.value }))}
                  placeholder="Missing / enter manually"
                />
              </div>
            ))}
          </div>
          <div style={{ marginTop: 10 }}>
            <button type="button" className="secondary-btn" onClick={handleSaveCorrections} disabled={busy}>
              {copy.correctionsBtn}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
