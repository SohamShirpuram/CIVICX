import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Command } from 'lucide-react';
import ApprovalTable from './components/ApprovalTable.jsx';
import CommandPalette from './components/CommandPalette.jsx';
import ComplaintDetail from './components/ComplaintDetail.jsx';
import ComplaintTable from './components/ComplaintTable.jsx';
import Footer from './components/Footer.jsx';
import NotificationPanel from './components/NotificationPanel.jsx';
import OfficerHeader from './components/OfficerHeader.jsx';
import OfficerSidebar from './components/OfficerSidebar.jsx';
import UIStateView from './components/UIStateView.jsx';
import { getTranslator } from './i18n/translations.js';
import { canAccessPage, formatRoleLabel } from './utils/rbac.js';
import AssignmentsPage from './pages/AssignmentsPage.jsx';
import DashboardHome from './pages/DashboardHome.jsx';
import IncidentsPage from './pages/IncidentsPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotificationsPage from './pages/NotificationsPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import WorkOrdersPage from './pages/WorkOrdersPage.jsx';
import { normalizeOfficerActor, officerApi } from './services/officerApi.js';
import './styles/officer.css';
import '../../components/ui/ui.css';
import { PageTransition } from '../../components/ui/index.js';

const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage.jsx'));
const MapPage = lazy(() => import('./pages/MapPage.jsx'));

const EMPTY_ANALYTICS = {
  total: 0,
  active: 0,
  resolved: 0,
  rejected: 0,
  pendingApprovals: 0,
  humanAttentionCount: 0,
  resolutionRate: 0,
  avgResolutionHours: null,
  slaCompliance: 0,
  slaAtRiskCount: 0,
  citizenSatisfaction: null,
  feedbackCount: 0,
  byCategory: [],
  dailyTrend: [],
  monthlyTrend: [],
  departmentWorkload: [],
  officerProductivity: [],
  departmentRanking: [],
  wardHeatmap: [],
  wards: [],
};

