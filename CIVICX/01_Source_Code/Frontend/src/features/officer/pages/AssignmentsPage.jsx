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

export default function AssignmentsPage({ complaints, onOpenComplaint }) {
  const activeAssignments = complaints.filter((c) => c.status !== 'Resolved');

  return (
    <div>
      <PageHeader
        title="Field Assignments"
        description="Track grievances assigned to ward engineers, inspectors, and technical squads"
      />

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
            {activeAssignments.length === 0 && (
              <TableRow>
                <TableCell colSpan={7}>
                  No active assignments found in your authorized scope.
                </TableCell>
              </TableRow>
            )}
            {activeAssignments.map((c) => (
              <TableRow key={c.id}>
                <TableCell>
                  <strong>{c.id}</strong>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{c.category}</div>
                </TableCell>
                <TableCell>
                  <strong>{c.assignedTo}</strong>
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
            ))}
          </TableBody>
        </Table>
      </TableShell>
    </div>
  );
}
