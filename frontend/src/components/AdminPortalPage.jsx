import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  activatePolicySnapshot,
  createAdminDepartment,
  createAdminUser,
  fetchAdminDashboard,
  fetchAdminDepartments,
  fetchAdminOfficers,
  fetchAdminUsers,
  fetchAiAuditLogs,
  fetchDatasetStatus,
  fetchPolicyVersions,
  toggleAdminDepartmentStatus,
  triggerDatasetImport
} from '../api/staffApi.js';
import { getApiErrorMessage } from '../api/citizenApi.js';
import { ROUTES } from '../navigation.js';

export default function AdminPortalPage({ authSession, onNavigate }) {
  const isAdmin = authSession?.role === 'ROLE_ADMIN';
  const [tab, setTab] = useState('overview');
  const [range, setRange] = useState('30d');
  const [adminDashboard, setAdminDashboard] = useState(null);
  const [selectedDept, setSelectedDept] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [newDept, setNewDept] = useState({ code: '', name: '', description: '' });
  const [deptMsg, setDeptMsg] = useState('');
  const [datasetStatus, setDatasetStatus] = useState(null);
  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [importReport, setImportReport] = useState(null);
  const [policyData, setPolicyData] = useState(null);
  const [policyVersionLabel, setPolicyVersionLabel] = useState('V2');
  const [policySourceLabel, setPolicySourceLabel] = useState('');
  const [policyFiles, setPolicyFiles] = useState({
    departments: null,
    fields: null,
    categories: null,
    localRules: null
  });
  const [policyAllowCorrection, setPolicyAllowCorrection] = useState(false);
  const [policyCorrectionReason, setPolicyCorrectionReason] = useState('');
  const policyFileInputRefs = {
    departments: useRef(null),
    fields: useRef(null),
    categories: useRef(null),
    localRules: useRef(null)
  };
  const [confirmingActivation, setConfirmingActivation] = useState(false);
  const [policySuccessMsg, setPolicySuccessMsg] = useState('');
  const [policyValidationErrors, setPolicyValidationErrors] = useState([]);
  const [newUser, setNewUser] = useState({ fullName: '', email: '', role: 'ROLE_OFFICER', departmentCode: 'WATER_SUPPLY', wardScope: '1,2,3,4' });
  const [issuedLink, setIssuedLink] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setIsLoading(true);
    setErrorMsg('');
    try {
      if (tab === 'overview') {
        setAdminDashboard(await fetchAdminDashboard({ range }));
      } else if (tab === 'departments') {
        const res = await fetchAdminDepartments();
        setDepartments(Array.isArray(res) ? res : []);
      } else if (tab === 'officers') {
        const res = await fetchAdminOfficers();
        setOfficers(Array.isArray(res) ? res : []);
      } else if (tab === 'datasets') {
        setDatasetStatus(await fetchDatasetStatus());
      } else if (tab === 'policies') {
        setPolicyData(await fetchPolicyVersions());
      } else if (tab === 'users') {
        const res = await fetchAdminUsers();
        setUsers(res?.items || []);
      } else if (tab === 'audit') {
        const res = await fetchAiAuditLogs();
        setAuditLogs(res?.items || []);
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Failed to load admin data.'));
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, range, tab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetPolicyFileSelection = useCallback(() => {
    setPolicyFiles({
      departments: null,
      fields: null,
      categories: null,
      localRules: null
    });
    Object.values(policyFileInputRefs).forEach((ref) => {
      if (ref.current) {
        ref.current.value = '';
      }
    });
    setConfirmingActivation(false);
  }, []);

  const handlePolicyVersionChange = (nextVersion) => {
    setPolicyVersionLabel(nextVersion);
    setErrorMsg('');
    setPolicySuccessMsg('');
    setPolicyValidationErrors([]);
    setPolicyAllowCorrection(false);
    setPolicyCorrectionReason('');
    resetPolicyFileSelection();
  };

  const formatBytes = (size) => {
    if (typeof size !== 'number' || Number.isNaN(size)) return '0 B';
    if (size >= 1024) return `${(size / 1024).toFixed(1)} KB (${size} B)`;
    return `${size} B`;
  };

  const handlePreparePolicyActivation = (e) => {
    e.preventDefault();
    setErrorMsg('');
    setPolicySuccessMsg('');
    setPolicyValidationErrors([]);
    if (!policyFiles.departments || !policyFiles.fields || !policyFiles.categories || !policyFiles.localRules) {
      setErrorMsg('Please select all four required configuration CSV files (never upload policy_cases.csv).');
      return;
    }
    if (policyAllowCorrection && !policyCorrectionReason.trim()) {
      setErrorMsg('A non-empty correction reason is required when creating a corrected immutable revision.');
      return;
    }
    setConfirmingActivation(true);
  };

  const handleConfirmPolicyActivation = async () => {
    setConfirmingActivation(false);
    setErrorMsg('');
    setPolicySuccessMsg('');
    setPolicyValidationErrors([]);
    setIsLoading(true);
    try {
      const res = await activatePolicySnapshot({
        versionLabel: policyVersionLabel,
        sourceLabel: policySourceLabel,
        allowCorrection: policyAllowCorrection,
        correctionReason: policyCorrectionReason,
        departmentsFile: policyFiles.departments,
        fieldsFile: policyFiles.fields,
        categoriesFile: policyFiles.categories,
        localRulesFile: policyFiles.localRules
      });
      const rev = res?.snapshot?.revisionNumber ?? 1;
      const modeLabel = res?.alreadyActive
        ? `rev ${rev} already active (idempotent replay, no duplicate rows)`
        : res?.idempotentReplay
          ? `rev ${rev} reactivated atomically (idempotent replay, no duplicate rows)`
          : `rev ${rev} activated atomically`;
      setPolicySuccessMsg(
        `Policy snapshot ${res?.versionLabel} ${modeLabel} — ${res?.counts?.departments ?? 0} depts, ${res?.counts?.fields ?? 0} fields, ${res?.counts?.categories ?? 0} categories, ${res?.counts?.localRules ?? 0} local rules.`
      );
      resetPolicyFileSelection();
      setPolicyAllowCorrection(false);
      setPolicyCorrectionReason('');
      setPolicyData(await fetchPolicyVersions());
    } catch (err) {
      const fieldEntries = err?.fieldErrors && typeof err.fieldErrors === 'object'
        ? Object.entries(err.fieldErrors)
        : [];
      if (fieldEntries.length > 0 && err?.code === 'INVALID_POLICY_SNAPSHOT') {
        setPolicyValidationErrors(fieldEntries.map(([location, reason]) => ({ location, reason })));
      }
      setErrorMsg(err?.code === 'INVALID_POLICY_SNAPSHOT'
        ? (err.message || 'Policy snapshot validation failed. Previous active version was preserved.')
        : getApiErrorMessage(err, 'Policy snapshot activation failed. Previous active version was preserved.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setDeptMsg('');
    try {
      const created = await createAdminDepartment(newDept);
      setNewDept({ code: '', name: '', description: '' });
      setDeptMsg(`Department ${created?.name || created?.code} created and active.`);
      await loadData();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Failed to create department.'));
    }
  };

  const handleToggleDepartment = async (dept) => {
    setErrorMsg('');
    setDeptMsg('');
    try {
      await toggleAdminDepartmentStatus(dept.id, !dept.active);
      setDeptMsg(`Department ${dept.name} marked ${!dept.active ? 'ACTIVE' : 'INACTIVE'}.`);
      await loadData();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Failed to update department status.'));
    }
  };

  const handleImport = async () => {
    setErrorMsg('');
    setIsLoading(true);
    try {
      const report = await triggerDatasetImport();
      setImportReport(report);
      await loadData();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Dataset import failed.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIssuedLink('');
    try {
      const wards = newUser.wardScope
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 20);
      const res = await createAdminUser({
        fullName: newUser.fullName.trim(),
        email: newUser.email.trim(),
        role: newUser.role,
        departmentCode: newUser.role === 'ROLE_ADMIN' ? null : newUser.departmentCode,
        wardScope: wards
      });
      setIssuedLink(res?.activation?.activationLink || '');
      await loadData();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Failed to create staff account.'));
    }
  };

  if (!isAdmin) {
    return (
      <section className="profile-section page-section">
        <div className="profile-container">
          <div className="profile-auth-gate">
            <h3>Administrator Sign In Required</h3>
            <p>Admin dataset management, staff provisioning, and AI audit logs require ROLE_ADMIN.</p>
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
          <span className="section-tag">ROLE_ADMIN</span>
          <h2>Central Administration &amp; Multi-Department Console</h2>
          <p>All-department overview, dynamic department management, officer assignments, and policy controls.</p>
        </div>

        <div className="auth-actions-row" style={{ marginBottom: '16px', flexWrap: 'wrap' }}>
          <button type="button" className={tab === 'overview' ? 'primary-btn' : 'auth-secondary-btn'} onClick={() => setTab('overview')}>All Departments</button>
          <button type="button" className={tab === 'departments' ? 'primary-btn' : 'auth-secondary-btn'} onClick={() => setTab('departments')}>Manage Departments</button>
          <button type="button" className={tab === 'officers' ? 'primary-btn' : 'auth-secondary-btn'} onClick={() => setTab('officers')}>Officers</button>
          <button type="button" className={tab === 'users' ? 'primary-btn' : 'auth-secondary-btn'} onClick={() => setTab('users')}>Staff Provisioning</button>
          <button type="button" className={tab === 'policies' ? 'primary-btn' : 'auth-secondary-btn'} onClick={() => setTab('policies')}>Policy Snapshots</button>
          <button type="button" className={tab === 'datasets' ? 'primary-btn' : 'auth-secondary-btn'} onClick={() => setTab('datasets')}>Datasets</button>
          <button type="button" className={tab === 'audit' ? 'primary-btn' : 'auth-secondary-btn'} onClick={() => setTab('audit')}>AI Audit Logs</button>
          <button type="button" className="tracking-clear-btn" onClick={loadData}>Refresh</button>
        </div>

        {errorMsg && <p className="form-error-banner" role="alert">{errorMsg}</p>}
        {deptMsg && <p className="review-routing-note" role="status">{deptMsg}</p>}
        {isLoading && <p className="field-hint">Loading...</p>}

        {tab === 'overview' && adminDashboard && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <strong>Date Range Filter:</strong>
              <select value={range} onChange={(e) => setRange(e.target.value)} style={{ width: 'auto' }}>
                <option value="1d">Last 24 Hours</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
                <option value="90d">Last 90 Days</option>
                <option value="1y">Last 1 Year</option>
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
              <div className="review-panel"><strong>Active Depts</strong><div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{adminDashboard.overview?.active_departments ?? 0} / {adminDashboard.overview?.total_departments ?? 0}</div></div>
              <div className="review-panel"><strong>Active Officers</strong><div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{adminDashboard.overview?.active_officers ?? 0}</div></div>
              <div className="review-panel"><strong>Total Citizens</strong><div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{adminDashboard.overview?.total_citizens ?? 0}</div></div>
              <div className="review-panel"><strong>Total Complaints</strong><div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{adminDashboard.overview?.total_complaints ?? 0}</div></div>
              <div className="review-panel"><strong>Pending</strong><div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{adminDashboard.overview?.pending ?? 0}</div></div>
              <div className="review-panel"><strong>Resolved</strong><div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#16a34a' }}>{adminDashboard.overview?.resolved ?? 0}</div></div>
              <div className="review-panel"><strong>Overdue</strong><div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#dc2626' }}>{adminDashboard.overview?.overdue ?? 0}</div></div>
            </div>

            {(adminDashboard.departments || []).length > 0 && (
              <div className="review-panel">
                <h3 style={{ marginTop: 0 }}>Department Comparison ({range})</h3>
                <div style={{ width: '100%', height: 280 }}>
                  <ResponsiveContainer>
                    <BarChart data={adminDashboard.departments}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="code" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="total" name="Total" fill="#1d4ed8" />
                      <Bar dataKey="resolved" name="Resolved" fill="#16a34a" />
                      <Bar dataKey="overdue" name="Overdue" fill="#dc2626" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            <div className="history-table-wrapper">
              <table className="history-table">
                <thead>
                  <tr><th>Code</th><th>Department</th><th>Status</th><th>Total</th><th>Pending</th><th>In Progress</th><th>Resolved</th><th>Overdue</th><th>Drill-Down</th></tr>
                </thead>
                <tbody>
                  {(adminDashboard.departments || []).map((d) => (
                    <tr key={d.id}>
                      <td><code>{d.code}</code></td>
                      <td><strong>{d.name}</strong></td>
                      <td>{d.active ? 'ACTIVE' : 'INACTIVE'}</td>
                      <td>{d.total}</td>
                      <td>{d.pending}</td>
                      <td>{d.in_progress}</td>
                      <td>{d.resolved}</td>
                      <td style={{ color: Number(d.overdue) > 0 ? '#dc2626' : 'inherit' }}>{d.overdue}</td>
                      <td>
                        <button type="button" className="history-timeline-btn" onClick={() => setSelectedDept(d)}>
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedDept && (
              <div className="review-panel">
                <h3 style={{ marginTop: 0 }}>Department Drill-Down: {selectedDept.name} ({selectedDept.code})</h3>
                <p>
                  <strong>Status:</strong> {selectedDept.active ? 'ACTIVE' : 'INACTIVE'} |{' '}
                  <strong>Total:</strong> {selectedDept.total} |{' '}
                  <strong>Pending:</strong> {selectedDept.pending} |{' '}
                  <strong>In Progress:</strong> {selectedDept.in_progress} |{' '}
                  <strong>Resolved:</strong> {selectedDept.resolved} |{' '}
                  <strong>Overdue:</strong> {selectedDept.overdue}
                </p>
                <button type="button" className="tracking-clear-btn" onClick={() => setSelectedDept(null)}>Close Drill-Down</button>
              </div>
            )}
          </div>
        )}

        {tab === 'departments' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <form className="auth-form" onSubmit={handleCreateDepartment}>
              <h3>Add New Municipal Department</h3>
              <div className="form-grid">
                <input placeholder="Department code (e.g. FIRE_EMERGENCY)" value={newDept.code} onChange={(e) => setNewDept({ ...newDept, code: e.target.value })} required />
                <input placeholder="Department name (e.g. Fire & Emergency Services)" value={newDept.name} onChange={(e) => setNewDept({ ...newDept, name: e.target.value })} required />
                <input placeholder="Description (optional)" value={newDept.description} onChange={(e) => setNewDept({ ...newDept, description: e.target.value })} />
              </div>
              <button type="submit" className="primary-btn">Create Department</button>
            </form>

            <div className="history-table-wrapper">
              <table className="history-table">
                <thead>
                  <tr><th>Code</th><th>Name</th><th>Description</th><th>Status</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {departments.map((d) => (
                    <tr key={d.id}>
                      <td><code>{d.code}</code></td>
                      <td><strong>{d.name}</strong></td>
                      <td>{d.description || '—'}</td>
                      <td>{d.active ? 'ACTIVE' : 'INACTIVE'}</td>
                      <td>
                        <button type="button" className="history-timeline-btn" onClick={() => handleToggleDepartment(d)}>
                          {d.active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'officers' && (
          <div className="history-table-wrapper">
            <table className="history-table">
              <thead>
                <tr><th>Officer Code</th><th>User ID</th><th>Department</th><th>Scope</th><th>Account Status</th><th>Assignment</th></tr>
              </thead>
              <tbody>
                {officers.length === 0 && !isLoading && (
                  <tr><td colSpan="6">No officer department assignments found.</td></tr>
                )}
                {officers.map((o) => (
                  <tr key={o.assignment_id}>
                    <td><code>{o.officer_code || '—'}</code></td>
                    <td><code>{String(o.user_id || '').slice(0, 12)}</code></td>
                    <td>{o.department_name || o.department_code || '—'}</td>
                    <td>{o.scope || '—'}</td>
                    <td>{o.account_status || '—'}</td>
                    <td>{o.assignment_active ? 'ACTIVE' : 'INACTIVE'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'datasets' && datasetStatus && (
          <div className="review-panel">
            <h3>Organizer Synthetic Datasets ({datasetStatus.dataOrigin})</h3>
            <p>
              <strong>Departments:</strong> {datasetStatus.departmentsCount} |{' '}
              <strong>Categories:</strong> {datasetStatus.categoriesCount} |{' '}
              <strong>History:</strong> {datasetStatus.historyCount}
            </p>
            <p className="field-hint">Synthetic hackathon dataset only; placeholder emails and mock webhooks are never contacted.</p>
            <button type="button" className="primary-btn" onClick={handleImport} disabled={isLoading}>
              Run Idempotent Import
            </button>
            {importReport && (
              <p className="review-routing-note" role="status">
                Imported — Depts (+{importReport.departments.accepted}/dup {importReport.departments.duplicate}/rej {importReport.departments.rejected}),
                Cats (+{importReport.categories.accepted}/dup {importReport.categories.duplicate}/rej {importReport.categories.rejected}),
                History (+{importReport.history.accepted}/dup {importReport.history.duplicate}/rej {importReport.history.rejected})
              </p>
            )}
          </div>
        )}

        {tab === 'policies' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className="review-panel">
              <h3>Active Policy Snapshot</h3>
              <p>
                <strong>Active Version:</strong>{' '}
                {policyData?.activeVersion
                  ? `${policyData.activeVersion} (rev ${policyData?.activeSnapshot?.revisionNumber ?? policyData?.activeRevision ?? 1})`
                  : 'None (V1 bundled tables active)'}
                {policyData?.activeSnapshot && (
                  <>
                    {' '}| <strong>Depts:</strong> {policyData.activeSnapshot.departmentsCount}{' '}
                    | <strong>Fields:</strong> {policyData.activeSnapshot.fieldsCount}{' '}
                    | <strong>Categories:</strong> {policyData.activeSnapshot.categoriesCount}{' '}
                    | <strong>Local Rules:</strong> {policyData.activeSnapshot.localRulesCount}
                  </>
                )}
              </p>
              <p className="field-hint">
                Immutable versioned snapshots (V2 / V3 / V4). Existing V1 tables, RAG history, complaints, and work orders remain untouched. Never upload <code>policy_cases.csv</code>.
              </p>
            </div>

            {policySuccessMsg && <p className="review-routing-note" role="status">{policySuccessMsg}</p>}

            {policyValidationErrors.length > 0 && (
              <div className="review-panel" role="alert">
                <h3>Validation Errors (Active Version Preserved)</h3>
                <div className="history-table-wrapper">
                  <table className="history-table">
                    <thead>
                      <tr><th>File / Row / Record ID</th><th>Reason</th></tr>
                    </thead>
                    <tbody>
                      {policyValidationErrors.map((e) => (
                        <tr key={`${e.location}:${e.reason}`}>
                          <td><code>{e.location}</code></td>
                          <td>{e.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <form className="auth-form" onSubmit={handlePreparePolicyActivation}>
              <h3>Activate Policy Snapshot</h3>
              <div className="form-grid">
                <label>
                  Version
                  <select value={policyVersionLabel} onChange={(e) => handlePolicyVersionChange(e.target.value)}>
                    <option value="V2">V2</option>
                    <option value="V3">V3</option>
                    <option value="V4">V4</option>
                  </select>
                </label>
                <label>
                  Source Label (optional)
                  <input
                    placeholder="e.g. HackFusion_Policy_Updates.zip#V3"
                    value={policySourceLabel}
                    onChange={(e) => setPolicySourceLabel(e.target.value)}
                  />
                </label>
                <label>
                  department_directory.csv
                  <input ref={policyFileInputRefs.departments} type="file" accept=".csv,text/csv" onChange={(e) => setPolicyFiles({ ...policyFiles, departments: e.target.files?.[0] || null })} required />
                </label>
                <label>
                  fields.csv
                  <input ref={policyFileInputRefs.fields} type="file" accept=".csv,text/csv" onChange={(e) => setPolicyFiles({ ...policyFiles, fields: e.target.files?.[0] || null })} required />
                </label>
                <label>
                  grievance_category_master.csv
                  <input ref={policyFileInputRefs.categories} type="file" accept=".csv,text/csv" onChange={(e) => setPolicyFiles({ ...policyFiles, categories: e.target.files?.[0] || null })} required />
                </label>
                <label>
                  local_rules.csv
                  <input ref={policyFileInputRefs.localRules} type="file" accept=".csv,text/csv" onChange={(e) => setPolicyFiles({ ...policyFiles, localRules: e.target.files?.[0] || null })} required />
                </label>
              </div>
              <div style={{ marginTop: '12px', marginBottom: '12px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="checkbox"
                    checked={policyAllowCorrection}
                    onChange={(e) => {
                      setPolicyAllowCorrection(e.target.checked);
                      setConfirmingActivation(false);
                    }}
                  />
                  <span>Create a new immutable correction revision (preserves existing {policyVersionLabel} revision in history)</span>
                </label>
                {policyAllowCorrection && (
                  <label style={{ display: 'block', marginTop: '8px' }}>
                    Correction Reason (mandatory)
                    <input
                      type="text"
                      maxLength={500}
                      placeholder="e.g. Supersedes accidental V3 rev 1 uploaded with V2 CSV files"
                      value={policyCorrectionReason}
                      onChange={(e) => setPolicyCorrectionReason(e.target.value)}
                      required
                    />
                  </label>
                )}
              </div>
              <p className="field-hint">
                Changing the Version dropdown automatically clears selected CSV files to prevent accidental cross-version uploads.
              </p>
              {!confirmingActivation ? (
                <button type="submit" className="primary-btn" disabled={isLoading}>
                  Validate &amp; Review Activation
                </button>
              ) : (
                <div className="review-panel" role="dialog" aria-label="Confirm Policy Snapshot Activation">
                  <p>
                    <strong>Confirm activation of snapshot {policyVersionLabel}{policyAllowCorrection ? ' (new corrected immutable revision)' : ''}?</strong>{' '}
                    All four CSV files are validated atomically before any database write and the active pointer switches in one transaction.
                  </p>
                  {policyAllowCorrection && (
                    <p><strong>Correction Reason:</strong> {policyCorrectionReason.trim()}</p>
                  )}
                  <ul style={{ margin: '8px 0 12px', paddingLeft: '20px' }}>
                    <li><code>department_directory.csv</code>: <strong>{policyFiles.departments?.name}</strong> — {formatBytes(policyFiles.departments?.size)}</li>
                    <li><code>fields.csv</code>: <strong>{policyFiles.fields?.name}</strong> — {formatBytes(policyFiles.fields?.size)}</li>
                    <li><code>grievance_category_master.csv</code>: <strong>{policyFiles.categories?.name}</strong> — {formatBytes(policyFiles.categories?.size)}</li>
                    <li><code>local_rules.csv</code>: <strong>{policyFiles.localRules?.name}</strong> — {formatBytes(policyFiles.localRules?.size)}</li>
                  </ul>
                  <div className="auth-actions-row">
                    <button type="button" className="primary-btn" disabled={isLoading} onClick={handleConfirmPolicyActivation}>
                      Confirm Activate {policyVersionLabel}
                    </button>
                    <button type="button" className="auth-secondary-btn" disabled={isLoading} onClick={() => setConfirmingActivation(false)}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </form>

            <div className="history-table-wrapper">
              <h3>Activation History</h3>
              <table className="history-table">
                <thead>
                  <tr>
                    <th>Version</th>
                    <th>Rev</th>
                    <th>Status</th>
                    <th>Depts</th>
                    <th>Fields</th>
                    <th>Cats</th>
                    <th>Rules</th>
                    <th>SHA-256</th>
                    <th>Supersedes</th>
                    <th>Correction Reason</th>
                    <th>Activated At</th>
                  </tr>
                </thead>
                <tbody>
                  {(!policyData?.versions || policyData.versions.length === 0) && !isLoading && (
                    <tr><td colSpan="11">No policy snapshots activated yet.</td></tr>
                  )}
                  {(policyData?.versions || []).map((v) => (
                    <tr key={v.policyVersionId}>
                      <td><strong>{v.versionLabel}</strong></td>
                      <td>rev {v.revisionNumber ?? 1}</td>
                      <td>{v.active ? 'ACTIVE (RUNTIME)' : 'HISTORICAL'}</td>
                      <td>{v.departmentsCount}</td>
                      <td>{v.fieldsCount}</td>
                      <td>{v.categoriesCount}</td>
                      <td>{v.localRulesCount}</td>
                      <td><code>{String(v.contentSha256 || '').slice(0, 12)}</code></td>
                      <td><code>{v.supersedesVersionId ? String(v.supersedesVersionId).slice(0, 8) : '—'}</code></td>
                      <td>{v.correctionReason || '—'}</td>
                      <td>{v.activatedAt || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'users' && (
          <>
            <form className="auth-form" onSubmit={handleCreateUser} style={{ marginBottom: '20px' }}>
              <h3>Provision Staff Account</h3>
              <div className="form-grid">
                <input placeholder="Full name" value={newUser.fullName} onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })} required />
                <input placeholder="Email" type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} required />
                <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}>
                  <option value="ROLE_OFFICER">ROLE_OFFICER</option>
                  <option value="ROLE_SUPERVISOR">ROLE_SUPERVISOR</option>
                  <option value="ROLE_ADMIN">ROLE_ADMIN</option>
                </select>
                <input placeholder="Department code (e.g. WATER_SUPPLY)" value={newUser.departmentCode} onChange={(e) => setNewUser({ ...newUser, departmentCode: e.target.value })} />
                <input placeholder="Wards CSV (e.g. 1,2,3,4)" value={newUser.wardScope} onChange={(e) => setNewUser({ ...newUser, wardScope: e.target.value })} />
              </div>
              <button type="submit" className="primary-btn">Create Pending Account</button>
              {issuedLink && (
                <p className="review-routing-note" role="status">
                  One-time activation link (share manually, never logged): <code>{issuedLink}</code>
                </p>
              )}
            </form>

            <div className="history-table-wrapper">
              <table className="history-table">
                <thead>
                  <tr><th>Name</th><th>Email</th><th>Role</th><th>Dept</th><th>Status</th><th>Version</th></tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.staffId}>
                      <td>{u.fullName}</td><td>{u.email}</td><td>{u.role}</td>
                      <td>{u.departmentCode || '—'}</td><td>{u.accountStatus}</td><td>{u.version}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'audit' && (
          <div className="history-table-wrapper">
            <table className="history-table">
              <thead>
                <tr><th>Time</th><th>Agent / Model</th><th>Action</th><th>Ref ID</th><th>Policy Outcome</th><th>Review?</th></tr>
              </thead>
              <tbody>
                {auditLogs.length === 0 && !isLoading && <tr><td colSpan="6">No audit entries yet.</td></tr>}
                {auditLogs.map((a) => (
                  <tr key={a.executionId}>
                    <td>{a.createdAt}</td>
                    <td>{a.agentName} ({a.modelName})</td>
                    <td>{a.actionName}</td>
                    <td>{a.referenceId || '—'}</td>
                    <td>{a.policyOutcome}</td>
                    <td>{a.requiresHumanReview ? 'Yes' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
