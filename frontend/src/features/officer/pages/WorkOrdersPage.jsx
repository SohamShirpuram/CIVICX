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

export default function WorkOrdersPage({ workOrders, onOpenComplaint }) {
  return (
    <div>
      <PageHeader
        title="Department Work Orders"
        description="Approved field repairs, contractor dispatches, and budget allocations"
      />

      <TableShell>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Work Order ID</TableHeaderCell>
              <TableHeaderCell>Linked Complaint</TableHeaderCell>
              <TableHeaderCell>Scope of Work</TableHeaderCell>
              <TableHeaderCell>Contractor / Squad</TableHeaderCell>
              <TableHeaderCell>Est. Budget</TableHeaderCell>
              <TableHeaderCell>Due Date</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {workOrders.length === 0 && (
              <TableRow>
                <TableCell colSpan={7}>
                  No persisted work orders in your authorized scope yet.
                </TableCell>
              </TableRow>
            )}
            {workOrders.map((wo) => (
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
                  <div>{wo.contractor}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Lead: {wo.assignedOfficer}
                  </div>
                </TableCell>
                <TableCell>
                  <strong>{wo.budgetEstimate}</strong>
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