export default function OfficerApp() {
  const [officer, setOfficer] = useState(null);
  const [citizenBlocked, setCitizenBlocked] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activePage, setActivePage] = useState('dashboard');
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [complaintInitialFilter, setComplaintInitialFilter] = useState('All');
  const [complaintInitialSearch, setComplaintInitialSearch] = useState('');

  const [complaints, setComplaints] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [notificationsReadPersisted, setNotificationsReadPersisted] = useState(false);
  const [workOrders, setWorkOrders] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [assignableOfficers, setAssignableOfficers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [analytics, setAnalytics] = useState(EMPTY_ANALYTICS);
  const [activeDepartment, setActiveDepartment] = useState('');
  const [actionSubmitting, setActionSubmitting] = useState(false);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);

  const [darkMode, setDarkMode] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [lang, setLang] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.localStorage.getItem('janaSevaOfficerLang') || 'en';
    }
    return 'en';
  });
  const [commandOpen, setCommandOpen] = useState(false);
  const [uiState, setUiState] = useState('ready');
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [toastMessage, setToastMessage] = useState('');

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? '' : prev));
    }, 4000);
  }, []);

  const handleSessionExpired = useCallback(() => {
    setOfficer(null);
    setSelectedComplaint(null);
    setComplaints([]);
    setWorkOrders([]);
    setIncidents([]);
    setNotifications([]);
    setAssignableOfficers([]);
    setNotifDrawerOpen(false);
    setAuthError('Your session has expired. Please sign in again.');
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    setUiState('loading');
    try {
      const bundle = await officerApi.fetchDashboardBundle();
      setComplaints(bundle.complaints);
      setNotifications(bundle.notifications);
      setNotificationsReadPersisted(bundle.notificationsReadPersisted);
      setWorkOrders(bundle.workOrders);
      setIncidents(bundle.incidents || []);
      setAssignableOfficers(bundle.assignableOfficers);
      setDepartments(bundle.departments);
      setAnalytics(bundle.analytics);
      setUiState('ready');
      return bundle;
    } catch (err) {
      if (err?.status === 401) {
        handleSessionExpired();
        return null;
      }
      setUiState('error');
      return null;
    }
  }, [handleSessionExpired]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/staff/login') {
      window.history.replaceState({}, '', '/officer');
    }
    let active = true;
    officerApi.getSession()
      .then(async (session) => {
        if (!active) return;
        const principal = normalizeOfficerActor(session);
        if (principal) {
          setCitizenBlocked(false);
          setOfficer(principal);
          setActiveDepartment(principal.role === 'ROLE_ADMIN' ? 'All Departments' : principal.department);
          await loadWorkspaceData();
        } else if (session?.authenticated && session?.role === 'ROLE_CITIZEN') {
          setCitizenBlocked(true);
          setOfficer(null);
        }
      })
      .catch(() => {
        // Stay on login page cleanly if backend is unreachable during bootstrap.
      })
      .finally(() => {
        if (active) setBootstrapping(false);
      });
    return () => { active = false; };
  }, [loadWorkspaceData]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('janaSevaOfficerLang', lang);
    }
  }, [lang]);

  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const handleLogin = async (credentials) => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const loggedInOfficer = await officerApi.login(credentials);
      if (!loggedInOfficer) {
        throw new Error('This account is not authorized for the Officer Portal.');
      }
      setOfficer(loggedInOfficer);
      setActiveDepartment(loggedInOfficer.role === 'ROLE_ADMIN' ? 'All Departments' : loggedInOfficer.department);
      setActivePage('dashboard');
      await loadWorkspaceData();
    } catch (err) {
      setAuthError(err?.message || 'Invalid staff credentials.');
      throw err;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await officerApi.logout();
    } catch {
      // Clear local UI session state even if session already expired.
    }
    setOfficer(null);
    setCitizenBlocked(false);
    setSelectedComplaint(null);
    setComplaints([]);
    setWorkOrders([]);
    setIncidents([]);
    setNotifications([]);
    setAssignableOfficers([]);
    setNotifDrawerOpen(false);
    setAuthError('');
    if (typeof window !== 'undefined') {
      window.location.assign('/');
    }
  };

  const handleOpenComplaint = useCallback(async (referenceId, staffList = assignableOfficers) => {
    try {
      const detail = await officerApi.fetchComplaintDetail(referenceId, staffList);
      setSelectedComplaint(detail);
      setActivePage('complaint_detail');
    } catch (err) {
      showToast(err?.message || `Could not open complaint ${referenceId}.`);
    }
  }, [assignableOfficers, showToast]);

  const handlePerformAction = async (complaint, actionKey, payload = {}) => {
    const referenceId = typeof complaint === 'string' ? complaint : complaint.referenceId;
    const version = typeof complaint === 'string'
      ? (complaints.find((c) => c.referenceId === referenceId)?.version ?? 0)
      : complaint.version;

    setActionSubmitting(true);
    try {
      if (actionKey === 'ASSIGN') {
        await officerApi.assignComplaint(referenceId, {
          assignedOfficerId: payload.assignedOfficerId,
          version,
          remarks: payload.remarks || 'Assigned via Officer Portal',
        });
      } else if (actionKey === 'FORWARD') {
        await officerApi.assignComplaint(referenceId, {
          departmentCode: payload.departmentCode,
          version,
          remarks: payload.remarks || 'Forwarded via Officer Portal',
        });
      } else if (actionKey === 'RESOLVE') {
        await officerApi.resolveWithEvidence(referenceId, {
          version,
          remarks: payload.remarks,
          evidenceFile: payload.evidenceFile,
        });
      } else if (actionKey === 'APPROVE_REVIEW' || actionKey === 'Approve') {
        await officerApi.submitHumanReview(referenceId, {
          outcome: 'APPROVED_FOR_PROCESSING',
          version,
          remarks: payload.remarks,
        });
      } else if (actionKey === 'HOLD_REVIEW') {
        await officerApi.submitHumanReview(referenceId, {
          outcome: 'HOLD_REQUIRES_INFO',
          version,
          remarks: payload.remarks,
        });
      } else if (actionKey === 'ESCALATE_REVIEW') {
        await officerApi.submitHumanReview(referenceId, {
          outcome: 'ESCALATED',
          version,
          remarks: payload.remarks,
        });
      } else if (actionKey === 'UNDER_REVIEW') {
        await officerApi.updateStatus(referenceId, { nextStatus: 'UNDER_REVIEW', version, remarks: payload.remarks || '' });
      } else if (actionKey === 'IN_PROGRESS') {
        await officerApi.updateStatus(referenceId, { nextStatus: 'IN_PROGRESS', version, remarks: payload.remarks || '' });
      } else if (actionKey === 'REJECT' || actionKey === 'Reject') {
        await officerApi.updateStatus(referenceId, { nextStatus: 'REJECTED', version, remarks: payload.remarks });
      } else if (actionKey === 'REOPEN') {
        await officerApi.updateStatus(referenceId, { nextStatus: 'UNDER_REVIEW', version, remarks: payload.remarks });
      }

      const bundle = await loadWorkspaceData();
      if (activePage === 'complaint_detail') {
        await handleOpenComplaint(referenceId, bundle?.assignableOfficers || assignableOfficers);
      }
      showToast(`Action "${actionKey}" saved for ${referenceId}.`);
      return true;
    } catch (err) {
      if (err?.status === 401) {
        handleSessionExpired();
        return false;
      }
      if (err?.code === 'STALE_VERSION' || err?.status === 409) {
        showToast(err?.message || 'Complaint was updated elsewhere. Refreshing latest data…');
        const bundle = await loadWorkspaceData();
        if (activePage === 'complaint_detail') {
          await handleOpenComplaint(referenceId, bundle?.assignableOfficers || assignableOfficers);
        }
      } else {
        showToast(err?.message || `Action "${actionKey}" failed.`);
      }
      return false;
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleMarkNotifRead = (id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)));
  };

  const handleMarkAllNotifsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const t = getTranslator(lang);

  const navigateToPage = useCallback((page) => {
    if (officer && !canAccessPage(officer.role, page)) {
      showToast(`Access denied: ${formatRoleLabel(officer.role)} cannot open "${page}".`);
      return;
    }
    setActivePage(page);
  }, [officer, showToast]);

  const handleChangeLang = (nextLang) => {
    setLang(nextLang);
    const label = nextLang === 'mr' ? 'मराठी' : nextLang === 'hi' ? 'हिंदी' : 'English';
    showToast(`Portal language changed to ${label}.`);
  };

  if (bootstrapping) {
    return <UIStateView type="loading" />;
  }

  if (citizenBlocked) {
    return (
      <div className="officer-portal" data-theme="light" data-contrast="normal">
        <div className="tricolor-strip" aria-hidden="true">
          <div className="tricolor-saffron" />
          <div className="tricolor-white" />
          <div className="tricolor-green" />
        </div>
        <main className="login-shell" style={{ maxWidth: 600, margin: '64px auto', gridTemplateColumns: '1fr' }}>
          <section className="login-card" role="alert" style={{ textAlign: 'center', padding: 36 }}>
            <h1 style={{ margin: '0 0 10px', color: 'var(--gov-navy)', fontSize: '1.5rem' }}>
              403 — Access Denied
            </h1>
            <p style={{ margin: '0 0 24px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              You are currently signed in with a <strong>Citizen account</strong>.
              Citizen accounts cannot access the Officer Portal or departmental workflows.
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => { window.location.assign('/profile'); }}
              >
                Return to Citizen Portal
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleLogout}
              >
                Logout
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  if (!officer) {
    return (
      <LoginPage
        onLogin={handleLogin}
        loading={authLoading}
        externalError={authError}
        onBackToCitizen={() => { window.location.href = '/'; }}
      />
    );
  }

  const isAdmin = officer.role === 'ROLE_ADMIN';
  const unreadCount = notifications.filter((n) => n.unread).length;
  const effectiveState = isOffline ? 'offline' : uiState;
  const deptCodesForDropdown = isAdmin
    ? ['All Departments', ...departments.map((d) => d.code)]
    : [officer.department];
  const visibleComplaints =
    isAdmin && activeDepartment !== 'All Departments'
      ? complaints.filter((c) => c.departmentCode === activeDepartment)
      : complaints;
  const pendingApprovalsCount = visibleComplaints.filter(
    (c) => c.requiresHumanReview && c.humanReviewStatus === 'PENDING'
  ).length;

  const renderMainContent = () => {
    if (effectiveState !== 'ready' && activePage !== 'settings') {
      return (
        <UIStateView
          type={effectiveState}
          onAction={() => {
            if (effectiveState === 'empty') setUiState('ready');
            else loadWorkspaceData();
          }}
        />
      );
    }

    if (activePage === 'complaint_detail' && selectedComplaint) {
      return (
        <ComplaintDetail
          complaint={selectedComplaint}
          officerRole={officer.role}
          assignableOfficers={assignableOfficers}
          departments={departments}
          submitting={actionSubmitting}
          onBack={() => setActivePage('complaints')}
          onPerformAction={handlePerformAction}
        />
      );
    }

    switch (activePage) {
      case 'dashboard':
        return (
          <DashboardHome
            officer={officer}
            complaints={visibleComplaints}
            notifications={notifications}
            analytics={analytics}
            t={t}
            onNavigate={navigateToPage}
            onOpenComplaint={handleOpenComplaint}
            onQuickFilterComplaints={(statusFilter) => {
              setComplaintInitialFilter(statusFilter);
              setActivePage('complaints');
            }}
          />
        );
      case 'complaints':
        return (
          <div>
            <div className="page-header">
              <div>
                <h1 className="page-title">{t.grievanceMgmtTitle}</h1>
                <p className="page-subtitle">{t.grievanceMgmtSub}</p>
              </div>
            </div>
            <ComplaintTable
              key={`${complaintInitialFilter}-${complaintInitialSearch}`}
              complaints={visibleComplaints}
              departments={departments.map((d) => d.code)}
              initialStatusFilter={complaintInitialFilter}
              initialSearch={complaintInitialSearch}
              onOpenComplaint={handleOpenComplaint}
            />
          </div>
        );
      case 'approvals':
        return (
          <ApprovalTable
            complaints={visibleComplaints}
            officerRole={officer.role}
            departments={departments.map((d) => d.code)}
            onPerformAction={handlePerformAction}
            onOpenComplaint={handleOpenComplaint}
            onGoToComplaints={() => setActivePage('complaints')}
          />
        );
      case 'incidents':
        return (
          <IncidentsPage
            officer={officer}
            complaints={visibleComplaints}
            departments={departments}
            incidents={incidents}
            loading={uiState === 'loading'}
            onCreateGroup={async (payload) => {
              const created = await officerApi.createIncidentGroup(payload);
              await loadWorkspaceData();
              return created;
            }}
            onResolveGroup={async (groupId, payload) => {
              await officerApi.resolveIncidentGroup(groupId, payload);
              await loadWorkspaceData();
            }}
            onOpenComplaint={handleOpenComplaint}
            onRefresh={loadWorkspaceData}
          />
        );
      case 'assignments':
        return (
          <AssignmentsPage complaints={visibleComplaints} onOpenComplaint={handleOpenComplaint} />
        );
      case 'work_orders':
        return (
          <WorkOrdersPage workOrders={workOrders} onOpenComplaint={handleOpenComplaint} />
        );
      case 'analytics':
        return <AnalyticsPage analytics={analytics} />;
      case 'map':
        return (
          <MapPage
            complaints={visibleComplaints}
            departments={departments.map((d) => d.code)}
            onOpenComplaint={handleOpenComplaint}
          />
        );
      case 'notifications':
        return (
          <NotificationsPage
            notifications={notifications}
            readStatePersisted={notificationsReadPersisted}
            onMarkRead={handleMarkNotifRead}
            onMarkAllRead={handleMarkAllNotifsRead}
            onOpenComplaint={handleOpenComplaint}
          />
        );
      case 'profile':
        return <ProfilePage officer={officer} />;
      case 'settings':
        return (
          <SettingsPage
            darkMode={darkMode}
            highContrast={highContrast}
            simulatedState={uiState}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            onToggleHighContrast={() => setHighContrast((h) => !h)}
            onChangeSimulatedState={(next) => setUiState(next)}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div
      className="officer-portal"
      data-theme={darkMode ? 'dark' : 'light'}
      data-contrast={highContrast ? 'high' : 'normal'}
    >
      <a href="#officer-main-content" className="officer-skip-link">
        Skip to main content
      </a>

      <div className="tricolor-strip" aria-hidden="true">
        <div className="tricolor-saffron" />
        <div className="tricolor-white" />
        <div className="tricolor-green" />
      </div>

      {isOffline && (
        <div className="officer-offline-banner" role="alert">
          <span>No Internet Connection — Backend data cannot be refreshed.</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setIsOffline(false)}>
            Dismiss
          </button>
        </div>
      )}

      <OfficerHeader
        officer={officer}
        departments={deptCodesForDropdown}
        activeDepartment={activeDepartment}
        unreadCount={unreadCount}
        darkMode={darkMode}
        highContrast={highContrast}
        lang={lang}
        t={t}
        onChangeLang={handleChangeLang}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onToggleHighContrast={() => setHighContrast((h) => !h)}
        onToggleMobileMenu={() => setMobileMenuOpen((m) => !m)}
        onToggleNotifications={() => setNotifDrawerOpen((o) => !o)}
        onDepartmentChange={(dept) => {
          // Only ROLE_ADMIN may filter across departments; server enforces access on every request.
          if (isAdmin) setActiveDepartment(dept);
        }}
        onSearch={(query) => {
          setComplaintInitialFilter('All');
          setComplaintInitialSearch(query);
          setActivePage('complaints');
        }}
        onNavigate={navigateToPage}
        onLogout={handleLogout}
      />

      <div className="officer-shell">
        <OfficerSidebar
          activePage={activePage === 'complaint_detail' ? 'complaints' : activePage}
          role={officer.role}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileMenuOpen}
          pendingApprovalsCount={pendingApprovalsCount}
          unreadNotificationsCount={unreadCount}
          t={t}
          onSelectPage={(page) => {
            if (page === 'complaints') setComplaintInitialFilter('All');
            navigateToPage(page);
          }}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onLogout={handleLogout}
        />

        <div className="officer-main-column">
          <div className="officer-breadcrumb-bar" aria-label="Breadcrumb navigation">
            <div className="breadcrumb-trail">
              <button
                type="button"
                className="breadcrumb-link"
                onClick={() => navigateToPage('dashboard')}
              >
                {t.brandTitle} • {t.districtName}
              </button>
              <span aria-hidden="true">/</span>
              <span>{activeDepartment === 'All Departments' ? t.allDepartments : activeDepartment}</span>
              <span aria-hidden="true">/</span>
              <strong style={{ textTransform: 'capitalize' }}>
                {t.nav?.[activePage] || activePage.replace('_', ' ')}
              </strong>
              {activePage === 'complaint_detail' && selectedComplaint && (
                <>
                  <span aria-hidden="true">/</span>
                  <strong>{selectedComplaint.referenceId}</strong>
                </>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="gov-badge badge-submitted">{formatRoleLabel(officer.role)}</span>
              <button
                type="button"
                className="command-kbd-btn"
                onClick={() => setCommandOpen(true)}
                aria-label="Open quick command search"
              >
                <Command size={13} aria-hidden="true" />
                {t.quickJump}
                <kbd>Ctrl+K</kbd>
              </button>
            </div>
          </div>

          <main id="officer-main-content" className="officer-content-area" tabIndex={-1}>
            {toastMessage && (
              <div className="ui-toast" role="status" aria-live="polite">
                {toastMessage}
              </div>
            )}
            <Suspense fallback={<UIStateView type="loading" />}>
              <PageTransition pageKey={activePage}>{renderMainContent()}</PageTransition>
            </Suspense>
          </main>
          <Footer t={t} />
        </div>
      </div>

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        role={officer.role}
        complaints={visibleComplaints}
        onNavigate={navigateToPage}
        onOpenComplaint={handleOpenComplaint}
      />

      <NotificationPanel
        isOpen={notifDrawerOpen}
        notifications={notifications}
        onClose={() => setNotifDrawerOpen(false)}
        onMarkRead={handleMarkNotifRead}
        onMarkAllRead={handleMarkAllNotifsRead}
        onOpenComplaint={handleOpenComplaint}
      />
    </div>
  );
}
