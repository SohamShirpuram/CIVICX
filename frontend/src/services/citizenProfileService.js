import { validatePhotoFiles } from '../components/PhotoAttachment.jsx';
import {
  AUTH_SERVICE_STATUS,
  validateMobileNumber,
  validateOtpCode
} from './citizenAuthService.js';

export const EMPTY_CITIZEN_PROFILE = Object.freeze({
  fullName: '',
  registeredMobile: '',
  email: '',
  address: '',
  locality: '',
  wardNumber: '',
  preferredLanguage: 'English',
  photoPreviewUrl: '',
  photoName: '',
  smsNotifications: true,
  statusAlerts: true
});

export const MUNICIPAL_WARD_NUMBERS = Array.from({ length: 20 }, (_, i) => String(i + 1));

/**
 * Maps an authenticated citizen session into profile form state without inventing missing data.
 */
export function createProfileStateFromSession(authSession, preferredLanguage = 'English') {
  const citizen = authSession?.isAuthenticated ? authSession.citizen : null;
  if (!citizen) {
    return {
      ...EMPTY_CITIZEN_PROFILE,
      preferredLanguage
    };
  }

  return {
    ...EMPTY_CITIZEN_PROFILE,
    fullName: citizen.fullName || '',
    registeredMobile: citizen.registeredMobile || '',
    email: citizen.email || '',
    address: citizen.address || '',
    locality: citizen.locality || '',
    wardNumber: citizen.wardNumber ? String(citizen.wardNumber) : '',
    preferredLanguage: citizen.preferredLanguage || preferredLanguage,
    photoPreviewUrl: citizen.photoUrl || ''
  };
}

/**
 * Validates editable citizen profile fields.
 * Email is strictly read-only and excluded from editable payloads.
 */
export function validateCitizenProfileDraft(profile) {
  const fullName = (profile?.fullName || '').trim();
  const address = (profile?.address || '').trim();
  const locality = (profile?.locality || '').trim();
  const wardNumber = String(profile?.wardNumber || '').trim();
  const preferredLanguage = profile?.preferredLanguage || 'English';

  if (!fullName || !address || !locality || !wardNumber) {
    return { valid: false, errorKey: 'missingProfileFields' };
  }

  return {
    valid: true,
    errorKey: '',
    editablePayload: {
      fullName,
      address,
      locality,
      wardNumber,
      preferredLanguage,
      smsNotifications: Boolean(profile?.smsNotifications),
      statusAlerts: Boolean(profile?.statusAlerts)
    }
  };
}

/**
 * Reuses PhotoAttachment's format and size validation for profile photo previews.
 */
export function validateProfilePhoto(fileList) {
  const { acceptedFiles, errorKeys } = validatePhotoFiles(fileList, 0);
  if (acceptedFiles.length === 0) {
    return { file: null, errorKey: errorKeys[0] || 'invalidType' };
  }
  return { file: acceptedFiles[0], errorKey: '' };
}

/**
 * Saves editable profile fields to the backend once docs/API_CONTRACT.md is approved.
 * Never persists or reports a fake successful save while disconnected.
 */
export function saveCitizenProfile(profile) {
  const check = validateCitizenProfileDraft(profile);
  if (!check.valid) {
    return {
      ok: false,
      status: AUTH_SERVICE_STATUS.VALIDATION_ERROR,
      errorKey: check.errorKey
    };
  }

  return {
    ok: false,
    status: AUTH_SERVICE_STATUS.BACKEND_NOT_CONNECTED,
    errorKey: 'backendNotConnected'
  };
}

/**
 * Requests an OTP to verify a new mobile number from the Profile page.
 */
export function requestMobileChangeOtp(newMobile) {
  const check = validateMobileNumber(newMobile);
  if (!check.valid) {
    return {
      ok: false,
      status: AUTH_SERVICE_STATUS.VALIDATION_ERROR,
      errorKey: check.errorKey
    };
  }

  return {
    ok: false,
    status: AUTH_SERVICE_STATUS.BACKEND_NOT_CONNECTED,
    errorKey: 'backendNotConnected'
  };
}

/**
 * Verifies the OTP and updates registered mobile on the backend once integrated.
 */
export function verifyMobileChangeOtp({ newMobile, otp }) {
  const mobileCheck = validateMobileNumber(newMobile);
  if (!mobileCheck.valid) {
    return {
      ok: false,
      status: AUTH_SERVICE_STATUS.VALIDATION_ERROR,
      errorKey: mobileCheck.errorKey
    };
  }

  const otpCheck = validateOtpCode(otp);
  if (!otpCheck.valid) {
    return {
      ok: false,
      status: AUTH_SERVICE_STATUS.VALIDATION_ERROR,
      errorKey: otpCheck.errorKey
    };
  }

  return {
    ok: false,
    status: AUTH_SERVICE_STATUS.BACKEND_NOT_CONNECTED,
    errorKey: 'backendNotConnected'
  };
}
