/**
 * Pure helper utilities for Extension 01 Step 2 — Citizen Dynamic Policy Forms.
 * Uses ONLY actual active policy API payloads (never hardcodes talukas, categories, or field options).
 */

const WHOLE_INT_RE = /^-?\d+$/;
const INT_RANGE_RE = /^(\d+)\.\.(\d+)$/;

// Maps canonical /api/v1/reference/departments codes to search hints matching
// active policy category titles (mirrors backend PolicyRoutingService intent).
const DEPT_CATEGORY_HINTS = Object.freeze({
  ROADS_WORKS: ['roads and infrastructure', 'road inspection'],
  WATER_SUPPLY: ['water supply', 'water operations'],
  DRAINAGE_SEWERAGE: ['drainage and flooding', 'sewer maintenance'],
  SOLID_WASTE: ['sanitation and waste'],
  PUBLIC_HEALTH: ['public health services', 'health inspection'],
  STREETLIGHT_ELECTRICAL: ['street lighting and electricity'],
  BUILDING_PERMISSION: ['revenue and land records', 'municipal civic services'],
  PROPERTY_TAX: ['revenue and land records'],
  ENCROACHMENT_ESTATE: ['roads and infrastructure', 'municipal civic services'],
  GARDEN_PARKS: ['urban forestry', 'municipal civic services'],
  FIRE_EMERGENCY: ['public safety', 'disaster management'],
  BIRTH_DEATH: ['revenue and land records'],
  TRADE_LICENCE: ['food and civil supplies', 'revenue and land records'],
  PARKING_TRAFFIC: ['traffic engineering', 'transport']
});

