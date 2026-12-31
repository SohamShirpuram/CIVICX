import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchOfficerAttachmentBlob,
  fetchOfficerComplaintDetail,
  fetchOfficerComplaints,
  fetchOfficerDashboard,
  fetchOfficerResolutionEvidenceBlob,
  fetchOfficerWorkOrders,
  fetchSlaAlerts,
  fetchWardAnalytics,
  resolveOfficerComplaintWithEvidence,
  submitHumanReviewDecision,
  updateOfficerComplaintStatus
} from '../api/staffApi.js';
import { getApiErrorMessage } from '../api/citizenApi.js';
import { ROUTES } from '../navigation.js';

export default function OfficerPortalPage({ authSession, onNavigate }) {
  const role = authSession?.role || '';
  const isStaff = ['ROLE_OFFICER', 'ROLE_SUPERVISOR', 'ROLE_ADMIN'].includes(role);
  const canReview = ['ROLE_SUPERVISOR', 'ROLE_ADMIN'].includes(role);

  const [tab, setTab] = useState('queue');
  const [deptDashboard, setDeptDashboard] = useState(null);
  const [queue, setQueue] = useState([]);
  const [workOrders, setWorkOrders] = useState([]);
  const [slaAlerts, setSlaAlerts] = useState([]);
  const [wardStats, setWardStats] = useState([]);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [remarks, setRemarks] = useState('');
  const [nextStatus, setNextStatus] = useState('UNDER_REVIEW');
  const [evidenceFile, setEvidenceFile] = useState(null);
  const [citizenAttachments, setCitizenAttachments] = useState([]);
  const [isAttachmentsLoading, setIsAttachmentsLoading] = useState(false);
  const [evidenceImages, setEvidenceImages] = useState([]);
  const [isEvidenceLoading, setIsEvidenceLoading] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const attachmentUrlsRef = useRef([]);
  const evidenceUrlsRef = useRef([]);
  const evidenceInputRef = useRef(null);

  useEffect(() => {
    attachmentUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    attachmentUrlsRef.current = [];
    setCitizenAttachments([]);

    if (
      !selectedDetail?.referenceId
      || selectedDetail.redacted
      || !Array.isArray(selectedDetail.attachments)
      || selectedDetail.attachments.length === 0
    ) {
      setIsAttachmentsLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setIsAttachmentsLoading(true);
    Promise.all(
      selectedDetail.attachments.map(async (att) => {
        try {
          const blob = await fetchOfficerAttachmentBlob(
            selectedDetail.referenceId,
            att.attachmentId,
            { signal: controller.signal }
          );
          const url = URL.createObjectURL(blob);
          attachmentUrlsRef.current.push(url);
          return { ...att, blobUrl: url, error: '' };
        } catch (err) {
          if (controller.signal.aborted || err?.kind === 'cancelled') {
            return { ...att, blobUrl: '', error: '' };
          }
          return { ...att, blobUrl: '', error: getApiErrorMessage(err, 'Preview unavailable') };
        }
      })
    ).then((loaded) => {
      if (!controller.signal.aborted) {
        setCitizenAttachments(loaded);
        setIsAttachmentsLoading(false);
      }
    });

    return () => {
      controller.abort();
      attachmentUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      attachmentUrlsRef.current = [];
    };
  }, [selectedDetail]);

  useEffect(() => {
    evidenceUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    evidenceUrlsRef.current = [];
    setEvidenceImages([]);

    if (
      !selectedDetail?.referenceId
      || !Array.isArray(selectedDetail.resolutionEvidence)
      || selectedDetail.resolutionEvidence.length === 0
    ) {
      setIsEvidenceLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setIsEvidenceLoading(true);
    Promise.all(
      selectedDetail.resolutionEvidence.map(async (ev) => {
        try {
          const blob = await fetchOfficerResolutionEvidenceBlob(
            selectedDetail.referenceId,
            ev.evidenceId,
            { signal: controller.signal }
          );
          const url = URL.createObjectURL(blob);
          evidenceUrlsRef.current.push(url);
          return { ...ev, blobUrl: url, error: '' };
        } catch (err) {
          if (controller.signal.aborted || err?.kind === 'cancelled') {
            return { ...ev, blobUrl: '', error: '' };
          }
          return { ...ev, blobUrl: '', error: getApiErrorMessage(err, 'Image unavailable') };
        }
      })
    ).then((loaded) => {
      if (!controller.signal.aborted) {
        setEvidenceImages(loaded);
        setIsEvidenceLoading(false);
      }
    });

    return () => {
      controller.abort();
      evidenceUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      evidenceUrlsRef.current = [];
    };
  }, [selectedDetail]);

  const handleDownloadCitizenAttachment = async (att) => {
    if (!selectedDetail?.referenceId) return;
    setErrorMsg('');
    try {
      const blob = await fetchOfficerAttachmentBlob(
        selectedDetail.referenceId,
        att.attachmentId,
        { download: true }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = att.fileName || 'attachment';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Failed to download citizen attachment.'));
    }
  };

  const loadData = useCallback(async () => {
    if (!isStaff) return;
    setIsLoading(true);
    setErrorMsg('');
    try {
      const dash = await fetchOfficerDashboard().catch(() => null);
      if (dash) {
        setDeptDashboard(dash);
      }
      if (tab === 'queue') {
        const res = await fetchOfficerComplaints({ page: 0, size: 50 }).catch(() => null);
        if (Array.isArray(res?.items) && res.items.length > 0) {
          setQueue(res.items);
        } else if (Array.isArray(dash?.complaints)) {
          setQueue(dash.complaints.map((c) => ({
            referenceId: c.public_ref || c.id,
            grievanceId: c.id,
            departmentCode: dash?.department?.code || 'DEPT',
            severity: c.severity,
            status: c.status,
            humanReviewStatus: c.title || '—'
          })));
        } else {
          setQueue([]);
        }
      } else if (tab === 'workOrders') {
        const res = await fetchOfficerWorkOrders();
        setWorkOrders(Array.isArray(res) ? res : []);
      } else if (tab === 'sla') {
        const res = await fetchSlaAlerts();
        setSlaAlerts(res?.items || []);
      } else if (tab === 'wards') {
        const res = await fetchWardAnalytics();
        setWardStats(res?.wards || []);
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Failed to load officer data.'));
    } finally {
      setIsLoading(false);
    }
  }, [isStaff, tab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openDetail = async (referenceId) => {
    setErrorMsg('');
    setActionMsg('');
    try {
      const detail = await fetchOfficerComplaintDetail(referenceId);
      setSelectedDetail(detail);
      setRemarks('');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Failed to load complaint detail.'));
    }
  };

  const handleHumanReview = async (outcome) => {
    if (!selectedDetail) return;
    setErrorMsg('');
    setActionMsg('');
    if (!remarks.trim()) {
      setErrorMsg('Remarks are required for human review decisions.');
      return;
    }
    setIsMutating(true);
    try {
      await submitHumanReviewDecision(selectedDetail.referenceId, {
        outcome,
        version: selectedDetail.version,
        remarks: remarks.trim()
      });
      setActionMsg(`Human review recorded: ${outcome}`);
      await openDetail(selectedDetail.referenceId);
      await loadData();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Human review update failed.'));
    } finally {
      setIsMutating(false);
    }
  };

  const handleStatusUpdate = async () => {
    if (!selectedDetail) return;
    setErrorMsg('');
    setActionMsg('');
    setIsMutating(true);
    try {
      if (nextStatus === 'RESOLVED') {
        if (!remarks.trim()) {
          setErrorMsg('Resolution remarks are mandatory when marking a complaint RESOLVED.');
          return;
        }
        if (!evidenceFile) {
          setErrorMsg(
            selectedDetail.requiresFreshResolutionEvidence
              ? 'This complaint was reopened — please upload a fresh resolution evidence image (JPEG, PNG, or WEBP <= 5MB) before marking RESOLVED again.'
              : 'Please upload a genuine resolution evidence image (JPEG, PNG, or WEBP <= 5MB) before marking RESOLVED.'
          );
          return;
        }
        await resolveOfficerComplaintWithEvidence(selectedDetail.referenceId, {
          version: selectedDetail.version,
          remarks: remarks.trim(),
          evidenceFile
        });
        setEvidenceFile(null);
        if (evidenceInputRef.current) {
          evidenceInputRef.current.value = '';
        }
        setActionMsg('Complaint RESOLVED with evidence. Owner notified (7-day response window started).');
      } else {
        await updateOfficerComplaintStatus(selectedDetail.referenceId, {
          nextStatus,
          version: selectedDetail.version,
          remarks: remarks.trim()
        });
        setActionMsg(`Status updated to ${nextStatus}`);
      }
      await openDetail(selectedDetail.referenceId);
      await loadData();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Status update failed.'));
    } finally {
      setIsMutating(false);
    }
  };

  if (!isStaff) {
    return (
      <section className="profile-section page-section">
        <div className="profile-container">
          <div className="profile-auth-gate">
            <h3>Staff Sign In Required</h3>
            <p>Only authorized Officers, Supervisors, and Admins may access this portal.</p>
            <a href={ROUTES.STAFF_LOGIN} className="primary-btn" onClick={(e) => onNavigate(e, ROUTES.STAFF_LOGIN)}>
              Go to Staff Sign In
            </a>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="history-section page-section">
      <div className="history-container">
        <div className="history-heading">
          <span className="section-tag">
            {deptDashboard?.department ? `${deptDashboard.department.name} (${deptDashboard.department.code})` : role}
          </span>
          <h2>
            {deptDashboard?.department
              ? `${deptDashboard.department.name} — Officer Portal`
              : 'Officer Grievance Workbench'}
          </h2>
          <p>Server-scoped department queue, SLA tracking, and resolution workflow.</p>
        </div>

        {deptDashboard?.stats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px', marginBottom: '16px' }}>
            <div className="review-panel"><strong>Total</strong><div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{deptDashboard.stats.total ?? 0}</div></div>
            <div className="review-panel"><strong>Pending</strong><div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{deptDashboard.stats.pending ?? 0}</div></div>
            <div className="review-panel"><strong>In Progress</strong><div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{deptDashboard.stats.in_progress ?? 0}</div></div>
            <div className="review-panel"><strong>Resolved</strong><div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#16a34a' }}>{deptDashboard.stats.resolved ?? 0}</div></div>
            <div className="review-panel"><strong>Overdue</strong><div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#dc2626' }}>{deptDashboard.stats.overdue ?? 0}</div></div>
          </div>
        )}

        <div className="auth-actions-row" style={{ marginBottom: '16px' }}>
          <button type="button" className={tab === 'queue' ? 'primary-btn' : 'auth-secondary-btn'} onClick={() => setTab('queue')}>Queue</button>
          <button type="button" className={tab === 'workOrders' ? 'primary-btn' : 'auth-secondary-btn'} onClick={() => setTab('workOrders')}>Work Orders</button>
          <button type="button" className={tab === 'sla' ? 'primary-btn' : 'auth-secondary-btn'} onClick={() => setTab('sla')}>SLA Alerts</button>
          <button type="button" className={tab === 'wards' ? 'primary-btn' : 'auth-secondary-btn'} onClick={() => setTab('wards')}>Ward Summary</button>
          <button type="button" className="tracking-clear-btn" onClick={loadData}>Refresh</button>
        </div>

        {errorMsg && <p className="form-error-banner" role="alert">{errorMsg}</p>}
        {actionMsg && <p className="review-routing-note" role="status">{actionMsg}</p>}
        {isLoading && <p className="field-hint">Loading server data...</p>}

        {tab === 'queue' && (
          <div className="history-table-wrapper">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Reference ID</th>
                  <th>Department</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Human Review</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {queue.length === 0 && !isLoading && (
                  <tr><td colSpan="6">No complaints found in your authorized scope.</td></tr>
                )}
                {queue.map((row) => (
                  <tr key={row.referenceId}>
                    <td><strong>{row.referenceId}</strong>{row.redacted ? ' (Redacted)' : ''}</td>
                    <td>{row.departmentCode}</td>
                    <td>{row.severity || '—'}</td>
                    <td>{row.status}</td>
                    <td>{row.humanReviewStatus}</td>
                    <td>
                      <button type="button" className="history-timeline-btn" onClick={() => openDetail(row.referenceId)}>
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'workOrders' && (
          <div className="history-table-wrapper">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Reference ID</th>
                  <th>Title</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Queue State</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {workOrders.length === 0 && !isLoading && (
                  <tr><td colSpan="6">No active work orders in your department.</td></tr>
                )}
                {workOrders.map((w) => (
                  <tr key={w.id}>
                    <td><strong>{w.public_ref || w.id}</strong></td>
                    <td>{w.title}</td>
                    <td>{w.severity || '—'}</td>
                    <td>{w.status}</td>
                    <td>{w.queue_state || 'QUEUED'}</td>
                    <td>
                      <button type="button" className="history-timeline-btn" onClick={() => openDetail(w.id || w.public_ref)}>
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'sla' && (
          <div className="history-table-wrapper">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Reference ID</th>
                  <th>Department</th>
                  <th>Risk (Advisory)</th>
                  <th>Hours Left</th>
                  <th>Hist. Median Days</th>
                </tr>
              </thead>
              <tbody>
                {slaAlerts.length === 0 && !isLoading && (
                  <tr><td colSpan="5">No active SLA alerts.</td></tr>
                )}
                {slaAlerts.map((a) => (
                  <tr key={a.referenceId}>
                    <td>{a.referenceId}</td>
                    <td>{a.departmentCode}</td>
                    <td><strong>{a.riskLevel}</strong></td>
                    <td>{a.hoursRemaining}</td>
                    <td>{a.historicalMedianResolutionDays ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'wards' && (
          <div className="history-table-wrapper">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Ward</th>
                  <th>Total</th>
                  <th>Pending</th>
                  <th>In Progress</th>
                  <th>Resolved</th>
                  <th>Rejected</th>
                  <th>SLA At Risk</th>
                </tr>
              </thead>
              <tbody>
                {wardStats.map((w) => (
                  <tr key={w.wardNumber}>
                    <td>Ward {w.wardNumber}</td>
                    <td>{w.total}</td>
                    <td>{w.pending}</td>
                    <td>{w.inProgress}</td>
                    <td>{w.resolved}</td>
                    <td>{w.rejected}</td>
                    <td>{w.slaAtRisk}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {selectedDetail && (
          <div className="review-panel" style={{ marginTop: '24px' }}>
            <h3>{selectedDetail.referenceId} — {selectedDetail.status} (v{selectedDetail.version})</h3>
            <p><strong>Department:</strong> {selectedDetail.departmentCode} / {selectedDetail.subCategoryCode}</p>
            <p><strong>Human Review:</strong> {selectedDetail.humanReviewStatus} (required: {String(selectedDetail.requiresHumanReview)})</p>
            <p><strong>Sensitivity:</strong> {selectedDetail.sensitivityLevel} {selectedDetail.redacted ? '(Details redacted for ROLE_OFFICER)' : ''}</p>
            {!selectedDetail.redacted && (
              <>
                <p><strong>Location:</strong> {selectedDetail.locationText}</p>
                <p><strong>Description:</strong> {selectedDetail.description}</p>
              </>
            )}
            {selectedDetail.workOrder && (
              <p>
                <strong>Synthetic Work Order:</strong> {selectedDetail.workOrder.workOrderNumber} | SLA: {selectedDetail.workOrder.slaDays}d | Mode: {selectedDetail.workOrder.dispatchMode}
              </p>
            )}

            {selectedDetail.redacted ? (
              <p className="auth-backend-banner" role="status" style={{ marginTop: '12px' }}>
                Citizen-submitted attachments are redacted until a Supervisor or Admin approves human review.
              </p>
            ) : (
              <div style={{ marginTop: '14px' }}>
                <h4>Citizen Attachments ({selectedDetail.attachments?.length || 0})</h4>
                {isAttachmentsLoading && <p className="field-hint">Loading citizen attachments...</p>}
                {!isAttachmentsLoading && (!selectedDetail.attachments || selectedDetail.attachments.length === 0) && (
                  <p className="field-hint">No citizen attachments submitted with this complaint.</p>
                )}
                {citizenAttachments.length > 0 && (
                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '8px' }}>
                    {citizenAttachments.map((att) => (
                      <div key={att.attachmentId} style={{ maxWidth: '240px', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '8px' }}>
                        {att.blobUrl ? (
                          <img
                            src={att.blobUrl}
                            alt={att.fileName || 'Citizen attachment'}
                            style={{ maxWidth: '100%', maxHeight: '160px', objectFit: 'cover', borderRadius: '6px', display: 'block' }}
                          />
                        ) : (
                          <span className="field-hint">{att.error || 'Preview unavailable'}</span>
                        )}
                        <div className="field-hint" style={{ marginTop: '4px', wordBreak: 'break-word' }}>{att.fileName}</div>
                        <button
                          type="button"
                          className="tracking-chip"
                          style={{ marginTop: '6px' }}
                          onClick={() => handleDownloadCitizenAttachment(att)}
                        >
                          Download
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {(selectedDetail.resolutionRemarks || selectedDetail.resolvedAt || (selectedDetail.resolutionEvidence && selectedDetail.resolutionEvidence.length > 0)) && (
              <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #e2e8f0' }}>
                <h4>Resolution History & Evidence ({selectedDetail.resolutionEvidence?.length || 0})</h4>
                {selectedDetail.resolvedAt && (
                  <p><strong>Last Resolved At:</strong> {selectedDetail.resolvedAt}</p>
                )}
                {selectedDetail.resolutionRemarks && (
                  <p><strong>Last Resolution Remarks:</strong> {selectedDetail.resolutionRemarks}</p>
                )}
                {selectedDetail.resolutionResponseStatus && (
                  <p>
                    <strong>Citizen Response Status:</strong> {selectedDetail.resolutionResponseStatus}
                    {selectedDetail.autoClosed ? ' (Auto-closed after 7 days)' : ''}
                  </p>
                )}
                {selectedDetail.reopened && selectedDetail.latestReopenAt && (
                  <p><strong>Latest Reopen Timestamp:</strong> {selectedDetail.latestReopenAt}</p>
                )}
                {isEvidenceLoading && <p className="field-hint">Loading resolution evidence...</p>}
                {evidenceImages.length > 0 && (
                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '8px' }}>
                    {evidenceImages.map((ev) => (
                      <div key={ev.evidenceId} style={{ maxWidth: '240px', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '8px' }}>
                        {ev.blobUrl ? (
                          <img
                            src={ev.blobUrl}
                            alt={ev.fileName || 'Resolution evidence'}
                            style={{ maxWidth: '100%', maxHeight: '160px', objectFit: 'cover', borderRadius: '6px', display: 'block' }}
                          />
                        ) : (
                          <span className="field-hint">{ev.error || 'Image unavailable'}</span>
                        )}
                        <div className="field-hint" style={{ marginTop: '4px', wordBreak: 'break-word' }}>{ev.fileName}</div>
                        <div className="field-hint">{ev.uploadedAt}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {selectedDetail.requiresFreshResolutionEvidence && (
              <p className="form-error-banner" role="status" style={{ marginTop: '12px' }}>
                <strong>Fresh Evidence Required:</strong> This complaint was reopened after a prior resolution. Prior images are preserved for audit history, and a new resolution evidence image must be uploaded before marking this complaint RESOLVED again.
              </p>
            )}

            <div className="form-group" style={{ marginTop: '12px' }}>
              <label htmlFor="officerRemarks">Audit Remarks (mandatory for review, resolve, reject, reopen)</label>
              <textarea id="officerRemarks" rows="2" value={remarks} onChange={(e) => setRemarks(e.target.value)} disabled={isMutating} />
            </div>

            {nextStatus === 'RESOLVED' && (
              <div className="form-group" style={{ marginTop: '8px' }}>
                <label htmlFor="resolutionEvidenceFile">
                  {selectedDetail.requiresFreshResolutionEvidence
                    ? 'Fresh Resolution Evidence Image (required after reopen — JPEG/PNG/WEBP, max 5MB)'
                    : 'Resolution Evidence Image (required for RESOLVED — JPEG/PNG/WEBP, max 5MB)'}
                </label>
                <input
                  ref={evidenceInputRef}
                  id="resolutionEvidenceFile"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={isMutating}
                  onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                />
                {evidenceFile && <small className="field-hint">Selected: {evidenceFile.name}</small>}
              </div>
            )}

            <div className="auth-actions-row">
              <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} disabled={isMutating}>
                <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                <option value="ASSIGNED">ASSIGNED</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="RESOLVED">RESOLVED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
              <button type="button" className="primary-btn" onClick={handleStatusUpdate} disabled={isMutating}>
                {isMutating ? 'Saving...' : 'Update Status'}
              </button>

              {canReview && selectedDetail.requiresHumanReview && selectedDetail.humanReviewStatus !== 'APPROVED_FOR_PROCESSING' && (
                <>
                  <button type="button" className="auth-secondary-btn" disabled={isMutating} onClick={() => handleHumanReview('APPROVED_FOR_PROCESSING')}>Approve Review</button>
                  <button type="button" className="auth-secondary-btn" disabled={isMutating} onClick={() => handleHumanReview('HOLD_REQUIRES_INFO')}>Hold</button>
                  <button type="button" className="auth-secondary-btn" disabled={isMutating} onClick={() => handleHumanReview('ESCALATED')}>Escalate</button>
                </>
              )}
              <button type="button" className="tracking-clear-btn" disabled={isMutating} onClick={() => setSelectedDetail(null)}>Close</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
