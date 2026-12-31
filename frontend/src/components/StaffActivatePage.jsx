import React, { useEffect, useState } from 'react';
import { activateStaff } from '../api/staffApi.js';
import { getApiErrorMessage } from '../api/citizenApi.js';
import { ROUTES } from '../navigation.js';

/**
 * Single-use staff self-activation page (§8.1).
 * Extracts #token=... from URL fragment into memory and immediately strips it via history.replaceState.
 */
export default function StaffActivatePage({ onNavigate }) {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [activatedInfo, setActivatedInfo] = useState(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash || '';
    const match = hash.match(/token=([^&]+)/);
    if (match && match[1]) {
      setToken(decodeURIComponent(match[1]));
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!token.trim()) {
      setErrorMsg('Activation token is missing. Open the full link shared by your Administrator.');
      return;
    }
    if (password.length < 10) {
      setErrorMsg('Password must be at least 10 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Password and confirm password must match.');
      return;
    }
    setIsLoading(true);
    try {
      const result = await activateStaff({ token: token.trim(), password, confirmPassword });
      setActivatedInfo(result);
      setToken('');
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Activation failed.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="auth-section page-section">
      <div className="auth-container">
        <div className="auth-heading">
          <span className="section-tag">Staff Onboarding</span>
          <h2>Activate Staff Account</h2>
          <p>Set your password using the single-use 24-hour activation link provided by Admin.</p>
        </div>

        {activatedInfo ? (
          <div className="review-panel" role="status">
            <h3>Account Activated</h3>
            <p>
              <strong>{activatedInfo.email}</strong> ({activatedInfo.role}) is now active.
            </p>
            <a
              href={ROUTES.STAFF_LOGIN}
              className="primary-btn"
              onClick={(e) => onNavigate(e, ROUTES.STAFF_LOGIN)}
            >
              Proceed to Staff Sign In
            </a>
          </div>
        ) : (
          <form className="auth-form" onSubmit={handleSubmit}>
            {errorMsg && <p className="form-error-banner" role="alert">{errorMsg}</p>}
            {!token && (
              <div className="form-group">
                <label htmlFor="activateToken">Activation Token</label>
                <input
                  id="activateToken"
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste single-use token if not opened via link"
                />
              </div>
            )}
            <div className="form-group">
              <label htmlFor="activatePassword">New Password (10–128 chars)</label>
              <input
                id="activatePassword"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="activateConfirm">Confirm Password</label>
              <input
                id="activateConfirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="primary-btn" disabled={isLoading}>
              {isLoading ? 'Activating...' : 'Activate Account'}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