const POLICY_UI_COPY = Object.freeze({
  English: {
    sectionTitle: 'Additional Policy Details',
    sectionSubtitle: 'Questions and local jurisdiction options loaded live from the active municipal policy.',
    activePolicyBadge: 'Active Policy',
    loadingText: 'Loading active policy details…',
    errorText: 'Could not load active policy details. You can still submit your complaint, or retry.',
    retryBtn: 'Retry',
    inactiveText: 'No active dynamic policy is currently configured.',
    talukaLabel: 'Taluka / Jurisdiction (optional)',
    talukaPlaceholder: 'Search or select taluka…',
    talukaEmpty: 'No matching taluka found',
    talukaClearLabel: 'Clear selected taluka',
    talukaToggleLabel: 'Toggle taluka list',
    talukaHint: 'Selecting your taluka applies any local SLA or routing rules.',
    categoryLabel: 'Official Policy Category',
    categoryPlaceholder: 'Search or select official policy category…',
    categoryEmpty: 'No matching policy category found',
    categoryClearLabel: 'Clear policy category',
    categoryToggleLabel: 'Toggle policy category list',
    categoryHint: 'Auto-matched from your department and sub-category when available.',
    noApplicableFields: 'No additional dynamic fields are required for the selected category.',
    selectDepartmentFirst: 'Select a department and sub-category to view applicable policy questions.',
    requiredTag: 'Required',
    yesOption: 'Yes',
    noOption: 'No',
    chooseOption: 'Select an option…',
    rangeHint: 'Enter a whole number between {min} and {max}.',
    slaLabel: 'Policy SLA Target',
    daysUnit: 'day(s)',
    evidenceLabel: 'Evidence Mode',
    reviewTitle: 'Policy & Jurisdiction Details',
    reviewNotProvided: 'Not provided',
    policySavePending: 'Saving additional policy details…',
    policySaveSuccess: 'Additional policy details saved (SLA updated from original submission time).',
    policySaveError: 'Complaint submitted, but additional policy details could not be saved yet.',
    policyRetrySave: 'Retry Saving Policy Details',
    errors: {
      required: 'This field is required by the active policy.',
      expectedInteger: 'Please enter a valid whole number.',
      outOfRange: 'Please enter a value between {min} and {max}.',
      expectedBoolean: 'Please select Yes or No.',
      invalidOption: 'Please select a valid option from the list.',
      blankText: 'This field cannot be blank.',
      maxLength: 'Maximum length of 1000 characters exceeded.',
      invalidTaluka: 'Please select a valid taluka from the active policy list.'
    }
  },
  Hindi: {
    sectionTitle: 'अतिरिक्त नीति विवरण',
    sectionSubtitle: 'सक्रिय महानगरपालिका नीति से सीधे लोड किए गए प्रश्न और तालुका विकल्प।',
    activePolicyBadge: 'सक्रिय नीति',
    loadingText: 'सक्रिय नीति विवरण लोड हो रहे हैं…',
    errorText: 'सक्रिय नीति विवरण लोड नहीं हो सके। आप शिकायत दर्ज कर सकते हैं या पुनः प्रयास कर सकते हैं।',
    retryBtn: 'पुनः प्रयास करें',
    inactiveText: 'वर्तमान में कोई सक्रिय डायनामिक नीति उपलब्ध नहीं है।',
    talukaLabel: 'तालुका / क्षेत्र (वैकल्पिक)',
    talukaPlaceholder: 'तालुका खोजें या चुनें…',
    talukaEmpty: 'कोई मिलता-जुलता तालुका नहीं मिला',
    talukaClearLabel: 'चयनित तालुका हटाएं',
    talukaToggleLabel: 'तालुका सूची खोलें',
    talukaHint: 'तालुका चुनने पर स्थानीय SLA या रूटिंग नियम लागू होते हैं।',
    categoryLabel: 'आधिकारिक नीति श्रेणी',
    categoryPlaceholder: 'आधिकारिक नीति श्रेणी खोजें या चुनें…',
    categoryEmpty: 'कोई नीति श्रेणी नहीं मिली',
    categoryClearLabel: 'नीति श्रेणी हटाएं',
    categoryToggleLabel: 'नीति श्रेणी सूची खोलें',
    categoryHint: 'उपलब्ध होने पर विभाग और उप-श्रेणी से स्वतः मेल कराया जाता है।',
    noApplicableFields: 'चयनित श्रेणी के लिए कोई अतिरिक्त डायनामिक फ़ील्ड आवश्यक नहीं है।',
    selectDepartmentFirst: 'लागू नीति प्रश्न देखने के लिए विभाग और उप-श्रेणी चुनें।',
    requiredTag: 'अनिवार्य',
    yesOption: 'हाँ',
    noOption: 'नहीं',
    chooseOption: 'एक विकल्प चुनें…',
    rangeHint: '{min} से {max} के बीच पूर्ण संख्या दर्ज करें।',
    slaLabel: 'नीति SLA लक्ष्य',
    daysUnit: 'दिन',
    evidenceLabel: 'प्रमाण मोड',
    reviewTitle: 'नीति एवं क्षेत्र विवरण',
    reviewNotProvided: 'दर्ज नहीं किया गया',
    policySavePending: 'अतिरिक्त नीति विवरण सहेजे जा रहे हैं…',
    policySaveSuccess: 'अतिरिक्त नीति विवरण सहेजे गए (SLA मूल सबमिशन समय से अपडेट किया गया)।',
    policySaveError: 'शिकायत दर्ज हो गई, लेकिन अतिरिक्त नीति विवरण सहेजे नहीं जा सके।',
    policyRetrySave: 'नीति विवरण पुनः सहेजें',
    errors: {
      required: 'सक्रिय नीति के अनुसार यह फ़ील्ड अनिवार्य है।',
      expectedInteger: 'कृपया एक मान्य पूर्ण संख्या दर्ज करें।',
      outOfRange: 'कृपया {min} और {max} के बीच मान दर्ज करें।',
      expectedBoolean: 'कृपया हाँ या नहीं चुनें।',
      invalidOption: 'कृपया सूची से मान्य विकल्प चुनें।',
      blankText: 'यह फ़ील्ड रिक्त नहीं हो सकता।',
      maxLength: 'अधिकतम 1000 अक्षरों की सीमा पार हो गई है।',
      invalidTaluka: 'कृपया सक्रिय नीति सूची से मान्य तालुका चुनें।'
    }
  },
  Marathi: {
    sectionTitle: 'अतिरिक्त धोरण तपशील',
    sectionSubtitle: 'सक्रिय महानगरपालिका धोरणातून थेट लोड केलेले प्रश्न आणि तालुका पर्याय.',
    activePolicyBadge: 'सक्रिय धोरण',
    loadingText: 'सक्रिय धोरण तपशील लोड होत आहेत…',
    errorText: 'सक्रिय धोरण तपशील लोड होऊ शकले नाहीत. तुम्ही तरीही तक्रार नोंदवू शकता किंवा पुन्हा प्रयत्न करा.',
    retryBtn: 'पुन्हा प्रयत्न करा',
    inactiveText: 'सध्या कोणतेही सक्रिय डायनामिक धोरण उपलब्ध नाही.',
    talukaLabel: 'तालुका / कार्यक्षेत्र (ऐच्छिक)',
    talukaPlaceholder: 'तालुका शोधा किंवा निवडा…',
    talukaEmpty: 'जुळणारा तालुका आढळला नाही',
    talukaClearLabel: 'निवडलेला तालुका काढा',
    talukaToggleLabel: 'तालुका यादी उघडा',
    talukaHint: 'तालुका निवडल्यास स्थानिक SLA किंवा रूटिंग नियम लागू होतात.',
    categoryLabel: 'अधिकृत धोरण प्रकार',
    categoryPlaceholder: 'अधिकृत धोरण प्रकार शोधा किंवा निवडा…',
    categoryEmpty: 'जुळणारा धोरण प्रकार आढळला नाही',
    categoryClearLabel: 'धोरण प्रकार काढा',
    categoryToggleLabel: 'धोरण प्रकार यादी उघडा',
    categoryHint: 'उपलब्ध असल्यास विभाग आणि उपप्रकारावरून आपोआप जुळवला जातो.',
    noApplicableFields: 'निवडलेल्या प्रकारासाठी कोणतेही अतिरिक्त डायनामिक फील्ड आवश्यक नाही.',
    selectDepartmentFirst: 'लागू धोरण प्रश्न पाहण्यासाठी विभाग आणि उपप्रकार निवडा.',
    requiredTag: 'आवश्यक',
    yesOption: 'होय',
    noOption: 'नाही',
    chooseOption: 'पर्याय निवडा…',
    rangeHint: '{min} ते {max} दरम्यान पूर्ण संख्या प्रविष्ट करा.',
    slaLabel: 'धोरण SLA उद्दिष्ट',
    daysUnit: 'दिवस',
    evidenceLabel: 'पुरावा प्रकार',
    reviewTitle: 'धोरण व कार्यक्षेत्र तपशील',
    reviewNotProvided: 'दिलेले नाही',
    policySavePending: 'अतिरिक्त धोरण तपशील जतन होत आहेत…',
    policySaveSuccess: 'अतिरिक्त धोरण तपशील जतन झाले (SLA मूळ नोंदणी वेळेनुसार अद्यतनित).',
    policySaveError: 'तक्रार नोंदवली गेली, परंतु अतिरिक्त धोरण तपशील जतन होऊ शकले नाहीत.',
    policyRetrySave: 'धोरण तपशील पुन्हा जतन करा',
    errors: {
      required: 'सक्रिय धोरणानुसार हे फील्ड आवश्यक आहे.',
      expectedInteger: 'कृपया वैध पूर्ण संख्या प्रविष्ट करा.',
      outOfRange: 'कृपया {min} ते {max} दरम्यान मूल्य प्रविष्ट करा.',
      expectedBoolean: 'कृपया होय किंवा नाही निवडा.',
      invalidOption: 'कृपया यादीतील वैध पर्याय निवडा.',
      blankText: 'हे फील्ड रिकामे ठेवता येत नाही.',
      maxLength: 'कमाल 1000 अक्षरांची मर्यादा ओलांडली आहे.',
      invalidTaluka: 'कृपया सक्रिय धोरण यादीतील वैध तालुका निवडा.'
    }
  }
});

