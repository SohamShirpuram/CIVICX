import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Building2, Eye, EyeOff, Info, Lock, LogIn, Mail } from 'lucide-react';
import { fetchDepartmentCatalog } from '../../../api/referenceDepartments.js';
import { fetchStaffEmailSuggestions } from '../../../api/staffApi.js';
import MunicipalBrand, {
  OFFICIAL_MUNICIPAL_NAME,
} from '../../../components/MunicipalBrand.jsx';

const REMEMBER_EMAIL_STORAGE_KEY = 'nandedSevaSetuRememberedStaffEmail';
const DEBOUNCE_MS = 220;

const LOGIN_MODE_COPY = {
  officer: {
    heading: 'Department Officer Login',
    desc: 'Select your municipal department to load its registered active accounts, or search by official email / department ID (e.g., D002). Sign in with your email and personal password.',
    idLabel: 'Official Email ID (or search dept / D002)',
    placeholder: 'e.g., officer@domain or search D002 / Water Supply',
    submit: 'Login to Department Portal',
  },
  admin: {
    heading: 'Admin Login',
    desc: 'Sign in with your registered Administrator email and personal password for consolidated municipal governance.',
    idLabel: 'Administrator Email ID',
    placeholder: 'Start typing registered admin email…',
    submit: 'Login as Admin',
  },
  collector: {
    heading: 'Collector Login',
    desc: 'Sign in with your registered Collector oversight email and personal password for read-only municipal monitoring.',
    idLabel: 'Collector Email ID',
    placeholder: 'Start typing registered collector email…',
    submit: 'Login to Collector Portal',
  },
};

