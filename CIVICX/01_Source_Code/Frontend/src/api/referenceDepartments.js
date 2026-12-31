import { ApiError, request } from './request.js';

export const REFERENCE_DEPARTMENTS_ENDPOINT = '/api/v1/reference/departments';

export const LANGUAGE_NAME_TO_CODE = Object.freeze({
  English: 'en',
  Hindi: 'hi',
  Marathi: 'mr',
  en: 'en',
  hi: 'hi',
  mr: 'mr'
});

export const CATALOG_UI_TEXT = Object.freeze({
  en: {
    loading: 'Loading municipal departments...',
    error: 'Unable to load municipal departments from the server. Please try again.',
    retry: 'Retry'
  },
  hi: {
    loading: 'महानगरपालिका विभाग लोड हो रहे हैं...',
    error: 'सर्वर से महानगरपालिका विभाग लोड नहीं हो सके। कृपया पुनः प्रयास करें।',
    retry: 'पुनः प्रयास करें'
  },
  mr: {
    loading: 'महानगरपालिका विभाग लोड होत आहेत...',
    error: 'सर्व्हरवरून महानगरपालिका विभाग लोड होऊ शकले नाहीत. कृपया पुन्हा प्रयत्न करा.',
    retry: 'पुन्हा प्रयत्न करा'
  }
});

function isValidLabels(labels) {
  return (
    labels &&
    typeof labels === 'object' &&
    typeof labels.en === 'string' &&
    labels.en.trim().length > 0 &&
    typeof labels.hi === 'string' &&
    labels.hi.trim().length > 0 &&
    typeof labels.mr === 'string' &&
    labels.mr.trim().length > 0
  );
}

function isValidSubCategory(item) {
  return (
    item &&
    typeof item === 'object' &&
    typeof item.subCategoryCode === 'string' &&
    item.subCategoryCode.trim().length > 0 &&
    isValidLabels(item.labels)
  );
}

function isValidDepartment(item) {
  return (
    item &&
    typeof item === 'object' &&
    typeof item.departmentCode === 'string' &&
    item.departmentCode.trim().length > 0 &&
    isValidLabels(item.labels) &&
    Array.isArray(item.subCategories) &&
    item.subCategories.every(isValidSubCategory)
  );
}

export function resolveLanguageCode(language = 'English') {
  return LANGUAGE_NAME_TO_CODE[language] || 'en';
}

export function getCatalogUiText(language = 'English') {
  return CATALOG_UI_TEXT[resolveLanguageCode(language)] || CATALOG_UI_TEXT.en;
}

export function getLocalizedLabel(labels, language = 'English', fallback = '') {
  const code = resolveLanguageCode(language);
  return labels?.[code] || labels?.en || fallback;
}

export async function fetchReferenceMunicipalities({ signal } = {}) {
  const payload = await request('/api/v1/reference/municipalities', { method: 'GET', signal });
  return Array.isArray(payload) ? payload : [];
}

export async function fetchReferenceWards(municipalityId, { signal } = {}) {
  const qs = municipalityId ? `?municipalityId=${encodeURIComponent(municipalityId)}` : '';
  const payload = await request(`/api/v1/reference/wards${qs}`, { method: 'GET', signal });
  return Array.isArray(payload) ? payload : [];
}

/**
 * Fetches canonical departments and sub-categories from GET /api/v1/reference/departments.
 * Never falls back to hardcoded data on failure.
 */
export async function fetchDepartmentCatalog({ municipalityId, guestOnly = false, signal } = {}) {
  const params = new URLSearchParams();
  if (municipalityId) params.set('municipalityId', municipalityId);
  if (guestOnly) params.set('guestOnly', 'true');
  const qs = params.toString() ? `?${params.toString()}` : '';
  const payload = await request(`${REFERENCE_DEPARTMENTS_ENDPOINT}${qs}`, {
    method: 'GET',
    signal
  });
  if (!Array.isArray(payload) || payload.length === 0 || !payload.every(isValidDepartment)) {
    throw new ApiError('format', 200);
  }
  return payload;
}

export function buildDepartmentOptions(catalog = [], language = 'English') {
  return catalog.map((dept) => ({
    value: dept.departmentCode,
    label: getLocalizedLabel(dept.labels, language, dept.departmentCode)
  }));
}

export function getSubCategoriesForDepartment(catalog = [], departmentCode = '') {
  if (!departmentCode) return [];
  const dept = catalog.find((item) => item.departmentCode === departmentCode);
  return dept ? dept.subCategories : [];
}

export function buildSubCategoryOptions(subCategories = [], language = 'English') {
  return subCategories.map((sub) => ({
    value: sub.subCategoryCode,
    label: getLocalizedLabel(sub.labels, language, sub.subCategoryCode)
  }));
}

export function getCatalogDepartmentLabel(catalog = [], departmentCode = '', language = 'English') {
  if (!departmentCode) return '';
  const dept = catalog.find((item) => item.departmentCode === departmentCode);
  return dept ? getLocalizedLabel(dept.labels, language, departmentCode) : departmentCode;
}

export function getCatalogSubCategoryLabel(
  catalog = [],
  departmentCode = '',
  subCategoryCode = '',
  language = 'English'
) {
  if (!subCategoryCode) return '';
  const subCategories = getSubCategoriesForDepartment(catalog, departmentCode);
  const sub = subCategories.find((item) => item.subCategoryCode === subCategoryCode);
  return sub ? getLocalizedLabel(sub.labels, language, subCategoryCode) : subCategoryCode;
}