export function getPolicyUiText(language = 'English') {
  return POLICY_UI_COPY[language] || POLICY_UI_COPY.English;
}

export function formatPolicyTemplate(template, vars = {}) {
  return String(template || '').replace(/\{(\w+)\}/g, (_, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : `{${key}}`
  );
}

/**
 * Resolves a stable policy validation error descriptor ({ key, params }) or plain string
 * into the currently selected language at render time.
 */
export function resolvePolicyErrorMessage(error, language = 'English') {
  if (!error) return '';
  if (typeof error === 'string') return error;
  const copy = getPolicyUiText(language);
  const template = copy.errors?.[error.key] || '';
  return error.params ? formatPolicyTemplate(template, error.params) : template;
}

/**
 * Deduplicates talukas case-insensitively and sorts deterministically.
 */
export function deduplicateTalukas(rawTalukas) {
  if (!Array.isArray(rawTalukas)) return [];
  const byLower = new Map();
  for (const item of rawTalukas) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    const existing = byLower.get(key);
    if (!existing || trimmed < existing) {
      byLower.set(key, trimmed);
    }
  }
  return Array.from(byLower.values()).sort((a, b) =>
    a.toLowerCase().localeCompare(b.toLowerCase())
  );
}

/**
 * Normalizes the /api/v1/reference/policy/active response safely.
 */
