import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Button,
  Card,
  CardHeader,
  Input,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableShell,
} from '../../../components/ui/index.js';

function csvCell(value) {
  const s = String(value ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export default function CollectorConsolePage({ officer, api }) {
  const allowed = officer?.role === 'ROLE_COLLECTOR' || officer?.role === 'ROLE_ADMIN';
  const [dateRange, setDateRange] = useState({ from: '', to: '' });
  const [dashState, setDashState] = useState({ status: 'loading', data: null, error: '' });
  const [escState, setEscState] = useState({ status: 'idle', items: [], error: '' });
  const [escForm, setEscForm] = useState({ referenceId: '', reason: '', busy: false, error: '', notice: '' });
  const [reloadTick, setReloadTick] = useState(0);

  const loadAll = useCallback(async (signal) => {
    if (!allowed || !api?.fetchCollectorDashboard) return;
    setDashState((p) => ({ ...p, status: 'loading', error: '' }));
    try {
      const [dash, esc] = await Promise.all([
        api.fetchCollectorDashboard({ from: dateRange.from || undefined, to: dateRange.to || undefined }, { signal }),
        api.fetchCollectorEscalations
          ? api.fetchCollectorEscalations({ signal }).catch(() => ({ items: [] }))
          : Promise.resolve({ items: [] }),
      ]);
      if (signal?.aborted) return;
      setDashState({ status: 'ready', data: dash, error: '' });
      setEscState({ status: 'ready', items: Array.isArray(esc?.items) ? esc.items : [], error: '' });
    } catch (err) {
      if (signal?.aborted || err?.kind === 'cancelled') return;
      setDashState({
        status: 'error',
        data: null,
        error: err?.message || 'Unable to load Collector executive dashboard.',
      });
    }
  }, [allowed, api, dateRange.from, dateRange.to]);

  useEffect(() => {
    const controller = new AbortController();
    loadAll(controller.signal);
    return () => controller.abort();
  }, [loadAll, reloadTick]);

  const handleExportCsv = async () => {
    try {
      const report = api.fetchCollectorReports
        ? await api.fetchCollectorReports({ from: dateRange.from || undefined, to: dateRange.to || undefined })
        : { rows: dashState.data?.departmentComparison || [] };
      const rows = Array.isArray(report?.rows) ? report.rows : [];
      const headers = ['Department ID', 'Department Code', 'Department Name', 'Status', 'Total', 'Pending', 'In Progress', 'Resolved', 'Overdue', 'SLA %', 'Officers'];
      const lines = [
        headers.map(csvCell).join(','),
        ...rows.map((r) => [
          r.departmentId,
          r.departmentCode,
          r.departmentName,
          r.status,
          r.total ?? 0,
          r.pending ?? 0,
          r.inProgress ?? 0,
          r.resolved ?? 0,
          r.overdue ?? 0,
          r.slaCompliancePct ?? 100,
          r.assignedOfficers ?? 0,
        ].map(csvCell).join(',')),
      ];
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nanded-sevasetu-collector-report-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      // Keep UI calm; export is optional convenience.
    }
  };

  const handleEscalate = async (e) => {
    e.preventDefault();
    const ref = escForm.referenceId.trim();
    const reason = escForm.reason.trim();
    if (!ref || reason.length < 5) {
      setEscForm((p) => ({ ...p, error: 'Reference ID and escalation reason (min 5 chars) are required.' }));
      return;
    }
    setEscForm((p) => ({ ...p, busy: true, error: '', notice: '' }));
    try {
      await api.submitCollectorEscalation(ref, { reason, targetTier: 'ADMIN_ESCALATED' });
      setEscForm({
        referenceId: '',
        reason: '',
        busy: false,
        error: '',
        notice: `Escalation request recorded for ${ref}. Original ownership and status preserved.`,
      });
      setReloadTick((n) => n + 1);
    } catch (err) {
      setEscForm((p) => ({ ...p, busy: false, error: err?.message || 'Escalation request failed.' }));
    }
  };

  if (!allowed) {
    return (
      <Card role="alert">
        <CardHeader
          title="Collector / Executive Access Required"
          description="Only ROLE_COLLECTOR or ROLE_ADMIN accounts may access the Nanded SevaSetu Collector Oversight Portal."
        />
      </Card>
    );
  }

  const kpis = dashState.data?.kpis || {};
  const departments = Array.isArray(dashState.data?.departmentComparison)
    ? dashState.data.departmentComparison
    : [];
  const criticalIssues = Array.isArray(dashState.data?.criticalIssues)
    ? dashState.data.criticalIssues
    : [];

  return (
    <div className="collector-console-page">
      <PageHeader
        title="Nanded SevaSetu — Collector Executive Portal"
        description="Consolidated municipal oversight, department performance comparison, SLA violations, and escalation monitoring (read-only complaint access)"
        action={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button type="button" variant="outline" onClick={handleExportCsv}>
              Export Compliance CSV
            </Button>
            <Button type="button" onClick={() => setReloadTick((n) => n + 1)}>
              Refresh
            </Button>
          </div>
        }
      />

      <div className="hotspot-privacy-banner" role="status">
        <strong>Executive Oversight Policy:</strong> This workspace provides district/municipal read-only oversight across all{' '}
        <strong>{kpis.activeDepartments ?? departments.length}</strong> active departments. Complaint statuses and officer assignments cannot be edited directly here; use upward escalation to flag matters for Admin action.
      </div>

      <Card className="hotspot-filter-card">
        <div className="hotspot-filter-grid">
          <Input
            type="date"
            aria-label="Collector filter from date"
            value={dateRange.from}
            onChange={(e) => setDateRange((p) => ({ ...p, from: e.target.value }))}
          />
          <Input
            type="date"
            aria-label="Collector filter to date"
            value={dateRange.to}
            onChange={(e) => setDateRange((p) => ({ ...p, to: e.target.value }))}
          />
          <div className="hotspot-filter-actions">
            <Button type="button" variant="outline" onClick={() => setDateRange({ from: '', to: '' })}>
              All Time
            </Button>
          </div>
        </div>
      </Card>

      {dashState.status === 'error' && (
        <Card className="hotspot-error-card" role="alert">
          <div className="hotspot-error-row">
            <span>{dashState.error}</span>
            <Button type="button" variant="outline" onClick={() => setReloadTick((n) => n + 1)}>Retry</Button>
          </div>
        </Card>
      )}

      <div className="hotspot-kpi-strip" aria-label="Collector executive KPIs">
        <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Active Departments</span><strong className="hotspot-kpi-value">{kpis.activeDepartments ?? '—'}</strong></Card>
        <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Total Complaints</span><strong className="hotspot-kpi-value">{kpis.totalComplaints ?? '—'}</strong></Card>
        <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Pending</span><strong className="hotspot-kpi-value">{kpis.pendingComplaints ?? '—'}</strong></Card>
        <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Overdue (SLA Violation)</span><strong className="hotspot-kpi-value is-risk">{kpis.overdueComplaints ?? '—'}</strong></Card>
        <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Reopened Disputes</span><strong className="hotspot-kpi-value is-risk">{kpis.reopenedComplaints ?? '—'}</strong></Card>
        <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Overall SLA Compliance</span><strong className="hotspot-kpi-value">{kpis.overallSlaCompliancePct != null ? `${kpis.overallSlaCompliancePct}%` : '—'}</strong></Card>
      </div>

      <Card style={{ marginBottom: 16 }} aria-label="Department performance comparison chart">
        <CardHeader title="Department Performance Comparison" description="Pending vs resolved vs overdue complaints across registered departments" />
        {departments.length === 0 ? (
          <p className="hotspot-muted">No department metrics loaded yet.</p>
        ) : (
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={departments} margin={{ top: 8, right: 12, bottom: 48 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="departmentCode" interval={0} angle={-25} textAnchor="end" height={72} tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="pending" name="Pending" fill="#E8740C" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill="#1B7A43" radius={[4, 4, 0, 0]} />
                <Bar dataKey="overdue" name="Overdue" fill="#C0392B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <div className="hotspot-panels-grid" style={{ marginBottom: 16 }}>
        <Card>
          <CardHeader title="Critical & Long-Pending Issues" description="Overdue, critical severity, or human-attention flagged complaints" />
          <TableShell>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Reference</TableHeaderCell>
                  <TableHeaderCell>Department</TableHeaderCell>
                  <TableHeaderCell>Severity</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell>Flag</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {criticalIssues.length === 0 && (
                  <TableRow><TableCell colSpan={5}>No critical or overdue complaints right now.</TableCell></TableRow>
                )}
                {criticalIssues.map((c) => (
                  <TableRow key={c.referenceId}>
                    <TableCell><strong>{c.referenceId}</strong></TableCell>
                    <TableCell>{c.departmentCode}</TableCell>
                    <TableCell>{c.severity}</TableCell>
                    <TableCell>{c.status}</TableCell>
                    <TableCell>{c.overdue ? 'OVERDUE' : c.humanAttentionRequired ? 'ATTENTION' : 'CRITICAL'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableShell>
        </Card>

        <Card>
          <CardHeader title="Flag Matter for Admin Intervention" description="Records an audited upward escalation without altering complaint ownership or status" />
          <form className="recurrence-review-form" onSubmit={handleEscalate}>
            <Input
              type="text"
              aria-label="Complaint reference ID to escalate"
              placeholder="Complaint Reference ID (e.g. NMC-2026-000005)"
              value={escForm.referenceId}
              onChange={(e) => setEscForm((p) => ({ ...p, referenceId: e.target.value }))}
              required
            />
            <Input
              type="text"
              aria-label="Collector escalation reason"
              placeholder="Administrative escalation note (5–400 chars)"
              value={escForm.reason}
              onChange={(e) => setEscForm((p) => ({ ...p, reason: e.target.value }))}
              required
            />
            <Button type="submit" disabled={escForm.busy}>
              {escForm.busy ? 'Escalating…' : 'Escalate to Admin Oversight'}
            </Button>
            {escForm.error && <p role="alert" style={{ color: 'var(--gov-red)', margin: 0 }}>{escForm.error}</p>}
            {escForm.notice && <p role="status" style={{ color: 'var(--gov-green)', margin: 0 }}>{escForm.notice}</p>}
          </form>

          <div style={{ marginTop: 14 }}>
            <strong className="recurrence-subhead">Recent Escalations ({escState.items.length})</strong>
            <ul className="timeline-list">
              {escState.items.slice(0, 6).map((ev) => (
                <li key={ev.executionId || ev.referenceId} className="timeline-item">
                  <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                    {ev.referenceId} · {ev.escalationTier}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {ev.actorRole} · {ev.createdAt ? ev.createdAt.slice(0, 16).replace('T', ' ') : '—'}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Consolidated Department Compliance Report" description="Live non-PII metrics across all registered departments" />
        <TableShell>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>ID</TableHeaderCell>
                <TableHeaderCell>Department</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Total</TableHeaderCell>
                <TableHeaderCell>Pending</TableHeaderCell>
                <TableHeaderCell>In Progress</TableHeaderCell>
                <TableHeaderCell>Resolved</TableHeaderCell>
                <TableHeaderCell>Overdue</TableHeaderCell>
                <TableHeaderCell>SLA %</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {departments.length === 0 && (
                <TableRow><TableCell colSpan={9}>No department records available.</TableCell></TableRow>
              )}
              {departments.map((d) => (
                <TableRow key={d.departmentCode}>
                  <TableCell>{d.departmentId}</TableCell>
                  <TableCell><strong>{d.departmentName}</strong></TableCell>
                  <TableCell>{d.status}</TableCell>
                  <TableCell>{d.total ?? 0}</TableCell>
                  <TableCell>{d.pending ?? 0}</TableCell>
                  <TableCell>{d.inProgress ?? 0}</TableCell>
                  <TableCell>{d.resolved ?? 0}</TableCell>
                  <TableCell>{d.overdue ?? 0}</TableCell>
                  <TableCell>{d.slaCompliancePct ?? 100}%</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableShell>
      </Card>
    </div>
  );
}
