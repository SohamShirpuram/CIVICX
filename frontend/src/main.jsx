import React, { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Dashboard from './components/Dashboard.jsx';
import PortalLandingPage from './components/PortalLandingPage.jsx';
import './styles.css';
import './styles/nwcmc-homepage.css';

const OfficerApp = lazy(() => import('./features/officer/OfficerApp.jsx'));

function RootRouter() {
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );

  useEffect(() => {
    const sync = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const navigate = (target) => {
    if (target === '/officer' || target.startsWith('/officer/')) {
      window.location.assign('/officer');
      return;
    }
    if (window.location.pathname !== target) {
      window.history.pushState({ path: target }, '', target);
    }
    setPathname(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const normalized = pathname.replace(/\/+$/, '') || '/';

  // Unified Officer Portal entry (also consolidates legacy /staff/login)
  if (normalized === '/officer' || normalized.startsWith('/officer/') || normalized === '/staff/login') {
    return (
      <Suspense fallback={<div style={{ padding: 24, fontFamily: 'sans-serif' }}>Loading Officer Portal…</div>}>
        <OfficerApp />
      </Suspense>
    );
  }

  // Dedicated role-based landing gateway with exactly two portal cards
  if (normalized === '/') {
    return (
      <PortalLandingPage
        onEnterCitizen={(target) => navigate(target)}
        onEnterOfficer={() => window.location.assign('/officer')}
      />
    );
  }

  return <Dashboard />;
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RootRouter />
  </React.StrictMode>
);
