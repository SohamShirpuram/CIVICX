import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  codeToLanguage,
  confirmTotp,
  deleteProfilePhoto,
  enrollTotp,
  fetchProfile,
  fetchProfilePhotoBlob,
  getApiErrorMessage,
  languageToCode,
  listActiveSessions,
  logoutAllSessions,
  revokeSessionById,
  updateProfile,
  uploadProfilePhoto
} from '../api/citizenApi.js';
import {
  MUNICIPAL_WARD_NUMBERS,
  validateProfilePhoto
} from '../services/citizenProfileService.js';
import { ROUTES } from '../navigation.js';

export default function ProfilePage({
  t,
  language,
  authSession,
  onLanguageChange,
  onLogout,
  onNavigate
}) {
  const isCitizen = authSession?.role === 'ROLE_CITIZEN';
  const [profile, setProfile] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('');
  const [photoErrorKey, setPhotoErrorKey] = useState('');
  const [sessionsList, setSessionsList] = useState([]);
  const [totpUri, setTotpUri] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const photoUrlRef = useRef('');

  const revokePhotoUrl = () => {
    if (photoUrlRef.current) {
      URL.revokeObjectURL(photoUrlRef.current);
      photoUrlRef.current = '';
    }
  };

  const loadProfile = useCallback(async () => {
    if (!isCitizen) return;
    setIsLoading(true);
    setErrorMsg('');
    try {
      const data = await fetchProfile();
      setProfile({
        ...data,
        wardNumber: data.wardNumber ? String(data.wardNumber) : '',
        preferredLanguage: codeToLanguage(data.preferredLanguage),
        email: data.email || ''
      });
      if (data.photoUrl) {
        try {
          const blob = await fetchProfilePhotoBlob();
          revokePhotoUrl();
          const url = URL.createObjectURL(blob);
          photoUrlRef.current = url;
          setPhotoPreviewUrl(url);
        } catch {
          setPhotoPreviewUrl('');
        }
      } else {
        revokePhotoUrl();
        setPhotoPreviewUrl('');
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Failed to load profile.'));
    } finally {
      setIsLoading(false);
    }
  }, [isCitizen]);

  useEffect(() => {
    loadProfile();
    if (isCitizen) {
      listActiveSessions().then((rows) => setSessionsList(Array.isArray(rows) ? rows : [])).catch(() => {});
    }
    return () => revokePhotoUrl();
  }, [loadProfile, isCitizen]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!profile) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      const payload = {
        fullName: profile.fullName.trim(),
        address: profile.address.trim(),
        locality: profile.locality.trim(),
        wardNumber: profile.wardNumber ? Number(profile.wardNumber) : null,
        preferredLanguage: languageToCode(profile.preferredLanguage)
      };
      if (!profile.emailReadOnly && profile.email.trim()) {
        payload.email = profile.email.trim();
      }
      const updated = await updateProfile(payload);
      setProfile({
        ...updated,
        wardNumber: updated.wardNumber ? String(updated.wardNumber) : '',
        preferredLanguage: codeToLanguage(updated.preferredLanguage),
        email: updated.email || ''
      });
      setIsEditing(false);
      setStatusMsg('Profile saved to PostgreSQL.');
      if (onLanguageChange) {
        onLanguageChange(codeToLanguage(updated.preferredLanguage));
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Failed to save profile.'));
    }
  };

  const handlePhotoUpload = async (event) => {
    const { file, errorKey } = validateProfilePhoto(event.target.files);
    event.target.value = '';
    setPhotoErrorKey(errorKey);
    if (!file) return;
    setErrorMsg('');
    try {
      await uploadProfilePhoto(file);
      await loadProfile();
      setStatusMsg('Profile photo uploaded.');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Photo upload failed.'));
    }
  };

  const handlePhotoDelete = async () => {
    setErrorMsg('');
    try {
      await deleteProfilePhoto();
      revokePhotoUrl();
      setPhotoPreviewUrl('');
      setStatusMsg('Profile photo removed.');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Photo removal failed.'));
    }
  };

  if (!isCitizen) {
    return (
      <section className="profile-section page-section" id="profile">
        <div className="profile-container">
          <div className="profile-auth-gate">
            <h3>{t.profile.authGate.heading}</h3>
            <p>{t.profile.authGate.description}</p>
            <a href={ROUTES.LOGIN} className="primary-btn" onClick={(e) => onNavigate(e, ROUTES.LOGIN)}>
              {t.profile.authGate.loginButton}
            </a>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="profile-section page-section" id="profile">
      <div className="profile-container">
        <div className="page-breadcrumb">
          <a href={ROUTES.CITIZEN} className="back-home-link" onClick={(e) => onNavigate(e, ROUTES.CITIZEN)}>
            {t.backToHome}
          </a>
        </div>

        <div className="profile-heading">
          <span className="section-tag">{t.profile.tag}</span>
          <h2>{t.profile.heading}</h2>
          <p>{t.profile.subtitle}</p>
        </div>

        {errorMsg && <p className="form-error-banner" role="alert">{errorMsg}</p>}
        {statusMsg && <p className="review-routing-note" role="status">{statusMsg}</p>}
        {isLoading && <p className="field-hint">Loading profile...</p>}

        {profile && (
          <>
            <div className="profile-overview-card">
              <div className="profile-overview-left">
                <div className="profile-avatar-frame">
                  {photoPreviewUrl ? (
                    <img src={photoPreviewUrl} alt="Citizen profile" className="profile-avatar-img" />
                  ) : (
                    <div className="profile-avatar-placeholder">
                      <span>{t.profile.photo.noPhotoLabel}</span>
                    </div>
                  )}
                </div>
                <div className="profile-overview-identity">
                  <h3>{profile.fullName}</h3>
                  <div className="profile-overview-meta">
                    <span>{profile.locality || '—'}</span>
                    <span>·</span>
                    <span>{profile.wardNumber ? `Ward ${profile.wardNumber}` : 'Ward —'}</span>
                  </div>
                </div>
              </div>
              <div className="profile-overview-photo-controls">
                <input
                  id="profilePhotoUpload"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  className="photo-file-input"
                  onChange={handlePhotoUpload}
                />
                <div className="profile-photo-actions">
                  <label htmlFor="profilePhotoUpload" className="auth-secondary-btn profile-photo-trigger">
                    {t.profile.photo.chooseButton}
                  </label>
                  {photoPreviewUrl && (
                    <button type="button" className="auth-link-btn" onClick={handlePhotoDelete}>
                      {t.profile.photo.removeButton}
                    </button>
                  )}
                </div>
                {photoErrorKey && <p className="form-error-banner" role="alert">{t.profile.errors[photoErrorKey]}</p>}
              </div>
            </div>

            <form className="profile-details-card" onSubmit={handleSave} style={{ marginTop: '20px' }}>
              <div className="profile-card-header">
                <h3>{t.profile.personalInfo.heading}</h3>
                {!isEditing && (
                  <button type="button" className="auth-secondary-btn" onClick={() => setIsEditing(true)}>
                    {t.profile.actions.editButton}
                  </button>
                )}
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="profileFullName">{t.profile.fields.fullNameLabel}</label>
                  <input id="profileFullName" disabled={!isEditing} value={profile.fullName} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} />
                </div>
                <div className="form-group">
                  <label htmlFor="profileMobile">{t.profile.fields.mobileLabel}</label>
                  <input id="profileMobile" value={profile.registeredMobile} readOnly disabled />
                </div>
                <div className="form-group form-group-full">
                  <label htmlFor="profileEmail">
                    {t.profile.fields.emailLabel} {profile.emailReadOnly ? '(Read-only)' : '(Editable once)'}
                  </label>
                  <input
                    id="profileEmail"
                    type="email"
                    disabled={!isEditing || profile.emailReadOnly}
                    value={profile.email}
                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                  />
                </div>
                <div className="form-group form-group-full">
                  <label htmlFor="profileAddress">{t.profile.fields.addressLabel}</label>
                  <input id="profileAddress" disabled={!isEditing} value={profile.address || ''} onChange={(e) => setProfile({ ...profile, address: e.target.value })} />
                </div>
                <div className="form-group">
                  <label htmlFor="profileLocality">{t.profile.fields.localityLabel}</label>
                  <input id="profileLocality" disabled={!isEditing} value={profile.locality || ''} onChange={(e) => setProfile({ ...profile, locality: e.target.value })} />
                </div>
                <div className="form-group">
                  <label htmlFor="profileWard">{t.profile.fields.wardLabel}</label>
                  <select id="profileWard" disabled={!isEditing} value={profile.wardNumber} onChange={(e) => setProfile({ ...profile, wardNumber: e.target.value })}>
                    <option value="">{t.profile.fields.wardPlaceholder}</option>
                    {MUNICIPAL_WARD_NUMBERS.map((w) => <option key={w} value={w}>Ward {w}</option>)}
                  </select>
                </div>
              </div>

              {isEditing && (
                <div className="auth-actions-row">
                  <button type="submit" className="primary-btn">{t.profile.actions.saveButton}</button>
                  <button type="button" className="auth-secondary-btn" onClick={() => { setIsEditing(false); loadProfile(); }}>
                    {t.profile.actions.cancelButton}
                  </button>
                </div>
              )}
            </form>

            <div className="profile-subcard profile-security-card" style={{ marginTop: '20px' }}>
              <div className="profile-card-header">
                <h3>{t.profile.security.heading}</h3>
              </div>
              <p className="field-hint">
                Registered mobile number and email address are unique identifiers. Contact municipal support for verified account changes.
              </p>

              <div style={{ marginTop: '14px' }}>
                <h4>Active Device Sessions ({sessionsList.length})</h4>
                {sessionsList.map((s) => (
                  <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }}>
                    <span>{s.description || 'Browser'} {s.current ? '(Current)' : ''}</span>
                    {!s.current && (
                      <button
                        type="button"
                        className="auth-link-btn"
                        onClick={async () => {
                          await revokeSessionById(s.id);
                          setSessionsList((prev) => prev.filter((item) => item.id !== s.id));
                        }}
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div style={{ marginTop: '14px' }}>
                {!totpUri ? (
                  <button
                    type="button"
                    className="auth-secondary-btn"
                    onClick={async () => {
                      try {
                        const res = await enrollTotp();
                        setTotpUri(res?.otpauthUri || '');
                      } catch (err) {
                        setErrorMsg(getApiErrorMessage(err, 'Could not start MFA enrollment.'));
                      }
                    }}
                  >
                    Enable Optional Authenticator MFA
                  </button>
                ) : (
                  <div style={{ marginTop: '8px' }}>
                    <code style={{ wordBreak: 'break-all', display: 'block', marginBottom: '8px' }}>{totpUri}</code>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={totpCode}
                        onChange={(e) => setTotpCode(e.target.value)}
                        placeholder="6-digit TOTP code"
                      />
                      <button
                        type="button"
                        className="primary-btn"
                        onClick={async () => {
                          try {
                            await confirmTotp({ code: totpCode.trim() });
                            setTotpUri('');
                            setTotpCode('');
                            setStatusMsg('Authenticator MFA enabled.');
                          } catch (err) {
                            setErrorMsg(getApiErrorMessage(err, 'Invalid authenticator code.'));
                          }
                        }}
                      >
                        Confirm MFA
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="profile-session-divider" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                <button type="button" className="profile-logout-btn" onClick={onLogout}>
                  {t.profile.settings.logoutButton}
                </button>
                <button
                  type="button"
                  className="auth-secondary-btn"
                  onClick={async () => {
                    await logoutAllSessions();
                    if (onLogout) onLogout();
                  }}
                >
                  Log Out All Devices
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
