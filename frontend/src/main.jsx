import React, { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Dashboard from './components/Dashboard.jsx';
import './styles.css';
import './styles/nwcmc-homepage.css';
import './styles/homepage-redesign.css';
import './styles/portal-directory.css';
import './styles/ai-assistant.css';
import './styles/responsive-system.css';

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

  const normalized = pathname.replace(/\/+$/, '') || '/';

  // Unified Officer, Admin, and Collector Portal entries (same Nanded SevaSetu shell)
  if (
    normalized === '/officer' ||
    normalized.startsWith('/officer/') ||
    normalized === '/staff/login' ||
    normalized === '/admin' ||
    normalized === '/collector' ||
    normalized.startsWith('/collector/')
  ) {
    const initialPortal = normalized.startsWith('/collector')
      ? 'collector_portal'
      : normalized === '/admin'
        ? 'admin_portal'
        : 'dashboard';
    const searchParams =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
    const loginParam = (searchParams.get('login') || '').toLowerCase();
    const initialLoginMode =
      loginParam === 'admin' || normalized === '/admin'
        ? 'admin'
        : loginParam === 'collector' || normalized.startsWith('/collector')
          ? 'collector'
          : 'officer';
    return (
      <Suspense fallback={<div style={{ padding: 24, fontFamily: 'sans-serif' }}>Loading Nanded SevaSetu Portal…</div>}>
        <OfficerApp initialPage={initialPortal} initialLoginMode={initialLoginMode} />
      </Suspense>
    );
  }

  // Default URL (/) and all public citizen routes display the Nanded SevaSetu public homepage directly.
  return <Dashboard />;
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RootRouter />
  </React.StrictMode>
);

if (
  import.meta.env.PROD &&
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  });
}
