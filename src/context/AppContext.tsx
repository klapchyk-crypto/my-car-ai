import React, {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react';
import {
  INITIAL_CONVERSATIONS,
  INITIAL_DISPATCH_REQUESTS,
  INITIAL_DOCUMENTS,
  INITIAL_EXPENSES,
  INITIAL_MAINTENANCE,
  INITIAL_NOTIFICATIONS,
  INITIAL_PARTNER_APPLICATIONS,
  INITIAL_PARTS,
  INITIAL_QUOTES,
  INITIAL_SERVICE_CENTERS,
  INITIAL_VEHICLES,
} from '../data/demoData';
import {translations, type LocaleDictionary} from '../i18n/translations';
import {getSupabaseClient, isSupabaseConfigured} from '../lib/supabase';
import {
  createUuid,
  fetchUserProfile,
  getSignedFileUrl,
  loadSupabaseWorkspace,
  sbDeleteDocument,
  sbDeleteVehicle,
  sbInsertDispatchRequest,
  sbInsertDocument,
  sbInsertExpense,
  sbInsertMaintenance,
  sbInsertNotification,
  sbInsertPartnerApplication,
  sbInsertQuote,
  sbInsertVehicle,
  sbMarkAllNotificationsRead,
  sbMarkNotificationRead,
  sbSetPrimaryVehicle,
  sbToggleMaintenanceComplete,
  sbUpdateDispatchRequest,
  sbUpdateVehicle,
  sbUpsertConversation,
  uploadVehicleDocument,
  uploadVehicleMedia,
} from '../lib/supabaseData';
import type {
  AIConversation,
  AppNotification,
  AppView,
  AuthUser,
  DispatchRequest,
  IntegrationStatusItem,
  Language,
  MaintenanceItem,
  PartListing,
  PartnerApplication,
  RepairExpense,
  RepairQuote,
  ServiceCenter,
  Vehicle,
  VehicleDocument,
} from '../types';

const DEMO_STORAGE_KEY = 'my_car_ai_demo_state_v2';
const LANG_STORAGE_KEY = 'my_car_ai_lang_v1';

interface WorkspaceState {
  language: Language;
  vehicles: Vehicle[];
  maintenance: MaintenanceItem[];
  expenses: RepairExpense[];
  documents: VehicleDocument[];
  dispatchRequests: DispatchRequest[];
  quotes: RepairQuote[];
  conversations: AIConversation[];
  notifications: AppNotification[];
  serviceCenters: ServiceCenter[];
  partnerApplications: PartnerApplication[];
}

function loadSavedLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'uk' || saved === 'ru' || saved === 'de' || saved === 'en') return saved;
  } catch {
    // ignore
  }
  return 'uk';
}

function buildDemoDefaults(lang?: Language): WorkspaceState {
  return {
    language: lang || loadSavedLanguage(),
    vehicles: INITIAL_VEHICLES,
    maintenance: INITIAL_MAINTENANCE,
    expenses: INITIAL_EXPENSES,
    documents: INITIAL_DOCUMENTS,
    dispatchRequests: INITIAL_DISPATCH_REQUESTS,
    quotes: INITIAL_QUOTES,
    conversations: INITIAL_CONVERSATIONS,
    notifications: INITIAL_NOTIFICATIONS,
    serviceCenters: INITIAL_SERVICE_CENTERS,
    partnerApplications: INITIAL_PARTNER_APPLICATIONS,
  };
}

function loadDemoPreviewState(): WorkspaceState {
  const defaults = buildDemoDefaults();
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY) || localStorage.getItem('my_car_ai_state_v2');
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    return {
      ...defaults,
      ...parsed,
      language: ['uk', 'ru', 'de', 'en'].includes(parsed.language || '')
        ? (parsed.language as Language)
        : defaults.language,
    };
  } catch {
    return defaults;
  }
}

