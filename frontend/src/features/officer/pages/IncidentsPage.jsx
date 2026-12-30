import React, { useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  PageHeader,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableShell,
  Textarea,
} from '../../../components/ui/index.js';

function statusTone(status) {
  if (status === 'CONFIRMED') return 'success';
  if (status === 'DISMISSED') return 'danger';
  return 'warning';
}

export default function IncidentsPage({
  officer,
  complaints = [],
  departments = [],
  incidents = [],
  loading = false,
  onCreateGroup,
  onResolveGroup,
  onOpenComplaint,
  onRefresh,
}) {
  const isAdmin = officer?.role === 'ROLE_ADMIN';
  const defaultDept = isAdmin
    ? (departments[0]?.code || complaints[0]?.departmentCode || '')
    : (officer?.departmentCode || '');

  const [deptCode, setDeptCode] = useState(defaultDept);
  const [wardFilter, setWardFilter] = useState('');
  const [selectedRefs, setSelectedRefs] = useState([]);
  const [remarks, setRemarks] = useState('');
  const [formError, setFormError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const effectiveDept = isAdmin ? (deptCode || defaultDept) : (officer?.departmentCode || '');

  const eligibleComplaints = useMemo(() => {
    return complaints.filter((c) => {
      if (effectiveDept && c.departmentCode !== effectiveDept) return false;
      if (wardFilter && c.wardNumber !== Number(wardFilter)) return false;
      return true;
    });
  }, [complaints, effectiveDept, wardFilter]);

  const toggleRef = (refId) => {
    setFormError('');
    setSuccessMsg('');
    setSelectedRefs((prev) =>
      prev.includes(refId) ? prev.filter((id) => id !== refId) : [...prev, refId]
    );
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');

    if (!effectiveDept) {
      setFormError('Select a department before creating an incident group.');
      return;
    }
    if (selectedRefs.length < 2) {
      setFormError('Select at least two distinct complaints from the same department.');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await onCreateGroup({
        departmentCode: effectiveDept,
        wardNumber: wardFilter ? Number(wardFilter) : null,
        referenceIds: selectedRefs,
        remarks: remarks.trim(),
      });
      setSelectedRefs([]);
      setRemarks('');
      setSuccessMsg(
        `Incident group ${String(created?.incidentGroupId || '').slice(0, 8)} created (status: SUGGESTED). Individual complaint records remain preserved.`
      );
    } catch (err) {
      setFormError(err?.message || 'Could not create incident group.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAction = async (group, decision, referenceIds = [], actionNote = '') => {
    setFormError('');
    setSuccessMsg('');
    setIsSubmitting(true);
    try {
      await onResolveGroup(group.incidentGroupId, {
        decision,
        referenceIds,
        remarks: actionNote || `${decision} via Officer Portal`,
      });
      setSuccessMsg(`Incident group updated: ${decision}`);
    } catch (err) {
      setFormError(err?.message || `Action ${decision} failed.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const deptChoices = isAdmin
    ? departments
    : effectiveDept
      ? [{ code: effectiveDept, label: effectiveDept }]
      : [];

  return (
    <div>
      <PageHeader
        title="Incident Groups"
        description="Link related same-department grievances without merging or deleting individual citizen complaint IDs"
        actions={
          <Button variant="secondary" size="sm" onClick={onRefresh} disabled={loading || isSubmitting}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </Button>
        }
      />

      {formError && (
        <div
          role="alert"
          style={{
            padding: '10px 14px',
            marginBottom: 14,
            borderRadius: 6,
            background: 'var(--gov-red-soft)',
            color: 'var(--gov-red)',
            fontWeight: 600,
            fontSize: '0.88rem',
          }}
        >
          {formError}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          style={{
            padding: '10px 14px',
            marginBottom: 14,
            borderRadius: 6,
            background: 'var(--gov-blue-soft)',
            color: 'var(--gov-navy)',
            fontWeight: 600,
            fontSize: '0.88rem',
          }}
        >
          {successMsg}
        </div>
      )}

      <Card style={{ marginBottom: 20 }} aria-label="Create Incident Group">
        <CardHeader
          title="Create Incident Group"
          description="Select 2 or more eligible complaints in the same department (and optional ward)"
        />
        <form onSubmit={handleCreate}>
          <div className="detail-meta-grid" style={{ marginBottom: 14 }}>
            <div className="form-field" style={{ marginBottom: 0 }}>
              <label htmlFor="incident-dept" className="form-label">Department</label>
              <Select
                id="incident-dept"
                className="officer-select"
                value={effectiveDept}
                disabled={!isAdmin || isSubmitting}
                onChange={(e) => {
                  setDeptCode(e.target.value);
                  setSelectedRefs([]);
                }}
              >
                {deptChoices.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.label} ({d.code})
                  </option>
                ))}
              </Select>
            </div>
            <div className="form-field" style={{ marginBottom: 0 }}>
              <label htmlFor="incident-ward" className="form-label">Ward (optional)</label>
              <Select
                id="incident-ward"
                className="officer-select"
                value={wardFilter}
                disabled={isSubmitting}
                onChange={(e) => {
                  setWardFilter(e.target.value);
                  setSelectedRefs([]);
                }}
              >
                <option value="">All Authorized Wards</option>
                {Array.from({ length: 20 }, (_, i) => String(i + 1)).map((w) => (
                  <option key={w} value={w}>Ward {w}</option>
                ))}
              </Select>
            </div>
          </div>

          <div className="form-field">
            <span className="form-label">
              Eligible Complaints ({selectedRefs.length} selected)
            </span>
            {eligibleComplaints.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                No eligible complaints found for the selected department and ward.
              </p>
            ) : (
              <div
                style={{
                  maxHeight: 200,
                  overflowY: 'auto',
                  border: '1px solid var(--border-color)',
                  borderRadius: 6,
                  padding: 8,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                  gap: 8,
                }}
              >
                {eligibleComplaints.map((c) => {
                  const checked = selectedRefs.includes(c.referenceId);
                  return (
                    <label
                      key={c.referenceId}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 8,
                        padding: 8,
                        borderRadius: 6,
                        cursor: 'pointer',
                        background: checked ? 'var(--gov-blue-soft)' : 'var(--bg-surface-alt)',
                        fontSize: '0.84rem',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isSubmitting}
                        onChange={() => toggleRef(c.referenceId)}
                      />
                      <span>
                        <strong>{c.referenceId}</strong>
                        <div style={{ color: 'var(--text-secondary)' }}>
                          {c.category} • {c.citizenWard}
                        </div>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="incident-remarks" className="form-label">Group Remarks (optional)</label>
            <Textarea
              id="incident-remarks"
              className="officer-textarea"
              placeholder="Explain why these grievances relate to the same incident..."
              value={remarks}
              disabled={isSubmitting}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>

          <Button type="submit" variant="primary" disabled={isSubmitting || selectedRefs.length < 2}>
            {isSubmitting ? 'Creating…' : 'Create Incident Group'}
          </Button>
        </form>
      </Card>

      <Card aria-label="Existing Incident Groups">
        <CardHeader
          title={`Existing Incident Groups (${incidents.length})`}
          description="Confirm, unlink individual members, or dismiss groups"
        />
        <TableShell>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Group ID</TableHeaderCell>
                <TableHeaderCell>Scope</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Grouped Complaints</TableHeaderCell>
                <TableHeaderCell>Remarks</TableHeaderCell>
                <TableHeaderCell>Actions</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {!loading && incidents.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6}>
                    No incident groups exist in your authorized scope yet.
                  </TableCell>
                </TableRow>
              )}
              {incidents.map((g) => {
                const members = Array.isArray(g.members) ? g.members : [];
                const linkedRefs = members.filter((m) => m.linked).map((m) => m.referenceId);
                return (
                  <TableRow key={g.incidentGroupId}>
                    <TableCell>
                      <strong>{String(g.incidentGroupId).slice(0, 8)}</strong>
                    </TableCell>
                    <TableCell>
                      <div>{g.departmentCode}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {g.wardNumber != null ? `Ward ${g.wardNumber}` : 'All Wards'}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge tone={statusTone(g.status)}>{g.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {members.map((m) => (
                          <div key={m.referenceId} style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => onOpenComplaint(m.referenceId)}
                            >
                              {m.referenceId}
                            </Button>
                            {!m.linked && (
                              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                                (Unlinked)
                              </span>
                            )}
                            {m.linked && g.status !== 'DISMISSED' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={isSubmitting}
                                onClick={() => handleAction(g, 'UNLINK_COMPLAINT', [m.referenceId], `Unlinked ${m.referenceId}`)}
                              >
                                Unlink
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell style={{ maxWidth: 220, fontSize: '0.84rem' }}>
                      {g.remarks || '—'}
                    </TableCell>
                    <TableCell>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {g.status === 'SUGGESTED' && linkedRefs.length > 0 && (
                          <Button
                            variant="success"
                            size="sm"
                            disabled={isSubmitting}
                            onClick={() => handleAction(g, 'CONFIRM_GROUP', linkedRefs, 'Group confirmed')}
                          >
                            Confirm
                          </Button>
                        )}
                        {g.status !== 'DISMISSED' && (
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={isSubmitting}
                            onClick={() => handleAction(g, 'DISMISS_GROUP', [], 'Group dismissed')}
                          >
                            Dismiss
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableShell>
      </Card>
    </div>
  );
}
