import React, { useEffect, useState } from 'react';
import { CloseIcon } from './Icons.jsx';

const NOTIFICATION_TYPES = [
  'All',
  'New Complaint',
  'Assignment',
  'Citizen Reply',
  'Approval Needed',
  'SLA Warning',
  'Escalation',
];

export default function NotificationPanel({
  isOpen,
  notifications,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onOpenComplaint,
  embedded = false,
}) {
  const [selectedType, setSelectedType] = useState('All');

  useEffect(() => {
    if (!isOpen || embedded) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, embedded, onClose]);

  if (!isOpen && !embedded) return null;

  const filtered =
    selectedType === 'All'
      ? notifications
      : notifications.filter((n) => n.type === selectedType);

  const content = (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div
        style={{
          padding: embedded ? '0 0 16px' : '18px 18px 14px',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <div>
          <h2 className="officer-card-title">Notification Center</h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {notifications.filter((n) => n.unread).length} unread alerts
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={onMarkAllRead}>
            Mark all read
          </button>
          {!embedded && (
            <button
              type="button"
              className="icon-btn"
              aria-label="Close notification panel"
              onClick={onClose}
            >
              <CloseIcon />
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          padding: embedded ? '14px 0' : '12px 16px',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <label htmlFor="notif-type-filter" className="officer-skip-link">
          Filter notifications by type
        </label>
        <select
          id="notif-type-filter"
          className="officer-select"
          style={{ width: '100%' }}
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
        >
          {NOTIFICATION_TYPES.map((type) => (
            <option key={type} value={type}>
              Filter: {type}
            </option>
          ))}
        </select>
      </div>

      <div style={{ flex: 1, overflowY: 'auto' }}>
        {filtered.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>
            No notifications for "{selectedType}".
          </div>
        ) : (
          filtered.map((item) => (
            <div key={item.id} className={`notif-item ${item.unread ? 'unread' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span className="gov-badge badge-submitted">{item.type}</span>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {item.timestamp}
                </span>
              </div>
              <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                {item.unread && (
                  <span
                    aria-label="Unread"
                    style={{ color: 'var(--gov-saffron)', marginRight: 6 }}
                  >
                    ●
                  </span>
                )}
                {item.title}
              </div>
              <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                {item.message}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                {item.complaintId && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      onMarkRead(item.id);
                      onOpenComplaint(item.complaintId);
                      if (!embedded) onClose();
                    }}
                  >
                    View {item.complaintId}
                  </button>
                )}
                {item.unread && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => onMarkRead(item.id)}
                  >
                    Mark read
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  if (embedded) {
    return <div className="officer-card">{content}</div>;
  }

  return (
    <>
      <div className="notif-drawer-backdrop" onClick={onClose} aria-hidden="true" />
      <aside className="notif-drawer" aria-label="Notifications drawer">
        {content}
      </aside>
    </>
  );
}
