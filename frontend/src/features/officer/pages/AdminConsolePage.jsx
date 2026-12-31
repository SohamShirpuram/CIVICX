import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  CardHeader,
  Input,
  PageHeader,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableShell,
} from '../../../components/ui/index.js';
import ComplaintTable from '../components/ComplaintTable.jsx';
import RecurrenceInsightsPanel from '../components/RecurrenceInsightsPanel.jsx';
import SLATimer from '../components/SLATimer.jsx';
import { normalizeSlaAnalytics } from '../utils/slaHelpers.js';
import {
  fetchAdminDepartmentCoverage,
  provisionDevDepartmentAccounts,
} from '../../../api/staffApi.js';
import AnalyticsPage from './AnalyticsPage.jsx';

const ADMIN_TABS = [
  { id: 'overview', label: 'Overview & Departments' },
  { id: 'departments', label: 'Department Management' },
  { id: 'queue', label: 'All-Dept Queue' },
  { id: 'hotspots', label: 'Hotspots & Recurrence' },
  { id: 'escalations', label: 'SLA & Escalations' },
  { id: 'staff', label: 'Officers & Supervisors' },
  { id: 'documents', label: 'Document Verification' },
  { id: 'analytics', label: 'Analytics' },
];

export default function AdminConsolePage({
  officer,
  complaints = [],
  departments = [],
  analytics = null,
  api,
  onOpenComplaint,
  onOpenLegacyAdmin,
}) {
  const isAdmin = officer?.role === 'ROLE_ADMIN';
  const [tab, setTab] = useState('overview');
  const [deptFilter, setDeptFilter] = useState('All');
  const [wardFilter, setWardFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [fromDateFilter, setFromDateFilter] = useState('');
  const [toDateFilter, setToDateFilter] = useState('');
  const [tierFilter, setTierFilter] = useState('ALL');

  const [escalationsState, setEscalationsState] = useState({ status: 'idle', data: null, error: '' });
  const [slaAnalyticsState, setSlaAnalyticsState] = useState({ status: 'idle', data: normalizeSlaAnalytics(null), error: '' });
  const [reopenedState, setReopenedState] = useState({ status: 'idle', items: [], error: '' });
  const [escHistoryState, setEscHistoryState] = useState({ status: 'idle', items: [], error: '' });
  const [usersState, setUsersState] = useState({ status: 'idle', items: [], error: '' });
  const [coverageState, setCoverageState] = useState({ status: 'idle', data: null, error: '' });
  const [devProvisionState, setDevProvisionState] = useState({ busy: false, error: '', report: null });
  const [newStaff, setNewStaff] = useState({
    fullName: '',
    email: '',
    role: 'ROLE_OFFICER',
    departmentCode: departments[0]?.code || 'WATER_SUPPLY',
    wardScope: '1,2,3,4',
  });
  const [createStatus, setCreateStatus] = useState({ busy: false, error: '', activationLink: '' });
  const [reissueTarget, setReissueTarget] = useState(null);
  const [reissueReason, setReissueReason] = useState('');
  const [reissueError, setReissueError] = useState('');
  const [docState, setDocState] = useState({ status: 'idle', summary: null, items: [], error: '' });
  const [docReviewTarget, setDocReviewTarget] = useState(null);
  const [docReviewAction, setDocReviewAction] = useState('REQUEST_CLARIFICATION');
  const [docReviewReason, setDocReviewReason] = useState('');
  const [docReviewError, setDocReviewError] = useState('');
  const [guruSummaryState, setGuruSummaryState] = useState({ status: 'idle', data: null, error: '' });
  const [adminDashState, setAdminDashState] = useState({ status: 'idle', data: null, error: '' });
  const [adminDeptsState, setAdminDeptsState] = useState({ status: 'idle', items: [], error: '' });
  const [deptForm, setDeptForm] = useState({
    departmentId: '',
    departmentName: '',
    serviceScope: '',
    busy: false,
    error: '',
    notice: '',
  });

  const deptCodes = useMemo(
    () =>
      departments.length > 0
        ? departments.map((d) => d.code)
        : [...new Set(complaints.map((c) => c.departmentCode).filter(Boolean))],
    [departments, complaints]
  );

  // Sync default department when department catalog finishes loading.
  useEffect(() => {
    if (deptCodes.length > 0 && !deptCodes.includes(newStaff.departmentCode)) {
      setNewStaff((prev) => ({ ...prev, departmentCode: deptCodes[0] }));
    }
  }, [deptCodes, newStaff.departmentCode]);

  const loadEscalations = useCallback(async (signal) => {
    if (!isAdmin || !api?.fetchSlaEscalations) return;
    setEscalationsState((prev) => ({ ...prev, status: 'loading', error: '' }));
    try {
      const deptParam = deptFilter === 'All' ? '' : deptFilter;
      const [res, slaRes, reopenedRes, historyRes] = await Promise.all([
        api.fetchSlaEscalations(
          {
            tier: tierFilter === 'ALL' ? '' : tierFilter,
            departmentCode: deptParam,
          },
          { signal }
        ),
        api.fetchAdminSlaAnalytics
          ? api.fetchAdminSlaAnalytics({ departmentCode: deptParam }, { signal }).catch(() => null)
          : Promise.resolve(null),
        api.fetchAdminReopenedComplaints
          ? api.fetchAdminReopenedComplaints({ departmentCode: deptParam, page: 0, size: 20 }, { signal }).catch(() => null)
          : Promise.resolve(null),
        api.fetchAdminEscalationHistory
          ? api.fetchAdminEscalationHistory({ departmentCode: deptParam, page: 0, size: 20 }, { signal }).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (signal?.aborted) return;
      setEscalationsState({ status: 'ready', data: res, error: '' });
      if (slaRes) {
        setSlaAnalyticsState({ status: 'ready', data: normalizeSlaAnalytics(slaRes), error: '' });
      }
      if (reopenedRes) {
        setReopenedState({ status: 'ready', items: Array.isArray(reopenedRes.items) ? reopenedRes.items : [], error: '' });
      }
      if (historyRes) {
        setEscHistoryState({ status: 'ready', items: Array.isArray(historyRes.items) ? historyRes.items : [], error: '' });
      }
    } catch (err) {
      if (signal?.aborted || err?.kind === 'cancelled') return;
      setEscalationsState({
        status: 'error',
        data: null,
        error: err?.message || 'SLA escalations endpoint is currently unavailable.',
      });
    }
  }, [api, deptFilter, isAdmin, tierFilter]);

  const loadUsers = useCallback(async (signal) => {
    if (!isAdmin || !api?.fetchAdminUsers) return;
    setUsersState((prev) => ({ ...prev, status: 'loading', error: '' }));
    try {
      const res = await api.fetchAdminUsers({ page: 0, size: 100 }, { signal });
      if (signal?.aborted) return;
      setUsersState({ status: 'ready', items: Array.isArray(res?.items) ? res.items : [], error: '' });
    } catch (err) {
      if (signal?.aborted || err?.kind === 'cancelled') return;
      setUsersState({
        status: 'error',
        items: [],
        error: err?.message || 'Failed to load staff directory.',
      });
    }
  }, [api, isAdmin]);

  const loadDocuments = useCallback(async (signal) => {
    if (!isAdmin || !api?.fetchDocumentVerificationSummary || !api?.fetchStaffDocumentVerifications) return;
    setDocState((prev) => ({ ...prev, status: 'loading', error: '' }));
    try {
      const [summary, listRes] = await Promise.all([
        api.fetchDocumentVerificationSummary({ signal }),
        api.fetchStaffDocumentVerifications({ signal }),
      ]);
      if (signal?.aborted) return;
      setDocState({
        status: 'ready',
        summary,
        items: Array.isArray(listRes?.items) ? listRes.items : [],
        error: '',
      });
    } catch (err) {
      if (signal?.aborted || err?.kind === 'cancelled') return;
      setDocState({
        status: 'error',
        summary: null,
        items: [],
        error: err?.message || 'Document verification API is currently unavailable.',
      });
    }
  }, [api, isAdmin]);

  const loadGuruSummary = useCallback(async (signal) => {
    if (!isAdmin || !api?.fetchGuruAiSummary) return;
    setGuruSummaryState((prev) => ({ ...prev, status: 'loading', error: '' }));
    try {
      const res = await api.fetchGuruAiSummary({ signal });
      if (signal?.aborted) return;
      setGuruSummaryState({ status: 'ready', data: res || null, error: '' });
    } catch (err) {
      if (signal?.aborted || err?.kind === 'cancelled') return;
      setGuruSummaryState({ status: 'error', data: null, error: err?.message || 'GURU AI summary unavailable.' });
    }
  }, [isAdmin, api]);

  const loadAdminDashboard = useCallback(async (signal) => {
    if (!isAdmin || !api?.fetchAdminDashboard) return;
    setAdminDashState((p) => ({ ...p, status: 'loading', error: '' }));
    try {
      const res = await api.fetchAdminDashboard({}, { signal });
      if (signal?.aborted) return;
      setAdminDashState({ status: 'ready', data: res, error: '' });
    } catch (err) {
      if (signal?.aborted || err?.kind === 'cancelled') return;
      setAdminDashState({ status: 'error', data: null, error: err?.message || 'Admin dashboard API unavailable.' });
    }
  }, [api, isAdmin]);

  const loadAdminDepartments = useCallback(async (signal) => {
    if (!isAdmin || !api?.fetchAdminDepartments) return;
    setAdminDeptsState((p) => ({ ...p, status: 'loading', error: '' }));
    try {
      const res = await api.fetchAdminDepartments({ signal });
      if (signal?.aborted) return;
      setAdminDeptsState({ status: 'ready', items: Array.isArray(res?.items) ? res.items : [], error: '' });
    } catch (err) {
      if (signal?.aborted || err?.kind === 'cancelled') return;
      setAdminDeptsState({ status: 'error', items: [], error: err?.message || 'Unable to load departments.' });
    }
  }, [api, isAdmin]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    const controller = new AbortController();
    if (tab === 'overview') {
      loadAdminDashboard(controller.signal);
    }
    if (tab === 'departments') {
      loadAdminDepartments(controller.signal);
    }
    if (tab === 'escalations' || tab === 'overview') {
      loadEscalations(controller.signal);
    }
    if (tab === 'staff') {
      loadUsers(controller.signal);
    }
    if (tab === 'documents') {
      loadDocuments(controller.signal);
    }
    if (tab === 'analytics') {
      loadGuruSummary(controller.signal);
    }
    return () => controller.abort();
  }, [isAdmin, tab, loadAdminDashboard, loadAdminDepartments, loadEscalations, loadUsers, loadDocuments, loadGuruSummary]);

  useEffect(() => {
    if (!isAdmin || tab !== 'staff') return undefined;
    const controller = new AbortController();
    setCoverageState((p) => ({ ...p, status: 'loading', error: '' }));
    fetchAdminDepartmentCoverage({ signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          setCoverageState({ status: 'ready', data: res || null, error: '' });
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted && err?.kind !== 'cancelled') {
          setCoverageState({ status: 'error', data: null, error: err?.message || 'Coverage check unavailable.' });
        }
      });
    return () => controller.abort();
  }, [isAdmin, tab, createStatus.activationLink]);

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    if (!deptForm.departmentId.trim() || !deptForm.departmentName.trim() || !deptForm.serviceScope.trim()) {
      setDeptForm((p) => ({ ...p, error: 'Department ID, name, and service scope are required.' }));
      return;
    }
    setDeptForm((p) => ({ ...p, busy: true, error: '', notice: '' }));
    try {
      await api.createAdminDepartment({
        departmentId: deptForm.departmentId.trim().toUpperCase(),
        departmentName: deptForm.departmentName.trim(),
        serviceScope: deptForm.serviceScope.trim(),
      });
      setDeptForm({
        departmentId: '',
        departmentName: '',
        serviceScope: '',
        busy: false,
        error: '',
        notice: 'Department created in database and immediately available across the unified portal.',
      });
      await loadAdminDepartments();
    } catch (err) {
      setDeptForm((p) => ({ ...p, busy: false, error: err?.message || 'Failed to create department.' }));
    }
  };

  const handleToggleDepartmentStatus = async (dept) => {
    const nextStatus = dept.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await api.updateAdminDepartmentStatus(dept.departmentId, { status: nextStatus, reason: 'Admin portal toggle' });
      await loadAdminDepartments();
    } catch (err) {
      setAdminDeptsState((p) => ({ ...p, error: err?.message || 'Unable to update department status.' }));
    }
  };

  const categoryOptions = useMemo(
    () => [...new Set(complaints.map((c) => c.category).filter((v) => v && v !== '—'))].sort(),
    [complaints]
  );

  const scopedComplaints = useMemo(
    () =>
      complaints.filter((c) => {
        if (deptFilter !== 'All' && c.departmentCode !== deptFilter) return false;
        if (wardFilter !== 'All' && String(c.wardNumber) !== String(wardFilter)) return false;
        if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
        if (priorityFilter !== 'All' && c.rawSeverity !== priorityFilter) return false;
        if (statusFilter !== 'All' && c.rawStatus !== statusFilter) return false;
        const subDate = c.submittedDate && c.submittedDate !== '—' ? c.submittedDate : '';
        if (fromDateFilter && (!subDate || subDate < fromDateFilter)) return false;
        if (toDateFilter && (!subDate || subDate > toDateFilter)) return false;
        return true;
      }),
    [complaints, deptFilter, wardFilter, categoryFilter, priorityFilter, statusFilter, fromDateFilter, toDateFilter]
  );

  const deptStats = useMemo(() => {
    const map = new Map();
    for (const code of deptCodes) {
      map.set(code, { department: code, total: 0, active: 0, resolved: 0, slaAtRisk: 0, humanAttention: 0 });
    }
    for (const c of complaints) {
      const key = c.departmentCode || 'UNASSIGNED';
      if (!map.has(key)) {
        map.set(key, { department: key, total: 0, active: 0, resolved: 0, slaAtRisk: 0, humanAttention: 0 });
      }
      const bucket = map.get(key);
      bucket.total += 1;
      const isClosed = c.rawStatus === 'RESOLVED' || c.rawStatus === 'REJECTED';
      if (c.rawStatus === 'RESOLVED') bucket.resolved += 1;
      if (!isClosed) {
        bucket.active += 1;
        if (c.slaHoursRemaining != null && c.slaHoursRemaining <= 24) bucket.slaAtRisk += 1;
      }
      if (c.humanAttentionRequired) bucket.humanAttention += 1;
    }
    return [...map.values()].sort((a, b) => b.active - a.active || b.total - a.total);
  }, [complaints, deptCodes]);

  const handleTabKeyDown = (e, currentIdx) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    let nextIdx = currentIdx;
    if (e.key === 'ArrowRight') nextIdx = (currentIdx + 1) % ADMIN_TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + ADMIN_TABS.length) % ADMIN_TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = ADMIN_TABS.length - 1;
    setTab(ADMIN_TABS[nextIdx].id);
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    const wards = newStaff.wardScope
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 20);
    if (newStaff.role === 'ROLE_OFFICER' && wards.length === 0) {
      setCreateStatus({
        busy: false,
        error: 'At least one valid ward number (1–20) is required for ROLE_OFFICER.',
        activationLink: '',
      });
      return;
    }
    setCreateStatus({ busy: true, error: '', activationLink: '' });
    try {
      const res = await api.createAdminUser({
        fullName: newStaff.fullName.trim(),
        email: newStaff.email.trim(),
        role: newStaff.role,
        departmentCode: newStaff.role === 'ROLE_ADMIN' ? null : newStaff.departmentCode,
        wardScope: newStaff.role === 'ROLE_OFFICER' ? [...new Set(wards)] : [],
      });
      // Transient React state only — never persisted to Web Storage or logged.
      setCreateStatus({
        busy: false,
        error: '',
        activationLink: res?.activation?.activationLink || 'Account created (activation issued).',
      });
      setNewStaff((prev) => ({ ...prev, fullName: '', email: '' }));
      await loadUsers();
    } catch (err) {
      setCreateStatus({
        busy: false,
        error: err?.message || 'Unable to create staff account.',
        activationLink: '',
      });
    }
  };

  const handleProvisionDevDepartments = async () => {
    setDevProvisionState({ busy: true, error: '', report: null });
    try {
      // One-time transient React state only — never written to Web Storage or logged.
      const report = await provisionDevDepartmentAccounts();
      setDevProvisionState({ busy: false, error: '', report: report || null });
      const freshCoverage = await fetchAdminDepartmentCoverage();
      setCoverageState({ status: 'ready', data: freshCoverage || null, error: '' });
      await loadUsers();
    } catch (err) {
      setDevProvisionState({
        busy: false,
        error: err?.message || 'Development department provisioning is unavailable.',
        report: null,
      });
    }
  };

  const handleToggleAccountStatus = async (user) => {
    const nextStatus = user.accountStatus === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    setUsersState((prev) => ({ ...prev, error: '' }));
    try {
      await api.updateAdminUser(user.staffId, {
        accountStatus: nextStatus,
        version: user.version,
      });
      await loadUsers();
    } catch (err) {
      setUsersState((prev) => ({
        ...prev,
        error:
          err?.code === 'STALE_VERSION'
            ? 'This staff account was updated elsewhere. Refreshing directory.'
            : err?.message || 'Failed to update staff account status.',
      }));
    }
  };

  const handleConfirmReissue = async (e) => {
    e.preventDefault();
    if (!reissueTarget) return;
    const trimmed = reissueReason.trim();
    if (trimmed.length < 5 || trimmed.length > 500) {
      setReissueError('Reason must be between 5 and 500 characters.');
      return;
    }
    setReissueError('');
    try {
      const res = await api.reissueAdminActivation(reissueTarget.staffId, {
        version: reissueTarget.version,
        reason: trimmed,
      });
      // Transient React state only — never persisted to Web Storage or logged.
      setCreateStatus({
        busy: false,
        error: '',
        activationLink: res?.activation?.activationLink || '',
      });
      setReissueTarget(null);
      setReissueReason('');
      await loadUsers();
    } catch (err) {
      setReissueError(err?.message || 'Could not reissue activation link.');
    }
  };

  const handleSubmitDocReview = async (e) => {
    e.preventDefault();
    if (!docReviewTarget) return;
    if (docReviewReason.trim().length < 5) {
      setDocReviewError('A review reason of at least 5 characters is required.');
      return;
    }
    setDocReviewError('');
    try {
      await api.reviewStaffDocumentVerification(docReviewTarget.verificationId, {
        actionType: docReviewAction,
        reason: docReviewReason.trim(),
      });
      setDocReviewTarget(null);
      setDocReviewReason('');
      await loadDocuments();
    } catch (err) {
      setDocReviewError(err?.message || 'Failed to record document review decision.');
    }
  };

  if (!isAdmin) {
    return (
      <Card role="alert">
        <CardHeader
          title="Administrator Access Required"
          description="Only ROLE_ADMIN accounts may access the consolidated municipal Admin Portal."
        />
      </Card>
    );
  }

  const escalationsReady = escalationsState.status === 'ready' && Boolean(escalationsState.data?.counts);
  const escCounts = escalationsReady
    ? escalationsState.data.counts
    : { breached: null, adminEscalated: null, supervisorEscalated: null, officerWarning: null };

  return (
    <div className="admin-console-page">
      <PageHeader
        title="Municipal Admin Portal"
        description="Consolidated cross-department governance, staff management, routing oversight, and SLA escalations"
        action={
          typeof onOpenLegacyAdmin === 'function' ? (
            <Button type="button" variant="outline" onClick={onOpenLegacyAdmin}>
              Policy CSVs, Datasets &amp; AI Audit →
            </Button>
          ) : null
        }
      />

      <div className="admin-tab-bar" role="tablist" aria-label="Admin Portal sections">
        {ADMIN_TABS.map((item, idx) => (
          <button
            key={item.id}
            id={`admin-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            aria-controls={`admin-panel-${item.id}`}
            tabIndex={tab === item.id ? 0 : -1}
            className={`admin-tab-btn ${tab === item.id ? 'active' : ''}`}
            onClick={() => setTab(item.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div
          id="admin-panel-overview"
          role="tabpanel"
          aria-labelledby="admin-tab-overview"
          className="admin-tab-panel"
        >
          <div className="hotspot-kpi-strip" aria-label="All-department KPIs">
            <Card className="hotspot-kpi-card">
              <span className="hotspot-kpi-label">Registered Departments</span>
              <strong className="hotspot-kpi-value">
                {adminDashState.data?.kpis?.activeDepartments ?? deptCodes.length}
              </strong>
            </Card>
            <Card className="hotspot-kpi-card">
              <span className="hotspot-kpi-label">Registered Citizens</span>
              <strong className="hotspot-kpi-value">
                {adminDashState.data?.kpis?.totalRegisteredCitizens ?? '—'}
              </strong>
            </Card>
            <Card className="hotspot-kpi-card">
              <span className="hotspot-kpi-label">Total Complaints</span>
              <strong className="hotspot-kpi-value">
                {adminDashState.data?.kpis?.totalComplaints ?? complaints.length}
              </strong>
            </Card>
            <Card className="hotspot-kpi-card">
              <span className="hotspot-kpi-label">Active Officers</span>
              <strong className="hotspot-kpi-value">
                {adminDashState.data?.kpis?.activeOfficers ?? '—'}
              </strong>
            </Card>
            <Card className="hotspot-kpi-card">
              <span className="hotspot-kpi-label">Overall SLA Compliance</span>
              <strong className="hotspot-kpi-value">
                {adminDashState.data?.kpis?.overallSlaCompliancePct != null
                  ? `${adminDashState.data.kpis.overallSlaCompliancePct}%`
                  : '—'}
              </strong>
            </Card>
            <Card className="hotspot-kpi-card">
              <span className="hotspot-kpi-label">L3 Admin Escalated</span>
              <strong className="hotspot-kpi-value is-risk">
                {escalationsReady ? escCounts.adminEscalated : '—'}
              </strong>
            </Card>
          </div>

          {escalationsState.status === 'error' && (
            <div className="hotspot-privacy-banner" role="status">
              <strong>Note:</strong> SLA escalation summary is currently unavailable ({escalationsState.error}). Showing <strong>—</strong> rather than an unverified count.
            </div>
          )}

          <Card>
            <CardHeader
              title="Department-Wise Complaint Statistics"
              description="Live cross-department summary (select a department to inspect its queue)"
            />
            <TableShell>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Department</TableHeaderCell>
                    <TableHeaderCell>Total</TableHeaderCell>
                    <TableHeaderCell>Active</TableHeaderCell>
                    <TableHeaderCell>Resolved</TableHeaderCell>
                    <TableHeaderCell>SLA ≤ 24h</TableHeaderCell>
                    <TableHeaderCell>Human Attention</TableHeaderCell>
                    <TableHeaderCell>Action</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {deptStats.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7}>No department records loaded yet.</TableCell>
                    </TableRow>
                  )}
                  {deptStats.map((row) => (
                    <TableRow key={row.department}>
                      <TableCell><strong>{row.department}</strong></TableCell>
                      <TableCell>{row.total}</TableCell>
                      <TableCell>{row.active}</TableCell>
                      <TableCell>{row.resolved}</TableCell>
                      <TableCell>{row.slaAtRisk}</TableCell>
                      <TableCell>{row.humanAttention}</TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setDeptFilter(row.department);
                            setTab('queue');
                          }}
                        >
                          View Queue
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableShell>
          </Card>
        </div>
      )}

      {tab === 'departments' && (
        <div
          id="admin-panel-departments"
          role="tabpanel"
          aria-labelledby="admin-tab-departments"
          className="admin-tab-panel"
        >
          <Card style={{ marginBottom: 16 }}>
            <CardHeader
              title="Register New Municipal Department"
              description="Creates a DB-backed department entry immediately available through the reusable Officer Portal architecture (no separate frontend app required)"
            />
            <form className="hotspot-filter-grid" onSubmit={handleCreateDepartment}>
              <Input
                type="text"
                aria-label="New department ID"
                placeholder="Dept ID (e.g. D029)"
                value={deptForm.departmentId}
                onChange={(e) => setDeptForm((p) => ({ ...p, departmentId: e.target.value }))}
                required
              />
              <Input
                type="text"
                aria-label="New department name"
                placeholder="Official Department Name"
                value={deptForm.departmentName}
                onChange={(e) => setDeptForm((p) => ({ ...p, departmentName: e.target.value }))}
                required
              />
              <Input
                type="text"
                aria-label="New department scope"
                placeholder="Service Scope Description"
                value={deptForm.serviceScope}
                onChange={(e) => setDeptForm((p) => ({ ...p, serviceScope: e.target.value }))}
                required
              />
              <Button type="submit" disabled={deptForm.busy}>
                {deptForm.busy ? 'Saving…' : 'Create Department'}
              </Button>
            </form>
            {deptForm.error && <p role="alert" style={{ color: 'var(--gov-red)', marginTop: 8 }}>{deptForm.error}</p>}
            {deptForm.notice && <p role="status" style={{ color: 'var(--gov-green)', marginTop: 8 }}>{deptForm.notice}</p>}
          </Card>

          <Card>
            <CardHeader
              title={`Registered Departments (${adminDeptsState.items.length})`}
              description="Dynamic inventory merging canonical municipal catalog and database-backed departments"
              action={<Button type="button" variant="outline" size="sm" onClick={() => loadAdminDepartments()}>Refresh</Button>}
            />
            {adminDeptsState.error && <p role="alert" style={{ color: 'var(--gov-red)', marginBottom: 8 }}>{adminDeptsState.error}</p>}
            <TableShell>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>ID</TableHeaderCell>
                    <TableHeaderCell>Code</TableHeaderCell>
                    <TableHeaderCell>Department Name</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell>Categories</TableHeaderCell>
                    <TableHeaderCell>Officers</TableHeaderCell>
                    <TableHeaderCell>Complaints</TableHeaderCell>
                    <TableHeaderCell>SLA %</TableHeaderCell>
                    <TableHeaderCell>Action</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {adminDeptsState.status === 'loading' && (
                    <TableRow><TableCell colSpan={9}>Loading departments…</TableCell></TableRow>
                  )}
                  {adminDeptsState.status !== 'loading' && adminDeptsState.items.length === 0 && (
                    <TableRow><TableCell colSpan={9}>No departments returned.</TableCell></TableRow>
                  )}
                  {adminDeptsState.items.map((d) => (
                    <TableRow key={`${d.departmentId}-${d.departmentCode}`}>
                      <TableCell>{d.departmentId}</TableCell>
                      <TableCell><strong>{d.departmentCode}</strong></TableCell>
                      <TableCell>{d.departmentName}</TableCell>
                      <TableCell>{d.status}</TableCell>
                      <TableCell>{d.categoryCount ?? 0}</TableCell>
                      <TableCell>{d.assignedOfficers ?? 0}</TableCell>
                      <TableCell>{d.total ?? 0}</TableCell>
                      <TableCell>{d.slaCompliancePct ?? 100}%</TableCell>
                      <TableCell>
                        {d.dbBacked ? (
                          <Button type="button" variant="outline" size="sm" onClick={() => handleToggleDepartmentStatus(d)}>
                            {d.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                          </Button>
                        ) : (
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Catalog</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableShell>
          </Card>
        </div>
      )}

      {tab === 'queue' && (
        <div
          id="admin-panel-queue"
          role="tabpanel"
          aria-labelledby="admin-tab-queue"
          className="admin-tab-panel"
        >
          <Card className="hotspot-filter-card">
            <div className="hotspot-filter-grid">
              <Select
                aria-label="Filter queue by department"
                className="officer-select"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
              >
                <option value="All">All Departments</option>
                {deptCodes.map((code) => (
                  <option key={code} value={code}>{code}</option>
                ))}
              </Select>
              <Select
                aria-label="Filter queue by ward"
                className="officer-select"
                value={wardFilter}
                onChange={(e) => setWardFilter(e.target.value)}
              >
                <option value="All">All Wards (1–20)</option>
                {Array.from({ length: 20 }, (_, i) => i + 1).map((w) => (
                  <option key={w} value={String(w)}>Ward {w}</option>
                ))}
              </Select>
              <Select
                aria-label="Filter queue by category"
                className="officer-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="All">All Categories</option>
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </Select>
              <Select
                aria-label="Filter queue by priority"
                className="officer-select"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
              >
                <option value="All">All Priorities</option>
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </Select>
              <Select
                aria-label="Filter queue by status"
                className="officer-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All Statuses</option>
                <option value="SUBMITTED">Submitted</option>
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="ASSIGNED">Assigned</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="RESOLVED">Resolved</option>
                <option value="REJECTED">Rejected</option>
              </Select>
              <Input
                type="date"
                aria-label="Filter queue from date"
                value={fromDateFilter}
                onChange={(e) => setFromDateFilter(e.target.value)}
              />
              <Input
                type="date"
                aria-label="Filter queue to date"
                value={toDateFilter}
                onChange={(e) => setToDateFilter(e.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setDeptFilter('All');
                  setWardFilter('All');
                  setCategoryFilter('All');
                  setPriorityFilter('All');
                  setStatusFilter('All');
                  setFromDateFilter('');
                  setToDateFilter('');
                }}
              >
                Reset Filters
              </Button>
            </div>
          </Card>
          <ComplaintTable
            key={`admin-${deptFilter}-${wardFilter}-${categoryFilter}-${priorityFilter}-${statusFilter}-${fromDateFilter}-${toDateFilter}`}
            complaints={scopedComplaints}
            departments={[]}
            onOpenComplaint={onOpenComplaint}
          />
        </div>
      )}

      {tab === 'hotspots' && (
        <div
          id="admin-panel-hotspots"
          role="tabpanel"
          aria-labelledby="admin-tab-hotspots"
          className="admin-tab-panel"
        >
          <RecurrenceInsightsPanel
            title="Consolidated Hotspots, Incident Clustering & Root-Cause Analysis"
            description="Cross-department municipal hotspot overview, recurring infrastructure patterns, trend analysis, and official root-cause review"
            isAdmin
            departments={departments}
            onFetchRecurrence={api?.fetchAdminRecurrence ? (params, opts) => api.fetchAdminRecurrence(params, opts) : null}
            onFetchPatternComplaints={api?.fetchAdminRecurrenceComplaints ? (id, params, opts) => api.fetchAdminRecurrenceComplaints(id, params, opts) : null}
            onSubmitReview={api?.reviewAdminRecurrenceHypothesis ? (id, payload) => api.reviewAdminRecurrenceHypothesis(id, payload) : null}
            onOpenComplaint={onOpenComplaint}
            defaultWindowDays="90"
          />
        </div>
      )}

      {tab === 'escalations' && (
        <div
          id="admin-panel-escalations"
          role="tabpanel"
          aria-labelledby="admin-tab-escalations"
          className="admin-tab-panel"
        >
          <div className="hotspot-privacy-banner" role="status">
            <strong>SLA Escalation Oversight:</strong> Automatic escalation scheduler is <strong>disabled by default</strong>{' '}
            (read-only monitoring active). Holiday calendar and reopened-complaint SLA policies are deferred. Historical{' '}
            <code>slaDueAt</code> values are preserved unchanged.
          </div>

          <Card className="hotspot-filter-card">
            <div className="hotspot-filter-grid">
              <Select
                aria-label="Filter by escalation tier"
                className="officer-select"
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value)}
              >
                <option value="ALL">All Escalation Tiers</option>
                <option value="ADMIN_ESCALATED">L3 Admin Escalated</option>
                <option value="SUPERVISOR_ESCALATED">L2 Supervisor Escalated</option>
                <option value="OFFICER_WARNING">L1 Officer Warning</option>
              </Select>
              <Select
                aria-label="Filter escalations by department"
                className="officer-select"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
              >
                <option value="All">All Departments</option>
                {deptCodes.map((code) => (
                  <option key={code} value={code}>{code}</option>
                ))}
              </Select>
              <Button type="button" variant="outline" onClick={() => loadEscalations()}>
                Refresh
              </Button>
            </div>
          </Card>

          {escalationsState.status === 'error' && (
            <Card className="hotspot-error-card" role="alert">
              <div className="hotspot-error-row">
                <span>{escalationsState.error}</span>
                <Button type="button" variant="outline" onClick={() => loadEscalations()}>
                  Retry
                </Button>
              </div>
            </Card>
          )}

          <Card>
            <CardHeader
              title="Cross-Department SLA Escalation Queue"
              description={
                escalationsReady
                  ? `Breached: ${escCounts.breached} · L3 Admin: ${escCounts.adminEscalated} · L2 Supervisor: ${escCounts.supervisorEscalated} · L1 Warning: ${escCounts.officerWarning}`
                  : 'Waiting for SLA escalation API response'
              }
            />
            <TableShell>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Reference</TableHeaderCell>
                    <TableHeaderCell>Department</TableHeaderCell>
                    <TableHeaderCell>Ward</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell>SLA &amp; Tier</TableHeaderCell>
                    <TableHeaderCell>Reason</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {escalationsState.status === 'loading' && (
                    <TableRow><TableCell colSpan={6}>Loading SLA escalations…</TableCell></TableRow>
                  )}
                  {escalationsState.status === 'ready' && (escalationsState.data?.items || []).length === 0 && (
                    <TableRow><TableCell colSpan={6}>No complaints match the current escalation filter.</TableCell></TableRow>
                  )}
                  {escalationsState.status === 'error' && (
                    <TableRow><TableCell colSpan={6}>Escalation data unavailable. Use Retry above after verifying the backend runtime.</TableCell></TableRow>
                  )}
                  {(escalationsState.data?.items || []).map((item) => (
                    <TableRow key={item.referenceId}>
                      <TableCell>
                        <button
                          type="button"
                          className="link-btn"
                          onClick={() => onOpenComplaint && onOpenComplaint(item.referenceId)}
                        >
                          {item.referenceId}
                        </button>
                      </TableCell>
                      <TableCell>{item.departmentCode}</TableCell>
                      <TableCell>{item.wardNumber != null ? `Ward ${item.wardNumber}` : '—'}</TableCell>
                      <TableCell>{item.status}</TableCell>
                      <TableCell>
                        <SLATimer
                          hoursRemaining={item.hoursRemaining}
                          status={item.status}
                          escalationTier={item.escalationTier}
                        />
                      </TableCell>
                      <TableCell>{item.advisoryReason}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableShell>
          </Card>

          {slaAnalyticsState.status === 'ready' && (
            <>
              <div className="hotspot-kpi-strip" style={{ marginTop: 16 }} aria-label="Consolidated SLA compliance KPIs">
                <Card className="hotspot-kpi-card">
                  <span className="hotspot-kpi-label">SLA Compliance</span>
                  <strong className="hotspot-kpi-value">{slaAnalyticsState.data.summary.compliancePct}%</strong>
                </Card>
                <Card className="hotspot-kpi-card">
                  <span className="hotspot-kpi-label">Active Overdue</span>
                  <strong className="hotspot-kpi-value is-risk">{slaAnalyticsState.data.summary.overdue}</strong>
                </Card>
                <Card className="hotspot-kpi-card">
                  <span className="hotspot-kpi-label">Approaching Deadline</span>
                  <strong className="hotspot-kpi-value">{slaAnalyticsState.data.summary.approachingDeadline}</strong>
                </Card>
                <Card className="hotspot-kpi-card">
                  <span className="hotspot-kpi-label">Reopened (Dispute)</span>
                  <strong className="hotspot-kpi-value is-risk">{slaAnalyticsState.data.summary.reopenedActive}</strong>
                </Card>
              </div>

              {slaAnalyticsState.data.byDepartment.length > 0 && (
                <Card style={{ marginTop: 16 }}>
                  <CardHeader
                    title="Department-Wise SLA Compliance & Overdue Breakdown"
                    description="Live active workload scoped by department"
                  />
                  <TableShell>
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableHeaderCell>Department</TableHeaderCell>
                          <TableHeaderCell>Active</TableHeaderCell>
                          <TableHeaderCell>Overdue</TableHeaderCell>
                          <TableHeaderCell>Escalated (L2/L3)</TableHeaderCell>
                          <TableHeaderCell>Compliance</TableHeaderCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {slaAnalyticsState.data.byDepartment.map((d) => (
                          <TableRow key={d.departmentCode}>
                            <TableCell><strong>{d.departmentCode}</strong></TableCell>
                            <TableCell>{d.active}</TableCell>
                            <TableCell>{d.overdue}</TableCell>
                            <TableCell>{d.escalated}</TableCell>
                            <TableCell>{d.compliancePct}%</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableShell>
                </Card>
              )}
            </>
          )}

          <Card style={{ marginTop: 16 }}>
            <CardHeader
              title="Reopened Complaints (Citizen Disputes)"
              description="Original reference ID and historical SLA deadline preserved; silence never counts as satisfaction"
            />
            <TableShell>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Reference</TableHeaderCell>
                    <TableHeaderCell>Department</TableHeaderCell>
                    <TableHeaderCell>Cycle</TableHeaderCell>
                    <TableHeaderCell>Original SLA Due</TableHeaderCell>
                    <TableHeaderCell>Review SLA Due</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {reopenedState.items.length === 0 && (
                    <TableRow><TableCell colSpan={6}>No reopened complaints in current filter.</TableCell></TableRow>
                  )}
                  {reopenedState.items.map((r) => (
                    <TableRow key={r.referenceId}>
                      <TableCell>
                        <button type="button" className="link-btn" onClick={() => onOpenComplaint && onOpenComplaint(r.referenceId)}>
                          {r.referenceId}
                        </button>
                      </TableCell>
                      <TableCell>{r.departmentCode}</TableCell>
                      <TableCell>{r.reopenCycle}</TableCell>
                      <TableCell>{r.originalSlaDueAt ? r.originalSlaDueAt.slice(0, 10) : '—'}</TableCell>
                      <TableCell>{r.reviewSlaDueAt ? r.reviewSlaDueAt.slice(0, 10) : '—'}</TableCell>
                      <TableCell>{r.status}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableShell>
          </Card>

          <Card style={{ marginTop: 16 }}>
            <CardHeader
              title="Recorded Escalation Audit History"
              description="Durable audit log entries (auto-scheduler remains disabled by default)"
            />
            <TableShell>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Reference</TableHeaderCell>
                    <TableHeaderCell>Action</TableHeaderCell>
                    <TableHeaderCell>Tier</TableHeaderCell>
                    <TableHeaderCell>Actor Role</TableHeaderCell>
                    <TableHeaderCell>Timestamp</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {escHistoryState.items.length === 0 && (
                    <TableRow><TableCell colSpan={5}>No recorded escalation audit events yet.</TableCell></TableRow>
                  )}
                  {escHistoryState.items.map((h) => (
                    <TableRow key={h.executionId || h.traceId}>
                      <TableCell>{h.referenceId}</TableCell>
                      <TableCell>{h.actionName}</TableCell>
                      <TableCell>{h.escalationTier}</TableCell>
                      <TableCell>{h.actorRole}</TableCell>
                      <TableCell>{h.createdAt ? h.createdAt.slice(0, 16).replace('T', ' ') : '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableShell>
          </Card>
        </div>
      )}

      {tab === 'staff' && (
        <div
          id="admin-panel-staff"
          role="tabpanel"
          aria-labelledby="admin-tab-staff"
          className="admin-tab-panel"
        >
          {coverageState.status === 'ready' && coverageState.data && (
            <Card style={{ marginBottom: 16 }}>
              <CardHeader
                title={`Department Account Coverage (${coverageState.data.coveredDepartments}/${coverageState.data.totalDepartments} Covered)`}
                description={`Active Admins: ${coverageState.data.activeAdminCount} · Active Collectors: ${coverageState.data.activeCollectorCount} · Missing Departments: ${coverageState.data.missingDepartments}`}
                action={
                  coverageState.data.devProvisioningEnabled && coverageState.data.missingDepartments > 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={devProvisionState.busy}
                      onClick={handleProvisionDevDepartments}
                    >
                      {devProvisionState.busy ? 'Provisioning…' : 'Provision Missing Dev Officer Accounts'}
                    </Button>
                  ) : null
                }
              />
              {devProvisionState.error && (
                <p role="alert" style={{ color: 'var(--gov-red)', marginBottom: 10 }}>
                  {devProvisionState.error}
                </p>
              )}
              {devProvisionState.report && (
                <div className="hotspot-privacy-banner" role="status" style={{ marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                    <strong>
                      One-Time Dev Provisioning Report — Created: {devProvisionState.report.newlyCreated} · Reused: {devProvisionState.report.reusedExisting} · Pending: {devProvisionState.report.pendingExisting} · Inactive: {devProvisionState.report.inactiveExisting} · Failed: {devProvisionState.report.failed}
                    </strong>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDevProvisionState({ busy: false, error: '', report: null })}
                    >
                      Dismiss Report
                    </Button>
                  </div>
                  <p style={{ margin: '0 0 8px', fontSize: '0.82rem' }}>
                    {devProvisionState.report.passwordChangeNote}
                  </p>
                  <TableShell>
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableHeaderCell>Dataset ID</TableHeaderCell>
                          <TableHeaderCell>Department</TableHeaderCell>
                          <TableHeaderCell>Official Dev Email</TableHeaderCell>
                          <TableHeaderCell>Status</TableHeaderCell>
                          <TableHeaderCell>One-Time Temp Password</TableHeaderCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {(devProvisionState.report.items || []).map((item) => (
                          <TableRow key={item.departmentCode}>
                            <TableCell><code>{item.datasetDepartmentId || '—'}</code></TableCell>
                            <TableCell>{item.departmentName}</TableCell>
                            <TableCell><code>{item.email}</code></TableCell>
                            <TableCell>{item.status}</TableCell>
                            <TableCell>
                              {item.temporaryPassword ? (
                                <code>{item.temporaryPassword}</code>
                              ) : (
                                <span style={{ color: '#64748b', fontSize: '0.78rem' }}>— (not regenerated)</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableShell>
                </div>
              )}
              <TableShell>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell>Dataset ID</TableHeaderCell>
                      <TableHeaderCell>Department</TableHeaderCell>
                      <TableHeaderCell>Active Officers</TableHeaderCell>
                      <TableHeaderCell>Active Supervisors</TableHeaderCell>
                      <TableHeaderCell>Pending</TableHeaderCell>
                      <TableHeaderCell>Action</TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(coverageState.data.departments || []).map((row) => (
                      <TableRow key={row.departmentCode}>
                        <TableCell><code>{row.datasetDepartmentId || '—'}</code></TableCell>
                        <TableCell>
                          <strong>{row.departmentName}</strong>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{row.departmentCode}</div>
                        </TableCell>
                        <TableCell>{row.activeOfficerCount}</TableCell>
                        <TableCell>{row.activeSupervisorCount}</TableCell>
                        <TableCell>{row.pendingCount}</TableCell>
                        <TableCell>
                          {row.needsProvisioning ? (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() =>
                                setNewStaff((p) => ({
                                  ...p,
                                  role: 'ROLE_OFFICER',
                                  departmentCode: row.departmentCode,
                                }))
                              }
                            >
                              Pre-fill Form
                            </Button>
                          ) : (
                            <span style={{ color: '#065f46', fontWeight: 700, fontSize: '0.8rem' }}>Active</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableShell>
            </Card>
          )}

          <Card style={{ marginBottom: 16 }}>
            <CardHeader
              title="Provision Officer / Supervisor Account"
              description="Creates a PENDING_ACTIVATION staff account with a single-use activation link (never stores passwords in frontend)."
            />
            <form className="hotspot-filter-grid" onSubmit={handleCreateStaff}>
              <Input
                type="text"
                placeholder="Full Name"
                aria-label="Staff full name"
                value={newStaff.fullName}
                onChange={(e) => setNewStaff((p) => ({ ...p, fullName: e.target.value }))}
                required
              />
              <Input
                type="email"
                placeholder="Official Email"
                aria-label="Staff email"
                value={newStaff.email}
                onChange={(e) => setNewStaff((p) => ({ ...p, email: e.target.value }))}
                required
              />
              <Select
                aria-label="Staff role"
                className="officer-select"
                value={newStaff.role}
                onChange={(e) => setNewStaff((p) => ({ ...p, role: e.target.value }))}
              >
                <option value="ROLE_OFFICER">Officer (Dept + Ward Scoped)</option>
                <option value="ROLE_SUPERVISOR">Supervisor (Dept-Wide)</option>
              </Select>
              <Select
                aria-label="Staff department"
                className="officer-select"
                value={newStaff.departmentCode}
                onChange={(e) => setNewStaff((p) => ({ ...p, departmentCode: e.target.value }))}
              >
                {deptCodes.map((code) => (
                  <option key={code} value={code}>{code}</option>
                ))}
              </Select>
              {newStaff.role === 'ROLE_OFFICER' && (
                <Input
                  type="text"
                  placeholder="Ward Scope (e.g. 1,2,3)"
                  aria-label="Officer ward scope"
                  value={newStaff.wardScope}
                  onChange={(e) => setNewStaff((p) => ({ ...p, wardScope: e.target.value }))}
                  required
                />
              )}
              <Button type="submit" disabled={createStatus.busy}>
                {createStatus.busy ? 'Creating…' : 'Create Account'}
              </Button>
            </form>
            {createStatus.error && (
              <p role="alert" style={{ color: 'var(--gov-red)', marginTop: 10 }}>{createStatus.error}</p>
            )}
            {createStatus.activationLink && (
              <div className="hotspot-privacy-banner" role="status" style={{ marginTop: 10 }}>
                <strong>One-Time Activation Link (copy securely — transient only, not persisted):</strong>{' '}
                <code>{createStatus.activationLink}</code>{' '}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCreateStatus((p) => ({ ...p, activationLink: '' }))}
                >
                  Dismiss
                </Button>
              </div>
            )}
          </Card>

          {reissueTarget && (
            <Card style={{ marginBottom: 16 }}>
              <CardHeader
                title={`Reissue Activation Link — ${reissueTarget.fullName}`}
                description="Revokes any previous unused token and issues a single-use replacement (reason: 5–500 chars)."
              />
              <form className="hotspot-filter-grid" onSubmit={handleConfirmReissue}>
                <Input
                  type="text"
                  placeholder="Reason for reissue (min 5 chars)"
                  aria-label="Reissue activation reason"
                  value={reissueReason}
                  onChange={(e) => setReissueReason(e.target.value)}
                  required
                />
                <div className="hotspot-filter-actions">
                  <Button type="submit">Confirm Reissue</Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setReissueTarget(null);
                      setReissueReason('');
                      setReissueError('');
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
              {reissueError && (
                <p role="alert" style={{ color: 'var(--gov-red)', marginTop: 8 }}>{reissueError}</p>
              )}
            </Card>
          )}

          <Card>
            <CardHeader
              title="Staff Directory"
              description="Unique Officer, Supervisor, and Administrator identities mapped to departments and ward scopes"
              action={
                <Button type="button" variant="outline" size="sm" onClick={() => loadUsers()}>
                  Refresh
                </Button>
              }
            />
            {usersState.error && (
              <p role="alert" style={{ color: 'var(--gov-red)', marginBottom: 10 }}>{usersState.error}</p>
            )}
            <TableShell>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Name</TableHeaderCell>
                    <TableHeaderCell>Email</TableHeaderCell>
                    <TableHeaderCell>Role</TableHeaderCell>
                    <TableHeaderCell>Department</TableHeaderCell>
                    <TableHeaderCell>Ward Scope</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell>Action</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {usersState.status === 'loading' && (
                    <TableRow><TableCell colSpan={7}>Loading staff accounts…</TableCell></TableRow>
                  )}
                  {usersState.status !== 'loading' && usersState.items.length === 0 && (
                    <TableRow><TableCell colSpan={7}>No staff accounts returned.</TableCell></TableRow>
                  )}
                  {usersState.items.map((u) => (
                    <TableRow key={u.staffId}>
                      <TableCell><strong>{u.fullName}</strong></TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell>{u.role}</TableCell>
                      <TableCell>{u.departmentCode || 'ALL'}</TableCell>
                      <TableCell>
                        {Array.isArray(u.wardScope) && u.wardScope.length > 0 ? u.wardScope.join(', ') : 'All'}
                      </TableCell>
                      <TableCell>{u.accountStatus}</TableCell>
                      <TableCell>
                        {u.staffId !== officer.staffId && u.accountStatus === 'PENDING_ACTIVATION' && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setReissueTarget(u);
                              setReissueReason('');
                              setReissueError('');
                            }}
                          >
                            Reissue Link
                          </Button>
                        )}
                        {u.staffId !== officer.staffId && u.accountStatus !== 'PENDING_ACTIVATION' && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleToggleAccountStatus(u)}
                          >
                            {u.accountStatus === 'ACTIVE' ? 'Disable' : 'Enable'}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableShell>
          </Card>
        </div>
      )}

      {tab === 'documents' && (
        <div
          id="admin-panel-documents"
          role="tabpanel"
          aria-labelledby="admin-tab-documents"
          className="admin-tab-panel"
        >
          <div className="hotspot-privacy-banner" role="status">
            <strong>Document Verification Governance (GURU OCR V4):</strong>{' '}
            OCR provider configured: <strong>{docState.summary?.ocrProviderConfigured ? 'YES' : 'NO (disabled by default)'}</strong> ·
            Storage mode: <strong>{docState.summary?.storageMode || 'TEMPORARY_IN_MEMORY_UNTIL_V8'}</strong>.
            OCR extraction never proves document authenticity; official verification requires an authoritative registry.
          </div>

          {docState.status === 'error' && (
            <Card className="hotspot-error-card" role="alert">
              <div className="hotspot-error-row">
                <span>{docState.error}</span>
                <Button type="button" variant="outline" onClick={() => loadDocuments()}>Retry</Button>
              </div>
            </Card>
          )}

          {docState.summary && (
            <div className="hotspot-kpi-strip" aria-label="Document verification summary">
              <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Total</span><strong className="hotspot-kpi-value">{docState.summary.total}</strong></Card>
              <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Extracted / Valid</span><strong className="hotspot-kpi-value">{docState.summary.extracted}</strong></Card>
              <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Needs Correction</span><strong className="hotspot-kpi-value is-risk">{docState.summary.needsCorrection}</strong></Card>
              <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Manual Review</span><strong className="hotspot-kpi-value is-risk">{docState.summary.manualReview}</strong></Card>
              <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Auth. Confirmed</span><strong className="hotspot-kpi-value">{docState.summary.authenticityConfirmed}</strong></Card>
              <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Auth. Unconfirmed</span><strong className="hotspot-kpi-value">{docState.summary.authenticityUnconfirmed}</strong></Card>
            </div>
          )}

          {docReviewTarget && (
            <Card style={{ marginBottom: 16 }}>
              <CardHeader
                title={`Admin Document Review — ${docReviewTarget.documentType}`}
                description={`Current status: ${docReviewTarget.overallStatus} · Authenticity: ${docReviewTarget.authenticityStatus}`}
              />
              <form className="hotspot-filter-grid" onSubmit={handleSubmitDocReview}>
                <Select
                  aria-label="Document review action"
                  className="officer-select"
                  value={docReviewAction}
                  onChange={(e) => setDocReviewAction(e.target.value)}
                >
                  <option value="REQUEST_CLARIFICATION">Request Clarification</option>
                  <option value="REQUEST_RESUBMISSION">Request Resubmission</option>
                  <option value="OVERRIDE_ASSESSMENT">Override Assessment</option>
                  <option value="APPROVE">Approve</option>
                  <option value="REJECT">Reject</option>
                </Select>
                <Input
                  type="text"
                  placeholder="Mandatory review reason (min 5 chars)"
                  aria-label="Review reason"
                  value={docReviewReason}
                  onChange={(e) => setDocReviewReason(e.target.value)}
                  required
                />
                <div className="hotspot-filter-actions">
                  <Button type="submit">Submit Decision</Button>
                  <Button type="button" variant="outline" onClick={() => setDocReviewTarget(null)}>Cancel</Button>
                </div>
              </form>
              {docReviewError && <p role="alert" style={{ color: 'var(--gov-red)', marginTop: 8 }}>{docReviewError}</p>}
            </Card>
          )}

          <Card>
            <CardHeader
              title="Document Verification Queue"
              description="Cross-department verification attempts (no raw OCR text logged)"
              action={<Button type="button" variant="outline" size="sm" onClick={() => loadDocuments()}>Refresh</Button>}
            />
            <TableShell>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Type</TableHeaderCell>
                    <TableHeaderCell>Department</TableHeaderCell>
                    <TableHeaderCell>OCR Status</TableHeaderCell>
                    <TableHeaderCell>Overall Status</TableHeaderCell>
                    <TableHeaderCell>Authenticity</TableHeaderCell>
                    <TableHeaderCell>Flags</TableHeaderCell>
                    <TableHeaderCell>Action</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {docState.status === 'loading' && <TableRow><TableCell colSpan={7}>Loading document verifications…</TableCell></TableRow>}
                  {docState.status === 'ready' && docState.items.length === 0 && <TableRow><TableCell colSpan={7}>No document verification attempts yet.</TableCell></TableRow>}
                  {docState.items.map((item) => (
                    <TableRow key={item.verificationId}>
                      <TableCell><strong>{item.documentType}</strong></TableCell>
                      <TableCell>{item.departmentCode}</TableCell>
                      <TableCell>{item.ocrStatus}</TableCell>
                      <TableCell>{item.overallStatus}</TableCell>
                      <TableCell>{item.authenticityStatus}</TableCell>
                      <TableCell>
                        {[item.duplicateDetected ? 'Duplicate' : '', item.expiredLicence ? 'Expired' : ''].filter(Boolean).join(', ') || 'None'}
                      </TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setDocReviewTarget(item);
                            setDocReviewReason('');
                            setDocReviewError('');
                          }}
                        >
                          Review
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableShell>
          </Card>
        </div>
      )}

      {tab === 'analytics' && (
        <div
          id="admin-panel-analytics"
          role="tabpanel"
          aria-labelledby="admin-tab-analytics"
          className="admin-tab-panel"
        >
          <Card style={{ marginBottom: 16 }}>
            <CardHeader
              title="GURU AI Engine Monitoring (PostgreSQL Audit Summary)"
              description={`Space: ${guruSummaryState.data?.spaceId || 'Vidhit10/guru-jana-seva-api'} · Enabled: ${guruSummaryState.data?.enabled ? 'YES' : 'NO'} · HF Token: ${guruSummaryState.data?.tokenConfigured ? 'Configured' : 'Not set'}`}
              action={<Button type="button" variant="outline" size="sm" onClick={() => loadGuruSummary()}>Refresh</Button>}
            />
            {guruSummaryState.status === 'loading' && (
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>Loading GURU AI metrics…</p>
            )}
            {guruSummaryState.status === 'error' && (
              <p role="alert" style={{ margin: 0, fontSize: '0.88rem', color: 'var(--gov-red)' }}>
                {guruSummaryState.error}
              </p>
            )}
            {guruSummaryState.status === 'ready' && guruSummaryState.data && (
              <div className="hotspot-kpi-strip" aria-label="GURU AI live metrics">
                <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Total Calls</span><strong className="hotspot-kpi-value">{guruSummaryState.data.totalClassifications ?? 0}</strong></Card>
                <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Completed</span><strong className="hotspot-kpi-value">{guruSummaryState.data.completedCount ?? 0}</strong></Card>
                <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Quota Exceeded</span><strong className="hotspot-kpi-value is-risk">{guruSummaryState.data.quotaExceededCount ?? 0}</strong></Card>
                <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Failed</span><strong className="hotspot-kpi-value is-risk">{guruSummaryState.data.failedCount ?? 0}</strong></Card>
                <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Human Review Flagged</span><strong className="hotspot-kpi-value">{guruSummaryState.data.humanReviewFlaggedCount ?? 0}</strong></Card>
                <Card className="hotspot-kpi-card"><span className="hotspot-kpi-label">Human Overrides</span><strong className="hotspot-kpi-value">{guruSummaryState.data.overrideCount ?? 0}</strong></Card>
              </div>
            )}
          </Card>
          <AnalyticsPage analytics={analytics} />
        </div>
      )}
    </div>
  );
}
