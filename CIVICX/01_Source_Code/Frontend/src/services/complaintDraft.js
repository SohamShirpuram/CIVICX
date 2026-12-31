export const INITIAL_COMPLAINT_FORM_STATE = Object.freeze({
  fullName: '',
  mobile: '',
  category: '',
  subCategory: '',
  location: '',
  description: ''
});

const INDIAN_MOBILE_RE = /^[6-9]\d{9}$/;

/**
 * Validates citizen complaint draft inputs before moving to the review step.
 * Returns a localized error key matching UI_TRANSLATIONS[lang].register.validation.
 */
export function validateComplaintDraft(formData, availableSubCategories = []) {
  const fullName = (formData?.fullName || '').trim();
  const mobile = (formData?.mobile || '').trim();
  const category = formData?.category || '';
  const subCategory = formData?.subCategory || '';
  const location = (formData?.location || '').trim();
  const description = (formData?.description || '').trim();

  if (!fullName || !mobile || !category || !location || !description) {
    return { valid: false, errorKey: 'missingFields' };
  }

  if (!subCategory || !availableSubCategories.includes(subCategory)) {
    return { valid: false, errorKey: 'missingSubCategory' };
  }

  if (!INDIAN_MOBILE_RE.test(mobile)) {
    return { valid: false, errorKey: 'invalidMobile' };
  }

  return { valid: true, errorKey: '' };
}

/**
 * Extracts raw File objects separately from local browser preview URLs and UI IDs.
 */
export function extractAttachmentFiles(attachments = []) {
  const attachmentFiles = [];
  const attachmentMetadata = [];

  for (const item of attachments) {
    if (!item || !item.file) continue;
    attachmentFiles.push(item.file);
    attachmentMetadata.push({
      name: item.name || item.file.name || '',
      size: typeof item.size === 'number' ? item.size : item.file.size || 0,
      type: item.type || item.file.type || ''
    });
  }

  return { attachmentFiles, attachmentMetadata };
}

/**
 * Prepares a clean complaint draft package separated into JSON-safe fields
 * and binary attachment File objects. Citizen-entered text is preserved verbatim.
 */
export function prepareComplaintDraftPackage(
  formData,
  attachments = [],
  language = 'English'
) {
  const draftPayload = {
    fullName: (formData?.fullName || '').trim(),
    mobile: (formData?.mobile || '').trim(),
    category: formData?.category || '',
    subCategory: formData?.subCategory || '',
    location: (formData?.location || '').trim(),
    description: (formData?.description || '').trim(),
    language
  };

  const { attachmentFiles, attachmentMetadata } =
    extractAttachmentFiles(attachments);

  return {
    draftPayload,
    attachmentFiles,
    attachmentMetadata
  };
}
