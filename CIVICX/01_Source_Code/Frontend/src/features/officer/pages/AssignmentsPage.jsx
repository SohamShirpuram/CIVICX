import React from 'react';
import {
  Button,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableShell,
} from '../../../components/ui/index.js';
import PriorityBadge from '../components/PriorityBadge.jsx';
import SLATimer from '../components/SLATimer.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

import { getAssignmentStatusLabel } from '../utils/workflowHelpers.js';

export default function AssignmentsPage({ complaints, loading = false, error = '', onOpenComplaint }) {
  const activeAssignments = complaints.filter((c) => c.status !== 'Resolved');

  return (
    <div>
      <PageHeader
        title="Field Assignments"
        description="Track grievances assigned to ward engineers, inspectors, and technical squads"
      />

      {error && (
        <div
          role="alert"
          style={{
            padding: '10px 14px',
            marginBottom: 14,
            borderRadius: 8,
            background: 'var(--gov-red-soft)',
            color: 'var(--gov-red)',
            fontSize: '0.88rem',
            fontWeight: 600,
          }}
        >
          {error}
        </div>
      )}

      <TableShell>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Complaint ID</TableHeaderCell>
              <TableHeaderCell>Assigned Officer</TableHeaderCell>
              <TableHeaderCell>Department</TableHeaderCell>
              <TableHeaderCell>Priority</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
              <TableHeaderCell>SLA Remaining</TableHeaderCell>
              <TableHeaderCell>Action</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading && (
              <TableRow>
                <TableCell colSpan={7}>Loading assignments…</TableCell>
              </TableRow>
            )}
            {!loading && activeAssignments.length === 0 && (
              <TableRow>
                <TableCell colSpan={7}>
                  No active assignments found in your authorized scope.
                </TableCell>
              </TableRow>
            )}
            {!loading && activeAssignments.map((c) => {
              const assigneeLabel = getAssignmentStatusLabel(c);
              const isAssigned = Boolean(c.assignedOfficerId);
              return (
              <TableRow key={c.id}>
                <TableCell>
                  <strong>{c.id}</strong>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{c.category}</div>
                  {(c.humanAttentionRequired || c.reopened) && (
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                      {c.humanAttentionRequired && (
                        <span className="gov-badge badge-escalated" style={{ fontSize: '0.7rem' }}>
                          Human Attention
                        </span>
                      )}
                      {c.reopened && (
                        <span className="gov-badge badge-in_progress" style={{ fontSize: '0.7rem' }}>
                          Reopened
                        </span>
                      )}
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  <strong style={{ color: isAssigned ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                    {assigneeLabel}
                  </strong>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {isAssigned ? 'Assigned' : 'Unassigned'}
                  </div>
                </TableCell>
                <TableCell>{c.department}</TableCell>
                <TableCell>
                  <PriorityBadge priority={c.priority} />
                </TableCell>
                <TableCell>
                  <StatusBadge status={c.status} />
                </TableCell>
                <TableCell>
                  <SLATimer hoursRemaining={c.slaHoursRemaining} status={c.status} />
                </TableCell>
                <TableCell>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onOpenComplaint(c.id)}
                  >
                    Manage
                  </Button>
                </TableCell>
              </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableShell>
    </div>
  );
}