interface AppContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: LocaleDictionary;
  view: AppView;
  setView: (view: AppView) => void;
  user: AuthUser | null;
  authToken: string | null;
  isDemoSession: boolean;
  isLiveSupabase: boolean;
  syncStatus: 'idle' | 'loading' | 'live_supabase' | 'demo_local';
  setAuthSession: (user: AuthUser | null, token: string | null, demo?: boolean) => void;
  logout: () => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  vehicles: Vehicle[];
  primaryVehicle: Vehicle | null;
  addVehicle: (v: Omit<Vehicle, 'id'>) => void;
  updateVehicle: (id: string, patch: Partial<Vehicle>) => void;
  deleteVehicle: (id: string) => void;
  setPrimaryVehicle: (id: string) => void;
  uploadVehiclePhotoFile: (file: File) => Promise<{photoUrl: string; photoPath?: string}>;
  maintenance: MaintenanceItem[];
  addMaintenance: (item: Omit<MaintenanceItem, 'id'>) => void;
  toggleMaintenanceComplete: (id: string) => void;
  expenses: RepairExpense[];
  addExpense: (exp: Omit<RepairExpense, 'id'>) => void;
  documents: VehicleDocument[];
  addDocument: (doc: Omit<VehicleDocument, 'id'>) => void;
  deleteDocument: (id: string) => void;
  uploadDocumentFile: (
    file: File
  ) => Promise<{filePath?: string; storageProvider: 'supabase_storage' | 'local_preview'}>;
  openDocumentFile: (doc: VehicleDocument) => Promise<string | null>;
  serviceCenters: ServiceCenter[];
  dispatchRequests: DispatchRequest[];
  addDispatchRequest: (req: DispatchRequest) => void;
  updateDispatchRequest: (id: string, patch: Partial<DispatchRequest>) => void;
  quotes: RepairQuote[];
  addQuote: (q: Omit<RepairQuote, 'id'>) => void;
  conversations: AIConversation[];
  setConversations: React.Dispatch<React.SetStateAction<AIConversation[]>>;
  notifications: AppNotification[];
  addNotification: (n: Omit<AppNotification, 'id' | 'read' | 'timestamp'>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  parts: PartListing[];
  partnerApplications: PartnerApplication[];
  submitPartnerApplication: (app: Omit<PartnerApplication, 'id' | 'status' | 'submittedAt'>) => void;
  reviewPartnerApplication: (id: string, status: 'approved' | 'rejected') => Promise<void>;
  integrations: IntegrationStatusItem[];
  supabaseConfigured: boolean;
  pendingAiPrompt: string | null;
  setPendingAiPrompt: (prompt: string | null) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [state, setState] = useState<WorkspaceState>(loadDemoPreviewState);
  const [view, setView] = useState<AppView>('landing');
  const [user, setUser] = useState<AuthUser | null>(null);
  // Bearer token kept strictly in React memory (never localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [isDemoSession, setIsDemoSession] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'loading' | 'live_supabase' | 'demo_local'>(
    'demo_local'
  );
  const [integrations, setIntegrations] = useState<IntegrationStatusItem[]>([]);
  const [serverSupabaseFlag, setServerSupabaseFlag] = useState(isSupabaseConfigured);
  const [pendingAiPrompt, setPendingAiPrompt] = useState<string | null>(null);

  const isLiveSupabase = isSupabaseConfigured && Boolean(user) && !isDemoSession;
  const userRef = useRef<AuthUser | null>(null);
  userRef.current = user;
  const isLiveRef = useRef<boolean>(false);
  isLiveRef.current = isLiveSupabase;
  const authTokenRef = useRef<string | null>(null);
  authTokenRef.current = authToken;

  // Persist language always; persist workspace to localStorage ONLY in isolated DEMO/preview mode
  useEffect(() => {
    document.documentElement.lang = state.language;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, state.language);
    } catch {
      // ignore
    }
    if (!isLiveSupabase) {
      try {
        localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
      } catch {
        // ignore storage quota errors
      }
    }
  }, [state, isLiveSupabase]);

  const hydrateFromSupabase = useCallback(async () => {
    setSyncStatus('loading');
    try {
      const snap = await loadSupabaseWorkspace();
      if (!snap) {
        setSyncStatus('demo_local');
        return;
      }
      setState((prev) => ({
        language: prev.language,
        vehicles: snap.vehicles,
        maintenance: snap.maintenance,
        expenses: snap.expenses,
        documents: snap.documents,
        serviceCenters: snap.serviceCenters,
        dispatchRequests: snap.dispatchRequests,
        quotes: snap.quotes,
        conversations: snap.conversations,
        notifications: snap.notifications,
        partnerApplications: snap.partnerApplications,
      }));
      setSyncStatus('live_supabase');
    } catch {
      setSyncStatus('live_supabase');
    }
  }, []);

  // Load integrations status & subscribe to Supabase Auth session lifecycle
  useEffect(() => {
    fetch('/api/integrations/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.integrations) setIntegrations(data.integrations);
        if (typeof data?.supabaseConfigured === 'boolean') {
          setServerSupabaseFlag(data.supabaseConfigured || isSupabaseConfigured);
        }
      })
      .catch(() => {
        // Offline or server starting
      });

    const sb = getSupabaseClient();
    if (!sb) return;

    let active = true;

    const applySupabaseSession = async (
      session: {access_token: string; user: Parameters<typeof fetchUserProfile>[0]} | null
    ) => {
      if (!active) return;
      if (session?.user) {
        const profile = await fetchUserProfile(session.user, session.access_token);
        if (!active) return;
        setUser(profile);
        setAuthToken(session.access_token);
        setIsDemoSession(false);
        await hydrateFromSupabase();
      } else {
        setUser((prev) => (prev && !isDemoSession ? null : prev));
        setAuthToken(null);
      }
    };

    sb.auth.getSession().then(({data}) => {
      if (data.session) {
        void applySupabaseSession(data.session);
      }
    });

    const {data: sub} = sb.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        void applySupabaseSession(session);
      } else if (!isDemoSession) {
        setUser(null);
        setAuthToken(null);
        setSyncStatus('demo_local');
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [hydrateFromSupabase, isDemoSession]);

  const setLanguage = (language: Language) => {
    setState((prev) => ({...prev, language}));
  };

  const setAuthSession = (nextUser: AuthUser | null, token: string | null, demo = false) => {
    setUser(nextUser);
    setAuthToken(token);
    setIsDemoSession(demo);
    if (demo) {
      setState((prev) => buildDemoDefaults(prev.language));
      setSyncStatus('demo_local');
    } else if (nextUser && isSupabaseConfigured) {
      void hydrateFromSupabase();
    }
  };

  const logout = async () => {
    if (authToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: {Authorization: `Bearer ${authToken}`},
      }).catch(() => {});
    }
    const sb = getSupabaseClient();
    if (sb) {
      await sb.auth.signOut().catch(() => {});
    }
    setUser(null);
    setAuthToken(null);
    setIsDemoSession(false);
    setState((prev) => loadDemoPreviewState() || buildDemoDefaults(prev.language));
    setSyncStatus('demo_local');
    setView('landing');
  };

  const primaryVehicle = useMemo(
    () => state.vehicles.find((v) => v.isPrimary) || state.vehicles[0] || null,
    [state.vehicles]
  );

  const uploadVehiclePhotoFile = async (
    file: File
  ): Promise<{photoUrl: string; photoPath?: string}> => {
    if (isLiveRef.current && userRef.current) {
      const {path, signedUrl} = await uploadVehicleMedia(userRef.current.id, file);
      return {photoUrl: signedUrl || URL.createObjectURL(file), photoPath: path};
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
    return {photoUrl: dataUrl};
  };

  const uploadDocumentFile = async (
    file: File
  ): Promise<{filePath?: string; storageProvider: 'supabase_storage' | 'local_preview'}> => {
    if (isLiveRef.current && userRef.current) {
      const {path} = await uploadVehicleDocument(userRef.current.id, file);
      return {filePath: path, storageProvider: 'supabase_storage'};
    }
    return {storageProvider: 'local_preview'};
  };

  const openDocumentFile = async (doc: VehicleDocument): Promise<string | null> => {
    if (doc.filePath && isSupabaseConfigured) {
      return getSignedFileUrl('vehicle-documents', doc.filePath, 600);
    }
    return null;
  };

  const addVehicle = (v: Omit<Vehicle, 'id'>) => {
    const id = createUuid();
    let created: Vehicle | null = null;
    setState((prev) => {
      const makePrimary = v.isPrimary || prev.vehicles.length === 0;
      const existing = makePrimary
        ? prev.vehicles.map((item) => ({...item, isPrimary: false}))
        : prev.vehicles;
      created = {...v, id, isPrimary: makePrimary, isDemo: false};
      return {...prev, vehicles: [created, ...existing]};
    });
    if (isLiveRef.current && userRef.current && created) {
      void sbInsertVehicle(userRef.current.id, created);
    }
  };

  const updateVehicle = (id: string, patch: Partial<Vehicle>) => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => (v.id === id ? {...v, ...patch} : v)),
    }));
    if (isLiveRef.current) {
      void sbUpdateVehicle(id, patch);
    }
  };

  const deleteVehicle = (id: string) => {
    setState((prev) => {
      const remaining = prev.vehicles.filter((v) => v.id !== id);
      if (remaining.length > 0 && !remaining.some((v) => v.isPrimary)) {
        remaining[0] = {...remaining[0], isPrimary: true};
      }
      return {...prev, vehicles: remaining};
    });
    if (isLiveRef.current) {
      void sbDeleteVehicle(id);
    }
  };

  const setPrimaryVehicle = (id: string) => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => ({...v, isPrimary: v.id === id})),
    }));
    if (isLiveRef.current && userRef.current) {
      void sbSetPrimaryVehicle(userRef.current.id, id);
    }
  };

  const addMaintenance = (item: Omit<MaintenanceItem, 'id'>) => {
    const entry: MaintenanceItem = {...item, id: createUuid(), isDemo: false};
    setState((prev) => ({
      ...prev,
      maintenance: [entry, ...prev.maintenance],
    }));
    if (isLiveRef.current && userRef.current) {
      void sbInsertMaintenance(userRef.current.id, entry);
    }
  };

  const toggleMaintenanceComplete = (id: string) => {
    let nextStatus: MaintenanceItem['status'] = 'completed';
    let nextPerformed: string | undefined;
    setState((prev) => ({
      ...prev,
      maintenance: prev.maintenance.map((m) => {
        if (m.id !== id) return m;
        nextStatus = m.status === 'completed' ? 'upcoming' : 'completed';
        nextPerformed =
          m.status === 'completed' ? m.lastPerformedDate : new Date().toISOString().slice(0, 10);
        return {...m, status: nextStatus, lastPerformedDate: nextPerformed};
      }),
    }));
    if (isLiveRef.current) {
      void sbToggleMaintenanceComplete(id, nextStatus, nextPerformed);
    }
  };

  const addExpense = (exp: Omit<RepairExpense, 'id'>) => {
    const entry: RepairExpense = {...exp, id: createUuid(), isDemo: false};
    setState((prev) => ({
      ...prev,
      expenses: [entry, ...prev.expenses],
    }));
    if (isLiveRef.current && userRef.current) {
      void sbInsertExpense(userRef.current.id, entry);
    }
  };

  const addDocument = (doc: Omit<VehicleDocument, 'id'>) => {
    const entry: VehicleDocument = {...doc, id: createUuid(), isDemo: false};
    setState((prev) => ({
      ...prev,
      documents: [entry, ...prev.documents],
    }));
    if (isLiveRef.current && userRef.current) {
      void sbInsertDocument(userRef.current.id, entry);
    }
  };

  const deleteDocument = (id: string) => {
    let removed: VehicleDocument | undefined;
    setState((prev) => {
      removed = prev.documents.find((d) => d.id === id);
      return {
        ...prev,
        documents: prev.documents.filter((d) => d.id !== id),
      };
    });
    if (isLiveRef.current && removed) {
      void sbDeleteDocument(removed);
    }
  };

  const addDispatchRequest = (req: DispatchRequest) => {
    const normalized: DispatchRequest = {
      ...req,
      id: req.id && /^[0-9a-f-]{36}$/i.test(req.id) ? req.id : createUuid(),
    };
    setState((prev) => ({
      ...prev,
      dispatchRequests: [normalized, ...prev.dispatchRequests],
    }));
    if (isLiveRef.current && userRef.current) {
      void sbInsertDispatchRequest(userRef.current.id, normalized);
    }
  };

  const updateDispatchRequest = (id: string, patch: Partial<DispatchRequest>) => {
    let fullAfter: DispatchRequest | undefined;
    setState((prev) => ({
      ...prev,
      dispatchRequests: prev.dispatchRequests.map((r) => {
        if (r.id !== id) return r;
        fullAfter = {...r, ...patch};
        return fullAfter;
      }),
    }));
    if (isLiveRef.current && userRef.current) {
      void sbUpdateDispatchRequest(userRef.current.id, id, patch, fullAfter);
    }
  };

  const addQuote = (q: Omit<RepairQuote, 'id'>) => {
    const entry: RepairQuote = {...q, id: createUuid()};
    setState((prev) => ({
      ...prev,
      quotes: [entry, ...prev.quotes],
    }));
    if (isLiveRef.current && userRef.current) {
      void sbInsertQuote(userRef.current.id, entry);
    }
  };

  const setConversations: React.Dispatch<React.SetStateAction<AIConversation[]>> = (updater) => {
    setState((prev) => {
      const next = typeof updater === 'function' ? updater(prev.conversations) : updater;
      if (isLiveRef.current && userRef.current && next.length > 0) {
        const uid = userRef.current.id;
        for (const conv of next.slice(0, 3)) {
          if (/^[0-9a-f-]{36}$/i.test(conv.id)) {
            void sbUpsertConversation(uid, conv);
          }
        }
      }
      return {...prev, conversations: next};
    });
  };

  const addNotification = (n: Omit<AppNotification, 'id' | 'read' | 'timestamp'>) => {
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const entry: AppNotification = {...n, id: createUuid(), read: false, timestamp: ts};
    setState((prev) => ({
      ...prev,
      notifications: [entry, ...prev.notifications],
    }));
    if (isLiveRef.current && userRef.current) {
      void sbInsertNotification(userRef.current.id, entry);
    }
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? {...n, read: true} : n)),
    }));
    if (isLiveRef.current) {
      void sbMarkNotificationRead(id);
    }
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({...n, read: true})),
    }));
    if (isLiveRef.current && userRef.current) {
      void sbMarkAllNotificationsRead(userRef.current.id);
    }
  };

  const submitPartnerApplication = (
    app: Omit<PartnerApplication, 'id' | 'status' | 'submittedAt'>
  ) => {
    const entry: PartnerApplication = {
      ...app,
      id: createUuid(),
      status: 'pending',
      submittedAt: new Date().toISOString().slice(0, 10),
      isDemo: !isLiveRef.current,
    };
    setState((prev) => ({
      ...prev,
      partnerApplications: [entry, ...prev.partnerApplications],
    }));
    if (isLiveRef.current && userRef.current) {
      void sbInsertPartnerApplication(userRef.current.id, entry);
    }
  };

  const reviewPartnerApplication = async (id: string, status: 'approved' | 'rejected') => {
    if (authTokenRef.current) {
      await fetch(`/api/admin/partners/${encodeURIComponent(id)}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authTokenRef.current}`,
        },
        body: JSON.stringify({status}),
      }).catch(() => {});
    }

    setState((prev) => {
      const target = prev.partnerApplications.find((a) => a.id === id);
      const updatedApps = prev.partnerApplications.map((a) =>
        a.id === id ? {...a, status} : a
      );
      let updatedCenters = prev.serviceCenters;
      if (status === 'approved' && target) {
        const exists = prev.serviceCenters.some((s) => s.name === target.name);
        if (!exists) {
          updatedCenters = [
            {
              id: createUuid(),
              name: target.name,
              city: target.city,
              regionLabel: `${target.city} · Partner`,
              addressLabel: target.address,
              phone: target.phone,
              specializations: target.specializations,
              brands: target.brands,
              partnershipStatus: 'verified_partner',
              ratingDisplay: 'Verified Partner (External reviews pending)',
              ratingSource: 'Admin Approved Partner',
              mapX: 50,
              mapY: 48,
              channels: ['portal', 'manual_phone'],
              isDemo: Boolean(target.isDemo),
            },
            ...prev.serviceCenters,
          ];
        }
      }
      return {
        ...prev,
        partnerApplications: updatedApps,
        serviceCenters: updatedCenters,
      };
    });

    if (isLiveRef.current) {
      await hydrateFromSupabase();
    }
  };

  const value: AppContextValue = {
    language: state.language,
    setLanguage,
    t: translations[state.language],
    view,
    setView,
    user,
    authToken,
    isDemoSession,
    isLiveSupabase,
    syncStatus,
    setAuthSession,
    logout,
    refreshWorkspace: hydrateFromSupabase,
    vehicles: state.vehicles,
    primaryVehicle,
    addVehicle,
    updateVehicle,
    deleteVehicle,
    setPrimaryVehicle,
    uploadVehiclePhotoFile,
    maintenance: state.maintenance,
    addMaintenance,
    toggleMaintenanceComplete,
    expenses: state.expenses,
    addExpense,
    documents: state.documents,
    addDocument,
    deleteDocument,
    uploadDocumentFile,
    openDocumentFile,
    serviceCenters: state.serviceCenters,
    dispatchRequests: state.dispatchRequests,
    addDispatchRequest,
    updateDispatchRequest,
    quotes: state.quotes,
    addQuote,
    conversations: state.conversations,
    setConversations,
    notifications: state.notifications,
    addNotification,
    markNotificationRead,
    markAllNotificationsRead,
    parts: INITIAL_PARTS,
    partnerApplications: state.partnerApplications,
    submitPartnerApplication,
    reviewPartnerApplication,
    integrations,
    supabaseConfigured: serverSupabaseFlag,
    pendingAiPrompt,
    setPendingAiPrompt,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
