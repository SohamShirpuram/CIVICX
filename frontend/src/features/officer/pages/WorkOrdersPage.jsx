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
import StatusBadge from '../components/StatusBadge.jsx';

export default function WorkOrdersPage({ workOrders, loading = false, error = '', onOpenComplaint }) {
  return (
    <div>
      <PageHeader
        title="Department Work Orders"
        description="Persisted local work orders, policy SLA targets, and routing dispatch status"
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
              <TableHeaderCell>Work Order ID</TableHeaderCell>
              <TableHeaderCell>Linked Complaint</TableHeaderCell>
              <TableHeaderCell>Department &amp; Category</TableHeaderCell>
              <TableHeaderCell>Dispatch Mode &amp; Default Assignee</TableHeaderCell>
              <TableHeaderCell>SLA Target</TableHeaderCell>
              <TableHeaderCell>SLA Due Date</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading && (
              <TableRow>
                <TableCell colSpan={7}>Loading work orders…</TableCell>
              </TableRow>
            )}
            {!loading && workOrders.length === 0 && (
              <TableRow>
                <TableCell colSpan={7}>
                  No persisted work orders in your authorized scope yet.
                </TableCell>
              </TableRow>
            )}
            {!loading && workOrders.map((wo) => (
              <TableRow key={wo.id}>
                <TableCell>
                  <strong>{wo.id}</strong>
                </TableCell>
                <TableCell>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onOpenComplaint(wo.complaintId)}
                  >
                    {wo.complaintId}
                  </Button>
                </TableCell>
                <TableCell>{wo.title}</TableCell>
                <TableCell>
                  <div>{wo.dispatchMode || wo.contractor}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Default Assignee: {wo.assignedOfficer}
                  </div>
                </TableCell>
                <TableCell>
                  <strong>{wo.slaLabel || wo.budgetEstimate}</strong>
                </TableCell>
                <TableCell>{wo.dueDate}</TableCell>
                <TableCell>
                  <StatusBadge status={wo.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableShell>
    </div>
  );
}
