import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildDepartmentOptions,
  buildSubCategoryOptions,
  fetchDepartmentCatalog,
  fetchReferenceMunicipalities,
  fetchReferenceWards,
  getCatalogDepartmentLabel,
  getCatalogSubCategoryLabel,
  getCatalogUiText,
  getSubCategoriesForDepartment
} from '../api/referenceDepartments.js';
import { validatePhotoFiles } from './PhotoAttachment.jsx';
import HomePage from './HomePage.jsx';
import RegisterPage from './RegisterPage.jsx';
import TrackPage from './TrackPage.jsx';
import HistoryPage from './HistoryPage.jsx';
import LoginPage from './LoginPage.jsx';
import ProfilePage from './ProfilePage.jsx';
import StaffActivatePage from './StaffActivatePage.jsx';
import StaffLoginPage from './StaffLoginPage.jsx';
import OfficerPortalPage from './OfficerPortalPage.jsx';
import AdminPortalPage from './AdminPortalPage.jsx';
import CollectorPortalPage from './CollectorPortalPage.jsx';
import ChatbotWidget from './ChatbotWidget.jsx';
import ConnectivityBanner from './ConnectivityBanner.jsx';
import FloatingPortalTools from './FloatingPortalTools.jsx';
import MunicipalBrand from './MunicipalBrand.jsx';
import PortalServiceIcon from './PortalServiceIcon.jsx';
import NoticeTicker from './NoticeTicker.jsx';
import GisPortalPage from './GisPortalPage.jsx';
import {
  ContactUsPage,
  DepartmentDetailPage,
  DepartmentsDirectoryPage,
  NoticesPage,
  StaticInfoPage
} from './PortalPages.jsx';
import { fetchPublicNotices } from '../api/portalApi.js';
import { getHomepagePortalText } from '../i18n/homepagePortalText.js';
import {
  confirmDraft,
  createComplaintDraft,
  deleteDraftAttachment,
  fetchActivePolicySummary,
  fetchAuthCapabilities,
  fetchCitizenNotifications,
  fetchComplaintDetail,
  fetchSession,
  generateIdempotencyKey,
  getApiErrorMessage,
  languageToCode,
  logoutSession,
  markNotificationRead,
  patchComplaintDraft,
  submitComplaintPolicyAnswers,
  uploadDraftAttachments
} from '../api/citizenApi.js';
import {
  INITIAL_COMPLAINT_FORM_STATE,
  validateComplaintDraft
} from '../services/complaintDraft.js';
import {
  getApplicablePolicyFields,
  hasPolicySubmissionData,
  normalizeActivePolicy,
  resolvePolicyCategory,
  validatePolicyInputs
} from '../services/policyForm.js';
import { UI_TRANSLATIONS } from '../i18n/translations.js';
import {
  getInitialLocation,
  getTrackIdFromSearch,
  HOME_SECTIONS,
  isStaffRole,
  normalizePath,
  normalizeSectionHash,
  ROUTES
} from '../navigation.js';

const LANGUAGE_STORAGE_KEY = 'janaSevaLanguage';
const THEME_STORAGE_KEY = 'janaSevaTheme';
const FONT_SCALE_STORAGE_KEY = 'janaSevaFontScale';
const HIGH_CONTRAST_STORAGE_KEY = 'janaSevaHighContrast';
const DEFAULT_LANGUAGE = 'English';
const SUPPORTED_LANGUAGES = new Set(['English', 'Hindi', 'Marathi']);
const REF_ID_SEARCH_RE = /^NMC-\d{4}-\d{6}$/i;

