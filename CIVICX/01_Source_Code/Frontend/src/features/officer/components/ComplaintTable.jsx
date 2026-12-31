import React, { useMemo, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import {
  Button,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableShell,
} from '../../../components/ui/index.js';
import { SearchIcon } from './Icons.jsx';
import PriorityBadge from './PriorityBadge.jsx';
import SLATimer from './SLATimer.jsx';
import StatusBadge from './StatusBadge.jsx';
import UIStateView from './UIStateView.jsx';

const PRIORITY_WEIGHT = { Critical: 4, High: 3, Medium: 2, Low: 1 };
const PAGE_SIZE = 5;
const COLUMN_LABELS = {
  select: 'Select',
  id: 'Complaint ID',
  citizenName: 'Citizen',
  category: 'Category',
  department: 'Department',
  location: 'Location',
  submittedDate: 'Submitted',
  priority: 'Priority',
  status: 'Status',
  slaHoursRemaining: 'SLA',
  action: 'Action',
};

function exportComplaints(rows, filename) {
  const headers = ['Complaint ID', 'Citizen', 'Category', 'Department', 'Location', 'Status', 'Priority'];
  const values = rows.map((row) => [
    row.id,
    row.citizenName,
    row.category,
    row.department,
    row.location,
    row.status,
    row.priority,
  ]);
  const csv = [headers, ...values]
    .map((record) =>
      record
        .map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`)
        .join(',')
    )
    .join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function SortHeader({ column, label }) {
  const sortDirection = column.getIsSorted();
  return (
    <button
      type="button"
      className="sort-btn"
      onClick={column.getToggleSortingHandler()}
      aria-label={`Sort by ${label}`}
    >
      {label} {sortDirection === 'asc' ? '▲' : sortDirection === 'desc' ? '▼' : ''}
    </button>
  );
}

export default function ComplaintTable({
  complaints,
  departments = [],
  initialStatusFilter = 'All',
  initialSearch = '',
  onOpenComplaint,
}) {
  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [sorting, setSorting] = useState([]);
  const [rowSelection, setRowSelection] = useState({});
  const [columnVisibility, setColumnVisibility] = useState({});

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return complaints.filter((complaint) => {
      if (statusFilter !== 'All') {
        if (statusFilter === 'SLA Risk') {
          if (complaint.rawStatus === 'RESOLVED' || complaint.rawStatus === 'REJECTED' || complaint.slaHoursRemaining == null || complaint.slaHoursRemaining > 24) return false;
        } else if (statusFilter === 'Human Attention') {
          if (!complaint.humanAttentionRequired) return false;
        } else if (complaint.status !== statusFilter) {
          return false;
        }
      }
      if (priorityFilter !== 'All' && complaint.priority !== priorityFilter) return false;
      if (deptFilter !== 'All' && complaint.department !== deptFilter) return false;
      if (!query) return true;
      return [
        complaint.id,
        complaint.citizenName,
        complaint.category,
        complaint.location,
        complaint.title,
      ].some((value) => String(value).toLowerCase().includes(query));
    });
  }, [complaints, search, statusFilter, priorityFilter, deptFilter]);

  const columns = useMemo(
    () => [
      {
        id: 'select',
        header: ({ table }) => (
          <input
            type="checkbox"
            aria-label="Select all complaints"
            checked={table.getIsAllRowsSelected()}
            ref={(element) => {
              if (element) element.indeterminate = table.getIsSomeRowsSelected();
            }}
            onChange={table.getToggleAllRowsSelectedHandler()}
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            aria-label={`Select ${row.original.id}`}
            checked={row.getIsSelected()}
            onChange={row.getToggleSelectedHandler()}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
      {
        accessorKey: 'id',
        header: ({ column }) => <SortHeader column={column} label="Complaint ID" />,
        cell: ({ row }) => (
          <>
            <strong style={{ color: 'var(--gov-navy)' }}>{row.original.id}</strong>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              {row.original.preferredLanguage}
            </div>
          </>
        ),
      },
      { accessorKey: 'citizenName', header: 'Citizen Name' },
      { accessorKey: 'category', header: 'Category' },
      { accessorKey: 'department', header: 'Department' },
      { accessorKey: 'location', header: 'Location' },
      {
        accessorKey: 'submittedDate',
        header: ({ column }) => <SortHeader column={column} label="Submitted Date" />,
      },
      {
        id: 'priority',
        header: ({ column }) => <SortHeader column={column} label="Priority" />,
        accessorFn: (complaint) => PRIORITY_WEIGHT[complaint.priority] || 0,
        cell: ({ row }) => <PriorityBadge priority={row.original.priority} />,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'slaHoursRemaining',
        header: ({ column }) => <SortHeader column={column} label="SLA Remaining" />,
        cell: ({ row }) => (
          <SLATimer
            hoursRemaining={row.original.slaHoursRemaining}
            status={row.original.status}
          />
        ),
      },
      {
        id: 'action',
        header: 'Action',
        enableSorting: false,
        cell: ({ row }) => (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onOpenComplaint(row.original.id)}
          >
            Review
          </button>
        ),
      },
    ],
    [onOpenComplaint]
  );

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting, rowSelection, columnVisibility },
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    getRowId: (row) => row.id,
    enableRowSelection: true,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: PAGE_SIZE } },
  });

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('All');
    setPriorityFilter('All');
    setDeptFilter('All');
    table.resetSorting();
    table.setPageIndex(0);
  };

  const pageIndex = table.getState().pagination.pageIndex;
  const pageCount = table.getPageCount();
  const selectedRows = table.getSelectedRowModel().rows.map((row) => row.original);

  return (
    <section aria-label="Complaint management">
      <div className="officer-card" style={{ marginBottom: 16 }}>
        <div className="filter-bar" style={{ marginBottom: 0 }}>
          <div className="search-input-wrap">
            <span className="search-input-icon" aria-hidden="true">
              <SearchIcon />
            </span>
            <label htmlFor="complaint-search" className="officer-skip-link">
              Search complaints
            </label>
            <Input
              id="complaint-search"
              type="search"
              className="officer-input"
              placeholder="Search by ID, citizen, category, or location..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                table.setPageIndex(0);
              }}
            />
          </div>

          <Select
            aria-label="Filter by status"
            className="officer-select"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              table.setPageIndex(0);
            }}
          >
            <option value="All">All Statuses</option>
            <option value="Submitted">Submitted</option>
            <option value="Under Review">Under Review</option>
            <option value="Assigned">Assigned</option>
            <option value="In Progress">In Progress</option>
            <option value="Pending Approval">Pending Approval</option>
            <option value="Resolved">Resolved</option>
            <option value="Rejected">Rejected</option>
            <option value="SLA Risk">SLA Risk (≤ 24h)</option>
            <option value="Human Attention">Human Attention</option>
          </Select>

          <Select
            aria-label="Filter by priority"
            className="officer-select"
            value={priorityFilter}
            onChange={(event) => {
              setPriorityFilter(event.target.value);
              table.setPageIndex(0);
            }}
          >
            <option value="All">All Priorities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </Select>

          <Select
            aria-label="Filter by department"
            className="officer-select"
            value={deptFilter}
            onChange={(event) => {
              setDeptFilter(event.target.value);
              table.setPageIndex(0);
            }}
          >
            <option value="All">All Departments</option>
            {departments.map((department) => (
              <option key={department} value={department}>
                {department}
              </option>
            ))}
          </Select>

          <Button variant="secondary" onClick={resetFilters}>
            Reset
          </Button>

          <details className="table-column-menu">
            <summary>Columns</summary>
            <div className="table-column-menu-content">
              {table
                .getAllLeafColumns()
                .filter((column) => column.getCanHide())
                .map((column) => (
                  <label key={column.id}>
                    <input
                      type="checkbox"
                      checked={column.getIsVisible()}
                      onChange={column.getToggleVisibilityHandler()}
                    />
                    {COLUMN_LABELS[column.id] || column.id}
                  </label>
                ))}
            </div>
          </details>

          <Button
            variant="secondary"
            onClick={() => exportComplaints(filtered, 'nanded-mahanagarpalika-complaints.csv')}
          >
            Export filtered
          </Button>
        </div>
      </div>

      {selectedRows.length > 0 && (
        <div className="bulk-action-bar" role="region" aria-label="Selected complaint actions">
          <span>
            <strong>{selectedRows.length}</strong> complaint
            {selectedRows.length === 1 ? '' : 's'} selected
          </span>
          <div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                exportComplaints(selectedRows, 'nanded-mahanagarpalika-selected-complaints.csv')
              }
            >
              Export selected
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => table.resetRowSelection()}
            >
              Clear selection
            </Button>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <UIStateView type="no_complaints" onAction={resetFilters} />
      ) : (
        <>
          <TableShell>
            <Table>
              <TableHead>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHeaderCell key={header.id}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </TableHeaderCell>
                    ))}
                  </TableRow>
                ))}
              </TableHead>
              <TableBody>
                {table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id} selected={row.getIsSelected()}>
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableShell>

          <div className="pagination-bar">
            <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              Showing {pageIndex * PAGE_SIZE + 1}–
              {Math.min((pageIndex + 1) * PAGE_SIZE, filtered.length)} of {filtered.length}{' '}
              grievances
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button
                variant="secondary"
                size="sm"
                disabled={!table.getCanPreviousPage()}
                onClick={() => table.previousPage()}
              >
                Previous
              </Button>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '0 10px',
                  fontWeight: 600,
                  fontSize: '0.88rem',
                }}
              >
                Page {pageIndex + 1} of {Math.max(1, pageCount)}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={!table.getCanNextPage()}
                onClick={() => table.nextPage()}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
