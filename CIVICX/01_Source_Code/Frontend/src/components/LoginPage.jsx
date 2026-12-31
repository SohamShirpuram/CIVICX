import React, { useEffect, useState } from 'react';
import {
  createGuestSession,
  fetchAuthCapabilities,
  getApiErrorMessage,
  loginCitizen,
  signupCitizen
} from '../api/citizenApi.js';
import { waitForBackendReady } from '../api/request.js';
import { ROUTES } from '../navigation.js';
import CivicImageCarousel from './CivicImageCarousel.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage({
  t,
  language,
  pendingDraftId = null,
  onAuthSuccess,
  onNavigate
}) {
  // welcome | login | signup
  const [mode, setMode] = useState('welcome');
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);

  const [signupForm, setSignupForm] = useState({
    email: '',
    password: ''
  });

  const [capabilities, setCapabilities] = useState({
    emailOtp: false,
    googleOAuth: false,
    smsOtp: false,
    whatsappOtp: false,
    webauthn: false
  });
  const [wakingNotice, setWakingNotice] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    waitForBackendReady({
      signal: controller.signal,
      onWakingUp: () => setWakingNotice('Waking up authentication service (Render cold start)...')
    }).then((ready) => {
      if (controller.signal.aborted) return;
      setWakingNotice('');
      if (ready) {
        fetchAuthCapabilities({ signal: controller.signal })
          .then((caps) => { if (!controller.signal.aborted && caps) setCapabilities(caps); })
          .catch(() => {});
      }
    }).catch(() => {});
    return () => controller.abort();
  }, []);

  const switchMode = (next) => {
    setErrorMsg('');
    setStatusMsg('');
    setMode(next);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    const trimmed = identifier.trim();
    if (!trimmed || !loginPassword) {
      setErrorMsg('Enter your registered email address and password.');
      return;
    }
    setIsLoading(true);
    try {
      const authRes = await loginCitizen({
        identifier: trimmed,
        password: loginPassword,
        rememberMe
      });
      setLoginPassword('');
      if (onAuthSuccess) await onAuthSuccess(authRes);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    const email = signupForm.email.trim().toLowerCase();
    const password = signupForm.password;

    if (!EMAIL_RE.test(email)) {
      setErrorMsg('Enter a valid email address.');
      return;
    }
    if (password.length < 12 || password.length > 128) {
      setErrorMsg('Password must be between 12 and 128 characters.');
      return;
    }

    setIsLoading(true);
    try {
      await signupCitizen({ email, password });
      setSignupForm({ email: '', password: '' });
      setIdentifier(email);
      setStatusMsg('Account created successfully. You can now sign in with your email and password.');
      setMode('login');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Could not create account. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleGuestAccess = async () => {
    setErrorMsg('');
    setIsLoading(true);
    try {
      const guest = await createGuestSession();
      if (onAuthSuccess) await onAuthSuccess({ guest });
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Guest session unavailable.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="auth-section page-section" id="login">
      <div className="auth-split-layout">
        <div className="auth-container">
          <div className="page-breadcrumb">
            <a href={ROUTES.HOME} className="back-home-link" onClick={(e) => onNavigate(e, ROUTES.HOME)}>
              ← Portal Selection
            </a>
          </div>

          <div className="auth-heading">
            <span className="section-tag">{t.auth.tag}</span>
            <h2>
              {mode === 'welcome'
                ? t.auth.welcome.heading
                : mode === 'signup'
                  ? 'Create Citizen Account'
                  : 'Citizen Sign In'}
            </h2>
            <p>Sign up or sign in securely with your email address and password.</p>
          </div>

          {wakingNotice && <p className="field-hint" role="status">{wakingNotice}</p>}
          {statusMsg && <p className="review-panel" role="status">{statusMsg}</p>}
          {errorMsg && <p className="form-error-banner" role="alert">{errorMsg}</p>}

          {mode === 'welcome' && (
            <>
              <div className="auth-choice-grid">
                <div className="auth-choice-card signup">
                  <h3>{t.auth.welcome.signupCardTitle}</h3>
                  <p>Create a secure citizen account with your email address and password.</p>
                  <button type="button" className="primary-btn auth-submit-btn" onClick={() => switchMode('signup')}>
                    {t.auth.welcome.signupButton}
                  </button>
                </div>
                <div className="auth-choice-card login">
                  <h3>{t.auth.welcome.loginCardTitle}</h3>
                  <p>Sign in with your registered email address and password.</p>
                  <button type="button" className="auth-secondary-btn" onClick={() => switchMode('login')}>
                    {t.auth.welcome.loginButton}
                  </button>
                </div>
              </div>
              <div className="auth-actions-row" style={{ marginTop: '14px', flexWrap: 'wrap' }}>
                <button type="button" className="auth-link-btn" onClick={handleGuestAccess} disabled={isLoading}>
                  Continue as Guest (Minor Complaints)
                </button>
              </div>
            </>
          )}

          {mode !== 'welcome' && (
            <div className="auth-flow-topbar">
              <button type="button" className="auth-link-btn" onClick={() => switchMode('welcome')}>
                {t.auth.navigation.backToWelcome}
              </button>
            </div>
          )}

          {mode === 'login' && (
            <form className="auth-form" onSubmit={handleLogin}>
              <div className="form-group">
                <label htmlFor="citizenIdentifier">Registered Email Address</label>
                <input
                  id="citizenIdentifier"
                  type="email"
                  autoComplete="email"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="name@example.com"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="citizenLoginPassword">Password</label>
                <input
                  id="citizenLoginPassword"
                  type="password"
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', fontSize: '0.9rem' }}>
                <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
                Remember this browser (30-day refresh cookie; 15-minute inactivity timeout still applies)
              </label>
              <div className="auth-actions-row">
                <button type="submit" className="primary-btn" disabled={isLoading}>
                  {isLoading ? 'Signing in...' : 'Sign In'}
                </button>
              </div>
            </form>
          )}

          {mode === 'signup' && (
            <form className="auth-form" onSubmit={handleSignup}>
              <div className="form-grid">
                <div className="form-group form-group-full">
                  <label htmlFor="signupEmail">Email Address</label>
                  <input
                    id="signupEmail"
                    type="email"
                    autoComplete="email"
                    value={signupForm.email}
                    onChange={(e) => setSignupForm({ ...signupForm, email: e.target.value })}
                    placeholder="name@example.com"
                    required
                  />
                </div>
                <div className="form-group form-group-full">
                  <label htmlFor="signupPassword">Password (12–128 chars)</label>
                  <input
                    id="signupPassword"
                    type="password"
                    autoComplete="new-password"
                    value={signupForm.password}
                    onChange={(e) => setSignupForm({ ...signupForm, password: e.target.value })}
                    placeholder="Create a strong password"
                    required
                  />
                </div>
              </div>
              <div className="auth-actions-row">
                <button type="submit" className="primary-btn" disabled={isLoading}>
                  {isLoading ? 'Creating account...' : 'Create Account'}
                </button>
                <button type="button" className="auth-link-btn" onClick={() => switchMode('login')}>
                  Already have an account? Sign In
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="auth-media-pane">
          <CivicImageCarousel lang={t.htmlLang} />
        </div>
      </div>
    </section>
  );
}
