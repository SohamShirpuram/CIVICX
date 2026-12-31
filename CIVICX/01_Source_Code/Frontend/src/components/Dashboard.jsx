import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildDepartmentOptions,
  buildSubCategoryOptions,
  fetchDepartmentCatalog,
  getCatalogDepartmentLabel,
  getCatalogSubCategoryLabel,
  getCatalogUiText,
  getSubCategoriesForDepartment
} from '../api/referenceDepartments.js';
import { validatePhotoFiles } from './PhotoAttachment.jsx';
import HomePage from './HomePage.jsx';
import HomeFooter from './HomeFooter.jsx';
import { getHomepageRedesignText } from '../data/homepageContent.js';
import {
  AboutPage,
  ContactsPage,
  DepartmentsPage,
  GuidancePage,
  NoticeBoardPage,
  NotFoundPage,
  RtiPage,
  RulesPage,
  ServicesPage,
} from './PublicPages.jsx';
import RegisterPage from './RegisterPage.jsx';
import TrackPage from './TrackPage.jsx';
import HistoryPage from './HistoryPage.jsx';
import LoginPage from './LoginPage.jsx';
import ProfilePage from './ProfilePage.jsx';
import StaffActivatePage from './StaffActivatePage.jsx';
import StaffLoginPage from './StaffLoginPage.jsx';
import OfficerPortalPage from './OfficerPortalPage.jsx';
import AdminPortalPage from './AdminPortalPage.jsx';
import ChatbotWidget from './ChatbotWidget.jsx';
import ConnectivityBanner from './ConnectivityBanner.jsx';
import OfflineDraftsPanel from './OfflineDraftsPanel.jsx';
import FloatingPortalTools from './FloatingPortalTools.jsx';
import MunicipalBrand from './MunicipalBrand.jsx';
import PortalServiceIcon from './PortalServiceIcon.jsx';
import { getHomepagePortalText } from '../i18n/homepagePortalText.js';
import { getOfflineCopy } from '../offline/offlineCopy.js';
import { computeBlobSha256, defaultOfflineStore } from '../offline/offlineStore.js';
import { createSyncEngine, SYNC_STATES } from '../offline/syncEngine.js';
import {
  confirmDraft,
  createComplaintDraft,
  deleteDraftAttachment,
  fetchActivePolicySummary,
  fetchCitizenNotifications,
  fetchCitizenOpenDraft,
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
  getDepartmentCodeFromPath,
  getInitialLocation,
  getNoticeIdFromPath,
  getTrackIdFromSearch,
  HOME_SECTIONS,
  isRegisterRoute,
  isStaffRole,
  isTrackRoute,
  normalizePath,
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
  const [openLoginMenu, setOpenLoginMenu] = useState(''); // '' | 'citizen' | 'officer'
  const loginMenusRef = useRef(null);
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
  const [saveOnDevice, setSaveOnDevice] = useState(true);
  const [localDraftId, setLocalDraftId] = useState(null);
  const [offlineDrafts, setOfflineDrafts] = useState([]);
  const [isOfflineSyncing, setIsOfflineSyncing] = useState(false);
  const [offlineNotice, setOfflineNotice] = useState('');
  const activeCitizenId = authSession?.role === 'ROLE_CITIZEN' ? authSession?.actor?.id || null : null;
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
      setCurrentPath(nextPath);
      setScrollTarget(null);
      if (isTrackRoute(nextPath)) {
        const nextTrackId = getTrackIdFromSearch(window.location.search);
        setTrackingId(nextTrackId);
        if (!nextTrackId) {
          setTrackedRecord(null);
          setTrackingErrorMsg('');
        } else if (handleTrackSubmitRef.current) {
          handleTrackSubmitRef.current(nextTrackId, { updateUrl: false });
        }
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = useCallback((targetPath, sectionId = '') => {
    const nextPath = normalizePath(targetPath);
    if (nextPath === ROUTES.OFFICER && typeof window !== 'undefined') {
      // Full navigation guarantees main.jsx mounts the integrated OfficerApp instead of legacy fallback.
      window.location.assign(ROUTES.OFFICER);
      return;
    }
    if ((nextPath === ROUTES.HOME || nextPath === ROUTES.STAFF_LOGIN) && typeof window !== 'undefined') {
      if (nextPath === ROUTES.STAFF_LOGIN) {
        window.location.assign(ROUTES.OFFICER);
        return;
      }
      // Stay inside the unified SPA on public homepage (/) without redirecting to a gateway.
      if (window.location.pathname !== ROUTES.HOME) {
        window.history.pushState({ path: ROUTES.HOME, sectionId: '' }, '', ROUTES.HOME);
      }
      setCurrentPath(ROUTES.HOME);
      setScrollTarget(null);
      window.scrollTo({ top: 0, behavior: 'auto' });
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
    setCatalogStatus('loading');

    fetchDepartmentCatalog({ signal: controller.signal })
      .then((catalog) => {
        if (controller.signal.aborted) return;
        setDepartmentCatalog(catalog);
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
  }, [catalogRetryCount]);

  const handleRetryDepartmentCatalog = useCallback(() => {
    setCatalogRetryCount((prev) => prev + 1);
  }, []);

  useEffect(() => {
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
  }, [policyRetryCount]);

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

  const refreshOfflineDrafts = useCallback(async (citizenId) => {
    if (!citizenId) {
      setOfflineDrafts([]);
      return;
    }
    try {
      await defaultOfflineStore.purgeExpiredDrafts();
      const rows = await defaultOfflineStore.listDrafts(citizenId);
      setOfflineDrafts(rows);
    } catch {
      setOfflineDrafts([]);
    }
  }, []);

  const syncEngineRef = useRef(null);
  if (!syncEngineRef.current) {
    syncEngineRef.current = createSyncEngine({
      store: defaultOfflineStore,
      api: {
        createComplaintDraft,
        patchComplaintDraft,
        uploadDraftAttachments,
        confirmDraft,
        submitComplaintPolicyAnswers
      }
    });
  }

  const runOfflineSync = useCallback(async ({ force = false, onlyLocalId = null, forceOverwrite = false } = {}) => {
    if (!activeCitizenId) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    setIsOfflineSyncing(true);
    try {
      const updated = await syncEngineRef.current.syncAll(activeCitizenId, {
        force,
        onlyLocalId,
        forceOverwrite
      });
      await refreshOfflineDrafts(activeCitizenId);
      const justSynced = updated.find((r) => r.state === SYNC_STATES.SYNCED && r.localId === localDraftId);
      if (justSynced?.referenceId) {
        setSubmissionResult((prev) => prev?.referenceId ? prev : {
          referenceId: justSynced.referenceId,
          status: 'SUBMITTED',
          humanReviewStatus: 'PENDING',
          confirmedAt: justSynced.confirmedAt
        });
      }
    } finally {
      setIsOfflineSyncing(false);
    }
  }, [activeCitizenId, localDraftId, refreshOfflineDrafts]);

  useEffect(() => {
    refreshOfflineDrafts(activeCitizenId);
  }, [activeCitizenId, refreshOfflineDrafts]);

  useEffect(() => {
    if (!activeCitizenId || typeof window === 'undefined') return undefined;
    const onOnline = () => {
      runOfflineSync();
    };
    window.addEventListener('online', onOnline);
    const hasRetryable = offlineDrafts.some((d) => d.state === SYNC_STATES.FAILED_RETRYABLE);
    let timer = null;
    if (hasRetryable && navigator.onLine !== false) {
      timer = window.setTimeout(() => {
        runOfflineSync();
      }, 10000);
    }
    return () => {
      window.removeEventListener('online', onOnline);
      if (timer) window.clearTimeout(timer);
    };
  }, [activeCitizenId, offlineDrafts, runOfflineSync]);

  const buildLocalDraftRecord = useCallback(async ({
    state = SYNC_STATES.LOCAL_DRAFT,
    explicitlyConfirmed = false,
    idempotencyKey = '',
    serverDraft = null
  } = {}) => {
    const lid = localDraftId || generateIdempotencyKey();
    const persistedAttachments = [];
    for (const item of attachmentsRef.current || []) {
      const blob = item?.file || item?.blob || null;
      const sha256 = blob ? await computeBlobSha256(blob) : (item?.sha256 || '');
      persistedAttachments.push({
        id: item.id,
        name: item.name || blob?.name || 'attachment',
        size: item.size ?? blob?.size ?? 0,
        type: blob?.type || item.type || 'image/jpeg',
        blob,
        sha256,
        uploadedAttachmentId: item.serverAttachmentId || item.uploadedAttachmentId || null,
        uploadedDraftId: item.serverDraftId || item.uploadedDraftId || null
      });
    }
    const policyChecked = policyState.status === 'ready' && policyState.data?.active
      ? validatePolicyInputs({
          policy: policyState.data,
          category: resolvedPolicyCategory,
          taluka: policyTaluka,
          answers: policyAnswers,
          language
        })
      : null;
    const policyPayload = policyChecked?.valid && hasPolicySubmissionData(policyChecked)
      ? {
          categoryId: resolvedPolicyCategory?.categoryId || null,
          taluka: policyChecked.sanitizedTaluka,
          answers: policyChecked.sanitizedAnswers
        }
      : null;
    return {
      localId: lid,
      citizenId: activeCitizenId,
      draftId: serverDraft?.draftId || draftState?.draftId || null,
      serverUpdatedAt: serverDraft?.updatedAt || draftState?.updatedAt || null,
      languageCode: languageToCode(language),
      formData: { ...formData },
      policyTaluka,
      manualPolicyCategoryId,
      policyAnswers: { ...policyAnswers },
      policyPayload,
      attachments: persistedAttachments,
      confirmIdempotencyKey: idempotencyKey || confirmIdempotencyKey || generateIdempotencyKey(),
      explicitlyConfirmed,
      duplicateAcknowledged: Boolean(acknowledgeDuplicate),
      state,
      attemptCount: 0,
      nextRetryAt: null,
      lastErrorCode: null
    };
  }, [
    acknowledgeDuplicate,
    activeCitizenId,
    confirmIdempotencyKey,
    draftState,
    formData,
    language,
    localDraftId,
    manualPolicyCategoryId,
    policyAnswers,
    policyState.data,
    policyState.status,
    policyTaluka,
    resolvedPolicyCategory
  ]);

  const handleSaveDraftOffline = useCallback(async ({ queueConfirm = false } = {}) => {
    const offlineCopy = getOfflineCopy(language);
    if (!activeCitizenId) {
      setApiErrorMsg(offlineCopy.errors.AUTH_REQUIRED);
      return;
    }
    if (!saveOnDevice) {
      setApiErrorMsg(offlineCopy.errors.OFFLINE_STORAGE_DISABLED);
      return;
    }
    const isSensitiveDraft = draftState?.safetyReview?.sensitivityLevel === 'SENSITIVE'
      || draftState?.safetyReview?.sensitivityLevel === 'HIGH';
    if (isSensitiveDraft) {
      setApiErrorMsg(offlineCopy.sensitiveNotice);
      return;
    }
    const validation = validateComplaintDraft(formData, availableSubCategories);
    if (!validation.valid) {
      setFormErrorKey(validation.errorKey);
      return;
    }
    setFormErrorKey('');
    setApiErrorMsg('');
    try {
      const idempotencyKey = confirmIdempotencyKey || generateIdempotencyKey();
      const record = await buildLocalDraftRecord({
        state: queueConfirm ? SYNC_STATES.QUEUED_SYNC : SYNC_STATES.LOCAL_DRAFT,
        explicitlyConfirmed: Boolean(queueConfirm),
        idempotencyKey
      });
      await defaultOfflineStore.saveDraft(record);
      setLocalDraftId(record.localId);
      setConfirmIdempotencyKey(record.confirmIdempotencyKey);
      setOfflineNotice(queueConfirm ? offlineCopy.queuedToast : offlineCopy.savedToast);
      await refreshOfflineDrafts(activeCitizenId);
    } catch (err) {
      const code = err?.code || '';
      setApiErrorMsg(code === 'MAX_ATTACHMENTS' ? offlineCopy.quotaError : offlineCopy.errors.DEFAULT);
    }
  }, [
    activeCitizenId,
    availableSubCategories,
    buildLocalDraftRecord,
    confirmIdempotencyKey,
    draftState,
    formData,
    language,
    refreshOfflineDrafts,
    saveOnDevice
  ]);

  const handleResumeOfflineDraft = useCallback((item) => {
    if (!item) return;
    setFormData(item.formData ? { ...INITIAL_COMPLAINT_FORM_STATE, ...item.formData } : { ...INITIAL_COMPLAINT_FORM_STATE });
    setPolicyTaluka(item.policyTaluka || '');
    setManualPolicyCategoryId(item.manualPolicyCategoryId || '');
    setPolicyAnswers(item.policyAnswers ? { ...item.policyAnswers } : {});
    setLocalDraftId(item.localId);
    setConfirmIdempotencyKey(item.confirmIdempotencyKey || generateIdempotencyKey());
    setAcknowledgeDuplicate(Boolean(item.duplicateAcknowledged));
    if (item.draftId) {
      setDraftState({
        draftId: item.draftId,
        status: 'OPEN',
        updatedAt: item.serverUpdatedAt || null,
        duplicateCandidates: item.serverDuplicateCandidates || [],
        safetyReview: item.serverSafetyReview || null
      });
      setShowReview(true);
    } else {
      setDraftState(null);
      setShowReview(false);
    }
    if (Array.isArray(item.attachments)) {
      const restored = item.attachments.map((att) => {
        const blob = att.blob || null;
        const previewUrl = blob && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
          ? URL.createObjectURL(blob)
          : '';
        if (previewUrl) attachmentUrlsRef.current.push(previewUrl);
        return {
          id: att.id,
          name: att.name,
          size: att.size,
          file: blob,
          previewUrl,
          serverAttachmentId: att.uploadedAttachmentId || null,
          serverDraftId: att.uploadedDraftId || null
        };
      });
      setAttachments(restored);
    }
    setOfflineNotice('');
    setApiErrorMsg('');
    navigateTo(ROUTES.REGISTER);
  }, [navigateTo]);

  const handleDiscardOfflineDraft = useCallback(async (item) => {
    if (!activeCitizenId || !item?.localId) return;
    await defaultOfflineStore.deleteDraft(item.localId, activeCitizenId);
    if (localDraftId === item.localId) setLocalDraftId(null);
    await refreshOfflineDrafts(activeCitizenId);
  }, [activeCitizenId, localDraftId, refreshOfflineDrafts]);

  const handleLoadServerDraft = useCallback(async (item) => {
    if (!activeCitizenId || !item?.draftId) return;
    try {
      const serverDraft = await fetchCitizenOpenDraft(item.draftId);
      const sd = serverDraft?.structuredDraft || {};
      const updated = {
        ...item,
        formData: {
          ...item.formData,
          category: sd.departmentCode || item.formData?.category || '',
          subCategory: sd.subCategoryCode || item.formData?.subCategory || '',
          location: sd.locationText || '',
          description: sd.description || ''
        },
        serverUpdatedAt: serverDraft?.updatedAt || null,
        serverDuplicateCandidates: serverDraft?.duplicateCandidates || [],
        serverSafetyReview: serverDraft?.safetyReview || null,
        state: SYNC_STATES.LOCAL_DRAFT,
        lastErrorCode: null
      };
      await defaultOfflineStore.saveDraft(updated);
      await refreshOfflineDrafts(activeCitizenId);
      handleResumeOfflineDraft(updated);
    } catch (err) {
      setApiErrorMsg(getApiErrorMessage(err, 'Could not load server draft version.'));
    }
  }, [activeCitizenId, handleResumeOfflineDraft, refreshOfflineDrafts]);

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
      let draft;
      if (draftState?.draftId) {
        draft = await patchComplaintDraft(
          draftState.draftId,
          {
            language: languageToCode(language),
            departmentCode: formData.category,
            subCategoryCode: formData.subCategory,
            locationText: formData.location.trim(),
            description: formData.description.trim()
          },
          { expectedUpdatedAt: draftState.updatedAt || undefined }
        );
      } else {
        draft = await createComplaintDraft({
          sourceChannel: 'TEXT',
          language: languageToCode(language),
          rawText: formData.description.trim(),
          fullName: formData.fullName.trim(),
          mobile: formData.mobile.trim(),
          departmentCode: formData.category,
          subCategoryCode: formData.subCategory,
          locationText: formData.location.trim(),
          description: formData.description.trim()
        });
      }

      const pendingUploads = attachmentsRef.current.filter(
        (item) => item?.file && (!item.serverAttachmentId || item.serverDraftId !== draft.draftId)
      );
      if (pendingUploads.length > 0 && draft?.draftId) {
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
      const nextKey = confirmIdempotencyKey || generateIdempotencyKey();
      setConfirmIdempotencyKey(nextKey);
      setAcknowledgeDuplicate(false);
      setOfflineNotice('');
      setShowReview(true);
      if (activeCitizenId && saveOnDevice && draft?.safetyReview?.sensitivityLevel !== 'SENSITIVE') {
        try {
          const savedRec = await buildLocalDraftRecord({
            state: SYNC_STATES.LOCAL_DRAFT,
            explicitlyConfirmed: false,
            idempotencyKey: nextKey,
            serverDraft: draft
          });
          await defaultOfflineStore.saveDraft(savedRec);
          setLocalDraftId(savedRec.localId);
          await refreshOfflineDrafts(activeCitizenId);
        } catch {
          // Non-fatal; server draft is already saved.
        }
      }
    } catch (err) {
      if ((err?.kind === 'network' || err?.kind === 'timeout') && activeCitizenId && saveOnDevice) {
        await handleSaveDraftOffline({ queueConfirm: false });
        return;
      }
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
      const result = await confirmDraft(
        draftState.draftId,
        {
          confirmed: true,
          acknowledgeDuplicateWarning: acknowledgeDuplicate,
          finalFields: {
            departmentCode: formData.category,
            subCategoryCode: formData.subCategory,
            locationText: formData.location.trim(),
            description: formData.description.trim()
          }
        },
        idempotencyKey
      );
      setSubmissionResult(result);
      if (activeCitizenId && localDraftId) {
        await defaultOfflineStore.deleteDraft(localDraftId, activeCitizenId).catch(() => {});
        setLocalDraftId(null);
        await refreshOfflineDrafts(activeCitizenId);
      }
      if (result?.referenceId) {
        await savePolicyAnswersForComplaint(result.referenceId);
      }
    } catch (err) {
      if ((err?.kind === 'network' || err?.kind === 'timeout') && activeCitizenId && saveOnDevice) {
        await handleSaveDraftOffline({ queueConfirm: true });
        return;
      }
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
    setLocalDraftId(null);
    setConfirmIdempotencyKey('');
    setOfflineNotice('');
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
      { id: `${timestamp}-b`, role: 'bot', text: replyPayload?.text || '', isError: Boolean(replyPayload?.isError) }
    ]);
  }, []);

  const handleLogoutClick = useCallback(async () => {
    setIsAccountMenuOpen(false);
    setIsMobileNavOpen(false);
    const citizenIdToClear = activeCitizenId;
    try {
      await logoutSession();
    } catch {
      // Clear local UI session state even if session already expired.
    }
    if (citizenIdToClear) {
      await defaultOfflineStore.clearCitizenDrafts(citizenIdToClear).catch(() => {});
    }
    setOfflineDrafts([]);
    setLocalDraftId(null);
    setAuthSession({ authenticated: false, role: null, actor: null });
    setTrackedRecord(null);
    if (typeof window !== 'undefined') {
      window.location.assign(ROUTES.HOME);
    }
  }, []);

  useEffect(() => {
    if (!openLoginMenu) return undefined;
    const onOutside = (e) => {
      if (loginMenusRef.current && !loginMenusRef.current.contains(e.target)) {
        setOpenLoginMenu('');
      }
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setOpenLoginMenu('');
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [openLoginMenu]);

  const navItems = [
    { label: pt.nav.home, path: ROUTES.HOME, section: '' },
    { label: pt.nav.about, path: ROUTES.ABOUT, section: '' },
    { label: pt.nav.departments, path: ROUTES.DEPARTMENTS, section: '' },
    { label: pt.nav.rules, path: ROUTES.RULES, section: '' },
    { label: pt.nav.services, path: ROUTES.SERVICES, section: '' },
    { label: pt.nav.rti, path: ROUTES.RTI, section: '' },
    { label: pt.nav.notices || 'Notice Board', path: ROUTES.NOTICES, section: '' },
    { label: t.header?.nav?.register || 'Register Complaint', path: ROUTES.REGISTER, section: '' },
    { label: t.header?.nav?.track || 'Track Complaint', path: ROUTES.TRACK, section: '' },
    { label: pt.nav.contact, path: ROUTES.CONTACTS, section: '' }
  ];

  const isNavItemActive = (item) => {
    if (item.path === ROUTES.HOME) {
      return currentPath === ROUTES.HOME || currentPath === ROUTES.CITIZEN;
    }
    if (item.path === ROUTES.DEPARTMENTS) {
      return currentPath === ROUTES.DEPARTMENTS || currentPath.startsWith(`${ROUTES.DEPARTMENTS}/`);
    }
    if (item.path === ROUTES.NOTICES) {
      return currentPath === ROUTES.NOTICES || currentPath.startsWith(`${ROUTES.NOTICES}/`);
    }
    if (item.path === ROUTES.REGISTER) return isRegisterRoute(currentPath);
    if (item.path === ROUTES.TRACK) return isTrackRoute(currentPath);
    return currentPath === item.path;
  };

  const deptCodeFromPath = getDepartmentCodeFromPath(currentPath);
  const noticeIdFromPath = getNoticeIdFromPath(currentPath);

  const isCitizenOnlyRoute =
    [
      ROUTES.HOME,
      ROUTES.CITIZEN,
      ROUTES.ABOUT,
      ROUTES.DEPARTMENTS,
      ROUTES.RULES,
      ROUTES.SERVICES,
      ROUTES.RTI,
      ROUTES.NOTICES,
      ROUTES.GUIDANCE,
      ROUTES.CONTACTS,
      ROUTES.LOGIN,
      ROUTES.PROFILE,
      ROUTES.REGISTER,
      ROUTES.REGISTER_LEGACY,
      ROUTES.TRACK,
      ROUTES.TRACK_LEGACY,
      ROUTES.HISTORY
    ].includes(currentPath) ||
    Boolean(deptCodeFromPath) ||
    Boolean(noticeIdFromPath);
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

            {!authSession.authenticated && (
              <div className="login-menus-group" ref={loginMenusRef}>
                {/* Citizen Login Dropdown */}
                <div className="account-menu-wrapper">
                  <button
                    type="button"
                    className={`header-login-btn${openLoginMenu === 'citizen' ? ' active' : ''}`}
                    aria-haspopup="menu"
                    aria-expanded={openLoginMenu === 'citizen'}
                    onClick={() => {
                      setIsMobileNavOpen(false);
                      setOpenLoginMenu((p) => (p === 'citizen' ? '' : 'citizen'));
                    }}
                  >
                    Citizen Login <span aria-hidden="true">▾</span>
                  </button>
                  {openLoginMenu === 'citizen' && (
                    <div className="account-dropdown login-choice-dropdown" role="menu" aria-label="Citizen Login options">
                      <div className="account-dropdown-status">
                        <span>Citizen Access</span>
                      </div>
                      <button
                        type="button"
                        role="menuitem"
                        className="account-dropdown-item"
                        onClick={() => {
                          setOpenLoginMenu('');
                          window.history.pushState({ path: ROUTES.LOGIN }, '', `${ROUTES.LOGIN}?mode=signup`);
                          setCurrentPath(ROUTES.LOGIN);
                          window.scrollTo({ top: 0, behavior: 'auto' });
                        }}
                      >
                        New User (Register)
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="account-dropdown-item"
                        onClick={() => {
                          setOpenLoginMenu('');
                          window.history.pushState({ path: ROUTES.LOGIN }, '', `${ROUTES.LOGIN}?mode=login`);
                          setCurrentPath(ROUTES.LOGIN);
                          window.scrollTo({ top: 0, behavior: 'auto' });
                        }}
                      >
                        Already Have an Account
                      </button>
                    </div>
                  )}
                </div>

                {/* Officer / Admin Login Dropdown */}
                <div className="account-menu-wrapper">
                  <button
                    type="button"
                    className={`header-login-btn header-officer-login-btn${openLoginMenu === 'officer' ? ' active' : ''}`}
                    aria-haspopup="menu"
                    aria-expanded={openLoginMenu === 'officer'}
                    onClick={() => {
                      setIsMobileNavOpen(false);
                      setOpenLoginMenu((p) => (p === 'officer' ? '' : 'officer'));
                    }}
                  >
                    Officer Login <span aria-hidden="true">▾</span>
                  </button>
                  {openLoginMenu === 'officer' && (
                    <div className="account-dropdown login-choice-dropdown" role="menu" aria-label="Officer and Admin Login options">
                      <div className="account-dropdown-status">
                        <span>Official Access</span>
                      </div>
                      <a
                        href={`${ROUTES.OFFICER}?login=officer`}
                        role="menuitem"
                        className="account-dropdown-item"
                        onClick={() => setOpenLoginMenu('')}
                      >
                        Department Officer Login
                      </a>
                      <a
                        href={`${ROUTES.ADMIN}?login=admin`}
                        role="menuitem"
                        className="account-dropdown-item"
                        onClick={() => setOpenLoginMenu('')}
                      >
                        Admin Login
                      </a>
                      <a
                        href={`${ROUTES.COLLECTOR}?login=collector`}
                        role="menuitem"
                        className="account-dropdown-item"
                        onClick={() => setOpenLoginMenu('')}
                      >
                        Collector Oversight Login
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )}

            {authSession.authenticated && (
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
                  {authSession.actor?.fullName
                    ? authSession.actor.fullName.charAt(0).toUpperCase()
                    : '👤'}
                </span>
                <span className="account-trigger-label">
                  {authSession.actor?.fullName || t.header.account.profileMenuLabel}
                </span>
                <span className="account-caret" aria-hidden="true">▾</span>
              </button>

              {isAccountMenuOpen && (
                <div className="account-dropdown" role="menu">
                  <div className="account-dropdown-status">
                    <span>
                      {authSession.actor?.fullName || 'Signed In'} ({authSession.role})
                    </span>
                    {authSession.actor?.departmentCode && (
                      <small style={{ display: 'block', color: '#475569' }}>
                        Department: {authSession.actor.departmentCode.replace(/_/g, ' ')}
                      </small>
                    )}
                    {authSession.actor?.email && (
                      <small style={{ display: 'block', color: '#64748b' }}>
                        {authSession.actor.email}
                      </small>
                    )}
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
                        My Complaints / History
                      </a>
                      <a
                        href={ROUTES.TRACK}
                        role="menuitem"
                        className="account-dropdown-item"
                        onClick={(event) => handleNavClick(event, ROUTES.TRACK)}
                      >
                        Track Complaint
                      </a>
                    </>
                  )}

                  {isStaffRole(authSession.role) && (
                    <a
                      href={
                        authSession.role === 'ROLE_COLLECTOR'
                          ? ROUTES.COLLECTOR
                          : authSession.role === 'ROLE_ADMIN'
                            ? ROUTES.ADMIN
                            : ROUTES.OFFICER
                      }
                      role="menuitem"
                      className="account-dropdown-item"
                    >
                      Open My Workspace
                    </a>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    className="account-dropdown-item account-dropdown-logout"
                    onClick={handleLogoutClick}
                  >
                    {t.header.account.logout}
                  </button>
                </div>
              )}
            </div>
            )}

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

      <ConnectivityBanner
        language={language}
        pendingCount={offlineDrafts.filter((d) => d.state !== SYNC_STATES.SYNCED).length}
        isSyncing={isOfflineSyncing}
        onSyncNow={activeCitizenId ? () => runOfflineSync({ force: true }) : null}
      />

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
        {(currentPath === ROUTES.HOME || currentPath === ROUTES.CITIZEN) && (
          <HomePage
            t={t}
            pt={pt}
            language={language}
            departmentCatalog={departmentCatalog}
            onNavigate={handleNavClick}
            onOpenAssistant={() => {
              setIsA11yOpen(false);
              setIsChatOpen(true);
            }}
          />
        )}

        {currentPath === ROUTES.ABOUT && (
          <AboutPage t={t} onNavigate={handleNavClick} />
        )}

        {(currentPath === ROUTES.DEPARTMENTS || Boolean(deptCodeFromPath)) && (
          <DepartmentsPage
            pt={pt}
            language={language}
            departmentCatalog={departmentCatalog}
            catalogStatus={catalogStatus}
            selectedCode={deptCodeFromPath}
            onRetryCatalog={handleRetryDepartmentCatalog}
            onSelectDepartment={(departmentCode, subCategoryCode = '') =>
              setFormData((prev) => ({
                ...prev,
                category: departmentCode,
                subCategory: subCategoryCode || '',
              }))
            }
            onNavigate={handleNavClick}
          />
        )}

        {currentPath === ROUTES.RULES && (
          <RulesPage pt={pt} onNavigate={handleNavClick} />
        )}

        {currentPath === ROUTES.SERVICES && (
          <ServicesPage
            pt={pt}
            onSelectDepartment={(departmentCode) =>
              setFormData((prev) => ({ ...prev, category: departmentCode, subCategory: '' }))
            }
            onNavigate={handleNavClick}
            onOpenAssistant={() => {
              setIsA11yOpen(false);
              setIsChatOpen(true);
            }}
          />
        )}

        {currentPath === ROUTES.GUIDANCE && (
          <GuidancePage onNavigate={handleNavClick} />
        )}

        {currentPath === ROUTES.RTI && (
          <RtiPage pt={pt} onNavigate={handleNavClick} />
        )}

        {(currentPath === ROUTES.NOTICES || Boolean(noticeIdFromPath)) && (
          <NoticeBoardPage pt={pt} noticeId={noticeIdFromPath} onNavigate={handleNavClick} />
        )}

        {currentPath === ROUTES.CONTACTS && (
          <ContactsPage
            t={t}
            onNavigate={handleNavClick}
            onOpenAssistant={() => {
              setIsA11yOpen(false);
              setIsChatOpen(true);
            }}
          />
        )}

        {currentPath === ROUTES.NOT_FOUND && (
          <NotFoundPage onNavigate={handleNavClick} />
        )}

        {currentPath === ROUTES.LOGIN && (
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

        {currentPath === ROUTES.PROFILE && (
          <ProfilePage
            t={t}
            language={language}
            authSession={authSession}
            onLanguageChange={handleLanguageChange}
            onLogout={handleLogoutClick}
            onNavigate={handleNavClick}
          />
        )}

        {isRegisterRoute(currentPath) && (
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
            saveOnDevice={saveOnDevice}
            onToggleSaveOnDevice={setSaveOnDevice}
            offlineDrafts={offlineDrafts}
            isOfflineSyncing={isOfflineSyncing}
            offlineNotice={offlineNotice}
            onSaveDraftOffline={() => handleSaveDraftOffline({ queueConfirm: false })}
            onQueueConfirmOffline={() => handleSaveDraftOffline({ queueConfirm: true })}
            onSyncOfflineDrafts={() => runOfflineSync({ force: true })}
            onResumeOfflineDraft={handleResumeOfflineDraft}
            onRetryOfflineDraft={(item) => runOfflineSync({ force: true, onlyLocalId: item.localId })}
            onDiscardOfflineDraft={handleDiscardOfflineDraft}
            onSignInToSync={handleLoginForDraft}
            onKeepLocalVersion={(item) => runOfflineSync({ force: true, onlyLocalId: item.localId, forceOverwrite: true })}
            onLoadServerVersion={handleLoadServerDraft}
            onNavigate={handleNavClick}
          />
        )}

        {isTrackRoute(currentPath) && (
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

        {currentPath === ROUTES.HISTORY && (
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

        {currentPath === ROUTES.STAFF_LOGIN && (
          <StaffLoginPage
            onLoginSuccess={async (res) => {
              await refreshSession();
              navigateTo(res?.role === 'ROLE_ADMIN' ? ROUTES.ADMIN : ROUTES.OFFICER);
            }}
            onNavigate={handleNavClick}
          />
        )}

        {currentPath === ROUTES.OFFICER && (
          <OfficerPortalPage authSession={authSession} onNavigate={handleNavClick} />
        )}

        {(currentPath === ROUTES.ADMIN || currentPath === ROUTES.ADMIN_DATASETS) && (
          <AdminPortalPage authSession={authSession} onNavigate={handleNavClick} />
        )}
        </>
        )}
      </main>

      <HomeFooter
        t={t}
        pt={pt}
        redesignCopy={getHomepageRedesignText(language)}
        onNavigate={handleNavClick}
      />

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
        onClearMessages={() => setChatMessages([])}
      />
    </div>
  );
}
