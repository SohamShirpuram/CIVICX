import React, { useEffect, useState } from 'react';
import {
  getApiErrorMessage,
  loginCitizen,
  signupCitizen
} from '../api/citizenApi.js';
import { ROUTES } from '../navigation.js';
import CivicImageCarousel from './CivicImageCarousel.jsx';

const MOBILE_RE = /^[6-9]\d{9}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readInitialAuthMode() {
  if (typeof window === 'undefined') return 'welcome';
  const param = (new URLSearchParams(window.location.search).get('mode') || '').toLowerCase();
  if (param === 'signup' || param === 'register') return 'signup';
  if (param === 'login' || param === 'signin') return 'login';
  return 'welcome';
}

export default function LoginPage({
  t,
  language,
  pendingDraftId = null,
  onAuthSuccess,
  onNavigate
}) {
  const [mode, setMode] = useState(readInitialAuthMode); // welcome | login | signup

  useEffect(() => {
    const syncMode = () => setMode(readInitialAuthMode());
    window.addEventListener('popstate', syncMode);
    return () => window.removeEventListener('popstate', syncMode);
  }, []);
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signupForm, setSignupForm] = useState({
    fullName: '',
    mobile: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const trimmed = identifier.trim();
    if (!trimmed || !loginPassword) {
      setErrorMsg('Enter your registered mobile number or email and password.');
      return;
    }
    setIsLoading(true);
    try {
      const authRes = await loginCitizen({
        identifier: trimmed,
        password: loginPassword,
        draftId: pendingDraftId || null
      });
      setLoginPassword('');
      if (onAuthSuccess) await onAuthSuccess(authRes);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Invalid mobile number/email or password.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const fullName = signupForm.fullName.trim();
    const mobile = signupForm.mobile.trim();
    const email = signupForm.email.trim().toLowerCase();
    const password = signupForm.password;

    if (!fullName) {
      setErrorMsg('Full name is required.');
      return;
    }
    if (!MOBILE_RE.test(mobile)) {
      setErrorMsg('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setErrorMsg('Enter a valid email address.');
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setErrorMsg('Password must be between 8 and 128 characters.');
      return;
    }
    if (password !== signupForm.confirmPassword) {
      setErrorMsg('Password and confirm password must match.');
      return;
    }

    setIsLoading(true);
    try {
      const authRes = await signupCitizen({
        fullName,
        mobile,
        email,
        password,
        preferredLanguage: language,
        draftId: pendingDraftId || null
      });
      setSignupForm((prev) => ({ ...prev, password: '', confirmPassword: '' }));
      if (onAuthSuccess) await onAuthSuccess(authRes);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Could not create account. Please try again.'));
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
          <p>Sign up or sign in securely with your mobile number or email and password.</p>
        </div>

        {errorMsg && <p className="form-error-banner" role="alert">{errorMsg}</p>}

        {mode === 'welcome' && (
          <div className="auth-choice-grid">
            <div className="auth-choice-card signup">
              <h3>{t.auth.welcome.signupCardTitle}</h3>
              <p>Create a secure citizen account with your full name, mobile number, email, and password.</p>
              <button type="button" className="primary-btn auth-submit-btn" onClick={() => { setErrorMsg(''); setMode('signup'); }}>
                {t.auth.welcome.signupButton}
              </button>
            </div>
            <div className="auth-choice-card login">
              <h3>{t.auth.welcome.loginCardTitle}</h3>
              <p>Sign in with your registered mobile number or email and password.</p>
              <button type="button" className="auth-secondary-btn" onClick={() => { setErrorMsg(''); setMode('login'); }}>
                {t.auth.welcome.loginButton}
              </button>
            </div>
          </div>
        )}

        {mode !== 'welcome' && (
          <div className="auth-flow-topbar">
            <button type="button" className="auth-link-btn" onClick={() => { setErrorMsg(''); setMode('welcome'); }}>
              {t.auth.navigation.backToWelcome}
            </button>
          </div>
        )}

        {mode === 'login' && (
          <form className="auth-form" onSubmit={handleLogin}>
            <div className="form-group">
              <label htmlFor="citizenIdentifier">Registered Mobile Number or Email</label>
              <input
                id="citizenIdentifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="9876543210 or name@example.com"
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
            <div className="auth-actions-row">
              <button type="submit" className="primary-btn" disabled={isLoading}>
                {isLoading ? 'Signing in...' : 'Sign In'}
              </button>
              <button type="button" className="auth-link-btn" onClick={() => { setErrorMsg(''); setMode('signup'); }}>
                Need an account? Sign Up
              </button>
            </div>
          </form>
        )}

        {mode === 'signup' && (
          <form className="auth-form" onSubmit={handleSignup}>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="signupFullName">Full Name</label>
                <input
                  id="signupFullName"
                  type="text"
                  autoComplete="name"
                  value={signupForm.fullName}
                  onChange={(e) => setSignupForm({ ...signupForm, fullName: e.target.value })}
                  placeholder="Enter your full name"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="signupMobile">Mobile Number</label>
                <input
                  id="signupMobile"
                  type="tel"
                  inputMode="numeric"
                  maxLength="10"
                  value={signupForm.mobile}
                  onChange={(e) => setSignupForm({ ...signupForm, mobile: e.target.value })}
                  placeholder="10-digit Indian mobile"
                  required
                />
              </div>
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
              <div className="form-group">
                <label htmlFor="signupPassword">Password (8–128 chars)</label>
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
              <div className="form-group">
                <label htmlFor="signupConfirmPassword">Confirm Password</label>
                <input
                  id="signupConfirmPassword"
                  type="password"
                  autoComplete="new-password"
                  value={signupForm.confirmPassword}
                  onChange={(e) => setSignupForm({ ...signupForm, confirmPassword: e.target.value })}
                  placeholder="Re-enter your password"
                  required
                />
              </div>
            </div>
            <div className="auth-actions-row">
              <button type="submit" className="primary-btn" disabled={isLoading}>
                {isLoading ? 'Creating account...' : 'Create Account'}
              </button>
              <button type="button" className="auth-link-btn" onClick={() => { setErrorMsg(''); setMode('login'); }}>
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