function getInitialTheme() {
  if (typeof window === 'undefined') return 'light';
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function getInitialFontScale() {
  if (typeof window === 'undefined') return 1;
  try {
    const raw = Number(window.localStorage.getItem(FONT_SCALE_STORAGE_KEY));
    return [0.9, 1, 1.125].includes(raw) ? raw : 1;
  } catch {
    return 1;
  }
}

function getInitialHighContrast() {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(HIGH_CONTRAST_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function getInitialLanguage() {
  if (typeof window === 'undefined') return DEFAULT_LANGUAGE;
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return SUPPORTED_LANGUAGES.has(saved) ? saved : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

export default function Dashboard({ initialPath }) {
  const [language, setLanguage] = useState(getInitialLanguage);
  const [theme, setTheme] = useState(getInitialTheme);
  const [fontScale, setFontScale] = useState(getInitialFontScale);
  const [highContrast, setHighContrast] = useState(getInitialHighContrast);
  const [isA11yOpen, setIsA11yOpen] = useState(false);
  const [requestedComingSoonId, setRequestedComingSoonId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchStatusMsg, setSearchStatusMsg] = useState('');
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchWrapRef = useRef(null);
  const speechRecRef = useRef(null);
  const [currentPath, setCurrentPath] = useState(() =>
    initialPath ? normalizePath(initialPath) : getInitialLocation().path
  );
  const [scrollTarget, setScrollTarget] = useState(() => {
    if (initialPath) return null;
    const { path, sectionId } = getInitialLocation();
    return path === ROUTES.CITIZEN && sectionId
      ? { id: sectionId, nonce: 1 }
      : null;
  });

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [authSession, setAuthSession] = useState({ authenticated: false, role: null, actor: null });
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isCompactHeader, setIsCompactHeader] = useState(false);
  const accountMenuRef = useRef(null);
  const headerRef = useRef(null);
  const headerInnerRef = useRef(null);
  const brandRef = useRef(null);
  const primaryNavRef = useRef(null);
  const headerRightRef = useRef(null);
  const mobileMenuBtnRef = useRef(null);
  const minDesktopWidthRef = useRef(0);
  const wasCompactRef = useRef(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [formData, setFormData] = useState(() => ({
    ...INITIAL_COMPLAINT_FORM_STATE
  }));
  const [departmentCatalog, setDepartmentCatalog] = useState([]);
  const [referenceMunicipalities, setReferenceMunicipalities] = useState([]);
  const [referenceWards, setReferenceWards] = useState([]);
  const [publicNotices, setPublicNotices] = useState([]);
  const [catalogStatus, setCatalogStatus] = useState('loading');
  const [catalogRetryCount, setCatalogRetryCount] = useState(0);

  const [policyState, setPolicyState] = useState({ status: 'loading', data: null, error: '' });
  const [policyRetryCount, setPolicyRetryCount] = useState(0);
  const [policyTaluka, setPolicyTaluka] = useState('');
  const [manualPolicyCategoryId, setManualPolicyCategoryId] = useState('');
  const [policyAnswers, setPolicyAnswers] = useState({});
  const [policyFieldErrors, setPolicyFieldErrors] = useState({});
  const [policyTalukaError, setPolicyTalukaError] = useState(null);
  const [policySaveState, setPolicySaveState] = useState({ status: 'idle', error: '', result: null });
  const confirmInFlightRef = useRef(false);

  const [formErrorKey, setFormErrorKey] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [attachmentErrorKeys, setAttachmentErrorKeys] = useState([]);
  const [documentUploadEnabled, setDocumentUploadEnabled] = useState(false);
  const attachmentsRef = useRef(attachments);
  attachmentsRef.current = attachments;
  const attachmentUrlsRef = useRef([]);
  const [showReview, setShowReview] = useState(false);
  const [apiErrorMsg, setApiErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [draftState, setDraftState] = useState(null);
  const [acknowledgeDuplicate, setAcknowledgeDuplicate] = useState(false);
  const [confirmIdempotencyKey, setConfirmIdempotencyKey] = useState('');
  const [submissionResult, setSubmissionResult] = useState(null);
  const [trackingId, setTrackingId] = useState(() =>
    initialPath ? '' : getInitialLocation().trackId
  );
  const [trackedRecord, setTrackedRecord] = useState(null);
  const [isTrackingLoading, setIsTrackingLoading] = useState(false);
  const [trackingErrorMsg, setTrackingErrorMsg] = useState('');
  const [notifications, setNotifications] = useState({ unreadCount: 0, items: [] });
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifActionError, setNotifActionError] = useState('');
  const [hasCheckedSession, setHasCheckedSession] = useState(false);
  const handleTrackSubmitRef = useRef(null);
  const initialDeepLinkRef = useRef(
    !initialPath && getInitialLocation().path === ROUTES.TRACK
      ? getInitialLocation().trackId
      : ''
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchAuthCapabilities({ signal: controller.signal })
      .then((caps) => {
        if (!controller.signal.aborted && caps) {
          setDocumentUploadEnabled(Boolean(caps.documentUpload));
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const refreshNotifications = useCallback(async (role) => {
    if (role !== 'ROLE_CITIZEN') {
      setNotifications({ unreadCount: 0, items: [] });
      return;
    }
    try {
      const res = await fetchCitizenNotifications();
      setNotifications({
        unreadCount: Number(res?.unreadCount || 0),
        items: Array.isArray(res?.items) ? res.items : []
      });
    } catch {
      // Keep prior state silently on transient header poll errors
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const sess = await fetchSession();
      const next = {
        authenticated: Boolean(sess?.authenticated),
        role: sess?.role || null,
        actor: sess?.actor || null
      };
      setAuthSession(next);
      refreshNotifications(next.role);
      return sess;
    } catch {
      setAuthSession({ authenticated: false, role: null, actor: null });
      setNotifications({ unreadCount: 0, items: [] });
      return null;
    } finally {
      setHasCheckedSession(true);
    }
  }, [refreshNotifications]);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    if (authSession.role !== 'ROLE_CITIZEN') return undefined;
    const id = window.setInterval(() => refreshNotifications(authSession.role), 60000);
    return () => window.clearInterval(id);
  }, [authSession.role, refreshNotifications]);

  const t = UI_TRANSLATIONS[language] || UI_TRANSLATIONS.English;

  useEffect(() => {
    document.documentElement.lang = t.htmlLang;
  }, [t.htmlLang]);

  useEffect(() => {
    const titleByRoute = {
      [ROUTES.HOME]: t.pageTitles.home,
      [ROUTES.CITIZEN]: t.pageTitles.home,
      [ROUTES.LOGIN]: t.pageTitles.login,
      [ROUTES.PROFILE]: t.pageTitles.profile,
      [ROUTES.REGISTER]: t.pageTitles.register,
      [ROUTES.TRACK]: t.pageTitles.track,
      [ROUTES.HISTORY]: t.pageTitles.history
    };
    document.title = titleByRoute[currentPath] || t.pageTitles.home;
  }, [currentPath, t.pageTitles]);

  useEffect(() => {
    setIsMobileNavOpen(false);
    setIsSearchOpen(false);
    setSearchStatusMsg('');
  }, [language]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const syncCompactState = () => {
      const compact = window.innerWidth <= 960;
      setIsCompactHeader(compact);
      if (!compact) {
        setIsMobileNavOpen(false);
      }
    };

    syncCompactState();
    window.addEventListener('resize', syncCompactState);
    return () => window.removeEventListener('resize', syncCompactState);
  }, []);

  useEffect(() => {
    if (!isAccountMenuOpen && !isMobileNavOpen) return undefined;

    const handlePointerDown = (event) => {
      if (
        isAccountMenuOpen &&
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target)
      ) {
        setIsAccountMenuOpen(false);
      }

      if (
        isMobileNavOpen &&
        headerRef.current &&
        !headerRef.current.contains(event.target)
      ) {
        setIsMobileNavOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (isAccountMenuOpen) {
          setIsAccountMenuOpen(false);
        }
        if (isMobileNavOpen) {
          setIsMobileNavOpen(false);
          mobileMenuBtnRef.current?.focus();
        }
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAccountMenuOpen, isMobileNavOpen]);

  useEffect(() => {
    const handlePopState = () => {
      const nextPath = normalizePath(window.location.pathname);
      const nextSection =
        nextPath === ROUTES.CITIZEN
          ? normalizeSectionHash(window.location.hash)
          : '';

      setCurrentPath(nextPath);
      if (nextPath === ROUTES.TRACK) {
        const nextTrackId = getTrackIdFromSearch(window.location.search);
        setTrackingId(nextTrackId);
        if (!nextTrackId) {
          setTrackedRecord(null);
          setTrackingErrorMsg('');
        } else if (handleTrackSubmitRef.current) {
          handleTrackSubmitRef.current(nextTrackId, { updateUrl: false });
        }
      }

      if (nextSection) {
        setScrollTarget((prev) => ({
          id: nextSection,
          nonce: (prev?.nonce || 0) + 1
        }));
      } else {
        setScrollTarget(null);
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (currentPath !== ROUTES.CITIZEN || !scrollTarget?.id) return undefined;

    const frameId = window.requestAnimationFrame(() => {
      const element = document.getElementById(scrollTarget.id);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [currentPath, scrollTarget]);

  const navigateTo = useCallback((targetPath, sectionId = '') => {
    const nextPath = normalizePath(targetPath);
    if (nextPath === ROUTES.OFFICER && typeof window !== 'undefined') {
      // Full navigation guarantees main.jsx mounts the integrated OfficerApp instead of legacy fallback.
      window.location.assign(ROUTES.OFFICER);
      return;
    }
    if ((nextPath === ROUTES.HOME || nextPath === ROUTES.STAFF_LOGIN) && typeof window !== 'undefined') {
      // Full navigation mounts the role-based gateway (/) or unified Officer login (/officer).
      window.location.assign(nextPath === ROUTES.STAFF_LOGIN ? ROUTES.OFFICER : ROUTES.HOME);
      return;
    }
    const nextUrl = sectionId ? `${nextPath}#${sectionId}` : nextPath;

    if (typeof window !== 'undefined') {
      const currentFullUrl = window.location.pathname + window.location.hash;
      if (currentFullUrl !== nextUrl) {
        window.history.pushState({ path: nextPath, sectionId }, '', nextUrl);
      }
    }

    setCurrentPath(nextPath);

    if (sectionId) {
      setScrollTarget((prev) => ({
        id: sectionId,
        nonce: (prev?.nonce || 0) + 1
      }));
    } else {
      setScrollTarget(null);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    }
  }, []);

  const handleNavClick = useCallback(
    (event, targetPath, sectionId = '') => {
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      ) {
        return;
      }
      event.preventDefault();
      setIsAccountMenuOpen(false);
      setIsMobileNavOpen(false);
      navigateTo(targetPath, sectionId);
    },
    [navigateTo]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicNotices({ signal: controller.signal }).then((notices) => {
      if (!controller.signal.aborted && Array.isArray(notices)) {
        setPublicNotices(notices);
      }
    }).catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setCatalogStatus('loading');

    Promise.all([
      fetchReferenceMunicipalities({ signal: controller.signal }).catch(() => []),
      fetchDepartmentCatalog({ signal: controller.signal })
    ])
      .then(async ([munis, catalog]) => {
        if (controller.signal.aborted) return;
        setReferenceMunicipalities(munis);
        setDepartmentCatalog(catalog);
        const muniId = munis?.[0]?.id || catalog?.[0]?.municipalityId || null;
        if (muniId) {
          const wards = await fetchReferenceWards(muniId, { signal: controller.signal }).catch(() => []);
          if (!controller.signal.aborted) setReferenceWards(wards);
        }
        setCatalogStatus('ready');
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.kind === 'cancelled') return;
        setDepartmentCatalog([]);
        setCatalogStatus('error');
      });

    return () => {
      controller.abort();
    };
  }, [authSession?.authenticated, catalogRetryCount]);

  const handleRetryDepartmentCatalog = useCallback(() => {
    setCatalogRetryCount((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!authSession?.authenticated) {
      setPolicyState({ status: 'idle', data: null, error: '' });
      return;
    }
    const controller = new AbortController();
    setPolicyState((prev) => ({ status: 'loading', data: prev.data, error: '' }));

    fetchActivePolicySummary({ signal: controller.signal })
      .then((payload) => {
        if (controller.signal.aborted) return;
        setPolicyState({
          status: 'ready',
          data: normalizeActivePolicy(payload),
          error: ''
        });
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.kind === 'cancelled') return;
        setPolicyState({
          status: 'error',
          data: null,
          error: getApiErrorMessage(error, 'Failed to load active policy.')
        });
      });

    return () => {
      controller.abort();
    };
  }, [authSession?.authenticated, policyRetryCount]);

  const handleRetryActivePolicy = useCallback(() => {
    setPolicyRetryCount((prev) => prev + 1);
  }, []);

  const resolvedPolicyCategory = useMemo(
    () =>
      resolvePolicyCategory(
        policyState.data,
        formData.category,
        formData.subCategory,
        manualPolicyCategoryId
      ),
    [policyState.data, formData.category, formData.subCategory, manualPolicyCategoryId]
  );

  // Clear stale manual category override & field errors whenever dept/sub-category changes.
  useEffect(() => {
    setManualPolicyCategoryId('');
    setPolicyFieldErrors({});
  }, [formData.category, formData.subCategory]);

  const handleChangePolicyTaluka = useCallback((nextTaluka) => {
    setPolicyTaluka(nextTaluka);
    setPolicyTalukaError(null);
  }, []);

  const handleSelectPolicyCategoryId = useCallback((nextId) => {
    setManualPolicyCategoryId(nextId);
    setPolicyFieldErrors({});
  }, []);

  const handleChangePolicyAnswer = useCallback((fieldId, nextValue) => {
    setPolicyAnswers((prev) => ({ ...prev, [fieldId]: nextValue }));
    setPolicyFieldErrors((prev) => {
      if (!prev[fieldId]) return prev;
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });
  }, []);

  const catalogUiText = getCatalogUiText(language);

  const departmentOptions = useMemo(
    () => buildDepartmentOptions(departmentCatalog, language),
    [departmentCatalog, language]
  );

  const subCategoryEntries = useMemo(
    () => getSubCategoriesForDepartment(departmentCatalog, formData.category),
    [departmentCatalog, formData.category]
  );

  const availableSubCategories = useMemo(
    () => subCategoryEntries.map((sub) => sub.subCategoryCode),
    [subCategoryEntries]
  );

  const subCategoryOptions = useMemo(
    () => buildSubCategoryOptions(subCategoryEntries, language),
    [subCategoryEntries, language]
  );

  const selectedDepartmentLabel = useMemo(
    () => getCatalogDepartmentLabel(departmentCatalog, formData.category, language),
    [departmentCatalog, formData.category, language]
  );

  const selectedSubCategoryLabel = useMemo(
    () =>
      getCatalogSubCategoryLabel(
        departmentCatalog,
        formData.category,
        formData.subCategory,
        language
      ),
    [departmentCatalog, formData.category, formData.subCategory, language]
  );

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormErrorKey('');
    setSubmissionResult(null);

    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleReview = async () => {
    const validation = validateComplaintDraft(formData, availableSubCategories);
    if (!validation.valid) {
      setFormErrorKey(validation.errorKey);
      return;
    }

    if (policyState.status === 'ready' && policyState.data?.active) {
      const policyCheck = validatePolicyInputs({
        policy: policyState.data,
        category: resolvedPolicyCategory,
        taluka: policyTaluka,
        answers: policyAnswers,
        language
      });
      if (!policyCheck.valid) {
        setPolicyTalukaError(policyCheck.talukaErrorKey);
        setPolicyFieldErrors(policyCheck.fieldErrorKeys);
        return;
      }
      setPolicyTalukaError(null);
      setPolicyFieldErrors({});
    }

    setFormErrorKey('');
    setApiErrorMsg('');
    setSubmissionResult(null);
    setPolicySaveState({ status: 'idle', error: '', result: null });
    setIsSubmitting(true);
    try {
      const selectedDept = departmentCatalog.find((d) => d.departmentCode === formData.category);
      const selectedSub = selectedDept?.subCategories?.find((s) => s.subCategoryCode === formData.subCategory);
      const municipalityId =
        selectedDept?.municipalityId || referenceMunicipalities?.[0]?.id || null;
      const wardId = referenceWards?.[0]?.id || null;
      const categoryId = selectedSub?.categoryId || null;
      const langEnum = languageToCode(language).toUpperCase();
      const title =
        selectedSub?.labels?.[languageToCode(language)] ||
        selectedSub?.labels?.en ||
        formData.subCategory ||
        'Citizen Complaint';

      let draft;
      if (draftState?.draftId) {
        draft = await patchComplaintDraft(draftState.draftId, {
          version: draftState.version ?? 1,
          wardId,
          categoryId,
          title,
          description: formData.description.trim(),
          locationText: formData.location.trim()
        });
      } else {
        draft = await createComplaintDraft({
          municipalityId,
          wardId,
          categoryId,
          title,
          description: formData.description.trim(),
          locationText: formData.location.trim(),
          language: langEnum
        });
      }
      if (draft && !draft.draftId && draft.id) {
        draft = { ...draft, draftId: draft.id };
      }

      const pendingUploads = attachmentsRef.current.filter(
        (item) => item?.file && (!item.serverAttachmentId || item.serverDraftId !== draft.draftId)
      );
      if (documentUploadEnabled && pendingUploads.length > 0 && draft?.draftId) {
        const rawFiles = pendingUploads.map((item) => item.file);
        const uploadRes = await uploadDraftAttachments(draft.draftId, rawFiles);
        const uploadedList = Array.isArray(uploadRes?.attachments) ? uploadRes.attachments : [];
        if (uploadedList.length > 0) {
          const serverMap = new Map();
          pendingUploads.forEach((item, idx) => {
            if (uploadedList[idx]?.attachmentId) {
              serverMap.set(item.id, {
                serverDraftId: draft.draftId,
                serverAttachmentId: uploadedList[idx].attachmentId
              });
            }
          });
          setAttachments((prev) =>
            prev.map((item) => (serverMap.has(item.id) ? { ...item, ...serverMap.get(item.id) } : item))
          );
        }
      }

      setDraftState(draft);
      setConfirmIdempotencyKey(generateIdempotencyKey());
      setAcknowledgeDuplicate(false);
      setShowReview(true);
    } catch (err) {
      setApiErrorMsg(getApiErrorMessage(err, 'Failed to save complaint draft.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLoginForDraft = useCallback(() => {
    navigateTo(ROUTES.LOGIN);
  }, [navigateTo]);

  const savePolicyAnswersForComplaint = useCallback(async (referenceId) => {
    if (!referenceId || !policyState.data?.active) return;
    const checked = validatePolicyInputs({
      policy: policyState.data,
      category: resolvedPolicyCategory,
      taluka: policyTaluka,
      answers: policyAnswers,
      language
    });
    if (!checked.valid) {
      setPolicyTalukaError(checked.talukaErrorKey);
      setPolicyFieldErrors(checked.fieldErrorKeys);
      setPolicySaveState({
        status: 'error',
        error: 'Please check your policy field inputs and try again.',
        result: null
      });
      return;
    }
    if (!hasPolicySubmissionData(checked)) return;

    setPolicySaveState({ status: 'saving', error: '', result: null });
    try {
      const res = await submitComplaintPolicyAnswers(referenceId, {
        categoryId: resolvedPolicyCategory?.categoryId || null,
        taluka: checked.sanitizedTaluka,
        answers: checked.sanitizedAnswers
      });
      setPolicySaveState({ status: 'saved', error: '', result: res });
    } catch (err) {
      setPolicySaveState({
        status: 'error',
        error: getApiErrorMessage(err, 'Additional policy details could not be saved.'),
        result: null
      });
    }
  }, [language, policyAnswers, policyState.data, policyTaluka, resolvedPolicyCategory]);

  const handleConfirmComplaint = useCallback(async () => {
    if (confirmInFlightRef.current || submissionResult?.referenceId) {
      return;
    }
    if (!draftState?.draftId) {
      setApiErrorMsg('Draft is missing. Please click Review Complaint first to save your draft.');
      return;
    }
    const idempotencyKey = confirmIdempotencyKey || generateIdempotencyKey();
    if (!confirmIdempotencyKey) {
      setConfirmIdempotencyKey(idempotencyKey);
    }
    confirmInFlightRef.current = true;
    setApiErrorMsg('');
    setIsSubmitting(true);
    try {
      const rawResult = await confirmDraft(
        draftState.draftId,
        {
          version: draftState.version ?? 1
        },
        idempotencyKey
      );
      const result = rawResult && !rawResult.referenceId && rawResult.publicRef
        ? { ...rawResult, referenceId: rawResult.publicRef }
        : rawResult;
      setSubmissionResult(result);
      if (result?.referenceId) {
        await savePolicyAnswersForComplaint(result.referenceId);
      }
    } catch (err) {
      setApiErrorMsg(getApiErrorMessage(err, 'Complaint confirmation failed.'));
    } finally {
      confirmInFlightRef.current = false;
      setIsSubmitting(false);
    }
  }, [
    acknowledgeDuplicate,
    confirmIdempotencyKey,
    draftState,
    formData,
    savePolicyAnswersForComplaint,
    submissionResult?.referenceId
  ]);

  const handleRetryPolicyAnswers = useCallback(async () => {
    if (submissionResult?.referenceId) {
      await savePolicyAnswersForComplaint(submissionResult.referenceId);
    }
  }, [savePolicyAnswersForComplaint, submissionResult?.referenceId]);

  const handleStartNewComplaint = useCallback(() => {
    setFormData({ ...INITIAL_COMPLAINT_FORM_STATE });
    setDraftState(null);
    setConfirmIdempotencyKey('');
    setAcknowledgeDuplicate(false);
    setSubmissionResult(null);
    setApiErrorMsg('');
    setFormErrorKey('');
    setAttachments([]);
    setAttachmentErrorKeys([]);
    setPolicyTaluka('');
    setManualPolicyCategoryId('');
    setPolicyAnswers({});
    setPolicyFieldErrors({});
    setPolicyTalukaError(null);
    setPolicySaveState({ status: 'idle', error: '', result: null });
    confirmInFlightRef.current = false;
    setShowReview(false);
  }, []);

  useEffect(() => {
    return () => {
      if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        attachmentUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      }
    };
  }, []);

  const handleAddAttachments = useCallback((fileList) => {
    const current = attachmentsRef.current;
    const { acceptedFiles, errorKeys } = validatePhotoFiles(fileList, current.length);
    setAttachmentErrorKeys(errorKeys);

    if (acceptedFiles.length === 0) return;

    const added = acceptedFiles.map((file, index) => {
      const previewUrl =
        typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
          ? URL.createObjectURL(file)
          : '';
      if (previewUrl) attachmentUrlsRef.current.push(previewUrl);
      return {
        id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        name: file.name,
        size: file.size,
        type: file.type,
        previewUrl,
        serverDraftId: null,
        serverAttachmentId: null
      };
    });

    setAttachments((prev) => [...prev, ...added]);
  }, []);

  const handleRemoveAttachment = useCallback(async (id) => {
    const target = attachmentsRef.current.find((item) => item.id === id);
    if (!target) return;
    if (target.serverDraftId && target.serverAttachmentId) {
      setApiErrorMsg('');
      try {
        await deleteDraftAttachment(target.serverDraftId, target.serverAttachmentId);
      } catch (err) {
        setApiErrorMsg(getApiErrorMessage(err, 'Failed to remove attachment from draft.'));
        return;
      }
    }
    if (
      target.previewUrl &&
      typeof URL !== 'undefined' &&
      typeof URL.revokeObjectURL === 'function'
    ) {
      URL.revokeObjectURL(target.previewUrl);
      attachmentUrlsRef.current = attachmentUrlsRef.current.filter(
        (url) => url !== target.previewUrl
      );
    }
    setAttachmentErrorKeys([]);
    setAttachments((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleTrackSubmit = useCallback(async (rawId, { updateUrl = true } = {}) => {
    const trimmed = String(rawId || '').trim();
    if (!trimmed) {
      setTrackedRecord(null);
      setTrackingErrorMsg('Please enter a complaint reference ID.');
      return;
    }
    setIsTrackingLoading(true);
    setTrackingErrorMsg('');
    try {
      const record = await fetchComplaintDetail(trimmed);
      setTrackingId(record.referenceId);
      setTrackedRecord(record);
      if (updateUrl && typeof window !== 'undefined') {
        const targetUrl = `${ROUTES.TRACK}?id=${encodeURIComponent(record.referenceId)}`;
        if (window.location.pathname + window.location.search !== targetUrl) {
          window.history.pushState({ path: ROUTES.TRACK, trackId: record.referenceId }, '', targetUrl);
        }
      }
    } catch (err) {
      setTrackedRecord(null);
      setTrackingErrorMsg(getApiErrorMessage(err, 'Complaint not found or access denied.'));
    } finally {
      setIsTrackingLoading(false);
    }
  }, []);
  handleTrackSubmitRef.current = handleTrackSubmit;

  useEffect(() => {
    if (!hasCheckedSession || currentPath !== ROUTES.TRACK || !initialDeepLinkRef.current) {
      return;
    }
    const deepLinkId = initialDeepLinkRef.current;
    initialDeepLinkRef.current = '';
    setTrackingId(deepLinkId);
    handleTrackSubmit(deepLinkId, { updateUrl: false });
  }, [hasCheckedSession, currentPath, handleTrackSubmit]);

  const handleMarkNotificationRead = useCallback(async (notificationId) => {
    setNotifActionError('');
    try {
      await markNotificationRead(notificationId);
      await refreshNotifications(authSession.role);
      return true;
    } catch (err) {
      setNotifActionError(getApiErrorMessage(err, 'Could not mark notification as read. Please try again.'));
      return false;
    }
  }, [authSession.role, refreshNotifications]);

  const handleClearTracking = useCallback(() => {
    setTrackingId('');
    setTrackedRecord(null);
    setTrackingErrorMsg('');
    if (typeof window !== 'undefined' && window.location.pathname === ROUTES.TRACK && window.location.search) {
      window.history.pushState({ path: ROUTES.TRACK }, '', ROUTES.TRACK);
    }
  }, []);

  const handleTrackFromHistory = useCallback(
    (event, complaintId) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
        return;
      }
      event.preventDefault();
      navigateTo(ROUTES.TRACK);
      setTrackingId(complaintId);
      handleTrackSubmit(complaintId);
    },
    [handleTrackSubmit, navigateTo]
  );

  const handleLanguageChange = useCallback((nextLanguage) => {
    const validLanguage = SUPPORTED_LANGUAGES.has(nextLanguage)
      ? nextLanguage
      : DEFAULT_LANGUAGE;
    setLanguage(validLanguage);
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, validLanguage);
    } catch {
      // Ignore storage access/quota errors; in-memory state stays updated.
    }
  }, []);

  const handleThemeToggle = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }, []);

  const handleFontScaleChange = useCallback((nextScale) => {
    const safe = [0.9, 1, 1.125].includes(nextScale) ? nextScale : 1;
    setFontScale(safe);
    try {
      window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, String(safe));
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const handleToggleHighContrast = useCallback(() => {
    setHighContrast((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(HIGH_CONTRAST_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }, []);

  const handleResetAccessibility = useCallback(() => {
    setTheme('light');
    setFontScale(1);
    setHighContrast(false);
    try {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
      window.localStorage.removeItem(FONT_SCALE_STORAGE_KEY);
      window.localStorage.removeItem(HIGH_CONTRAST_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  }, []);

  useEffect(() => {
    const onOutsideSearch = (event) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(event.target)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideSearch);
    return () => document.removeEventListener('mousedown', onOutsideSearch);
  }, []);

  useEffect(() => () => {
    try {
      speechRecRef.current?.stop?.();
    } catch {
      // Ignore cleanup errors.
    }
  }, []);

  const pt = useMemo(() => getHomepagePortalText(language), [language]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results = [];
    for (const item of pt.services.items) {
      const hay = `${item.title} ${item.description}`.toLowerCase();
      if (hay.includes(q)) {
        results.push({
          id: `svc-${item.id}`,
          label: item.title,
          badge: item.live ? pt.services.liveBadge : pt.services.comingSoonBadge,
          type: 'service',
          item
        });
      }
    }
    for (const dept of departmentCatalog) {
      const label = getCatalogDepartmentLabel(departmentCatalog, dept.departmentCode, language);
      if (`${label} ${dept.departmentCode}`.toLowerCase().includes(q)) {
        results.push({
          id: `dept-${dept.departmentCode}`,
          label,
          badge: pt.nav.departments,
          type: 'department',
          departmentCode: dept.departmentCode
        });
      }
    }
    return results.slice(0, 8);
  }, [searchQuery, pt, departmentCatalog, language]);

  const handlePortalSearchSubmit = useCallback((event) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    setSearchStatusMsg('');
    if (REF_ID_SEARCH_RE.test(trimmed)) {
      const normalizedRef = trimmed.toUpperCase();
      setIsSearchOpen(false);
      setTrackingId(normalizedRef);
      navigateTo(ROUTES.TRACK);
      handleTrackSubmit(normalizedRef);
      return;
    }
    if (searchResults.length > 0) {
      setIsSearchOpen(true);
    } else {
      setSearchStatusMsg(pt.search.noResults);
      setIsSearchOpen(true);
    }
  }, [searchQuery, searchResults, navigateTo, handleTrackSubmit, pt.search.noResults]);

  const handleVoiceSearch = useCallback(() => {
    setSearchStatusMsg('');
    const SpeechRecognition =
      typeof window !== 'undefined'
        ? (window.SpeechRecognition || window.webkitSpeechRecognition)
        : null;
    if (!SpeechRecognition) {
      setSearchStatusMsg(pt.search.voiceUnsupported);
      setIsSearchOpen(true);
      return;
    }
    if (isVoiceListening) {
      try {
        speechRecRef.current?.stop?.();
      } catch {
        // Ignore stop errors.
      }
      setIsVoiceListening(false);
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      speechRecRef.current = recognition;
      recognition.lang = language === 'Marathi' ? 'mr-IN' : language === 'Hindi' ? 'hi-IN' : 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onstart = () => setIsVoiceListening(true);
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setSearchQuery(transcript.trim());
          setIsSearchOpen(true);
        }
      };
      recognition.onerror = () => {
        setSearchStatusMsg(pt.search.voiceError);
        setIsSearchOpen(true);
        setIsVoiceListening(false);
      };
      recognition.onend = () => setIsVoiceListening(false);
      recognition.start();
    } catch {
      setSearchStatusMsg(pt.search.voiceError);
      setIsSearchOpen(true);
      setIsVoiceListening(false);
    }
  }, [isVoiceListening, language, pt.search.voiceError, pt.search.voiceUnsupported]);

  const handleSelectSearchResult = useCallback((event, result) => {
    setIsSearchOpen(false);
    setSearchStatusMsg('');
    if (result.type === 'department') {
      setFormData((prev) => ({ ...prev, category: result.departmentCode, subCategory: '' }));
      handleNavClick(event, ROUTES.REGISTER);
      return;
    }
    const item = result.item;
    if (!item.live) {
      setRequestedComingSoonId(item.id);
      handleNavClick(event, ROUTES.CITIZEN, HOME_SECTIONS.SERVICES);
      return;
    }
    if (item.action === 'assistant') {
      event.preventDefault();
      setIsA11yOpen(false);
      setIsChatOpen(true);
    } else if (item.section) {
      handleNavClick(event, ROUTES.CITIZEN, item.section);
    } else if (item.route === 'register') {
      handleNavClick(event, ROUTES.REGISTER);
    } else if (item.route === 'track') {
      handleNavClick(event, ROUTES.TRACK);
    }
  }, [handleNavClick]);

  const handleSendChatMessage = useCallback((userText, replyPayload) => {
    const timestamp = Date.now();
    setChatMessages((prev) => [
      ...prev,
      { id: `${timestamp}-u`, role: 'user', text: userText },
      { id: `${timestamp}-b`, role: 'bot', text: replyPayload?.text || '' }
    ]);
  }, []);

  const handleLogoutClick = useCallback(async () => {
    setIsAccountMenuOpen(false);
    setIsMobileNavOpen(false);
    try {
      await logoutSession();
    } catch {
      // Clear local UI session state even if session already expired.
    }
    setAuthSession({ authenticated: false, role: null, actor: null });
    setTrackedRecord(null);
    if (typeof window !== 'undefined') {
      window.location.assign(ROUTES.HOME);
    }
  }, []);

  const navItems = [
    { label: pt.nav.home, path: ROUTES.HOME, section: '' },
    { label: pt.nav.about, path: ROUTES.ABOUT, section: '' },
    { label: pt.nav.departments, path: ROUTES.DEPARTMENTS, section: '' },
    { label: pt.nav.services, path: ROUTES.CITIZEN_SERVICES, section: '' },
    { label: pt.nav.rules, path: ROUTES.ACTS_RULES, section: '' },
    { label: pt.nav.charter, path: ROUTES.RTS, section: '' },
    { label: pt.nav.rti, path: ROUTES.RTI, section: '' },
    { label: pt.nav.notices, path: ROUTES.NOTICES, section: '' },
    { label: 'GIS', path: ROUTES.GIS, section: '' },
    { label: pt.nav.contact, path: ROUTES.CONTACT, section: '' }
  ];

  const isNavItemActive = (item) => {
    if (item.path === ROUTES.HOME) {
      return currentPath === ROUTES.HOME || currentPath === ROUTES.CITIZEN;
    }
    return currentPath === item.path || currentPath.startsWith(`${item.path}/`);
  };

  const isCitizenOnlyRoute = [
    ROUTES.HOME,
    ROUTES.CITIZEN,
    ROUTES.LOGIN,
    ROUTES.PROFILE,
    ROUTES.REGISTER,
    ROUTES.TRACK,
    ROUTES.HISTORY
  ].includes(currentPath);
  const isStaffOnCitizenRoute =
    hasCheckedSession && authSession.authenticated && isStaffRole(authSession.role) && isCitizenOnlyRoute;

  return (
    <div
      className={`dashboard nwcmc-themed${theme === 'dark' ? ' is-dark' : ''}${highContrast ? ' is-high-contrast' : ''}`}
      data-theme={theme}
      data-contrast={highContrast ? 'high' : 'normal'}
      style={{ '--portal-font-scale': String(fontScale) }}
    >
      <a href="#main-content" className="nwcmc-skip-link">{pt.skipToMain}</a>

      <header
        ref={headerRef}
        className={`nwcmc-header${isCompactHeader ? ' is-compact' : ''}`}
      >
        {/* Top Navy Government Utility Bar */}
        <div className="nwcmc-utility-bar">
          <div className="nwcmc-utility-inner">
            <span className="nwcmc-utility-label">{pt.utility.govLabel}</span>

            <div className="nwcmc-utility-controls">
              <div className="nwcmc-font-controls" role="group" aria-label={pt.utility.fontReset}>
                <button
                  type="button"
                  className={fontScale < 1 ? 'is-active' : undefined}
                  aria-label={pt.utility.fontDecrease}
                  onClick={() => handleFontScaleChange(0.9)}
                >
                  A-
                </button>
                <button
                  type="button"
                  className={fontScale === 1 ? 'is-active' : undefined}
                  aria-label={pt.utility.fontReset}
                  onClick={() => handleFontScaleChange(1)}
                >
                  A
                </button>
                <button
                  type="button"
                  className={fontScale > 1 ? 'is-active' : undefined}
                  aria-label={pt.utility.fontIncrease}
                  onClick={() => handleFontScaleChange(1.125)}
                >
                  A+
                </button>
              </div>

              <button
                type="button"
                className="nwcmc-utility-btn"
                aria-label={pt.utility.themeToggleAria}
                aria-pressed={theme === 'dark'}
                onClick={handleThemeToggle}
              >
                <PortalServiceIcon name={theme === 'dark' ? 'sun' : 'moon'} size={14} />
                <span>{theme === 'dark' ? pt.utility.lightMode : pt.utility.darkMode}</span>
              </button>

              <button
                type="button"
                className="nwcmc-utility-btn"
                aria-label={pt.utility.accessibilityBtn}
                aria-expanded={isA11yOpen}
                onClick={() => {
                  setIsChatOpen(false);
                  setIsA11yOpen((prev) => !prev);
                }}
              >
                <PortalServiceIcon name="accessibility" size={14} />
                <span>{pt.utility.accessibilityBtn}</span>
              </button>

              <select
                className="nwcmc-lang-select"
                aria-label={t.header.languageAriaLabel}
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value)}
              >
                <option value="English">English</option>
                <option value="Hindi">हिंदी</option>
                <option value="Marathi">मराठी</option>
              </select>
            </div>
          </div>
        </div>

        {/* Main Header Band: Branding, Logo, Search + Voice Search, Login/Account */}
        <div className="nwcmc-header-main" ref={headerInnerRef}>
          <a
            ref={brandRef}
            href={ROUTES.CITIZEN}
            className="nwcmc-brand"
            onClick={(event) => handleNavClick(event, ROUTES.CITIZEN)}
          >
            <MunicipalBrand
              title={pt.brandTitle}
              subtitle={pt.brandSubtitle}
              logoAlt={t.header.logoAlt}
            />
          </a>

          <div
            className="nwcmc-search-wrap"
            ref={searchWrapRef}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setIsSearchOpen(false);
                setSearchStatusMsg('');
              }
            }}
          >
            <form className="nwcmc-search-form" role="search" onSubmit={handlePortalSearchSubmit}>
              <input
                type="search"
                value={searchQuery}
                aria-label={pt.search.ariaLabel}
                placeholder={isVoiceListening ? pt.search.voiceListening : pt.search.placeholder}
                onFocus={() => {
                  if (searchQuery.trim()) setIsSearchOpen(true);
                }}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchStatusMsg('');
                  setIsSearchOpen(true);
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="nwcmc-search-icon-btn"
                  aria-label={pt.search.clearLabel}
                  onClick={() => {
                    setSearchQuery('');
                    setSearchStatusMsg('');
                    setIsSearchOpen(false);
                  }}
                >
                  ×
                </button>
              )}
              <button
                type="button"
                className={`nwcmc-search-icon-btn${isVoiceListening ? ' is-listening' : ''}`}
                aria-label={pt.search.voiceAria}
                aria-pressed={isVoiceListening}
                onClick={handleVoiceSearch}
              >
                <PortalServiceIcon name="mic" size={18} />
              </button>
              <button
                type="submit"
                className="nwcmc-search-submit"
                aria-label={pt.search.submitAria}
              >
                <PortalServiceIcon name="search" size={18} />
              </button>
            </form>

            {isSearchOpen && (searchResults.length > 0 || searchStatusMsg) && (
              <div className="nwcmc-search-dropdown" role="region" aria-label={pt.search.resultsLabel}>
                {searchStatusMsg && (
                  <p className="nwcmc-search-status" role="status">{searchStatusMsg}</p>
                )}
                {searchResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    className="nwcmc-search-result"
                    onClick={(event) => handleSelectSearchResult(event, res)}
                  >
                    <span>{res.label}</span>
                    <small>{res.badge}</small>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="header-right" ref={headerRightRef}>

            {authSession.role === 'ROLE_CITIZEN' && (
              <div className="account-menu-wrapper">
                <button
                  type="button"
                  className="account-menu-trigger"
                  aria-label="Citizen notifications"
                  aria-expanded={isNotifOpen}
                  onClick={() => {
                    setIsAccountMenuOpen(false);
                    setNotifActionError('');
                    setIsNotifOpen((p) => !p);
                    if (!isNotifOpen) refreshNotifications(authSession.role);
                  }}
                >
                  <span aria-hidden="true">🔔</span>
                  {notifications.unreadCount > 0 && (
                    <span className="readonly-badge" style={{ background: '#dc2626', color: '#fff' }}>
                      {notifications.unreadCount}
                    </span>
                  )}
                </button>
                {isNotifOpen && (
                  <div className="account-dropdown" role="menu" style={{ minWidth: '300px', maxHeight: '360px', overflowY: 'auto' }}>
                    <div className="account-dropdown-status">
                      <span>Notifications ({notifications.unreadCount} unread)</span>
                    </div>
                    {notifActionError && (
                      <div className="form-error-banner" role="alert" style={{ margin: '8px', fontSize: '0.82rem' }}>
                        {notifActionError}
                      </div>
                    )}
                    {notifications.items.length === 0 ? (
                      <div className="account-dropdown-item">No notifications yet.</div>
                    ) : (
                      notifications.items.map((n) => (
                        <div
                          key={n.notificationId}
                          className="account-dropdown-item"
                          style={{ display: 'block', borderBottom: '1px solid #e2e8f0', opacity: n.read ? 0.75 : 1 }}
                        >
                          <strong>{n.title}</strong>
                          <div style={{ fontSize: '0.82rem', margin: '4px 0' }}>{n.message}</div>
                          {n.officerRemarks && (
                            <div style={{ fontSize: '0.78rem', color: '#475569' }}>Remarks: {n.officerRemarks}</div>
                          )}
                          <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                            <button
                              type="button"
                              className="auth-link-btn"
                              onClick={async () => {
                                if (!n.read) {
                                  await handleMarkNotificationRead(n.notificationId);
                                }
                                setIsNotifOpen(false);
                                navigateTo(ROUTES.TRACK);
                                setTrackingId(n.referenceId);
                                handleTrackSubmit(n.referenceId);
                              }}
                            >
                              Track My Complaint →
                            </button>
                            {!n.read && (
                              <button
                                type="button"
                                className="auth-link-btn"
                                onClick={() => handleMarkNotificationRead(n.notificationId)}
                              >
                                Mark Read
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}

            <a
              href={ROUTES.GIS}
              className={`header-login-btn${currentPath.startsWith(ROUTES.GIS) ? ' active' : ''}`}
              onClick={(event) => handleNavClick(event, ROUTES.GIS)}
            >
              City GIS
            </a>
            {!authSession.authenticated && (
              <>
                <a
                  href={ROUTES.CITIZEN_LOGIN}
                  className={`header-login-btn${(currentPath === ROUTES.LOGIN || currentPath === ROUTES.CITIZEN_LOGIN) ? ' active' : ''}`}
                  aria-current={(currentPath === ROUTES.LOGIN || currentPath === ROUTES.CITIZEN_LOGIN) ? 'page' : undefined}
                  onClick={(event) => handleNavClick(event, ROUTES.CITIZEN_LOGIN)}
                >
                  Citizen Login
                </a>
                <a
                  href={ROUTES.ADMIN_LOGIN}
                  className={`header-login-btn${(currentPath === ROUTES.STAFF_LOGIN || currentPath === ROUTES.ADMIN_LOGIN) ? ' active' : ''}`}
                  onClick={(event) => handleNavClick(event, ROUTES.ADMIN_LOGIN)}
                >
                  Administration Login
                </a>
              </>
            )}

            <div className="account-menu-wrapper" ref={accountMenuRef}>
              <button
                type="button"
                className="account-menu-trigger"
                aria-expanded={isAccountMenuOpen}
                aria-haspopup="menu"
                aria-label={t.header.account.profileMenuLabel}
                onClick={() => {
                  setIsMobileNavOpen(false);
                  setIsAccountMenuOpen((prev) => !prev);
                }}
              >
                <span className="account-avatar-dot" aria-hidden="true">
                  {authSession.authenticated && authSession.actor?.fullName
                    ? authSession.actor.fullName.charAt(0).toUpperCase()
                    : '👤'}
                </span>
                <span className="account-trigger-label">
                  {authSession.authenticated && authSession.actor?.fullName
                    ? authSession.actor.fullName
                    : t.header.account.profileMenuLabel}
                </span>
                <span className="account-caret" aria-hidden="true">▾</span>
              </button>

              {isAccountMenuOpen && (
                <div className="account-dropdown" role="menu">
                  <div className="account-dropdown-status">
                    <span>
                      {authSession.authenticated && authSession.actor?.fullName
                        ? `${authSession.actor.fullName} (${authSession.role})`
                        : t.header.account.notSignedInTag}
                    </span>
                  </div>

                  {authSession.role === 'ROLE_CITIZEN' && (
                    <>
                      <a
                        href={ROUTES.PROFILE}
                        role="menuitem"
                        className="account-dropdown-item"
                        onClick={(event) => handleNavClick(event, ROUTES.PROFILE)}
                      >
                        {t.header.account.myProfile}
                      </a>
                      <a
                        href={ROUTES.HISTORY}
                        role="menuitem"
                        className="account-dropdown-item"
                        onClick={(event) => handleNavClick(event, ROUTES.HISTORY)}
                      >
                        {t.header.nav?.history || 'Complaint History'}
                      </a>
                    </>
                  )}
                  {!authSession.authenticated && (
                    <a
                      href={ROUTES.LOGIN}
                      role="menuitem"
                      className="account-dropdown-item"
                      onClick={(event) => handleNavClick(event, ROUTES.LOGIN)}
                    >
                      {t.header.account.loginButton}
                    </a>
                  )}

                  {authSession.authenticated && (
                    <button
                      type="button"
                      role="menuitem"
                      className="account-dropdown-item account-dropdown-logout"
                      onClick={handleLogoutClick}
                    >
                      {t.header.account.logout}
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              ref={mobileMenuBtnRef}
              type="button"
              className="mobile-nav-toggle"
              aria-expanded={isMobileNavOpen}
              aria-controls="mobile-primary-drawer"
              aria-label={
                isMobileNavOpen ? t.header.closeMenuLabel : t.header.openMenuLabel
              }
              onClick={() => {
                setIsAccountMenuOpen(false);
                setIsMobileNavOpen((prev) => !prev);
              }}
            >
              {isMobileNavOpen ? (
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <path
                    d="M6 6l12 12M18 6L6 18"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <path
                    d="M4 6h16M4 12h16M4 18h16"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Secondary 10-Item Navy Navigation Bar */}
        <nav
          ref={primaryNavRef}
          className="nwcmc-nav-bar"
          aria-label="Primary navigation"
        >
          <div className="nwcmc-nav-inner">
            {navItems.map((item) => {
              const href = item.section ? `${item.path}#${item.section}` : item.path;
              return (
                <a
                  key={href}
                  href={href}
                  className={`nwcmc-nav-link${isNavItemActive(item) ? ' is-active' : ''}`}
                  aria-current={isNavItemActive(item) && !item.section ? 'page' : undefined}
                  onClick={(event) => handleNavClick(event, item.path, item.section)}
                >
                  {item.label}
                </a>
              );
            })}
          </div>
        </nav>

        {isMobileNavOpen && (
          <nav
            id="mobile-primary-drawer"
            className="mobile-nav-drawer"
            aria-label="Mobile navigation"
          >
            {navItems.map((item) => {
              const href = item.section ? `${item.path}#${item.section}` : item.path;
              return (
                <a
                  key={`mobile-${href}`}
                  href={href}
                  className={isNavItemActive(item) ? 'active-nav-link' : undefined}
                  aria-current={isNavItemActive(item) && !item.section ? 'page' : undefined}
                  onClick={(event) => handleNavClick(event, item.path, item.section)}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>
        )}
      </header>

      <NoticeTicker notices={publicNotices} language={language} onNavigate={handleNavClick} />

      <ConnectivityBanner language={language} />

      <main className="portal-main" id="main-content" tabIndex={-1}>
        {isStaffOnCitizenRoute ? (
          <section className="auth-section page-section" aria-label="Access Restricted">
            <div className="profile-auth-gate" style={{ maxWidth: 540, margin: '40px auto' }}>
              <h2>Access Restricted — Officer Session Active</h2>
              <p>
                Officer, Supervisor, and Administrator accounts cannot use Citizen Portal pages.
                Return to your Officer Portal or sign out first.
              </p>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
                <a
                  href={ROUTES.OFFICER}
                  className="primary-btn"
                  onClick={(e) => handleNavClick(e, ROUTES.OFFICER)}
                >
                  Go to Officer Portal
                </a>
                <button type="button" className="auth-secondary-btn" onClick={handleLogoutClick}>
                  Logout
                </button>
              </div>
            </div>
          </section>
        ) : (
        <>
        {(currentPath === ROUTES.HOME || currentPath === ROUTES.CITIZEN || currentPath === ROUTES.CITIZEN_DASHBOARD) && (
          <HomePage
            t={t}
            pt={pt}
            language={language}
            departmentCatalog={departmentCatalog}
            catalogStatus={catalogStatus}
            onRetryCatalog={handleRetryDepartmentCatalog}
            onNavigate={handleNavClick}
            onOpenAssistant={() => {
              setIsA11yOpen(false);
              setIsChatOpen(true);
            }}
            onSelectDepartment={(departmentCode) =>
              setFormData((prev) => ({ ...prev, category: departmentCode, subCategory: '' }))
            }
            requestedComingSoonId={requestedComingSoonId}
            onClearRequestedComingSoon={() => setRequestedComingSoonId(null)}
          />
        )}

        {(currentPath === ROUTES.LOGIN || currentPath === ROUTES.CITIZEN_LOGIN || currentPath === ROUTES.CITIZEN_REGISTER) && (
          <LoginPage
            t={t}
            language={language}
            pendingDraftId={draftState?.draftId || null}
            onAuthSuccess={async (authRes) => {
              await refreshSession();
              if (authRes?.claimedDraftId || draftState?.draftId) {
                setShowReview(true);
                navigateTo(ROUTES.REGISTER);
              } else {
                navigateTo(ROUTES.CITIZEN);
              }
            }}
            onNavigate={handleNavClick}
          />
        )}

        {(currentPath === ROUTES.PROFILE || currentPath === ROUTES.CITIZEN_PROFILE || currentPath === ROUTES.CITIZEN_SECURITY) && (
          <ProfilePage
            t={t}
            language={language}
            authSession={authSession}
            onLanguageChange={handleLanguageChange}
            onLogout={handleLogoutClick}
            onNavigate={handleNavClick}
          />
        )}

        {(currentPath === ROUTES.REGISTER || currentPath === ROUTES.COMPLAINTS_NEW) && (
          <RegisterPage
            t={t}
            language={language}
            authSession={authSession}
            formData={formData}
            setFormData={setFormData}
            formErrorKey={formErrorKey}
            setFormErrorKey={setFormErrorKey}
            apiErrorMsg={apiErrorMsg}
            isSubmitting={isSubmitting}
            draftState={draftState}
            acknowledgeDuplicate={acknowledgeDuplicate}
            setAcknowledgeDuplicate={setAcknowledgeDuplicate}
            onLoginForDraft={handleLoginForDraft}
            showReview={showReview}
            setShowReview={setShowReview}
            departmentOptions={departmentOptions}
            subCategoryOptions={subCategoryOptions}
            selectedDepartmentLabel={selectedDepartmentLabel}
            selectedSubCategoryLabel={selectedSubCategoryLabel}
            isCatalogLoading={catalogStatus === 'loading'}
            catalogErrorMessage={catalogStatus === 'error' ? catalogUiText.error : ''}
            catalogLoadingLabel={catalogUiText.loading}
            catalogRetryLabel={catalogUiText.retry}
            onRetryCatalog={handleRetryDepartmentCatalog}
            handleChange={handleChange}
            handleReview={handleReview}
            onConfirmComplaint={handleConfirmComplaint}
            submissionResult={submissionResult}
            onTrackSubmittedComplaint={(refId) => {
              navigateTo(ROUTES.TRACK);
              setTrackingId(refId);
              handleTrackSubmit(refId);
            }}
            onStartNewComplaint={handleStartNewComplaint}
            attachments={attachments}
            attachmentErrorKeys={attachmentErrorKeys}
            documentUploadEnabled={documentUploadEnabled}
            onAddAttachments={handleAddAttachments}
            onRemoveAttachment={handleRemoveAttachment}
            policyState={policyState}
            onRetryPolicy={handleRetryActivePolicy}
            resolvedPolicyCategory={resolvedPolicyCategory}
            policyTaluka={policyTaluka}
            onChangePolicyTaluka={handleChangePolicyTaluka}
            policyTalukaError={policyTalukaError}
            onSelectPolicyCategoryId={handleSelectPolicyCategoryId}
            policyAnswers={policyAnswers}
            policyFieldErrors={policyFieldErrors}
            onChangePolicyAnswer={handleChangePolicyAnswer}
            policySaveState={policySaveState}
            onRetryPolicyAnswers={handleRetryPolicyAnswers}
            onNavigate={handleNavClick}
          />
        )}

        {(currentPath === ROUTES.TRACK || currentPath === ROUTES.COMPLAINTS_TRACK) && (
          <TrackPage
            t={t}
            language={language}
            authSession={authSession}
            trackingId={trackingId}
            setTrackingId={setTrackingId}
            trackedRecord={trackedRecord}
            isTrackingLoading={isTrackingLoading}
            trackingErrorMsg={trackingErrorMsg}
            setTrackingErrorMsg={setTrackingErrorMsg}
            onTrackSubmit={handleTrackSubmit}
            onClearTracking={handleClearTracking}
            onNavigate={handleNavClick}
          />
        )}

        {(currentPath === ROUTES.HISTORY || currentPath === ROUTES.CITIZEN_COMPLAINTS) && (
          <HistoryPage
            t={t}
            authSession={authSession}
            onNavigate={handleNavClick}
            onTrackFromHistory={handleTrackFromHistory}
          />
        )}

        {currentPath === ROUTES.STAFF_ACTIVATE && (
          <StaffActivatePage onNavigate={handleNavClick} />
        )}

        {(currentPath === ROUTES.STAFF_LOGIN || currentPath === ROUTES.ADMIN_LOGIN) && (
          <StaffLoginPage
            onLoginSuccess={async (res) => {
              await refreshSession();
              navigateTo(res?.role === 'ROLE_ADMIN' ? ROUTES.ADMIN_DASHBOARD : ROUTES.OFFICER_DASHBOARD);
            }}
            onNavigate={handleNavClick}
          />
        )}

        {(currentPath === ROUTES.OFFICER || currentPath === ROUTES.OFFICER_DASHBOARD || currentPath === ROUTES.DEPT_HEAD_DASHBOARD) && (
          <OfficerPortalPage authSession={authSession} onNavigate={handleNavClick} />
        )}

        {(currentPath === ROUTES.ADMIN || currentPath === ROUTES.ADMIN_DASHBOARD) && (
          <AdminPortalPage authSession={authSession} onNavigate={handleNavClick} />
        )}

        {currentPath === ROUTES.COLLECTOR && (
          <CollectorPortalPage authSession={authSession} onNavigate={handleNavClick} />
        )}

        {currentPath === ROUTES.GIS && <GisPortalPage mode="landing" onNavigate={handleNavClick} />}
        {currentPath === ROUTES.GIS_CITY && <GisPortalPage mode="city" onNavigate={handleNavClick} />}
        {currentPath === ROUTES.GIS_DISTRICT && <GisPortalPage mode="district" onNavigate={handleNavClick} />}

        {currentPath === ROUTES.DEPARTMENTS && (
          <DepartmentsDirectoryPage
            departments={departmentCatalog}
            onNavigate={handleNavClick}
            onSelectDepartment={(code) => setFormData((prev) => ({ ...prev, category: code, subCategory: '' }))}
          />
        )}
        {currentPath.startsWith(`${ROUTES.DEPARTMENTS}/`) && (
          <DepartmentDetailPage
            departmentId={currentPath.slice(`${ROUTES.DEPARTMENTS}/`.length)}
            departments={departmentCatalog}
            onNavigate={handleNavClick}
            onSelectDepartment={(code) => setFormData((prev) => ({ ...prev, category: code, subCategory: '' }))}
          />
        )}

        {currentPath === ROUTES.NOTICES && <NoticesPage onNavigate={handleNavClick} />}
        {currentPath.startsWith(`${ROUTES.NOTICES}/`) && (
          <NoticesPage noticeId={currentPath.slice(`${ROUTES.NOTICES}/`.length)} onNavigate={handleNavClick} />
        )}

        {currentPath === ROUTES.CONTACT && <ContactUsPage onNavigate={handleNavClick} />}

        {(currentPath === ROUTES.ABOUT || currentPath === ROUTES.ABOUT_ADMIN) && (
          <StaticInfoPage
            title="About JANA SEVA 3.0 — Nanded Municipal & District Portal"
            subtitle="Prototype civic grievance redressal & municipal document portal for Nanded Waghala City and Nanded District, Maharashtra."
            items={[
              { heading: 'Public-First Architecture', body: 'Visitors can explore departments, public notices, RTS/RTI guidance, and City/District GIS without creating an account.' },
              { heading: 'Human-in-the-Loop Governance', body: 'GURU AI and OCR provide classification and verification assistance; authorized municipal officers make all official decisions.' }
            ]}
            links={[{ label: 'Official NWCMC Portal', href: 'https://nwcmc.gov.in/' }, { label: 'Nanded District Portal', href: 'https://nanded.gov.in/' }]}
            onNavigate={handleNavClick}
          />
        )}

        {currentPath === ROUTES.CITIZEN_SERVICES && (
          <StaticInfoPage
            title="Citizen Services Directory"
            subtitle="Access grievance filing, tracking, history, public notices, and municipal GIS."
            items={[
              { heading: 'Grievance Redressal (Pipeline A)', body: 'Submit complaints with GURU AI classification, track queue position, and view transparent audit history.' },
              { heading: 'Municipal Document Applications (Pipeline B)', body: 'Birth Certificate, Death Certificate, Food Licence, Building Permission, and Licence Renewal workflows.' }
            ]}
            links={[{ label: 'Official NWCMC Portal', href: 'https://nwcmc.gov.in/' }]}
            onNavigate={handleNavClick}
          />
        )}

        {currentPath === ROUTES.ACTS_RULES && (
          <StaticInfoPage
            title="Acts & Rules"
            subtitle="Authoritative municipal governance references."
            items={[
              { heading: 'Maharashtra Municipal Corporations Act', body: 'Governs municipal corporation powers, sanitation, water supply, roads, and public health duties.' },
              { heading: 'Official Circulars & GRs', body: 'Consult official Government of Maharashtra and NWCMC portals for legally binding notifications.' }
            ]}
            links={[{ label: 'Maharashtra Government', href: 'https://maharashtra.gov.in/' }, { label: 'NWCMC', href: 'https://nwcmc.gov.in/' }]}
            onNavigate={handleNavClick}
          />
        )}

        {currentPath === ROUTES.RTS && (
          <StaticInfoPage
            title="Maharashtra Right to Public Services (RTS)"
            subtitle="Service timelines and citizen charter information."
            items={[
              { heading: 'Time-Bound Service Delivery', body: 'Eligible municipal services and grievance categories track SLA targets and escalation milestones.' }
            ]}
            links={[{ label: 'Aaple Sarkar RTS', href: 'https://aaplesarkar.mahaonline.gov.in/' }]}
            onNavigate={handleNavClick}
          />
        )}

        {currentPath === ROUTES.RTI && (
          <StaticInfoPage
            title="Right to Information (RTI)"
            subtitle="Public information access and statutory guidance."
            items={[
              { heading: 'RTI Act 2005', body: 'Citizens may request public information through designated Public Information Officers (PIOs) via official municipal channels.' }
            ]}
            links={[{ label: 'NWCMC Official Portal', href: 'https://nwcmc.gov.in/' }, { label: 'Nanded District Portal', href: 'https://nanded.gov.in/' }]}
            onNavigate={handleNavClick}
          />
        )}

        {(currentPath === ROUTES.FAQ || currentPath === ROUTES.POLICIES || currentPath === ROUTES.PRIVACY || currentPath === ROUTES.ACCESSIBILITY) && (
          <StaticInfoPage
            title="Portal Policies, FAQ & Accessibility"
            subtitle="Security, privacy, and WCAG accessibility commitments."
            items={[
              { heading: 'Privacy & Data Protection', body: 'Passwords use Argon2id, sessions use RS256 JWT + HttpOnly refresh cookies, and public GIS never exposes citizen PII.' },
              { heading: 'Accessibility', body: 'Supports EN/MR/HI switching, light/dark themes, high-contrast mode, font scaling, and keyboard navigation.' }
            ]}
            onNavigate={handleNavClick}
          />
        )}
        </>
        )}
      </main>

      <footer className="portal-footer">
        <div className="footer-content">
          <div className="footer-brand">
            <h2>{t.footer.brandTitle}</h2>
            <p>{t.footer.brandSubtitle}</p>
            <span>{t.footer.motto}</span>
          </div>

          <div className="footer-info">
            <h3>{t.footer.infoHeading}</h3>
            <p>{t.footer.infoDescription}</p>
            <div className="footer-links">
              {navItems.map((item) => {
                const href = item.section ? `${item.path}#${item.section}` : item.path;
                return (
                  <a
                    key={`footer-${href}`}
                    href={href}
                    onClick={(event) => handleNavClick(event, item.path, item.section)}
                  >
                    {item.label}
                  </a>
                );
              })}
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <p>{t.footer.copyright}</p>
          <p>{pt.footer.disclaimer}</p>
        </div>
      </footer>

      <FloatingPortalTools
        pt={pt}
        fontScale={fontScale}
        onFontScaleChange={handleFontScaleChange}
        theme={theme}
        onToggleTheme={handleThemeToggle}
        highContrast={highContrast}
        onToggleHighContrast={handleToggleHighContrast}
        onResetAccessibility={handleResetAccessibility}
        onOpenAssistant={() => {
          setIsA11yOpen(false);
          setIsChatOpen(true);
        }}
        onNavigate={handleNavClick}
        isA11yOpen={isA11yOpen}
        setIsA11yOpen={setIsA11yOpen}
        isChatOpen={isChatOpen}
      />

      <ChatbotWidget
        t={t}
        language={language}
        isOpen={isChatOpen}
        onToggle={() => {
          setIsA11yOpen(false);
          setIsChatOpen((prev) => !prev);
        }}
        onClose={() => setIsChatOpen(false)}
        messages={chatMessages}
        onSendMessage={handleSendChatMessage}
      />
    </div>
  );
}
