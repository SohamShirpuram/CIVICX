import React, { useEffect, useState } from 'react';
import { activateStaff, confirmInitialStaffTotp } from '../api/staffApi.js';
import { getApiErrorMessage } from '../api/citizenApi.js';
import { ROUTES } from '../navigation.js';

/**
 * Single-use staff self-activation + mandatory TOTP MFA enrollment confirmation.
 */
export default function StaffActivatePage({ onNavigate }) {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [email, setEmail] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [activatedInfo, setActivatedInfo] = useState(null);
  const [mfaConfirmed, setMfaConfirmed] = useState(false);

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
    if (password.length < 12) {
      setErrorMsg('Password must be at least 12 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Password and confirm password must match.');
      return;
    }
    setIsLoading(true);
    try {
      const result = await activateStaff({ token: token.trim(), password });
      setActivatedInfo(result);
      setToken('');
      setConfirmPassword('');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Activation failed.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmMfa = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);
    try {
      await confirmInitialStaffTotp({ email: email.trim(), password, code: totpCode.trim() });
      setPassword('');
      setTotpCode('');
      setMfaConfirmed(true);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Invalid authenticator code.'));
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
          <p>Set your password and complete mandatory TOTP MFA enrollment.</p>
        </div>

        {mfaConfirmed ? (
          <div className="review-panel" role="status">
            <h3>MFA Confirmed &amp; Account Ready</h3>
            <p>Your staff account and authenticator MFA are active.</p>
            <a
              href={ROUTES.STAFF_LOGIN}
              className="primary-btn"
              onClick={(e) => onNavigate(e, ROUTES.STAFF_LOGIN)}
            >
              Proceed to Staff Sign In
            </a>
          </div>
        ) : activatedInfo ? (
          <form className="auth-form" onSubmit={handleConfirmMfa}>
            {errorMsg && <p className="form-error-banner" role="alert">{errorMsg}</p>}
            <div className="review-panel" role="status">
              <h3>Mandatory MFA Enrollment</h3>
              <p>Add this URI to your Authenticator app, then enter the 6-digit code below:</p>
              <code style={{ wordBreak: 'break-all', display: 'block', marginTop: '6px' }}>
                {activatedInfo.totpEnrollmentUri}
              </code>
            </div>
            <div className="form-group">
              <label htmlFor="mfaEmail">Official Email</label>
              <input id="mfaEmail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="form-group">
              <label htmlFor="mfaCode">6-Digit Authenticator Code</label>
              <input
                id="mfaCode"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="primary-btn" disabled={isLoading}>
              {isLoading ? 'Confirming MFA...' : 'Confirm MFA Enrollment'}
            </button>
          </form>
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
