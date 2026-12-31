import React, { useEffect, useState } from 'react';
import { Button, Dialog, Select, Textarea } from '../../../components/ui/index.js';
import { ALLOWED_EVIDENCE_TYPES, MAX_EVIDENCE_BYTES } from '../services/officerApi.js';

export default function ConfirmActionModal({
  isOpen,
  actionLabel,
  complaintId,
  requiresAssignee = false,
  requiresDepartment = false,
  requiresEvidence = false,
  remarksRequired = false,
  freshEvidenceHint = false,
  assignableOfficers = [],
  departments = [],
  submitting = false,
  onConfirm,
  onCancel,
}) {
  const [remarks, setRemarks] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [targetDepartment, setTargetDepartment] = useState('');
  const [evidenceFile, setEvidenceFile] = useState(null);
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setRemarks('');
      setEvidenceFile(null);
      setValidationError('');
      setAssigneeId(assignableOfficers[0]?.staffId || '');
      const firstDept = departments[0];
      setTargetDepartment(typeof firstDept === 'string' ? firstDept : (firstDept?.code || ''));
    }
  }, [isOpen, assignableOfficers, departments]);

  const handleFileChange = (e) => {
    setValidationError('');
    const file = e.target.files?.[0] || null;
    if (!file) {
      setEvidenceFile(null);
      return;
    }
    if (!ALLOWED_EVIDENCE_TYPES.includes(file.type)) {
      setEvidenceFile(null);
      e.target.value = '';
      setValidationError('Only JPEG, PNG, and WEBP image files are accepted.');
      return;
    }
    if (file.size === 0 || file.size > MAX_EVIDENCE_BYTES) {
      setEvidenceFile(null);
      e.target.value = '';
      setValidationError('Resolution evidence image must be between 1 byte and 5 MB.');
      return;
    }
    setEvidenceFile(file);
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
    onConfirm({
      remarks: remarks.trim(),
      assignedOfficerId: requiresAssignee ? assigneeId : undefined,
      departmentCode: requiresDepartment ? targetDepartment : undefined,
      evidenceFile: requiresEvidence ? evidenceFile : undefined,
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
        {validationError && (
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
            {validationError}
          </div>
        )}

        {requiresAssignee && (
          <div className="form-field">
            <label htmlFor="modal-assignee" className="form-label">
              Assign Authorized Officer
            </label>
            {assignableOfficers.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                No active officers found in your department scope.
              </p>
            ) : (
              <Select
                id="modal-assignee"
                className="officer-select"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                disabled={submitting}
              >
                {assignableOfficers.map((off) => (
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
            <Select
              id="modal-department"
              className="officer-select"
              value={targetDepartment}
              onChange={(e) => setTargetDepartment(e.target.value)}
              disabled={submitting}
            >
              {departments.map((dept) => {
                const code = typeof dept === 'string' ? dept : dept.code;
                const label = typeof dept === 'string' ? dept : dept.label;
                return (
                  <option key={code} value={code}>
                    {label} ({code})
                  </option>
                );
              })}
            </Select>
          </div>
        )}

        {requiresEvidence && (
          <div className="form-field">
            <label htmlFor="modal-evidence-file" className="form-label">
              {freshEvidenceHint
                ? 'Fresh Resolution Evidence Image (required after reopen — JPEG/PNG/WEBP, max 5 MB)'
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
                Selected: <strong>{evidenceFile.name}</strong> ({Math.round(evidenceFile.size / 1024)} KB)
              </div>
            )}
          </div>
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
          <Button type="submit" variant="primary" disabled={submitting || (requiresAssignee && assignableOfficers.length === 0)}>
            {submitting ? 'Submitting…' : `Confirm ${actionLabel}`}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
