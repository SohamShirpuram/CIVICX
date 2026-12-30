import React, { useState } from 'react';
import { loginStaff } from '../api/staffApi.js';
import { getApiErrorMessage } from '../api/citizenApi.js';
import { ROUTES } from '../navigation.js';

export default function StaffLoginPage({ onLoginSuccess, onNavigate }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);
    try {
      const res = await loginStaff({ email: email.trim(), password, mfaCode: mfaCode.trim() });
      setPassword('');
      setMfaCode('');
      if (onLoginSuccess) {
        await onLoginSuccess(res);
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Invalid staff credentials or MFA code.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="auth-section page-section">
      <div className="auth-container">
        <div className="page-breadcrumb">
          <a href={ROUTES.HOME} className="back-home-link" onClick={(e) => onNavigate(e, ROUTES.HOME)}>
            ← Back to Home
          </a>
        </div>
        <div className="auth-heading">
          <span className="section-tag">Municipal Staff Portal</span>
          <h2>Officer / Supervisor / Admin Sign In</h2>
          <p>Access is enforced strictly server-side by role, department, and ward scope.</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {errorMsg && <p className="form-error-banner" role="alert">{errorMsg}</p>}
          <div className="form-group">
            <label htmlFor="staffEmail">Official Email</label>
            <input
              id="staffEmail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="officer.water@nwcmc.local"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="staffPassword">Password</label>
            <input
              id="staffPassword"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="staffMfaCode">Authenticator (TOTP) Code</label>
            <input
              id="staffMfaCode"
              type="text"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
              placeholder="6-digit MFA code"
              required
            />
          </div>
          <div className="auth-actions-row">
            <button type="submit" className="primary-btn" disabled={isLoading}>
              {isLoading ? 'Signing in...' : 'Sign In'}
            </button>
            <a
              href={ROUTES.STAFF_ACTIVATE}
              className="auth-link-btn"
              onClick={(e) => onNavigate(e, ROUTES.STAFF_ACTIVATE)}
            >
              Have an activation link?
            </a>
          </div>
        </form>
      </div>
    </section>
  );
}
