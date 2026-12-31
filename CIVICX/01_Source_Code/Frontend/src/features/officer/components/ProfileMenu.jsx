import React, { useEffect, useRef, useState } from 'react';
import { ChevronIcon } from './Icons.jsx';

export default function ProfileMenu({ officer, onNavigate, onLogout }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const initials = officer.name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="profile-menu-wrapper" ref={menuRef}>
      <button
        type="button"
        className="profile-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Open officer profile menu"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="profile-avatar" aria-hidden="true">
          {initials}
        </span>
        <span className="profile-meta">
          <span className="profile-name">{officer.name}</span>
          <span className="profile-role">{officer.employeeId}</span>
        </span>
        <ChevronIcon size={16} direction={open ? 'up' : 'down'} />
      </button>

      {open && (
        <div className="profile-dropdown" role="menu" aria-label="Officer account options">
          <div className="profile-dropdown-header">
            <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{officer.name}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {officer.role} · {officer.employeeId}
            </div>
            {officer.departmentCode && (
              <div style={{ fontSize: '0.76rem', color: 'var(--gov-navy)', marginTop: 2 }}>
                Department: {officer.departmentCode.replace(/_/g, ' ')}
              </div>
            )}
            {officer.email && (
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
                {officer.email}
              </div>
            )}
          </div>
          <button
            type="button"
            role="menuitem"
            className="profile-dropdown-item"
            onClick={() => {
              setOpen(false);
              if (typeof window !== 'undefined') window.location.assign('/');
            }}
          >
            🏠 Public Homepage
          </button>
          <button
            type="button"
            role="menuitem"
            className="profile-dropdown-item"
            onClick={() => {
              setOpen(false);
              onNavigate('profile');
            }}
          >
            👤 My Profile
          </button>
          <button
            type="button"
            role="menuitem"
            className="profile-dropdown-item"
            onClick={() => {
              setOpen(false);
              onNavigate('settings');
            }}
          >
            ⚙️ Portal Settings
          </button>
          <button
            type="button"
            role="menuitem"
            className="profile-dropdown-item danger"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
          >
            🚪 Logout
          </button>
        </div>
      )}
    </div>
  );
}