function readRememberedEmail() {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(REMEMBER_EMAIL_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export default function LoginPage({
  loginMode = 'officer',
  onChangeLoginMode = null,
  onLogin,
  loading,
  externalError = '',
  onBackToCitizen = null,
  fetchSuggestions = fetchStaffEmailSuggestions,
  fetchDepartments = fetchDepartmentCatalog,
}) {
  const modeKey = LOGIN_MODE_COPY[loginMode] ? loginMode : 'officer';
  const modeCopy = LOGIN_MODE_COPY[modeKey];

  const [departments, setDepartments] = useState([]);
  const [departmentsStatus, setDepartmentsStatus] = useState('idle');
  const [selectedDepartmentCode, setSelectedDepartmentCode] = useState('');

  const [email, setEmail] = useState(readRememberedEmail);
  const [rememberEmail, setRememberEmail] = useState(() => Boolean(readRememberedEmail()));
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [forgotNotice, setForgotNotice] = useState(false);

  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [suggestionsChecked, setSuggestionsChecked] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [identifiedDept, setIdentifiedDept] = useState(null);

  const comboRef = useRef(null);
  const skipNextFetchRef = useRef(false);

  // Load actual municipal departments live from backend DB in Officer mode.
  useEffect(() => {
    if (modeKey !== 'officer') return undefined;
    const controller = new AbortController();
    setDepartmentsStatus('loading');
    fetchDepartments({ signal: controller.signal })
      .then((catalog) => {
        if (controller.signal.aborted) return;
        setDepartments(Array.isArray(catalog) ? catalog : []);
        setDepartmentsStatus('ready');
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.kind === 'cancelled') return;
        setDepartments([]);
        setDepartmentsStatus('error');
      });
    return () => controller.abort();
  }, [modeKey, fetchDepartments]);

  // Reset transient state on mode switch.
  useEffect(() => {
    setSelectedDepartmentCode('');
    setPassword('');
    setError('');
    setForgotNotice(false);
    setSuggestions([]);
    setSuggestionsOpen(false);
    setSuggestionsChecked(false);
    setActiveIndex(-1);
    setIdentifiedDept(null);
  }, [modeKey]);

  // Close autocomplete dropdown on outside click.
  useEffect(() => {
    const onOutside = (e) => {
      if (comboRef.current && !comboRef.current.contains(e.target)) {
        setSuggestionsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  // Debounced dynamic backend lookup from active PostgreSQL officer accounts,
  // strictly scoped to selectedDepartmentCode when chosen.
  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return undefined;
    }
    const q = email.trim();
    const hasDeptFilter = modeKey === 'officer' && Boolean(selectedDepartmentCode);
    if (!hasDeptFilter && q.length < 2) {
      setSuggestions([]);
      setSuggestionsOpen(false);
      setSuggestionsChecked(false);
      setActiveIndex(-1);
      setIdentifiedDept(null);
      return undefined;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSuggestionsLoading(true);
      try {
        const res = await fetchSuggestions({
          q: hasDeptFilter && q.length < 2 ? '' : q,
          departmentCode: hasDeptFilter ? selectedDepartmentCode : '',
          portalMode: modeKey.toUpperCase(),
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        const items = Array.isArray(res?.items) ? res.items : [];
        setSuggestions(items);
        setSuggestionsChecked(res?.enabled !== false);
        const exact = items.find((item) => item.email?.toLowerCase() === q.toLowerCase()) || null;
        setIdentifiedDept(exact);
        setSuggestionsOpen(items.length > 0);
        setActiveIndex(-1);
      } catch (err) {
        if (controller.signal.aborted || err?.kind === 'cancelled') return;
        setSuggestions([]);
        setSuggestionsChecked(false);
        setSuggestionsOpen(false);
      } finally {
        if (!controller.signal.aborted) setSuggestionsLoading(false);
      }
    }, hasDeptFilter ? 80 : DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [email, modeKey, selectedDepartmentCode, fetchSuggestions]);

  const handleDepartmentChange = (nextDeptCode) => {
    setSelectedDepartmentCode(nextDeptCode);
    setError('');
    setPassword(''); // Never keep a previous account's typed password when switching departments.
    setIdentifiedDept(null);
    setSuggestions([]);
    setSuggestionsOpen(false);
    setSuggestionsChecked(false);
    if (nextDeptCode) {
      // Clear mismatched email if user switches to a different department so password managers never pair wrong accounts.
      setEmail('');
    }
  };

  const selectSuggestion = (item) => {
    if (!item) return;
    skipNextFetchRef.current = true;
    setEmail(item.email);
    if (modeKey === 'officer' && item.departmentCode) {
      setSelectedDepartmentCode(item.departmentCode);
    }
    setIdentifiedDept(item);
    setSuggestionsOpen(false);
    setActiveIndex(-1);
    setError('');
  };

  const handleEmailKeyDown = (e) => {
    if (!suggestionsOpen || suggestions.length === 0) {
      if (e.key === 'Escape') {
        setSuggestionsOpen(false);
        setActiveIndex(-1);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && activeIndex < suggestions.length) {
      e.preventDefault();
      selectSuggestion(suggestions[activeIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setSuggestionsOpen(false);
      setActiveIndex(-1);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setForgotNotice(false);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter your registered official email ID and personal password.');
      return;
    }
    if (!trimmedEmail.includes('@')) {
      setError(
        `Sign-in requires your registered official email address (not a department ID or code like "${trimmedEmail}"). `
          + 'Select a department above or type its ID (e.g., D002) to pick a registered account email, then enter your personal account password.'
      );
      return;
    }
    try {
      // Persist email preference ONLY — passwords are NEVER stored in browser storage.
      if (typeof window !== 'undefined') {
        try {
          if (rememberEmail) {
            window.localStorage.setItem(REMEMBER_EMAIL_STORAGE_KEY, trimmedEmail);
          } else {
            window.localStorage.removeItem(REMEMBER_EMAIL_STORAGE_KEY);
          }
        } catch {
          // Ignore storage quota/privacy mode errors.
        }
      }
      await onLogin({
        email: trimmedEmail,
        password,
        portalMode: modeKey.toUpperCase(),
        selectedDepartmentCode: modeKey === 'officer' && selectedDepartmentCode ? selectedDepartmentCode : null,
      });
      setPassword('');
    } catch (err) {
      setError(err?.message || 'Unable to sign in. Please check your email ID and password.');
    }
  };

  const displayError = error || externalError;
  const activeOptionId =
    suggestionsOpen && activeIndex >= 0 ? `staff-email-option-${activeIndex}` : undefined;
  const showUnmatchedHint =
    suggestionsChecked &&
    !suggestionsLoading &&
    suggestions.length === 0 &&
    !identifiedDept &&
    (email.trim().length >= 3 || (modeKey === 'officer' && Boolean(selectedDepartmentCode)));

  return (
    <div className="officer-portal staff-login-shell" data-theme="light" data-contrast="normal">
      <div className="tricolor-strip" aria-hidden="true">
        <div className="tricolor-saffron" />
        <div className="tricolor-white" />
        <div className="tricolor-green" />
      </div>

      <main className="staff-login-main">
        <section className="staff-login-card" aria-label={modeCopy.heading}>
          <div className="staff-login-brand">
            <MunicipalBrand
              title={OFFICIAL_MUNICIPAL_NAME}
              subtitle="Nanded SevaSetu • Official Portal"
              logoAlt="Nanded-Waghala City Municipal Corporation emblem"
              headingTag="span"
            />
          </div>

          <h1 className="staff-login-title">{modeCopy.heading}</h1>
          <p className="staff-login-desc">{modeCopy.desc}</p>

          {typeof onChangeLoginMode === 'function' && (
            <div className="staff-login-mode-switch" role="group" aria-label="Select official login type">
              <button
                type="button"
                className={`staff-mode-btn ${modeKey === 'officer' ? 'is-active' : ''}`}
                onClick={() => onChangeLoginMode('officer')}
              >
                Officer
              </button>
              <button
                type="button"
                className={`staff-mode-btn ${modeKey === 'admin' ? 'is-active' : ''}`}
                onClick={() => onChangeLoginMode('admin')}
              >
                Admin
              </button>
              <button
                type="button"
                className={`staff-mode-btn ${modeKey === 'collector' ? 'is-active' : ''}`}
                onClick={() => onChangeLoginMode('collector')}
              >
                Collector
              </button>
            </div>
          )}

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
                For security, password reset and credential recovery are handled through your
                authorized Municipal Administrator / Nodal Officer. No account status is disclosed here.
              </span>
            </div>
          )}

          <form className="staff-login-form" onSubmit={handleSubmit} noValidate>
            {modeKey === 'officer' && (
              <div className="nwcmc-auth-field">
                <label htmlFor="login-department" className="nwcmc-auth-label">
                  <Building2 size={15} aria-hidden="true" />
                  <span>Municipal Department</span>
                </label>
                <select
                  id="login-department"
                  name="departmentCode"
                  className="nwcmc-auth-input"
                  value={selectedDepartmentCode}
                  onChange={(e) => handleDepartmentChange(e.target.value)}
                >
                  <option value="">
                    {departmentsStatus === 'loading'
                      ? 'Loading active departments…'
                      : departmentsStatus === 'error'
                        ? 'Unable to load departments (enter email directly)'
                        : 'All Departments — select to filter accounts'}
                  </option>
                  {departments.map((dept) => (
                    <option key={dept.departmentCode} value={dept.departmentCode}>
                      {dept.labels?.en || dept.departmentCode}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="nwcmc-auth-field staff-autocomplete-wrap" ref={comboRef}>
              <label htmlFor="login-email" className="nwcmc-auth-label">
                <Mail size={15} aria-hidden="true" />
                <span>{modeCopy.idLabel}</span>
              </label>
              <input
                id="login-email"
                name="username"
                type="email"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={suggestionsOpen}
                aria-controls="staff-email-listbox"
                aria-activedescendant={activeOptionId}
                autoComplete="username"
                className="nwcmc-auth-input"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setIdentifiedDept(null);
                }}
                onFocus={() => {
                  if (suggestions.length > 0) setSuggestionsOpen(true);
                }}
                onKeyDown={handleEmailKeyDown}
                placeholder={modeCopy.placeholder}
                required
              />

              {suggestionsOpen && suggestions.length > 0 && (
                <ul
                  id="staff-email-listbox"
                  className="staff-email-listbox"
                  role="listbox"
                  aria-label="Registered official email suggestions"
                >
                  {suggestions.map((item, idx) => (
                    <li
                      key={item.email}
                      id={`staff-email-option-${idx}`}
                      role="option"
                      aria-selected={idx === activeIndex}
                      className={`staff-email-option ${idx === activeIndex ? 'is-highlighted' : ''}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        selectSuggestion(item);
                      }}
                      onMouseEnter={() => setActiveIndex(idx)}
                    >
                      <span className="staff-email-icon" aria-hidden="true">
                        <Building2 size={15} />
                      </span>
                      <span className="staff-email-meta">
                        <strong>{item.email}</strong>
                        <small>
                          {item.departmentName}
                          {item.datasetDepartmentId ? ` · ${item.datasetDepartmentId}` : ''}
                          {item.departmentCode ? ` (${item.departmentCode})` : ''}
                          {item.roleLabel ? ` — ${item.roleLabel}` : ''}
                        </small>
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {identifiedDept && (
                <div className="staff-identified-dept" role="status">
                  <Building2 size={15} aria-hidden="true" />
                  <span>
                    <strong>Identified department:</strong> {identifiedDept.departmentName}
                    {identifiedDept.datasetDepartmentId ? ` (${identifiedDept.datasetDepartmentId})` : ''}
                    {identifiedDept.roleLabel ? ` · ${identifiedDept.roleLabel}` : ''}
                  </span>
                </div>
              )}

              {showUnmatchedHint && (
                <p className="staff-unmatched-hint" role="status">
                  {selectedDepartmentCode
                    ? 'No active officer account is currently registered for this department. An Administrator can create and activate one in the Admin Portal.'
                    : 'No active registered account matched that query. Enter your assigned official email ID or ask your Administrator to activate your account.'}
                </p>
              )}
            </div>

            <div className="nwcmc-auth-field">
              <label htmlFor="login-password" className="nwcmc-auth-label">
                <Lock size={15} aria-hidden="true" />
                <span>Password</span>
              </label>
              <div className="nwcmc-auth-password-row">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="nwcmc-auth-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password (or use browser autofill)"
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

            <div className="staff-login-options-row">
              <label className="staff-remember-label">
                <input
                  type="checkbox"
                  checked={rememberEmail}
                  onChange={(e) => setRememberEmail(e.target.checked)}
                />
                <span>Remember Email ID</span>
              </label>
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
              <span>{loading ? 'Signing in…' : modeCopy.submit}</span>
            </button>
          </form>

          <div className="staff-login-footer-links">
            <a href="/staff/activate" className="nwcmc-auth-link">
              Activate account
            </a>
            {onBackToCitizen && (
              <button
                type="button"
                className="nwcmc-auth-link"
                onClick={onBackToCitizen}
              >
                ← Public Homepage
              </button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