export function normalizeActivePolicy(payload) {
  if (!payload || typeof payload !== 'object' || payload.active !== true) {
    return {
      active: false,
      versionLabel: null,
      revisionNumber: null,
      fields: [],
      fieldsById: {},
      categories: [],
      categoriesById: {},
      talukas: []
    };
  }

  const fields = Array.isArray(payload.fields)
    ? payload.fields
        .filter((f) => f && typeof f.fieldId === 'string' && f.fieldId.trim())
        .map((f) => ({
          fieldId: f.fieldId.trim(),
          prompt: typeof f.prompt === 'string' && f.prompt.trim() ? f.prompt.trim() : f.fieldId.trim(),
          fieldType: typeof f.fieldType === 'string' ? f.fieldType.trim().toLowerCase() : 'text',
          constraint: typeof f.constraint === 'string' && f.constraint.trim() ? f.constraint.trim() : null
        }))
    : [];

  const fieldsById = {};
  for (const f of fields) {
    fieldsById[f.fieldId] = f;
  }

  const categories = Array.isArray(payload.categories)
    ? payload.categories
        .filter((c) => c && typeof c.categoryId === 'string' && c.categoryId.trim())
        .map((c) => ({
          categoryId: c.categoryId.trim(),
          category: typeof c.category === 'string' ? c.category.trim() : '',
          subcategory: typeof c.subcategory === 'string' ? c.subcategory.trim() : '',
          slaDays: Number.isFinite(Number(c.slaDays)) ? Number(c.slaDays) : null,
          requiredFields: Array.isArray(c.requiredFields)
            ? c.requiredFields.filter((id) => typeof id === 'string' && id.trim()).map((id) => id.trim())
            : [],
          evidenceMode: typeof c.evidenceMode === 'string' && c.evidenceMode.trim() ? c.evidenceMode.trim() : null
        }))
    : [];

  const categoriesById = {};
  for (const c of categories) {
    categoriesById[c.categoryId] = c;
  }

  return {
    active: true,
    versionLabel: payload.versionLabel || null,
    revisionNumber: payload.revisionNumber ?? null,
    fields,
    fieldsById,
    categories,
    categoriesById,
    talukas: deduplicateTalukas(payload.talukas)
  };
}

export function parseIntegerConstraint(constraint) {
  if (typeof constraint !== 'string') return null;
  const m = INT_RANGE_RE.exec(constraint.trim());
  if (!m) return null;
  return { min: Number(m[1]), max: Number(m[2]) };
}

export function parseEnumConstraint(constraint) {
  if (typeof constraint !== 'string' || !constraint.trim()) return [];
  return constraint
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean);
}

function stemToken(token) {
  let s = String(token || '').toLowerCase();
  if (s.length > 5 && s.endsWith('ing')) s = s.slice(0, -3);
  else if (s.length > 4 && s.endsWith('ed')) s = s.slice(0, -2);
  else if (s.length > 4 && s.endsWith('es')) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith('s')) s = s.slice(0, -1);
  return s;
}

