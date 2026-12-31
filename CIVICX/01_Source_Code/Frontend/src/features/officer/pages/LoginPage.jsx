import React, { useState } from 'react';
import {
  AlertCircle,
  Clock,
  Eye,
  EyeOff,
  FileCheck2,
  Info,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import MunicipalBrand, {
  OFFICIAL_MUNICIPAL_NAME,
} from '../../../components/MunicipalBrand.jsx';

export default function LoginPage({ onLogin, loading, externalError = '', onBackToCitizen = null }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [forgotNotice, setForgotNotice] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setForgotNotice(false);
    if (!email.trim() || !password) {
      setError('Please enter your official email address and password.');
      return;
    }
    try {
      await onLogin({ email: email.trim(), password });
      setPassword('');
    } catch (err) {
      setError(err?.message || 'Unable to sign in. Please verify your credentials.');
    }
  };

  const displayError = error || externalError;

  return (
    <div className="officer-portal nwcmc-auth-page" data-theme="light" data-contrast="normal">
      <header className="nwcmc-auth-header">
        <div className="nwcmc-auth-utility">
          <div className="nwcmc-auth-utility-inner">
            <span>Official Municipal Officer Portal</span>
            <span className="nwcmc-auth-utility-meta">
              आपली महानगरपालिका, आपल्या सेवेसाठी
            </span>
          </div>
        </div>

        <div className="nwcmc-auth-header-main">
          <div className="nwcmc-auth-brand">
            <MunicipalBrand
              title={OFFICIAL_MUNICIPAL_NAME}
              subtitle="अधिकारी पोर्टल • आपली महानगरपालिका, आपल्या सेवेसाठी"
              logoAlt="Nanded-Waghala City Municipal Corporation emblem"
              headingTag="span"
            />
          </div>
        </div>
      </header>

      <main className="nwcmc-auth-main">
        <div className="nwcmc-auth-split">
          {/* Left Column: Officer Sign In Card (matches Citizen Login card layout) */}
          <section className="nwcmc-auth-card" aria-label="Officer Sign In Form">
            {onBackToCitizen && (
              <div className="nwcmc-auth-breadcrumb">
                <button
                  type="button"
                  className="nwcmc-auth-back-link"
                  onClick={onBackToCitizen}
                >
                  ← Portal Selection
                </button>
              </div>
            )}

            <span className="nwcmc-auth-tag">Official Personnel Portal</span>
            <div className="nwcmc-auth-heading">
              <h1>Officer Login</h1>
              <p>
                Sign in with your official email. Your role, department, and ward permissions are
                verified strictly by the server.
              </p>
            </div>

            {displayError && (
              <div className="nwcmc-auth-alert nwcmc-auth-alert-error" role="alert">
                <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{displayError}</span>
              </div>
            )}

            {forgotNotice && (
              <div className="nwcmc-auth-alert nwcmc-auth-alert-info" role="status">
                <Info size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  Password reset requests are processed via your Administrator / Nodal Officer.
                </span>
              </div>
            )}

            <form className="nwcmc-auth-form" onSubmit={handleSubmit}>
              <div className="nwcmc-auth-field">
                <label htmlFor="login-email" className="nwcmc-auth-label">
                  <Mail size={15} aria-hidden="true" />
                  <span>Official Email</span>
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  className="nwcmc-auth-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="officer.water@nwcmc.local"
                  required
                />
              </div>

              <div className="nwcmc-auth-field">
                <label htmlFor="login-password" className="nwcmc-auth-label">
                  <Lock size={15} aria-hidden="true" />
                  <span>Password</span>
                </label>
                <div className="nwcmc-auth-password-row">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className="nwcmc-auth-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                  />
                  <button
                    type="button"
                    className="nwcmc-auth-password-toggle"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((s) => !s)}
                  >
                    {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    <span>{showPassword ? 'Hide' : 'Show'}</span>
                  </button>
                </div>
              </div>

              <div className="nwcmc-auth-links-row">
                <a href="/staff/activate" className="nwcmc-auth-link">
                  Activate account?
                </a>

                <button
                  type="button"
                  className="nwcmc-auth-link"
                  onClick={() => setForgotNotice(true)}
                >
                  Forgot Password?
                </button>
              </div>

              <button
                type="submit"
                className="nwcmc-auth-submit"
                disabled={loading}
              >
                <LogIn size={17} aria-hidden="true" />
                <span>{loading ? 'Signing in…' : 'Login to Officer Portal'}</span>
              </button>
            </form>
          </section>

          {/* Right Column: Official Personnel Info Panel (matches Citizen right visual pane) */}
          <section className="nwcmc-auth-side-panel" aria-label="Portal Overview">
            <span className="nwcmc-auth-side-badge">
              <ShieldCheck size={14} aria-hidden="true" />
              <span>Official Personnel Portal</span>
            </span>

            <h2 className="nwcmc-auth-side-title">
              Timely, Transparent Public Grievance Redressal
            </h2>

            <p className="nwcmc-auth-side-desc">
              Review assigned complaints, verify safety-screened cases, upload genuine resolution
              evidence, and track SLA compliance — strictly enforced by your server-assigned role,
              department, and ward scope.
            </p>

            <ul className="nwcmc-auth-side-points">
              <li>
                <ShieldCheck size={16} aria-hidden="true" />
                <span>Server-enforced HTTP session, CSRF &amp; role access</span>
              </li>
              <li>
                <FileCheck2 size={16} aria-hidden="true" />
                <span>Evidence-verified resolution workflow</span>
              </li>
              <li>
                <Clock size={16} aria-hidden="true" />
                <span>Live SLA tracking &amp; escalation alerts</span>
              </li>
            </ul>

            <svg
              className="nwcmc-auth-illustration"
              viewBox="0 0 420 140"
              role="img"
              aria-label="Civic administration illustration"
            >
              <rect x="0" y="110" width="420" height="30" rx="6" fill="rgba(255,255,255,0.12)" />
              <rect x="34" y="46" width="84" height="64" rx="4" fill="rgba(255,255,255,0.22)" />
              <polygon points="28,48 76,18 124,48" fill="#E8740C" opacity="0.92" />
              <rect x="148" y="34" width="124" height="76" rx="6" fill="rgba(255,255,255,0.28)" />
              <circle cx="336" cy="74" r="30" fill="#1B7A43" opacity="0.9" />
              <rect x="175" y="55" width="70" height="12" rx="4" fill="rgba(255,255,255,0.75)" />
              <rect x="175" y="81" width="44" height="8" rx="4" fill="rgba(255,255,255,0.65)" />
              <path d="M322 75 L332 85 L350 65" stroke="#FFFFFF" strokeWidth="4" fill="none" strokeLinecap="round" />
            </svg>
          </section>
        </div>
      </main>

      <footer className="nwcmc-auth-footer" role="contentinfo">
        <div className="nwcmc-auth-footer-inner">
          <p className="nwcmc-auth-footer-brand">
            {OFFICIAL_MUNICIPAL_NAME} — आपली महानगरपालिका, आपल्या सेवेसाठी
          </p>
          <p className="nwcmc-auth-footer-disclaimer">
            Prototype • Not an official Government website | Nanded Waghala City Municipal Corporation
          </p>
        </div>
      </footer>
    </div>
  );
}
