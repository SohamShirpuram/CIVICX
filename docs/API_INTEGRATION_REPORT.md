# JANA SEVA 3.0 / GURU V3 — API Integration Report

## Authentication & Session Endpoints

| Endpoint | Method | Auth | Frontend Usage | Status |
|---|---|---|---|---|
| `/api/v1/auth/csrf` | GET | Public | `request.js` (`ensureCsrfToken`) | COMPLETE |
| `/api/v1/auth/capabilities` | GET | Public | `citizenApi.js` (`fetchAuthCapabilities`) | COMPLETE (`emailOtp=false`, `googleOAuth=false`, `smsOtp=false`, `whatsappOtp=false`) |
| `/api/v1/auth/citizen/register` | POST | Public + CSRF | `citizenApi.js` (`signupCitizen`) | COMPLETE (email + password only, immediate `ACTIVE`) |
| `/api/v1/auth/citizen/login` | POST | Public + CSRF | `citizenApi.js` (`loginCitizen`) | COMPLETE |
| `/api/v1/auth/guest/session` | POST | Public + CSRF | `citizenApi.js` (`createGuestSession`) | COMPLETE |
| `/api/v1/auth/refresh` | POST | Cookie + CSRF | `request.js` (`refreshSession`) | COMPLETE |
| `/api/v1/auth/logout` / `logout-all` | POST | Bearer / Cookie + CSRF | `citizenApi.js`, `ProfilePage.jsx` | COMPLETE |
| `/api/v1/auth/me`, `/sessions`, `/sessions/{id}`, `/login-history` | GET / DELETE | Bearer | `ProfilePage.jsx` | COMPLETE |
| `/api/v1/auth/password/change` | POST | Bearer + CSRF | `ProfilePage.jsx` | COMPLETE |
| `/api/v1/auth/privileged/login`, `/officer/activate`, `/mfa/totp/*` | POST | Public / Bearer + MFA | `staffApi.js`, `StaffLoginPage.jsx`, `StaffActivatePage.jsx` | COMPLETE |
| `/api/v1/auth/machine/token` | POST | Client Credentials | GURU V3 Service Account | COMPLETE |

## Citizen, Officer, Search & Admin Endpoints

| Endpoint | Method | Auth / Scope | Frontend Usage | Status |
|---|---|---|---|---|
| `/api/v1/citizen/profile` | GET | Bearer (`CITIZEN`) | `ProfilePage.jsx` | COMPLETE |
| `/api/v1/citizen/complaints/drafts*`, `/citizen/complaints*` | GET/POST/PATCH | Bearer (`CITIZEN`) | `Dashboard.jsx`, `HistoryPage.jsx` | COMPLETE |
| `/api/v1/citizen/documents`, `/citizen/documents/{id}` | POST / GET | Bearer (`CITIZEN` owner) | `PhotoAttachment.jsx` | COMPLETE (requires ClamAV in prod) |
| `/api/v1/guest/grievances/track` | POST | Public + Guest Token | `TrackPage.jsx` | COMPLETE |
| `/api/v1/officer/complaints*`, `/officer/documents/{id}` | GET / POST | Bearer + `@access.directory()` + Dept/Muni scope | `OfficerPortalPage.jsx` | COMPLETE |
| `/api/v1/search/grievances` | GET | Bearer (scoped) | `Dashboard.jsx`, `OfficerPortalPage.jsx` | COMPLETE (conventional FTS/trigram active; vector OFF) |
| `/api/v1/admin/security/*` | GET | Bearer + `@access.directory()` | `AdminPortalPage.jsx` | COMPLETE |
