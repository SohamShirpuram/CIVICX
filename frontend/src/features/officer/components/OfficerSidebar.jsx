import React from 'react';
import {
  BarChart3,
  BadgeCheck,
  Bell,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Landmark,
  Layers,
  LayoutDashboard,
  LogOut,
  Map,
  Settings,
  ShieldCheck,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import { canAccessPage } from '../utils/rbac.js';

const MENU_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'admin_portal', label: 'Admin Portal', icon: ShieldCheck },
  { id: 'collector_portal', label: 'Collector Portal', icon: Landmark },
  { id: 'complaints', label: 'Complaints', icon: ClipboardList },
  { id: 'approvals', label: 'Approvals', icon: BadgeCheck },
  { id: 'incidents', label: 'Incidents', icon: Layers },
  { id: 'assignments', label: 'Assignments', icon: Users },
  { id: 'work_orders', label: 'Work Orders', icon: Wrench },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'map', label: 'Complaint Map', icon: Map },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function OfficerSidebar({
  activePage,
  role,
  collapsed,
  mobileOpen,
  pendingApprovalsCount,
  unreadNotificationsCount,
  t,
  onSelectPage,
  onToggleCollapse,
  onCloseMobile,
  onLogout,
}) {
  const visibleItems = MENU_ITEMS.filter((item) => canAccessPage(role, item.id));
  const getBadge = (id) => {
    if (id === 'approvals' && pendingApprovalsCount > 0) return pendingApprovalsCount;
    if (id === 'notifications' && unreadNotificationsCount > 0) return unreadNotificationsCount;
    return null;
  };

  return (
    <>
      <div
        className={`sidebar-backdrop ${mobileOpen ? 'mobile-open' : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside
        className={`officer-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}
        aria-label="Officer portal navigation"
      >
        <div className="sidebar-top">
          {!collapsed && <span className="sidebar-section-label">{t?.navSection || 'Navigation'}</span>}
          <button
            type="button"
            className="sidebar-collapse-btn"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            onClick={onToggleCollapse}
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>

        <nav className="sidebar-nav">
          {visibleItems.map((item) => {
            const isActive = activePage === item.id;
            const badge = getBadge(item.id);
            const label = t?.nav?.[item.id] || item.label;
            return (
              <button
                key={item.id}
                type="button"
                className={`sidebar-nav-btn ${isActive ? 'active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                title={collapsed ? label : undefined}
                onClick={() => {
                  onSelectPage(item.id);
                  onCloseMobile();
                }}
              >
                <item.icon size={19} aria-hidden="true" />
                {!collapsed && <span>{label}</span>}
                {!collapsed && badge !== null && (
                  <span className="sidebar-nav-badge">{badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="sidebar-nav-btn"
            title={collapsed ? 'Logout' : undefined}
            onClick={onLogout}
          >
            <LogOut size={19} aria-hidden="true" />
            {!collapsed && <span>{t?.nav?.logout || 'Logout'}</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
