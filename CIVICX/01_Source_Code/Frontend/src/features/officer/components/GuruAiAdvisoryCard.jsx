import React, { useState } from 'react';
import { Button, Input } from '../../../components/ui/index.js';
import { SparkleIcon } from './Icons.jsx';

export default function GuruAiAdvisoryCard({
  advisory = null,
  loading = false,
  error = '',
  onRetry = null,
  onSaveOverride = null,
}) {
  const [showOverride, setShowOverride] = useState(false);
  const [dept, setDept] = useState('');
  const [cat, setCat] = useState('');
  const [sev, setSev] = useState('');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [saveErr, setSaveErr] = useState('');

  if (!advisory && !loading && !error) return null;

  const pred = advisory?.prediction || null;
  const status = advisory?.status || 'PENDING';
  const overrides = Array.isArray(advisory?.overrides) ? advisory.overrides : [];

  const statusBadgeClass =
    status === 'COMPLETED'
      ? 'badge-resolved'
      : status === 'QUOTA_EXCEEDED' || status === 'FAILED'
        ? 'badge-rejected'
        : 'badge-pending';

  const handleSubmitOverride = async (e) => {
    e.preventDefault();
    if (typeof onSaveOverride !== 'function') return;
    setSaving(true);
    setSaveErr('');
    setSaveMsg('');
    try {
      await onSaveOverride({
        correctedDepartment: dept.trim() || null,
        correctedCategory: cat.trim() || null,
        correctedSeverity: sev.trim() || null,
        remarks: remarks.trim() || null,
      });
      setSaveMsg('Human correction recorded in AI audit log.');
      setDept('');
      setCat('');
      setSev('');
      setRemarks('');
      setShowOverride(false);
    } catch (err) {
      setSaveErr(err?.message || 'Unable to record override.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="officer-card ai-card" aria-label="GURU AI Advisory Classification">
      <div className="officer-card-header" style={{ marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <SparkleIcon />
          <h3 className="officer-card-title">GURU AI Primary Analysis</h3>
        </div>
        <span className={`gov-badge ${statusBadgeClass}`}>{status}</span>
      </div>

      {loading && (
        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
          Loading GURU AI advisory record…
        </p>
      )}

      {!loading && error && (
        <div role="alert" style={{ fontSize: '0.84rem', color: 'var(--gov-red)' }}>
          {error}{' '}
          {typeof onRetry === 'function' && (
            <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
              Retry
            </button>
          )}
        </div>
      )}

      {!loading && !error && advisory && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Space: <code>{advisory.spaceId || 'Vidhit10/guru-jana-seva-api'}</code> · Advisory only (municipal policy remains authoritative)
          </div>

          {pred && status === 'COMPLETED' ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: '0.84rem' }}>
              <div><strong>Language:</strong> {pred.language || '—'}</div>
              <div><strong>Severity:</strong> {pred.severity || '—'}</div>
              <div><strong>Category:</strong> {pred.category || '—'}</div>
              <div><strong>Department:</strong> {pred.department || '—'}</div>
              <div><strong>Sensitive:</strong> {pred.sensitive == null ? '—' : pred.sensitive ? 'Yes' : 'No'}</div>
              <div><strong>Hide Identity:</strong> {pred.identityHidingRequired == null ? '—' : pred.identityHidingRequired ? 'Yes' : 'No'}</div>
              <div><strong>Human Review:</strong> {pred.humanReviewRequired == null ? '—' : pred.humanReviewRequired ? 'Required' : 'No'}</div>
              <div><strong>Citizen Confirm:</strong> {pred.citizenConfirmationRequired == null ? '—' : pred.citizenConfirmationRequired ? 'Required' : 'No'}</div>
              <div><strong>Auto-Close Allowed:</strong> {pred.autoCloseAllowed == null ? '—' : pred.autoCloseAllowed ? 'Yes' : 'Blocked'}</div>
              <div><strong>Confidence:</strong> Not provided by /predict</div>
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              {status === 'DISABLED'
                ? 'GURU AI external inference is currently disabled (GURU_AI_ENABLED=false).'
                : status === 'QUOTA_EXCEEDED'
                  ? 'Upstream ZeroGPU quota exceeded. Retry later or contact the municipal administrator.'
                  : 'No completed GURU AI classification recorded for this complaint.'}
            </p>
          )}

          {overrides.length > 0 && (
            <div style={{ fontSize: '0.78rem', background: 'var(--bg-surface-alt)', padding: '8px 10px', borderRadius: 6 }}>
              <strong>Human Corrections ({overrides.length}):</strong>
              <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                {overrides.slice(0, 3).map((ov, i) => (
                  <li key={ov.executionId || i}>
                    {ov.override?.correctedDepartment || 'Dept unchanged'} · {ov.override?.correctedSeverity || 'Severity unchanged'}
                    {ov.override?.remarks ? ` — ${ov.override.remarks}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {saveMsg && <p role="status" style={{ margin: 0, fontSize: '0.8rem', color: '#166534' }}>{saveMsg}</p>}
          {saveErr && <p role="alert" style={{ margin: 0, fontSize: '0.8rem', color: 'var(--gov-red)' }}>{saveErr}</p>}

          {typeof onSaveOverride === 'function' && (
            <div>
              {!showOverride ? (
                <Button type="button" variant="outline" size="sm" onClick={() => setShowOverride(true)}>
                  Record Human Override
                </Button>
              ) : (
                <form onSubmit={handleSubmitOverride} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <Input
                    type="text"
                    placeholder="Corrected department (optional)"
                    value={dept}
                    onChange={(e) => setDept(e.target.value)}
                  />
                  <Input
                    type="text"
                    placeholder="Corrected category (optional)"
                    value={cat}
                    onChange={(e) => setCat(e.target.value)}
                  />
                  <Input
                    type="text"
                    placeholder="Corrected severity (optional)"
                    value={sev}
                    onChange={(e) => setSev(e.target.value)}
                  />
                  <Input
                    type="text"
                    placeholder="Officer remarks (optional)"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <Button type="submit" size="sm" disabled={saving}>
                      {saving ? 'Saving…' : 'Save Correction'}
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => setShowOverride(false)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
