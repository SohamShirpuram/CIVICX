import React, { useMemo, useState } from 'react';
import ConfirmActionModal from './ConfirmActionModal.jsx';
import { SearchIcon } from './Icons.jsx';
import StatusBadge from './StatusBadge.jsx';
import UIStateView from './UIStateView.jsx';

export default function ApprovalTable({
  complaints,
  officerRole = 'ROLE_OFFICER',
  departments = [],
  onPerformAction,
  onOpenComplaint,
  onGoToComplaints,
}) {
  const canReview = officerRole === 'ROLE_SUPERVISOR' || officerRole === 'ROLE_ADMIN';
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [modalState, setModalState] = useState(null);

  const pendingApprovals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      if (!(c.requiresHumanReview && c.humanReviewStatus === 'PENDING')) return false;
      if (deptFilter !== 'All' && c.department !== deptFilter) return false;
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        (c.category || '').toLowerCase().includes(q)
      );
    });
  }, [complaints, search, deptFilter]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pending Approvals</h1>
          <p className="page-subtitle">
            Review field officer recommendations and authorize departmental work orders
          </p>
        </div>
      </div>

      <div className="officer-card" style={{ marginBottom: 16 }}>
        <div className="filter-bar" style={{ marginBottom: 0 }}>
          <div className="search-input-wrap">
            <span className="search-input-icon" aria-hidden="true">
              <SearchIcon />
            </span>
            <label htmlFor="approval-search" className="officer-skip-link">
              Search approvals
            </label>
            <input
              id="approval-search"
              type="search"
              className="officer-input"
              placeholder="Search by complaint ID, summary, or recommendation..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            aria-label="Filter approvals by department"
            className="officer-select"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
          >
            <option value="All">All Departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>
      </div>

      {pendingApprovals.length === 0 ? (
        <UIStateView type="no_approvals" onAction={onGoToComplaints} />
      ) : (
        <div className="table-responsive">
          <table className="officer-table">
            <thead>
              <tr>
                <th>Complaint Summary</th>
                <th>Officer Recommendation</th>
                <th>Current Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pendingApprovals.map((c) => (
                <tr key={c.id}>
                  <td>
                    <button
                      type="button"
                      onClick={() => onOpenComplaint(c.id)}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        color: 'var(--gov-navy)',
                        fontWeight: 700,
                        cursor: 'pointer',
                        textDecoration: 'underline',
                      }}
                    >
                      {c.id}
                    </button>
                    <div style={{ fontWeight: 600, marginTop: 4 }}>{c.title}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {c.department} • {c.location}
                    </div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 500 }}>
                      {c.officerRecommendation || 'Standard field remediation requested'}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Recommended by {c.assignedTo}
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={c.status} />
                  </td>
                  <td>
                    {canReview ? (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          onClick={() => setModalState({ complaint: c, action: 'APPROVE_REVIEW', label: 'Approve Human Review' })}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="btn btn-warning btn-sm"
                          onClick={() => setModalState({ complaint: c, action: 'HOLD_REVIEW', label: 'Hold Review' })}
                        >
                          Hold
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => setModalState({ complaint: c, action: 'ESCALATE_REVIEW', label: 'Escalate Review' })}
                        >
                          Escalate
                        </button>
                      </div>
                    ) : (
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        Supervisor / Admin required
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmActionModal
        isOpen={Boolean(modalState)}
        actionLabel={modalState?.label || ''}
        complaintId={modalState?.complaint?.referenceId || ''}
        remarksRequired
        onCancel={() => setModalState(null)}
        onConfirm={async (payload) => {
          const ok = await onPerformAction(modalState.complaint, modalState.action, payload);
          if (ok) setModalState(null);
        }}
      />
    </div>
  );
}
