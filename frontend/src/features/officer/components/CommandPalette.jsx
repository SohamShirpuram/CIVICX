import React, { useEffect, useMemo, useState } from 'react';
import * as RadixDialog from '@radix-ui/react-dialog';
import { ArrowRight, MapPin, Search, ShieldCheck, Sparkles, X } from 'lucide-react';
import { canAccessPage } from '../utils/rbac.js';

const QUICK_PAGES = [
  { id: 'dashboard', label: 'Dashboard Overview', hint: 'KPIs & live trends' },
  { id: 'complaints', label: 'Complaint Management', hint: 'Priority-ordered queue' },
  { id: 'approvals', label: 'Approvals Queue', hint: 'Human review sign-off' },
  { id: 'incidents', label: 'Incident Groups', hint: 'Linked complaints' },
  { id: 'assignments', label: 'Assignments', hint: 'Active officer load' },
  { id: 'work_orders', label: 'Work Orders', hint: 'Persisted dispatches' },
  { id: 'map', label: 'Complaint Map', hint: 'MapLibre + OSM' },
  { id: 'analytics', label: 'Analytics & Heatmap', hint: 'Live Recharts suite' },
  { id: 'notifications', label: 'Notifications Center', hint: 'SLA & human attention' },
  { id: 'profile', label: 'Profile', hint: 'Staff scope details' },
  { id: 'settings', label: 'Settings', hint: 'Display & contrast' },
];

export default function CommandPalette({
  open,
  onOpenChange,
  role,
  complaints,
  onNavigate,
  onOpenComplaint,
}) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const matchingComplaints = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return complaints.slice(0, 5);
    return complaints
      .filter((c) =>
        [c.id, c.citizenName, c.category, c.department, c.location]
          .join(' ')
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6);
  }, [complaints, query]);

  const matchingPages = useMemo(() => {
    const allowed = QUICK_PAGES.filter((p) => canAccessPage(role, p.id));
    const q = query.trim().toLowerCase();
    if (!q) return allowed.slice(0, 6);
    return allowed.filter((p) => p.label.toLowerCase().includes(q) || p.hint.toLowerCase().includes(q));
  }, [role, query]);

  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="modal-backdrop" />
        <RadixDialog.Content
          className="modal-dialog"
          style={{ maxWidth: 580, padding: 0, overflow: 'hidden' }}
          aria-label="Officer Command Palette"
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '14px 16px',
              borderBottom: '1px solid var(--border-color)',
            }}
          >
            <Search size={18} style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Jump to complaint ID, ward, department, or module..."
              style={{
                flex: 1,
                border: 'none',
                outline: 'none',
                background: 'transparent',
                color: 'var(--text-primary)',
                fontSize: '0.96rem',
                fontFamily: 'inherit',
              }}
            />
            <RadixDialog.Close asChild>
              <button type="button" className="icon-btn" aria-label="Close command palette">
                <X size={16} />
              </button>
            </RadixDialog.Close>
          </div>

          <div style={{ maxHeight: 380, overflowY: 'auto', padding: 12 }}>
            <div className="meta-item-label" style={{ padding: '4px 8px' }}>
              Complaints
            </div>
            {matchingComplaints.length === 0 ? (
              <div style={{ padding: '8px 10px', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                No matching grievances
              </div>
            ) : (
              matchingComplaints.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="profile-dropdown-item"
                  onClick={() => {
                    onOpenComplaint(c.id);
                    onOpenChange(false);
                  }}
                >
                  <Sparkles size={15} style={{ color: 'var(--gov-saffron)', flexShrink: 0 }} />
                  <span style={{ fontWeight: 700 }}>{c.id}</span>
                  <span
                    style={{
                      flex: 1,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      color: 'var(--text-secondary)',
                      fontSize: '0.85rem',
                    }}
                  >
                    {c.category} — {c.location}
                  </span>
                  <ArrowRight size={14} />
                </button>
              ))
            )}

            <div className="meta-item-label" style={{ padding: '10px 8px 4px' }}>
              Navigation
            </div>
            {matchingPages.map((page) => (
              <button
                key={page.id}
                type="button"
                className="profile-dropdown-item"
                onClick={() => {
                  onNavigate(page.id);
                  onOpenChange(false);
                }}
              >
                {page.id === 'map' ? (
                  <MapPin size={15} style={{ color: 'var(--gov-navy)' }} />
                ) : (
                  <ShieldCheck size={15} style={{ color: 'var(--gov-navy)' }} />
                )}
                <span style={{ fontWeight: 600, flex: 1 }}>{page.label}</span>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{page.hint}</span>
              </button>
            ))}
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
