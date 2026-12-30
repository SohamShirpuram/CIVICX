export const AUTH_SERVICE_STATUS = Object.freeze({
  BACKEND_NOT_CONNECTED: 'BACKEND_NOT_CONNECTED',
  VALIDATION_ERROR: 'VALIDATION_ERROR'
});

export const INITIAL_AUTH_SESSION = Object.freeze({
  isAuthenticated: false,
  backendConnected: false,
  citizen: null
});

const INDIAN_MOBILE_RE = /^[6-9]\d{9}$/;
const OTP_CODE_RE = /^\d{6}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validationFailure(errorKey) {
  return {
    ok: false,
    status: AUTH_SERVICE_STATUS.VALIDATION_ERROR,
    errorKey
  };
}

function backendNotConnectedResult(errorKey = 'backendNotConnected') {
  return {
    ok: false,
    status: AUTH_SERVICE_STATUS.BACKEND_NOT_CONNECTED,
    errorKey
  };
}

/**
 * Validates a 10-digit Indian mobile number without assuming backend authentication.
 */
export function validateMobileNumber(rawMobile) {
  const normalized = (rawMobile || '').trim();
  if (!INDIAN_MOBILE_RE.test(normalized)) {
    return { valid: false, value: normalized, errorKey: 'invalidMobile' };
  }
  return { valid: true, value: normalized, errorKey: '' };
}

/**
 * Validates a 6-digit numeric OTP entered by the user.
 */
export function validateOtpCode(rawOtp) {
  const normalized = (rawOtp || '').trim();
  if (!OTP_CODE_RE.test(normalized)) {
    return { valid: false, value: normalized, errorKey: 'invalidOtp' };
  }
  return { valid: true, value: normalized, errorKey: '' };
}

/**
 * Validates new citizen onboarding inputs before future backend registration.
 */
export function validateNewCitizenRegistration(details) {
  const fullName = (details?.fullName || '').trim();
  const email = (details?.email || '').trim();
  const address = (details?.address || '').trim();
  const locality = (details?.locality || '').trim();
  const wardNumber = String(details?.wardNumber || '').trim();

  if (!fullName || !email || !address || !locality || !wardNumber) {
    return { valid: false, errorKey: 'missingRegistrationFields' };
  }

  if (!EMAIL_RE.test(email)) {
    return { valid: false, errorKey: 'invalidEmail' };
  }

  return { valid: true, errorKey: '' };
}

/**
 * Requests an OTP for an existing citizen login.
 * Until docs/API_CONTRACT.md is finalized and wired to frontend/src/api/request.js,
 * this returns BACKEND_NOT_CONNECTED without generating or storing any OTP.
 */
export function requestLoginOtp({ mobile }) {
  const mobileCheck = validateMobileNumber(mobile);
  if (!mobileCheck.valid) {
    return validationFailure(mobileCheck.errorKey);
  }
  return backendNotConnectedResult();
}

/**
 * Verifies a login OTP against the backend challenge.
 * Returns BACKEND_NOT_CONNECTED until the agreed OTP verification API is integrated.
 */
export function verifyLoginOtp({ mobile, otp }) {
  const mobileCheck = validateMobileNumber(mobile);
  if (!mobileCheck.valid) {
    return validationFailure(mobileCheck.errorKey);
  }

  const otpCheck = validateOtpCode(otp);
  if (!otpCheck.valid) {
    return validationFailure(otpCheck.errorKey);
  }

  return backendNotConnectedResult();
}

/**
 * Requests an OTP for new citizen registration after personal details and mobile entry.
 * Returns BACKEND_NOT_CONNECTED without generating or storing any OTP.
 */
export function requestSignupOtp(details) {
  const regCheck = validateNewCitizenRegistration(details);
  if (!regCheck.valid) {
    return validationFailure(regCheck.errorKey);
  }

  const mobileCheck = validateMobileNumber(details?.mobile);
  if (!mobileCheck.valid) {
    return validationFailure(mobileCheck.errorKey);
  }

  return backendNotConnectedResult();
}

/**
 * Verifies the sign-up OTP and completes citizen registration on the backend.
 * Registration is never marked complete without successful backend verification.
 */
export function verifySignupOtp(details) {
  const regCheck = validateNewCitizenRegistration(details);
  if (!regCheck.valid) {
    return validationFailure(regCheck.errorKey);
  }

  const mobileCheck = validateMobileNumber(details?.mobile);
  if (!mobileCheck.valid) {
    return validationFailure(mobileCheck.errorKey);
  }

  const otpCheck = validateOtpCode(details?.otp);
  if (!otpCheck.valid) {
    return validationFailure(otpCheck.errorKey);
  }

  return backendNotConnectedResult();
}

/**
 * Backwards-compatible alias for citizen registration submission seam.
 */
export function registerNewCitizen(details) {
  return requestSignupOtp(details);
}

/**
 * Logs out the current citizen session on the backend.
 * Returns BACKEND_NOT_CONNECTED when no live backend session service exists.
 */
export function logoutCitizen() {
  return backendNotConnectedResult('logoutBackendNotConnected');
}
