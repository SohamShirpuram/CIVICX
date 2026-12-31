import React, { useEffect, useRef, useState } from 'react';
import {
  Button,
  Card,
  CardHeader,
  PageHeader,
} from '../../../components/ui/index.js';
import { officerApi } from '../services/officerApi.js';
import AIRecommendationCard from './AIRecommendationCard.jsx';
import ConfirmActionModal from './ConfirmActionModal.jsx';
import ComplaintSlaCard from './ComplaintSlaCard.jsx';
import DepartmentDependenciesCard from './DepartmentDependenciesCard.jsx';
import GuruAiAdvisoryCard from './GuruAiAdvisoryCard.jsx';
import { MapPinIcon } from './Icons.jsx';
import PriorityBadge from './PriorityBadge.jsx';
import SLATimer from './SLATimer.jsx';
import StatusBadge from './StatusBadge.jsx';

export default function ComplaintDetail({
  complaint,
  officerRole = 'ROLE_OFFICER',
  currentOfficer = null,
  assignableOfficers = [],
  departments = [],
  submitting = false,
  onBack,
  onPerformAction,
}) {
  const [pendingAction, setPendingAction] = useState(null);
  const [modalActionError, setModalActionError] = useState('');
  const [attachmentItems, setAttachmentItems] = useState([]);
  const [isLoadingAttachments, setIsLoadingAttachments] = useState(false);
  const [evidenceItems, setEvidenceItems] = useState([]);
  const [isLoadingEvidence, setIsLoadingEvidence] = useState(false);
  const [ragData, setRagData] = useState(null);
  const [ragLoading, setRagLoading] = useState(false);
  const [ragError, setRagError] = useState('');
  const [ragReloadKey, setRagReloadKey] = useState(0);
  const [guruAiData, setGuruAiData] = useState(null);
  const [guruAiLoading, setGuruAiLoading] = useState(false);
  const [guruAiError, setGuruAiError] = useState('');
  const [guruAiReloadKey, setGuruAiReloadKey] = useState(0);
  const [relationshipData, setRelationshipData] = useState(null);
  const [dependencyData, setDependencyData] = useState(null);
  const [relationshipError, setRelationshipError] = useState('');
  const [downloadError, setDownloadError] = useState('');
  const attUrlsRef = useRef([]);
  const evUrlsRef = useRef([]);

  const canReview = officerRole === 'ROLE_SUPERVISOR' || officerRole === 'ROLE_ADMIN';
  const reviewPending =
    Boolean(complaint?.requiresHumanReview)
    && complaint?.humanReviewStatus !== 'APPROVED_FOR_PROCESSING';

  useEffect(() => {
    attUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    attUrlsRef.current = [];
    setAttachmentItems([]);
    setDownloadError('');

    if (!complaint?.referenceId || complaint.redacted || !Array.isArray(complaint.images) || complaint.images.length === 0) {
      setIsLoadingAttachments(false);
      return undefined;
    }

    const controller = new AbortController();
    setIsLoadingAttachments(true);
    Promise.all(
      complaint.images.map(async (img) => {
        try {
          const blob = await officerApi.fetchAttachmentBlob(
            complaint.referenceId,
            img.attachmentId,
            { signal: controller.signal }
          );
          const url = URL.createObjectURL(blob);
          attUrlsRef.current.push(url);
          return { ...img, blobUrl: url, error: '' };
        } catch (err) {
          if (controller.signal.aborted || err?.kind === 'cancelled') return { ...img, blobUrl: '', error: '' };
          return { ...img, blobUrl: '', error: err?.message || 'Preview unavailable' };
        }
      })
    ).then((loaded) => {
      if (!controller.signal.aborted) {
        setAttachmentItems(loaded);
        setIsLoadingAttachments(false);
      }
    });

    return () => {
      controller.abort();
      attUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      attUrlsRef.current = [];
    };
  }, [complaint?.referenceId, complaint?.redacted, complaint?.images]);

  useEffect(() => {
    evUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    evUrlsRef.current = [];
    setEvidenceItems([]);

    if (!complaint?.referenceId || !Array.isArray(complaint.resolutionEvidence) || complaint.resolutionEvidence.length === 0) {
      setIsLoadingEvidence(false);
      return undefined;
    }

    const controller = new AbortController();
    setIsLoadingEvidence(true);
    Promise.all(
      complaint.resolutionEvidence.map(async (ev) => {
        try {
          const blob = await officerApi.fetchResolutionEvidenceBlob(
            complaint.referenceId,
            ev.evidenceId,
            { signal: controller.signal }
          );
          const url = URL.createObjectURL(blob);
          evUrlsRef.current.push(url);
          return { ...ev, blobUrl: url, error: '' };
        } catch (err) {
          if (controller.signal.aborted || err?.kind === 'cancelled') return { ...ev, blobUrl: '', error: '' };
          return { ...ev, blobUrl: '', error: err?.message || 'Preview unavailable' };
        }
      })
    ).then((loaded) => {
      if (!controller.signal.aborted) {
        setEvidenceItems(loaded);
        setIsLoadingEvidence(false);
      }
    });

    return () => {
      controller.abort();
      evUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      evUrlsRef.current = [];
    };
  }, [complaint?.referenceId, complaint?.resolutionEvidence]);

  useEffect(() => {
    setRagData(null);
    setRagError('');
    if (!complaint?.referenceId) {
      setRagLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setRagLoading(true);
    officerApi
      .fetchRagRecommendations(complaint.referenceId, { topK: 5, signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          setRagData(res);
          setRagLoading(false);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.kind === 'cancelled') return;
        setRagError(err?.message || 'Could not load policy & historical case recommendations.');
        setRagLoading(false);
      });
    return () => controller.abort();
  }, [complaint?.referenceId, ragReloadKey]);

  useEffect(() => {
    setGuruAiData(null);
    setGuruAiError('');
    if (!complaint?.referenceId || typeof officerApi.fetchGuruAiAdvisory !== 'function') {
      setGuruAiLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setGuruAiLoading(true);
    officerApi
      .fetchGuruAiAdvisory(complaint.referenceId, { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          setGuruAiData(res);
          setGuruAiLoading(false);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.kind === 'cancelled') return;
        setGuruAiError(err?.message || 'Could not load GURU AI advisory record.');
        setGuruAiLoading(false);
      });
    return () => controller.abort();
  }, [complaint?.referenceId, guruAiReloadKey]);

  useEffect(() => {
    setRelationshipData(null);
    setDependencyData(null);
    setRelationshipError('');
    if (!complaint?.referenceId || typeof officerApi.fetchComplaintRelationships !== 'function') {
      return undefined;
    }
    const controller = new AbortController();
    Promise.all([
      officerApi.fetchComplaintRelationships(complaint.referenceId, { signal: controller.signal }),
      typeof officerApi.fetchWorkOrderDependencies === 'function'
        ? officerApi.fetchWorkOrderDependencies(complaint.referenceId, { signal: controller.signal }).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([relRes, depRes]) => {
        if (!controller.signal.aborted) {
          setRelationshipData(relRes);
          setDependencyData(depRes);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.kind === 'cancelled') return;
        setRelationshipError(err?.message || 'Unable to load relationships');
      });
    return () => controller.abort();
  }, [complaint?.referenceId, complaint?.version]);

  if (!complaint) return null;

  const actions = [];
  if (complaint.rawStatus === 'SUBMITTED') {
    actions.push({ key: 'UNDER_REVIEW', label: 'Start Review', variant: 'primary' });
  }
  if (!reviewPending && ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS'].includes(complaint.rawStatus)) {
    actions.push({ key: 'ASSIGN', label: 'Assign Officer', variant: 'secondary', requiresAssignee: true });
    actions.push({ key: 'FORWARD', label: 'Forward Department', variant: 'secondary', requiresDepartment: true });
  }
  if (!reviewPending && complaint.rawStatus === 'ASSIGNED') {
    actions.push({ key: 'IN_PROGRESS', label: 'Start Work', variant: 'primary' });
  }
  if (!reviewPending && complaint.rawStatus === 'IN_PROGRESS') {
    actions.push({
      key: 'RESOLVE',
      label: 'Resolve with Evidence',
      variant: 'success',
      requiresEvidence: true,
      remarksRequired: true,
    });
  }
  if (!reviewPending && ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS'].includes(complaint.rawStatus)) {
    actions.push({ key: 'REJECT', label: 'Reject', variant: 'danger', remarksRequired: true });
  }
  if (canReview && reviewPending) {
    actions.push({ key: 'APPROVE_REVIEW', label: 'Approve Human Review', variant: 'success', remarksRequired: true });
    actions.push({ key: 'HOLD_REVIEW', label: 'Hold Review', variant: 'saffron', remarksRequired: true });
    actions.push({ key: 'ESCALATE_REVIEW', label: 'Escalate Review', variant: 'saffron', remarksRequired: true });
  }
  if (canReview && ['RESOLVED', 'REJECTED'].includes(complaint.rawStatus)) {
    actions.push({ key: 'REOPEN', label: 'Reopen Complaint', variant: 'saffron', remarksRequired: true });
  }

  const handleDownloadAttachment = async (att) => {
    setDownloadError('');
    try {
      const blob = await officerApi.fetchAttachmentBlob(complaint.referenceId, att.attachmentId, { download: true });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = att.fileName || 'attachment';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setDownloadError(err?.message || 'Failed to download attachment.');
    }
  };

  return (
    <div>
      <PageHeader
        title={`${complaint.referenceId} — ${complaint.category}`}
        description={`Submitted on ${complaint.submittedDate} • Language: ${complaint.preferredLanguage} • Version v${complaint.version}`}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={onBack}>
              Back to Complaints
            </Button>
            <PriorityBadge priority={complaint.priority} />
            <StatusBadge status={complaint.status} />
          </>
        }
      />

      {complaint.requiresFreshResolutionEvidence && (
        <div
          role="status"
          style={{
            padding: '12px 14px',
            marginBottom: 16,
            borderRadius: 8,
            background: 'var(--gov-red-soft)',
            color: 'var(--gov-red)',
            fontWeight: 600,
            fontSize: '0.9rem',
          }}
        >
          Fresh Evidence Required: This complaint was reopened after a prior resolution
          {complaint.latestReopenAt ? ` (${String(complaint.latestReopenAt).slice(0, 16).replace('T', ' ')})` : ''}.
          Prior resolution images are preserved for audit history, and a new image must be uploaded before resolving again.
        </div>
      )}

      {downloadError && (
        <div role="alert" style={{ padding: '10px 12px', marginBottom: 16, borderRadius: 6, background: 'var(--gov-red-soft)', color: 'var(--gov-red)', fontSize: '0.88rem' }}>
          {downloadError}
        </div>
      )}

      <div className="detail-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <Card aria-label="Complaint Information">
            <CardHeader title={complaint.title} />
            <p style={{ margin: '0 0 18px', color: 'var(--text-secondary)' }}>
              {complaint.description}
            </p>

            <div className="detail-meta-grid">
              <div>
                <div className="meta-item-label">Department</div>
                <div className="meta-item-value">{complaint.departmentCode}</div>
              </div>
              <div>
                <div className="meta-item-label">Assigned Officer</div>
                <div className="meta-item-value">{complaint.assignedTo}</div>
              </div>
              <div>
                <div className="meta-item-label">SLA Status</div>
                <div className="meta-item-value">
                  {complaint.slaHoursRemaining != null ? (
                    <SLATimer hoursRemaining={complaint.slaHoursRemaining} status={complaint.status} />
                  ) : (
                    <span>Not assigned</span>
                  )}
                </div>
              </div>
              <div>
                <div className="meta-item-label">Ward / Location</div>
                <div className="meta-item-value">{complaint.location}</div>
              </div>
              <div>
                <div className="meta-item-label">Human Review</div>
                <div className="meta-item-value">{complaint.humanReviewStatus}</div>
              </div>
              <div>
                <div className="meta-item-label">Sensitivity</div>
                <div className="meta-item-value">{complaint.sensitivityLevel}</div>
              </div>
            </div>

            {complaint.workOrder && (
              <div
                style={{
                  marginTop: 14,
                  padding: 12,
                  borderRadius: 6,
                  background: 'var(--bg-surface-alt)',
                  fontSize: '0.86rem',
                }}
              >
                <strong>Work Order:</strong> {complaint.workOrder.workOrderNumber} • SLA: {complaint.workOrder.slaDays}d •{' '}
                Mode: {complaint.workOrder.dispatchMode} • Status: {complaint.workOrder.status}
              </div>
            )}

            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 16, marginTop: 16 }}>
              <div className="meta-item-label" style={{ marginBottom: 8 }}>
                Official Officer Actions
              </div>
              {actions.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                  No permitted actions for your role at the current complaint status ({complaint.rawStatus}).
                </p>
              ) : (
                <div className="action-toolbar">
                  {actions.map((act) => (
                    <Button
                      key={act.key}
                      variant={act.variant}
                      size="sm"
                      disabled={submitting}
                      onClick={() => setPendingAction(act)}
                    >
                      {act.label}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {/* Citizen Uploaded Attachments (JS-04) */}
          <Card aria-label="Citizen Attachments">
            <CardHeader title={`Citizen Attachments (${complaint.images.length})`} />
            {complaint.redacted ? (
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                Citizen-submitted attachments are redacted until a Supervisor or Admin approves human review.
              </p>
            ) : isLoadingAttachments ? (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                Loading citizen attachments…
              </p>
            ) : attachmentItems.length > 0 ? (
              <div className="evidence-grid">
                {attachmentItems.map((img) => (
                  <div key={img.attachmentId} className="evidence-card">
                    {img.blobUrl ? (
                      <img
                        src={img.blobUrl}
                        alt={img.fileName || 'Citizen attachment'}
                        style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 6 }}
                      />
                    ) : (
                      <div style={{ padding: 12, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        {img.error || 'Preview unavailable'}
                      </div>
                    )}
                    <strong style={{ fontSize: '0.82rem', wordBreak: 'break-word' }}>{img.fileName}</strong>
                    <Button variant="secondary" size="sm" onClick={() => handleDownloadAttachment(img)}>
                      Download
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                No citizen photographs uploaded.
              </div>
            )}

            <div className="map-placeholder" style={{ marginTop: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                <MapPinIcon />
                Site Location — {complaint.location}
              </div>
              <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                {complaint.citizenWard} • Geocoded GPS coordinates are not yet stored by the backend.
              </span>
            </div>
          </Card>

          {/* Resolution Evidence History (JS-08) */}
          <Card aria-label="Resolution Evidence">
            <CardHeader title={`Resolution Evidence & History (${complaint.resolutionEvidence.length})`} />
            {complaint.resolutionRemarks && (
              <p style={{ margin: '0 0 8px', fontSize: '0.9rem' }}>
                <strong>Last Resolution Remarks:</strong> {complaint.resolutionRemarks}
              </p>
            )}
            {complaint.resolutionResponseStatus && (
              <p style={{ margin: '0 0 12px', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                <strong>Citizen Response:</strong> {complaint.resolutionResponseStatus}
                {complaint.autoClosed ? ' (Legacy record: automatically closed after 7 calendar days)' : ''}
                {complaint.humanAttentionRequired ? ' — Flagged for Human Attention' : ''}
              </p>
            )}
            {isLoadingEvidence ? (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                Loading resolution evidence…
              </p>
            ) : evidenceItems.length > 0 ? (
              <div className="evidence-grid">
                {evidenceItems.map((ev) => (
                  <div key={ev.evidenceId} className="evidence-card">
                    {ev.blobUrl ? (
                      <img
                        src={ev.blobUrl}
                        alt={ev.fileName || 'Resolution evidence'}
                        style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 6 }}
                      />
                    ) : (
                      <div style={{ padding: 12, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        {ev.error || 'Preview unavailable'}
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                      <span className={`gov-badge ${ev.evidenceStage === 'BEFORE' ? 'badge-submitted' : ev.evidenceStage === 'AFTER' ? 'badge-resolved' : 'badge-in_progress'}`} style={{ fontSize: '0.7rem' }}>
                        {ev.evidenceStage || 'GENERAL'}
                      </span>
                      {ev.contentSha256 && (
                        <code style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }} title={ev.contentSha256}>
                          SHA256:{String(ev.contentSha256).slice(0, 12)}…
                        </code>
                      )}
                    </div>
                    <strong style={{ fontSize: '0.82rem', wordBreak: 'break-word' }}>{ev.fileName}</strong>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Received: {ev.uploadedAt}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                No resolution evidence uploaded yet.
              </p>
            )}
          </Card>
        </div>

        {/* Right Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <Card aria-label="Citizen Details">
            <CardHeader title="Citizen Details (Privacy-Scoped)" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(complaint.identityHidden || complaint.policyDecision?.identityHiding) && (
                <div
                  style={{
                    padding: '6px 10px',
                    borderRadius: 6,
                    background: 'var(--bg-surface-alt)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Identity-Hiding Active — Complainant identity protected by policy.
                </div>
              )}
              <div>
                <div className="meta-item-label">Citizen</div>
                <div className="meta-item-value">
                  {complaint.identityHidden || complaint.policyDecision?.identityHiding
                    ? 'Protected (Identity Hidden)'
                    : complaint.citizenName}
                </div>
              </div>
              <div>
                <div className="meta-item-label">Ward</div>
                <div className="meta-item-value">{complaint.citizenWard}</div>
              </div>
              <div>
                <div className="meta-item-label">Contact</div>
                <div className="meta-item-value">{complaint.citizenPhone}</div>
              </div>
            </div>
          </Card>

          <AIRecommendationCard
            aiAnalysis={complaint.aiAnalysis}
            policyDecision={complaint.policyDecision}
            ragData={ragData}
            ragLoading={ragLoading}
            ragError={ragError}
            onRetryRag={() => setRagReloadKey((k) => k + 1)}
          />

          <GuruAiAdvisoryCard
            advisory={guruAiData}
            loading={guruAiLoading}
            error={guruAiError}
            onRetry={() => setGuruAiReloadKey((k) => k + 1)}
            onSaveOverride={async (payload) => {
              await officerApi.recordGuruAiOverride(complaint.referenceId, payload);
              setGuruAiReloadKey((k) => k + 1);
            }}
          />

          <ComplaintSlaCard
            referenceId={complaint.referenceId}
            complaintStatus={complaint.rawStatus}
            api={officerApi}
          />

          <DepartmentDependenciesCard
            complaint={complaint}
            relationshipData={relationshipData}
            dependencyData={dependencyData}
            relationshipError={relationshipError}
          />

          <Card aria-label="Action History Timeline">
            <CardHeader title="Official Audit & Status Timeline" />
            {complaint.history.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                No timeline entries recorded yet.
              </p>
            ) : (
              <ul className="timeline-list">
                {complaint.history.map((item) => (
                  <li key={item.id} className="timeline-item">
                    <div style={{ fontWeight: 600, fontSize: '0.91rem' }}>{item.action}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {item.actor} • {item.timestamp}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <ConfirmActionModal
        isOpen={Boolean(pendingAction)}
        actionLabel={pendingAction?.label || ''}
        complaintId={complaint.referenceId}
        complaint={complaint}
        currentOfficer={currentOfficer}
        requiresAssignee={Boolean(pendingAction?.requiresAssignee)}
        requiresDepartment={Boolean(pendingAction?.requiresDepartment)}
        requiresEvidence={Boolean(pendingAction?.requiresEvidence)}
        remarksRequired={Boolean(pendingAction?.remarksRequired)}
        freshEvidenceHint={Boolean(complaint.requiresFreshResolutionEvidence)}
        assignableOfficers={assignableOfficers}
        departments={departments}
        actionError={modalActionError}
        submitting={submitting}
        onCancel={() => {
          setModalActionError('');
          setPendingAction(null);
        }}
        onConfirm={async (payload) => {
          setModalActionError('');
          const result = await onPerformAction(complaint, pendingAction.key, payload);
          if (result === true) {
            setPendingAction(null);
          } else if (typeof result === 'string' && result) {
            setModalActionError(result);
          }
        }}
      />
    </div>
  );
}