function tokenOverlap(needle, categoryText, subcategoryText) {
  const tokens = String(needle || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
  const catLower = String(categoryText || '').toLowerCase();
  const subLower = String(subcategoryText || '').toLowerCase();
  let score = 0;
  for (const tok of tokens) {
    const stem = stemToken(tok);
    if (subLower.includes(tok) || (stem.length >= 3 && subLower.includes(stem))) {
      score += 3;
    } else if (catLower.includes(tok) || (stem.length >= 3 && catLower.includes(stem))) {
      score += 1;
    }
  }
  return score;
}

/**
 * Deterministically resolves an active policy category from explicitCategoryId or
 * the citizen's selected (departmentCode, subCategoryCode). Returns null when inactive or unmatched.
 */
export function resolvePolicyCategory(policy, departmentCode = '', subCategoryCode = '', explicitCategoryId = '') {
  if (!policy || !policy.active || !Array.isArray(policy.categories) || policy.categories.length === 0) {
    return null;
  }

  if (explicitCategoryId && policy.categoriesById[explicitCategoryId]) {
    return policy.categoriesById[explicitCategoryId];
  }

  if (!departmentCode) return null;

  const hints = DEPT_CATEGORY_HINTS[departmentCode] || [];
  const deptCandidates = hints.length > 0
    ? policy.categories.filter((c) => {
        const lower = c.category.toLowerCase();
        return hints.some((h) => lower.includes(h));
      })
    : [];

  const pool = deptCandidates.length > 0 ? deptCandidates : policy.categories;
  const needle = String(subCategoryCode || '').trim().toLowerCase();

  if (needle) {
    let best = null;
    let bestScore = 0;
    for (const cat of pool) {
      const score = tokenOverlap(needle, cat.category, cat.subcategory);
      if (score > bestScore) {
        bestScore = score;
        best = cat;
      }
    }
    if (best && bestScore > 0) return best;
  }

  return deptCandidates.length > 0 ? deptCandidates[0] : null;
}

/**
 * Returns only FieldDef objects required by the selected category (in policy order).
 */
export function getApplicablePolicyFields(policy, category) {
  if (!policy || !policy.active || !category || !Array.isArray(category.requiredFields)) {
    return [];
  }
  const seen = new Set();
  const out = [];
  for (const fid of category.requiredFields) {
    if (seen.has(fid)) continue;
    const def = policy.fieldsById[fid];
    if (def) {
      seen.add(fid);
      out.push(def);
    }
  }
  return out;
}

export function buildTalukaOptions(policy) {
  if (!policy || !Array.isArray(policy.talukas)) return [];
  return policy.talukas.map((name) => ({ value: name, label: name }));
}

export function buildPolicyCategoryOptions(policy) {
  if (!policy || !Array.isArray(policy.categories)) return [];
  return policy.categories.map((cat) => ({
    value: cat.categoryId,
    label: `${cat.categoryId} — ${cat.subcategory || cat.category} (${cat.category})`
  }));
}

/**
 * Validates taluka and ONLY currently applicable dynamic policy fields.
 * Mirrors backend DynamicFieldAnswerValidator rules.
 */
export function validatePolicyInputs({
  policy,
  category,
  taluka = '',
  answers = {},
  language = 'English'
}) {
  const fieldErrors = {};
  const fieldErrorKeys = {};
  const sanitizedAnswers = {};
  let talukaError = '';
  let talukaErrorKey = null;

  const setFieldError = (fieldId, key, params = null) => {
    const desc = params ? { key, params } : { key };
    fieldErrorKeys[fieldId] = desc;
    fieldErrors[fieldId] = resolvePolicyErrorMessage(desc, language);
  };

  if (!policy || !policy.active) {
    return {
      valid: true,
      talukaError: '',
      talukaErrorKey: null,
      fieldErrors: {},
      fieldErrorKeys: {},
      sanitizedTaluka: null,
      sanitizedAnswers: {}
    };
  }

  const cleanTaluka = typeof taluka === 'string' ? taluka.trim() : '';
  let sanitizedTaluka = null;
  if (cleanTaluka) {
    const matched = policy.talukas.find((t) => t.toLowerCase() === cleanTaluka.toLowerCase());
    if (!matched) {
      talukaErrorKey = { key: 'invalidTaluka' };
      talukaError = resolvePolicyErrorMessage(talukaErrorKey, language);
    } else {
      sanitizedTaluka = matched;
    }
  }

  const applicable = getApplicablePolicyFields(policy, category);
  for (const field of applicable) {
    const raw = answers && Object.prototype.hasOwnProperty.call(answers, field.fieldId)
      ? answers[field.fieldId]
      : undefined;

    if (field.fieldType === 'text') {
      const text = typeof raw === 'string' ? raw.trim() : '';
      if (!text) {
        setFieldError(field.fieldId, 'required');
      } else if (text.length > 1000) {
        setFieldError(field.fieldId, 'maxLength');
      } else {
        sanitizedAnswers[field.fieldId] = text;
      }
    } else if (field.fieldType === 'integer') {
      const str = raw === undefined || raw === null ? '' : String(raw).trim();
      if (!str) {
        setFieldError(field.fieldId, 'required');
      } else if (!WHOLE_INT_RE.test(str)) {
        setFieldError(field.fieldId, 'expectedInteger');
      } else {
        const num = Number(str);
        const range = parseIntegerConstraint(field.constraint);
        if (!Number.isSafeInteger(num)) {
          setFieldError(field.fieldId, 'expectedInteger');
        } else if (range && (num < range.min || num > range.max)) {
          setFieldError(field.fieldId, 'outOfRange', range);
        } else {
          sanitizedAnswers[field.fieldId] = num;
        }
      }
    } else if (field.fieldType === 'boolean') {
      if (raw === true || raw === 'true') {
        sanitizedAnswers[field.fieldId] = true;
      } else if (raw === false || raw === 'false') {
        sanitizedAnswers[field.fieldId] = false;
      } else {
        setFieldError(field.fieldId, 'expectedBoolean');
      }
    } else if (field.fieldType === 'enum') {
      const choice = typeof raw === 'string' ? raw.trim() : '';
      const allowed = parseEnumConstraint(field.constraint);
      if (!choice) {
        setFieldError(field.fieldId, 'required');
      } else if (allowed.length > 0 && !allowed.includes(choice)) {
        setFieldError(field.fieldId, 'invalidOption');
      } else {
        sanitizedAnswers[field.fieldId] = choice;
      }
    } else {
      const fallbackText = typeof raw === 'string' ? raw.trim() : '';
      if (!fallbackText) {
        setFieldError(field.fieldId, 'required');
      } else {
        sanitizedAnswers[field.fieldId] = fallbackText;
      }
    }
  }

  const valid = !talukaErrorKey && Object.keys(fieldErrorKeys).length === 0;
  return {
    valid,
    talukaError,
    talukaErrorKey,
    fieldErrors,
    fieldErrorKeys,
    sanitizedTaluka,
    sanitizedAnswers
  };
}

export function hasPolicySubmissionData({ sanitizedTaluka, sanitizedAnswers }) {
  return Boolean(sanitizedTaluka) || Object.keys(sanitizedAnswers || {}).length > 0;
}

export function formatPolicyAnswerDisplay(field, value, language = 'English') {
  const copy = getPolicyUiText(language);
  if (value === undefined || value === null || value === '') return copy.reviewNotProvided;
  if (field?.fieldType === 'boolean') {
    return value === true || value === 'true' ? copy.yesOption : copy.noOption;
  }
  return String(value);
}

const TRACK_POLICY_UI_COPY = Object.freeze({
  English: {
    sectionTitle: 'Policy & SLA Details',
    policyVersionLabel: 'Historical Policy Snapshot',
    categoryLabel: 'Policy Category',
    effectiveDepartmentLabel: 'Routed Department',
    talukaLabel: 'Taluka / Jurisdiction',
    localRuleAppliedLabel: 'Local rule applied',
    originalPolicySlaLabel: 'Original Policy SLA',
    currentSlaDueLabel: 'Current SLA Due Date',
    evidenceModeLabel: 'Evidence Mode',
    submittedDateLabel: 'Submission Date',
    currentStatusLabel: 'Current Status',
    submittedAnswersTitle: 'Submitted Policy Answers',
    noAnswersYet: 'No additional policy answers recorded yet.',
    completeBadge: 'All required policy details complete',
    missingBadge: 'Additional policy details required',
    missingIntro: 'Please provide only the missing required details for your complaint’s original policy snapshot. Previously submitted answers are preserved automatically.',
    submitMissingBtn: 'Save Missing Details',
    savingBtn: 'Saving…',
    saveSuccess: 'Missing policy details saved and tracking refreshed.',
    saveErrorFallback: 'Could not save policy details. Your entered values have been kept so you can retry.',
    fieldLabelFallback: 'Required Field',
    daysUnit: 'day(s)',
    revisionPrefix: 'Rev',
    noChangeHint: 'No new details entered to save.'
  },
  Hindi: {
    sectionTitle: 'नीति एवं SLA विवरण',
    policyVersionLabel: 'मूल नीति स्नैपशॉट',
    categoryLabel: 'नीति श्रेणी',
    effectiveDepartmentLabel: 'निर्धारित विभाग',
    talukaLabel: 'तालुका / क्षेत्र',
    localRuleAppliedLabel: 'स्थानीय नियम लागू',
    originalPolicySlaLabel: 'मूल नीति SLA',
    currentSlaDueLabel: 'वर्तमान SLA अंतिम तिथि',
    evidenceModeLabel: 'प्रमाण मोड',
    submittedDateLabel: 'दर्ज करने की तिथि',
    currentStatusLabel: 'वर्तमान स्थिति',
    submittedAnswersTitle: 'दर्ज नीति उत्तर',
    noAnswersYet: 'अभी तक कोई अतिरिक्त नीति उत्तर दर्ज नहीं है।',
    completeBadge: 'सभी अनिवार्य नीति विवरण पूर्ण हैं',
    missingBadge: 'अतिरिक्त नीति विवरण आवश्यक हैं',
    missingIntro: 'कृपया अपनी शिकायत के मूल नीति स्नैपशॉट के लिए केवल अधूरे अनिवार्य विवरण भरें। पहले दर्ज उत्तर सुरक्षित रखे जाएंगे।',
    submitMissingBtn: 'अधूरे विवरण सहेजें',
    savingBtn: 'सहेजा जा रहा है…',
    saveSuccess: 'अधूरे नीति विवरण सहेजे गए और ट्रैकिंग अपडेट की गई।',
    saveErrorFallback: 'नीति विवरण सहेजे नहीं जा सके। आपके दर्ज मान सुरक्षित रखे गए हैं।',
    fieldLabelFallback: 'अनिवार्य फ़ील्ड',
    daysUnit: 'दिन',
    revisionPrefix: 'सं.',
    noChangeHint: 'सहेजने के लिए कोई नया विवरण दर्ज नहीं किया गया।'
  },
  Marathi: {
    sectionTitle: 'धोरण आणि SLA तपशील',
    policyVersionLabel: 'मूळ धोरण स्नॅपशॉट',
    categoryLabel: 'धोरण प्रकार',
    effectiveDepartmentLabel: 'नियुक्त विभाग',
    talukaLabel: 'तालुका / कार्यक्षेत्र',
    localRuleAppliedLabel: 'स्थानिक नियम लागू',
    originalPolicySlaLabel: 'मूळ धोरण SLA',
    currentSlaDueLabel: 'सध्याची SLA अंतिम तारीख',
    evidenceModeLabel: 'पुरावा प्रकार',
    submittedDateLabel: 'नोंदणी तारीख',
    currentStatusLabel: 'सध्याची स्थिती',
    submittedAnswersTitle: 'नोंदवलेली धोरण उत्तरे',
    noAnswersYet: 'अद्याप कोणतीही अतिरिक्त धोरण उत्तरे नोंदवलेली नाहीत.',
    completeBadge: 'सर्व आवश्यक धोरण तपशील पूर्ण आहेत',
    missingBadge: 'अतिरिक्त धोरण तपशील आवश्यक आहेत',
    missingIntro: 'कृपया तुमच्या तक्रारीच्या मूळ धोरण स्नॅपशॉटनुसार फक्त अपूर्ण आवश्यक माहिती भरा. आधीची उत्तरे आपोआप जतन राहतील.',
    submitMissingBtn: 'अपूर्ण तपशील जतन करा',
    savingBtn: 'जतन होत आहे…',
    saveSuccess: 'अपूर्ण धोरण तपशील जतन झाले आणि ट्रॅकिंग अद्यतनित झाले.',
    saveErrorFallback: 'धोरण तपशील जतन होऊ शकले नाहीत. तुम्ही भरलेली माहिती सुरक्षित ठेवली आहे.',
    fieldLabelFallback: 'आवश्यक फील्ड',
    daysUnit: 'दिवस',
    revisionPrefix: 'आवृत्ती',
    noChangeHint: 'जतन करण्यासाठी नवीन माहिती भरलेली नाही.'
  }
});

export function getTrackPolicyUiText(language = 'English') {
  return TRACK_POLICY_UI_COPY[language] || TRACK_POLICY_UI_COPY.English;
}

/**
 * Validates ONLY the complaint's historical missing required fields and merges them
 * with previously submitted answers (strictly filtered to historical fieldDefinitions).
 * Never substitutes the currently active policy.
 */
export function buildTrackCompletionPayload({
  policyContext,
  missingValues = {},
  language = 'English'
}) {
  if (!policyContext || typeof policyContext !== 'object') {
    return { valid: false, fieldErrorKeys: {}, fieldErrors: {}, mergedAnswers: {}, hasNewData: false };
  }

  const allDefs = Array.isArray(policyContext.fieldDefinitions) ? policyContext.fieldDefinitions : [];
  const defsById = {};
  for (const def of allDefs) {
    if (def?.fieldId) defsById[def.fieldId] = def;
  }

  const missingIds = Array.isArray(policyContext.missingRequiredFields)
    ? policyContext.missingRequiredFields.filter((id) => typeof id === 'string' && id.trim())
    : [];
  const missingDefsFromPayload = Array.isArray(policyContext.missingFieldDefinitions)
    ? policyContext.missingFieldDefinitions
    : [];
  const missingDefsById = {};
  for (const def of missingDefsFromPayload) {
    if (def?.fieldId) missingDefsById[def.fieldId] = def;
  }

  const fieldsToValidate = missingIds
    .map((id) => missingDefsById[id] || defsById[id] || { fieldId: id, fieldType: 'text', constraint: null });

  const syntheticPolicy = {
    active: true,
    talukas: policyContext.taluka ? [policyContext.taluka] : [],
    fieldsById: { ...defsById, ...missingDefsById }
  };
  for (const f of fieldsToValidate) {
    if (!syntheticPolicy.fieldsById[f.fieldId]) {
      syntheticPolicy.fieldsById[f.fieldId] = f;
    }
  }
  const syntheticCategory = { requiredFields: missingIds };

  const validation = validatePolicyInputs({
    policy: syntheticPolicy,
    category: syntheticCategory,
    taluka: '',
    answers: missingValues,
    language
  });

  // Preserve previously submitted answers, keeping strictly keys present in historical fieldDefinitions
  // (or previously stored answers if fieldDefinitions was omitted).
  const allowedIds = new Set(Object.keys(syntheticPolicy.fieldsById));
  const mergedAnswers = {};
  const existingAnswers = policyContext.answers && typeof policyContext.answers === 'object'
    ? policyContext.answers
    : {};
  for (const [key, val] of Object.entries(existingAnswers)) {
    if (val === undefined || val === null || val === '') continue;
    if (allDefs.length === 0 || allowedIds.has(key)) {
      mergedAnswers[key] = val;
    }
  }
  for (const [key, val] of Object.entries(validation.sanitizedAnswers)) {
    if (allowedIds.has(key)) {
      mergedAnswers[key] = val;
    }
  }

  return {
    valid: validation.valid && missingIds.length > 0,
    fieldErrorKeys: validation.fieldErrorKeys,
    fieldErrors: validation.fieldErrors,
    mergedAnswers,
    hasNewData: Object.keys(validation.sanitizedAnswers).length > 0
  };
}
