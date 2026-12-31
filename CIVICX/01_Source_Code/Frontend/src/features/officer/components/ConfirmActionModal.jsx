import React, { useEffect, useState } from 'react';
import { Button, Dialog, Select, Textarea } from '../../../components/ui/index.js';
import { ALLOWED_EVIDENCE_TYPES, MAX_EVIDENCE_BYTES } from '../services/officerApi.js';
import { filterEligibleAssignees, filterForwardDepartments } from '../utils/workflowHelpers.js';
import LiveEvidenceRecorder from './LiveEvidenceRecorder.jsx';

export default function ConfirmActionModal({
  isOpen,
  actionLabel,
  complaintId,
  complaint = null,
  currentOfficer = null,
  requiresAssignee = false,
  requiresDepartment = false,
  requiresEvidence = false,
  remarksRequired = false,
  freshEvidenceHint = false,
  assignableOfficers = [],
  departments = [],
  actionError = '',
  submitting = false,
  onConfirm,
  onCancel,
}) {
  const [remarks, setRemarks] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [targetDepartment, setTargetDepartment] = useState('');
  const [evidenceFile, setEvidenceFile] = useState(null);
  const [beforeEvidenceFile, setBeforeEvidenceFile] = useState(null);
  const [capturedAt, setCapturedAt] = useState('');
  const [gpsMeta, setGpsMeta] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('');
  const [validationError, setValidationError] = useState('');

  const eligibleOfficers = filterEligibleAssignees(assignableOfficers, complaint, currentOfficer);
  const forwardDepartments = filterForwardDepartments(departments, complaint?.departmentCode);
  const isBeforeAfterMode = complaint?.policyDecision?.evidenceMode === 'before_after';
  const hasExistingBefore = Array.isArray(complaint?.resolutionEvidence)
    && complaint.resolutionEvidence.some((ev) => ev.evidenceStage === 'BEFORE');

  useEffect(() => {
    if (isOpen) {
      setRemarks('');
      setEvidenceFile(null);
      setBeforeEvidenceFile(null);
      setCapturedAt('');
      setGpsMeta(null);
      setGpsStatus('');
      setValidationError('');
      setAssigneeId(eligibleOfficers[0]?.staffId || '');
      const firstDept = forwardDepartments[0];
      setTargetDepartment(typeof firstDept === 'string' ? firstDept : (firstDept?.code || ''));
    }
  }, [isOpen, complaint?.referenceId, complaint?.departmentCode, complaint?.wardNumber]);

  const validateSelectedImage = (file) => {
    if (!file) return null;
    if (!ALLOWED_EVIDENCE_TYPES.includes(file.type)) {
      return 'Only JPEG, PNG, and WEBP image files are accepted.';
    }
    if (file.size === 0 || file.size > MAX_EVIDENCE_BYTES) {
      return 'Resolution evidence image must be between 1 byte and 5 MB.';
    }
    return null;
  };

  const handleFileChange = (e) => {
    setValidationError('');
    const file = e.target.files?.[0] || null;
    const err = validateSelectedImage(file);
    if (err) {
      setEvidenceFile(null);
      e.target.value = '';
      setValidationError(err);
      return;
    }
    setEvidenceFile(file);
    if (file && !capturedAt) {
      setCapturedAt(new Date().toISOString());
    }
  };

  const handleBeforeFileChange = (e) => {
    setValidationError('');
    const file = e.target.files?.[0] || null;
    const err = validateSelectedImage(file);
    if (err) {
      setBeforeEvidenceFile(null);
      e.target.value = '';
      setValidationError(err);
      return;
    }
    setBeforeEvidenceFile(file);
  };

  const handleCaptureGps = () => {
    setGpsStatus('Capturing location…');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('Geolocation is unavailable in this browser. You may continue without GPS.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords || {};
        if (Number.isFinite(latitude) && Number.isFinite(longitude) && Number.isFinite(accuracy) && accuracy > 0 && accuracy <= 5000) {
          setGpsMeta({ latitude, longitude, accuracyMeters: accuracy });
          setGpsStatus(`Location captured (±${Math.round(accuracy)} m).`);
        } else {
          setGpsMeta(null);
          setGpsStatus('Location accuracy was outside allowed range (0–5000 m). Continuing without GPS.');
        }
      },
      () => {
        setGpsMeta(null);
        setGpsStatus('Location permission denied or unavailable. You may continue without GPS.');
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setValidationError('');
    if ((remarksRequired || requiresEvidence) && !remarks.trim()) {
      setValidationError('Official remarks / justification are mandatory for this action.');
      return;
    }
    if (requiresAssignee && !assigneeId) {
      setValidationError('Please select an authorized officer to assign this complaint.');
      return;
    }
    if (requiresDepartment && !targetDepartment) {
      setValidationError('Please select a target department.');
      return;
    }
    if (requiresEvidence && !evidenceFile) {
      setValidationError(
        freshEvidenceHint
          ? 'This complaint was reopened — please upload a fresh resolution evidence image (JPEG/PNG/WEBP, max 5 MB).'
          : 'Please upload a genuine resolution evidence image (JPEG/PNG/WEBP, max 5 MB).'
      );
      return;
    }
    if (requiresEvidence && isBeforeAfterMode && !hasExistingBefore && !beforeEvidenceFile) {
      setValidationError('This complaint requires BEFORE evidence as well as AFTER evidence (before_after policy mode).');
      return;
    }
    onConfirm({
      remarks: remarks.trim(),
      assignedOfficerId: requiresAssignee ? assigneeId : undefined,
      departmentCode: requiresDepartment ? targetDepartment : undefined,
      evidenceFile: requiresEvidence ? evidenceFile : undefined,
      beforeEvidenceFile: requiresEvidence && beforeEvidenceFile ? beforeEvidenceFile : undefined,
      capturedAt: requiresEvidence && capturedAt ? capturedAt : undefined,
      latitude: requiresEvidence && gpsMeta ? gpsMeta.latitude : undefined,
      longitude: requiresEvidence && gpsMeta ? gpsMeta.longitude : undefined,
      accuracyMeters: requiresEvidence && gpsMeta ? gpsMeta.accuracyMeters : undefined,
    });
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !submitting) onCancel();
      }}
      title={`Confirm: ${actionLabel}`}
      description={
        <>
          You are about to perform <strong>{actionLabel}</strong> on grievance{' '}
          <strong>{complaintId}</strong>. This action will be recorded in the official audit trail.
        </>
      }
    >
      <form onSubmit={handleSubmit}>
        {(validationError || actionError) && (
          <div
            role="alert"
            style={{
              padding: '8px 12px',
              marginBottom: 12,
              borderRadius: 6,
              background: 'var(--gov-red-soft)',
              color: 'var(--gov-red)',
              fontSize: '0.86rem',
              fontWeight: 600,
            }}
          >
            {validationError || actionError}
          </div>
        )}

        {requiresAssignee && (
          <div className="form-field">
            <label htmlFor="modal-assignee" className="form-label">
              Assign Authorized Officer
            </label>
            {eligibleOfficers.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                No eligible active officers found for this complaint&apos;s department and ward scope.
              </p>
            ) : (
              <Select
                id="modal-assignee"
                className="officer-select"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                disabled={submitting}
              >
                {eligibleOfficers.map((off) => (
                  <option key={off.staffId} value={off.staffId}>
                    {off.fullName} ({off.role.replace('ROLE_', '')}
                    {Array.isArray(off.wardScope) && off.wardScope.length > 0
                      ? ` · Wards ${off.wardScope.join(',')}`
                      : ''}
                    )
                  </option>
                ))}
              </Select>
            )}
          </div>
        )}

        {requiresDepartment && (
          <div className="form-field">
            <label htmlFor="modal-department" className="form-label">
              Forward to Department
            </label>
            {forwardDepartments.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                No alternate departments are available for forwarding.
              </p>
            ) : (
              <Select
                id="modal-department"
                className="officer-select"
                value={targetDepartment}
                onChange={(e) => setTargetDepartment(e.target.value)}
                disabled={submitting}
              >
                {forwardDepartments.map((dept) => {
                  const code = typeof dept === 'string' ? dept : dept.code;
                  const label = typeof dept === 'string' ? dept : dept.label;
                  return (
                    <option key={code} value={code}>
                      {label} ({code})
                    </option>
                  );
                })}
              </Select>
            )}
          </div>
        )}

        {requiresEvidence && (
          <>
            <div className="form-field">
              <label htmlFor="modal-before-evidence-file" className="form-label">
                {isBeforeAfterMode && !hasExistingBefore
                  ? 'BEFORE Work Evidence Image (required for before_after mode — JPEG/PNG/WEBP, max 5 MB)'
                  : 'BEFORE Work Evidence Image (optional — JPEG/PNG/WEBP, max 5 MB)'}
              </label>
              {hasExistingBefore && (
                <div style={{ marginBottom: 6, fontSize: '0.8rem', color: 'var(--gov-green, #15803d)', fontWeight: 600 }}>
                  A verified BEFORE evidence image is already stored for this complaint.
                </div>
              )}
              <input
                id="modal-before-evidence-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleBeforeFileChange}
                disabled={submitting}
                style={{ display: 'block', width: '100%' }}
              />
              {beforeEvidenceFile && (
                <div style={{ marginTop: 6, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Selected BEFORE: <strong>{beforeEvidenceFile.name}</strong> ({Math.round(beforeEvidenceFile.size / 1024)} KB)
                </div>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="modal-evidence-file" className="form-label">
                {freshEvidenceHint
                  ? 'Fresh AFTER Resolution Evidence Image (required after reopen — JPEG/PNG/WEBP, max 5 MB)'
                  : isBeforeAfterMode
                    ? 'AFTER Resolution Evidence Image (required — JPEG/PNG/WEBP, max 5 MB)'
                    : 'Resolution Evidence Image (required — JPEG/PNG/WEBP, max 5 MB)'}
              </label>
              <input
                id="modal-evidence-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                disabled={submitting}
                style={{ display: 'block', width: '100%' }}
              />
              {evidenceFile && (
                <div style={{ marginTop: 6, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Selected AFTER: <strong>{evidenceFile.name}</strong> ({Math.round(evidenceFile.size / 1024)} KB)
                </div>
              )}
            </div>

            <div className="form-field">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <Button type="button" variant="secondary" size="sm" onClick={handleCaptureGps} disabled={submitting}>
                  Capture Optional GPS
                </Button>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {gpsStatus || 'Optional — denied permission will not block resolution.'}
                </span>
              </div>
            </div>

            <LiveEvidenceRecorder complaint={complaint} />
          </>
        )}

        <div className="form-field">
          <label htmlFor="modal-remarks" className="form-label">
            Official Remarks / Justification {remarksRequired || requiresEvidence ? '(required)' : '(optional)'}
          </label>
          <Textarea
            id="modal-remarks"
            className="officer-textarea"
            placeholder={
              remarksRequired || requiresEvidence
                ? 'Enter mandatory audit reason / resolution summary...'
                : 'Enter official note for citizen & audit log (optional)...'
            }
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            disabled={submitting}
          />
        </div>

        <div className="ui-dialog-footer">
          <Button variant="secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={
              submitting
              || (requiresAssignee && eligibleOfficers.length === 0)
              || (requiresDepartment && forwardDepartments.length === 0)
            }
          >
            {submitting ? 'Submitting…' : `Confirm ${actionLabel}`}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
