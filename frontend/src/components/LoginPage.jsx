import React, { useEffect, useState } from 'react';
import {
  createGuestSession,
  fetchAuthCapabilities,
  fetchGoogleAuthUrl,
  getApiErrorMessage,
  loginCitizen,
  loginCitizenWithOtp,
  requestCitizenEmailOtp,
  requestPasswordForgot,
  resendCitizenVerificationEmail,
  resetPassword,
  signupCitizen,
  verifyCitizenEmail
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
  // welcome | login | otp-login | signup | verify-email | forgot | reset
  const [mode, setMode] = useState('welcome');
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);

  const [signupForm, setSignupForm] = useState({
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [pendingReg, setPendingReg] = useState(null); // { userId, email, challengeId, maskedEmail }
  const [verifyOtpCode, setVerifyOtpCode] = useState('');

  const [otpEmail, setOtpEmail] = useState('');
  const [otpChallenge, setOtpChallenge] = useState(null); // { challengeId, transactionId, maskedDestination }
  const [otpCode, setOtpCode] = useState('');
  const [cooldownSec, setCooldownSec] = useState(0);

  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');

  const [capabilities, setCapabilities] = useState({
    emailOtp: true,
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

  useEffect(() => {
    if (cooldownSec <= 0) return undefined;
    const id = window.setTimeout(() => setCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [cooldownSec]);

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

  const handleSendLoginOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    const email = otpEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      setErrorMsg('Enter a valid email address.');
      return;
    }
    setIsLoading(true);
    try {
      const res = await requestCitizenEmailOtp({ email, language });
      setOtpChallenge({
        challengeId: res.challengeId,
        transactionId: res.transactionId,
        maskedDestination: res.maskedDestination || email
      });
      setCooldownSec(60);
      setStatusMsg(`Verification code sent to ${res.maskedDestination || email}.`);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Could not send verification code.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyLoginOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!otpChallenge || !/^\d{6}$/.test(otpCode.trim())) {
      setErrorMsg('Enter the 6-digit verification code.');
      return;
    }
    setIsLoading(true);
    try {
      const authRes = await loginCitizenWithOtp({
        email: otpEmail.trim().toLowerCase(),
        challengeId: otpChallenge.challengeId,
        transactionId: otpChallenge.transactionId,
        otp: otpCode.trim(),
        rememberMe
      });
      setOtpCode('');
      if (onAuthSuccess) await onAuthSuccess(authRes);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Invalid or expired verification code.'));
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
    if (password !== signupForm.confirmPassword) {
      setErrorMsg('Password and confirm password must match.');
      return;
    }

    setIsLoading(true);
    try {
      const regRes = await signupCitizen({ email, password });
      setPendingReg({
        userId: regRes.userId,
        email,
        challengeId: regRes.otpChallengeId,
        maskedEmail: regRes.maskedEmail || email
      });
      setSignupForm((prev) => ({ ...prev, password: '', confirmPassword: '' }));
      setCooldownSec(60);
      setStatusMsg(`Account created. Enter the 6-digit verification code sent to ${regRes.maskedEmail || email}.`);
      setMode('verify-email');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Could not create account. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyRegistrationEmail = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!pendingReg || !/^\d{6}$/.test(verifyOtpCode.trim())) {
      setErrorMsg('Enter the 6-digit email verification code.');
      return;
    }
    setIsLoading(true);
    try {
      await verifyCitizenEmail({
        userId: pendingReg.userId,
        email: pendingReg.email,
        challengeId: pendingReg.challengeId,
        otp: verifyOtpCode.trim()
      });
      setVerifyOtpCode('');
      setIdentifier(pendingReg.email);
      setPendingReg(null);
      setMode('login');
      setStatusMsg('Email verified. You can now sign in with your email and password.');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Invalid or expired verification code.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendRegistrationEmail = async () => {
    if (!pendingReg) return;
    setErrorMsg('');
    setStatusMsg('');
    setIsLoading(true);
    try {
      const res = await resendCitizenVerificationEmail({
        userId: pendingReg.userId,
        email: pendingReg.email,
        language
      });
      if (res?.challengeId) {
        setPendingReg((prev) => (prev ? { ...prev, challengeId: res.challengeId } : prev));
      }
      setCooldownSec(60);
      setStatusMsg(`Verification code resent to ${res?.maskedDestination || pendingReg.maskedEmail}.`);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Could not resend verification code.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const email = forgotEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      setErrorMsg('Enter a valid email address.');
      return;
    }
    setIsLoading(true);
    try {
      const res = await requestPasswordForgot({ email });
      setStatusMsg(res?.message || 'If an active account matches, recovery instructions have been issued.');
      setMode('reset');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Could not process password recovery request.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!resetToken.trim() || resetNewPassword.length < 12) {
      setErrorMsg('Enter the recovery token and a new password (12+ characters).');
      return;
    }
    setIsLoading(true);
    try {
      await resetPassword({ token: resetToken.trim(), newPassword: resetNewPassword });
      setResetToken('');
      setResetNewPassword('');
      setMode('login');
      setStatusMsg('Password updated. Sign in with your new password.');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Invalid or expired recovery token.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setIsLoading(true);
    try {
      const res = await fetchGoogleAuthUrl();
      if (res?.url) {
        window.location.assign(res.url);
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Google sign-in is currently unavailable.'));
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
                  : mode === 'verify-email'
                    ? 'Verify Your Email'
                    : mode === 'otp-login'
                      ? 'Email OTP Sign In'
                      : mode === 'forgot' || mode === 'reset'
                        ? 'Password Recovery'
                        : 'Citizen Sign In'}
            </h2>
            <p>Sign up or sign in securely with your email, password, or one-time verification code.</p>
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
                  <p>Sign in with your password or a 6-digit Email OTP.</p>
                  <button type="button" className="auth-secondary-btn" onClick={() => switchMode('login')}>
                    {t.auth.welcome.loginButton}
                  </button>
                </div>
              </div>
              <div className="auth-actions-row" style={{ marginTop: '14px', flexWrap: 'wrap' }}>
                {capabilities.emailOtp && (
                  <button type="button" className="auth-link-btn" onClick={() => switchMode('otp-login')}>
                    Sign in with Email OTP
                  </button>
                )}
                <button type="button" className="auth-link-btn" onClick={() => switchMode('forgot')}>
                  Forgot Password?
                </button>
                <button type="button" className="auth-link-btn" onClick={handleGuestAccess} disabled={isLoading}>
                  Continue as Guest (Minor Complaints)
                </button>
                {capabilities.googleOAuth && (
                  <button type="button" className="auth-secondary-btn" onClick={handleGoogleLogin} disabled={isLoading}>
                    Continue with Google
                  </button>
                )}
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
                {capabilities.emailOtp && (
                  <button type="button" className="auth-link-btn" onClick={() => switchMode('otp-login')}>
                    Use Email OTP instead
                  </button>
                )}
                <button type="button" className="auth-link-btn" onClick={() => switchMode('forgot')}>
                  Forgot Password?
                </button>
              </div>
            </form>
          )}

          {mode === 'otp-login' && (
            <form className="auth-form" onSubmit={otpChallenge ? handleVerifyLoginOtp : handleSendLoginOtp}>
              <div className="form-group">
                <label htmlFor="otpEmail">Registered Email Address</label>
                <input
                  id="otpEmail"
                  type="email"
                  autoComplete="email"
                  value={otpEmail}
                  onChange={(e) => setOtpEmail(e.target.value)}
                  placeholder="name@example.com"
                  required
                />
              </div>
              {otpChallenge && (
                <>
                  <div className="form-group">
                    <label htmlFor="otpCode">6-Digit Email OTP</label>
                    <input
                      id="otpCode"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="Enter 6-digit code"
                      required
                    />
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', fontSize: '0.9rem' }}>
                    <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
                    Remember this browser
                  </label>
                </>
              )}
              <div className="auth-actions-row">
                {!otpChallenge ? (
                  <button type="submit" className="primary-btn" disabled={isLoading}>
                    {isLoading ? 'Sending OTP...' : 'Send OTP'}
                  </button>
                ) : (
                  <>
                    <button type="submit" className="primary-btn" disabled={isLoading}>
                      {isLoading ? 'Verifying...' : 'Verify & Sign In'}
                    </button>
                    <button
                      type="button"
                      className="auth-secondary-btn"
                      disabled={isLoading || cooldownSec > 0}
                      onClick={handleSendLoginOtp}
                    >
                      {cooldownSec > 0 ? `Resend OTP (${cooldownSec}s)` : 'Resend OTP'}
                    </button>
                  </>
                )}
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
                <div className="form-group">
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
                <button type="button" className="auth-link-btn" onClick={() => switchMode('login')}>
                  Already have an account? Sign In
                </button>
              </div>
            </form>
          )}

          {mode === 'verify-email' && pendingReg && (
            <form className="auth-form" onSubmit={handleVerifyRegistrationEmail}>
              <p className="field-hint">
                Enter the 6-digit verification code sent to <strong>{pendingReg.maskedEmail}</strong>.
              </p>
              <div className="form-group">
                <label htmlFor="verifyEmailOtp">Email Verification Code</label>
                <input
                  id="verifyEmailOtp"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={verifyOtpCode}
                  onChange={(e) => setVerifyOtpCode(e.target.value)}
                  placeholder="6-digit OTP"
                  required
                />
              </div>
              <div className="auth-actions-row">
                <button type="submit" className="primary-btn" disabled={isLoading}>
                  {isLoading ? 'Verifying...' : 'Verify Email & Activate'}
                </button>
                <button
                  type="button"
                  className="auth-secondary-btn"
                  disabled={isLoading || cooldownSec > 0}
                  onClick={handleResendRegistrationEmail}
                >
                  {cooldownSec > 0 ? `Resend OTP (${cooldownSec}s)` : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}

          {mode === 'forgot' && (
            <form className="auth-form" onSubmit={handleForgotSubmit}>
              <div className="form-group">
                <label htmlFor="forgotEmail">Account Email Address</label>
                <input
                  id="forgotEmail"
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="name@example.com"
                  required
                />
              </div>
              <div className="auth-actions-row">
                <button type="submit" className="primary-btn" disabled={isLoading}>
                  {isLoading ? 'Submitting...' : 'Request Recovery'}
                </button>
                <button type="button" className="auth-link-btn" onClick={() => switchMode('reset')}>
                  Already have a reset token?
                </button>
              </div>
            </form>
          )}

          {mode === 'reset' && (
            <form className="auth-form" onSubmit={handleResetSubmit}>
              <div className="form-group">
                <label htmlFor="resetToken">Recovery Token</label>
                <input
                  id="resetToken"
                  type="text"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste recovery token"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="resetNewPassword">New Password (12–128 chars)</label>
                <input
                  id="resetNewPassword"
                  type="password"
                  value={resetNewPassword}
                  onChange={(e) => setResetNewPassword(e.target.value)}
                  placeholder="Enter new strong password"
                  required
                />
              </div>
              <div className="auth-actions-row">
                <button type="submit" className="primary-btn" disabled={isLoading}>
                  {isLoading ? 'Resetting...' : 'Reset Password'}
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
