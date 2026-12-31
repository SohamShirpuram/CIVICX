import React, { useCallback, useEffect, useState } from 'react';
import { Button, Card, CardHeader, Input, Select } from '../../../components/ui/index.js';
import SLATimer from './SLATimer.jsx';
import { formatSlaLifecycleLabel, MANUAL_ESCALATION_TARGETS } from '../utils/slaHelpers.js';

export default function ComplaintSlaCard({
  referenceId,
  complaintStatus,
  api,
}) {
  const [reloadTick, setReloadTick] = useState(0);
  const [slaState, setSlaState] = useState({ status: 'loading', data: null, error: '' });
  const [escState, setEscState] = useState({ status: 'loading', items: [], error: '' });
  const [form, setForm] = useState({
    targetTier: 'SUPERVISOR_ESCALATED',
    reason: '',
    busy: false,
    error: '',
    notice: '',
  });

  const loadData = useCallback(async (signal) => {
    if (!referenceId || !api?.fetchComplaintSla) return;
    setSlaState((p) => ({ ...p, status: 'loading', error: '' }));
    setEscState((p) => ({ ...p, status: 'loading', error: '' }));
    try {
      const [sla, esc] = await Promise.all([
        api.fetchComplaintSla(referenceId, { signal }),
        api.fetchComplaintEscalations
          ? api.fetchComplaintEscalations(referenceId, { signal })
          : Promise.resolve({ items: [] }),
      ]);
      if (signal?.aborted) return;
      setSlaState({ status: 'ready', data: sla, error: '' });
      setEscState({ status: 'ready', items: Array.isArray(esc?.items) ? esc.items : [], error: '' });
    } catch (err) {
      if (signal?.aborted || err?.kind === 'cancelled') return;
      setSlaState({ status: 'error', data: null, error: err?.message || 'SLA details unavailable.' });
      setEscState({ status: 'error', items: [], error: '' });
    }
  }, [api, referenceId]);

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [loadData, reloadTick]);

  const handleManualEscalate = async (e) => {
    e.preventDefault();
    const trimmed = form.reason.trim();
    if (trimmed.length < 5) {
      setForm((p) => ({ ...p, error: 'Provide an escalation reason (at least 5 characters).' }));
      return;
    }
    setForm((p) => ({ ...p, busy: true, error: '', notice: '' }));
    try {
      const idempotencyKey = `ui-${form.targetTier}-${slaState.data?.reopenCycle ?? 0}-${trimmed.length}`;
      const res = await api.submitManualEscalation(referenceId, {
        targetTier: form.targetTier,
        reason: trimmed,
        idempotencyKey,
      });
      setForm({
        targetTier: form.targetTier,
        reason: '',
        busy: false,
        error: '',
        notice: res?.deduplicated
          ? 'Duplicate escalation request detected — existing audit entry preserved.'
          : 'Manual escalation recorded. Original owner and historical SLA deadline preserved.',
      });
      setReloadTick((n) => n + 1);
    } catch (err) {
      setForm((p) => ({ ...p, busy: false, error: err?.message || 'Unable to record manual escalation.', notice: '' }));
    }
  };

  const d = slaState.data;
  const isClosed = complaintStatus === 'RESOLVED' || complaintStatus === 'REJECTED';

  return (
    <Card aria-label="SLA Lifecycle and Escalation History">
      <CardHeader
        title="SLA Lifecycle & Escalation History"
        description="Deterministic policy-based SLA deadline (historical deadline preserved on reopen; auto-scheduler disabled by default)"
        action={
          <Button type="button" variant="outline" size="sm" onClick={() => setReloadTick((n) => n + 1)}>
            Refresh
          </Button>
        }
      />

      {slaState.status === 'loading' && (
        <p className="hotspot-muted">Loading SLA details…</p>
      )}
      {slaState.status === 'error' && (
        <p role="alert" style={{ color: 'var(--gov-red)', margin: 0 }}>{slaState.error}</p>
      )}

      {slaState.status === 'ready' && d && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="gov-badge badge-submitted">{formatSlaLifecycleLabel(d.lifecycleState)}</span>
            <SLATimer
              hoursRemaining={d.hoursRemaining}
              status={d.status}
              escalationTier={d.currentTier}
              supervisorHours={d.supervisorThresholdHours}
              seniorHours={d.seniorThresholdHours}
              warningHours={d.warningThresholdHours}
            />
            {d.reopened && (
              <span className="gov-badge badge-rejected">Reopened (Cycle {d.reopenCycle})</span>
            )}
          </div>

          <div className="hotspot-meta">
            <span><strong>Original SLA Due:</strong> {d.originalSlaDueAt ? d.originalSlaDueAt.slice(0, 16).replace('T', ' ') : '—'}</span>
            <span><strong>Policy:</strong> {d.policyVersionLabel ? `${d.policyVersionLabel} r${d.policyRevisionNumber ?? 1}` : 'Default rules'}</span>
            <span><strong>Thresholds:</strong> Warn ≤{d.warningThresholdHours}h · Sup ≤{d.supervisorThresholdHours}h · Senior ≤{d.seniorThresholdHours}h</span>
          </div>

          {d.reopened && d.reviewSlaDueAt && (
            <div className="hotspot-privacy-banner" role="status" style={{ marginBottom: 0 }}>
              <strong>Citizen Dispute Reopen SLA:</strong> Original reference ID and deadline preserved. Review target:{' '}
              <strong>{d.reviewSlaDueAt.slice(0, 16).replace('T', ' ')} UTC</strong>. Citizen silence never counts as satisfaction.
            </div>
          )}

          {!isClosed && api?.submitManualEscalation && (
            <form onSubmit={handleManualEscalate} className="recurrence-review-form">
              <strong className="recurrence-subhead">Authorized Manual Escalation</strong>
              <Select
                aria-label="Escalation target tier"
                className="officer-select"
                value={form.targetTier}
                onChange={(e) => setForm((p) => ({ ...p, targetTier: e.target.value }))}
              >
                {MANUAL_ESCALATION_TARGETS.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </Select>
              <Input
                type="text"
                aria-label="Manual escalation reason"
                placeholder="Reason for upward escalation (5–400 chars)"
                value={form.reason}
                onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
                required
              />
              <Button type="submit" size="sm" variant="outline" disabled={form.busy}>
                {form.busy ? 'Escalating…' : 'Escalate Upward'}
              </Button>
              {form.error && <p role="alert" style={{ color: 'var(--gov-red)', margin: 0 }}>{form.error}</p>}
              {form.notice && <p role="status" style={{ color: 'var(--gov-green)', margin: 0 }}>{form.notice}</p>}
            </form>
          )}

          <div>
            <strong className="recurrence-subhead">Recorded Escalation Events ({escState.items.length})</strong>
            {escState.items.length === 0 ? (
              <p className="hotspot-muted">No escalation audit events recorded yet.</p>
            ) : (
              <ul className="timeline-list">
                {escState.items.map((ev) => (
                  <li key={ev.executionId || ev.traceId} className="timeline-item">
                    <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>
                      {ev.actionName} → {ev.escalationTier} ({ev.triggerType || 'AUTO'})
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {ev.actorRole} · {ev.createdAt ? ev.createdAt.slice(0, 16).replace('T', ' ') : '—'}
                    </div>
                    {ev.summary && <div style={{ fontSize: '0.8rem', marginTop: 2 }}>{ev.summary}</div>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
