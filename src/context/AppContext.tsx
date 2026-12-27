import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  apiClient,
  getStoredToken,
  loadPreferences,
  savePreferences,
  setStoredToken,
} from '@/services/apiClient';
import {
  Announcement,
  AppPreferences,
  AppState,
  BellPeriod,
  DayOfWeek,
  ExamPanelState,
  ExamTrackingFlags,
  ExamTrackingStatus,
  QrToken,
  QrTokenKind,
  QrVerifyResponse,
  RequestStatus,
  RolePermissionMatrix,
  SafetyLocation,
  SafetyStatus,
  SchoolRequest,
  StaffType,
  TaskStatus,
  ThemePreference,
  User,
  UserRole,
  WorkOrder,
} from '@/types';
import { playAppNotificationSound } from '@/utils/sound';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: 'info' | 'success' | 'warning' | 'danger';
}

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const EMPTY_STATE: AppState = {
  revision: 0,
  users: [],
  rolePermissions: {
    principal: [
      'announcements_create',
      'exams_manage',
      'schedule_manage',
      'duty_manage',
      'tasks_assign',
      'requests_review',
      'meetings_manage',
      'safety_manage',
      'staff_manage',
      'qr_manage',
    ],
    admin: [
      'announcements_create',
      'exams_manage',
      'schedule_manage',
      'duty_manage',
      'tasks_assign',
      'requests_review',
      'meetings_manage',
      'safety_manage',
      'qr_manage',
    ],
    teacher: [],
    staff: [],
    parent: [],
  },
  bellSchedule: [],
  announcements: [],
  lessons: [],
  duties: [],
  dutyLogs: [],
  dykCourses: [],
  workOrders: [],
  requests: [],
  meetings: [],
  safetyAlerts: [],
  visitors: [],
  channels: [],
  qrTokens: [],
  examPanel: {
    termName: 'Ortak Sınav Dönemi',
    classes: [],
    rooms: [],
    courses: [],
    slots: [],
    availability: {},
  },
};

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

interface AppContextValue {
  state: AppState;
  currentUser: User | null;
  authLoading: boolean;
  sseConnected: boolean;
  pushSubscribed: boolean;
  pendingAdminRoleSelect: boolean;
  preferences: AppPreferences;
  resolvedTheme: 'dark' | 'light';
  toasts: ToastItem[];
  pwaModalOpen: boolean;
  canNativeInstall: boolean;
  swUpdateReady: boolean;
  confirmState: (ConfirmDialogOptions & { resolve: (ok: boolean) => void }) | null;
  setPwaModalOpen: (open: boolean) => void;
  triggerNativeInstall: () => Promise<boolean>;
  applySwUpdate: () => void;
  confirmAction: (opts: ConfirmDialogOptions) => Promise<boolean>;
  closeConfirm: (accepted: boolean) => void;
  notify: (
    title: string,
    description?: string,
    soundKind?: 'normal' | 'urgent' | 'message',
    variant?: ToastItem['variant']
  ) => void;
  dismissToast: (id: string) => void;
  loginWithCredentials: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  selectAdminRole: (role: UserRole, staffType?: StaffType) => Promise<void>;
  cancelAdminRoleSelect: () => void;
  openAdminRoleSelector: () => void;
  logout: () => void;
  updatePreferences: (patch: Partial<AppPreferences>) => void;
  cycleTheme: () => void;
  enableWebPush: () => Promise<boolean>;
  sendTestPush: () => Promise<void>;
  // Domain actions
  createUser: (payload: Parameters<typeof apiClient.createUser>[0]) => Promise<void>;
  updateUser: (id: string, patch: Partial<User> & { password?: string }) => Promise<void>;
  updateRolePermissions: (matrix: RolePermissionMatrix) => Promise<void>;
  updateBellSchedule: (schedule: BellPeriod[]) => Promise<void>;
  createAnnouncement: (
    payload: Omit<Announcement, 'id' | 'createdAt' | 'readBy' | 'targetUserIds' | 'authorId' | 'authorName' | 'authorTitle'>
  ) => Promise<void>;
  markAnnouncementRead: (announcementId: string) => Promise<void>;
  deleteAnnouncement: (announcementId: string) => Promise<void>;
  createLesson: (payload: Parameters<typeof apiClient.createLesson>[0]) => Promise<void>;
  importLessons: (
    lessons: Parameters<typeof apiClient.importLessons>[0],
    replaceExisting: boolean
  ) => Promise<void>;
  deleteLesson: (id: string) => Promise<void>;
  assignSubstitution: (lessonId: string, substituteTeacherId?: string, note?: string) => Promise<void>;
  createDuty: (payload: {
    day: DayOfWeek;
    location: string;
    timeRange: string;
    userId: string;
    roleLabel: string;
  }) => Promise<void>;
  deleteDuty: (id: string) => Promise<void>;
  createDutyLog: (payload: {
    dutyId?: string;
    location: string;
    status: 'ok' | 'issue';
    note?: string;
    qrVerified?: boolean;
  }) => Promise<void>;
  createDykCourse: (payload: Parameters<typeof apiClient.createDykCourse>[0]) => Promise<void>;
  deleteDykCourse: (id: string) => Promise<void>;
  createWorkOrder: (
    payload: Omit<WorkOrder, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'createdById' | 'createdByName'>
  ) => Promise<void>;
  updateWorkOrder: (
    orderId: string,
    patch: { status?: TaskStatus; assignedToId?: string; assignedToName?: string; closingNote?: string; qrVerified?: boolean }
  ) => Promise<void>;
  deleteWorkOrder: (orderId: string) => Promise<void>;
  createRequest: (
    payload: Omit<SchoolRequest, 'id' | 'createdAt' | 'status' | 'timeline' | 'requesterId' | 'requesterName' | 'requesterTitle'>
  ) => Promise<void>;
  updateRequestStatus: (requestId: string, status: RequestStatus, note?: string) => Promise<void>;
  createMeeting: (payload: {
    title: string;
    group: string;
    date: string;
    time: string;
    location: string;
    agenda: string[];
  }) => Promise<void>;
  updateMeetingStatus: (meetingId: string, status: 'Yaklaşan' | 'Tamamlandı') => Promise<void>;
  deleteMeeting: (meetingId: string) => Promise<void>;
  toggleMeetingAction: (meetingId: string, actionId: string) => Promise<void>;
  addMeetingAction: (meetingId: string, text: string, ownerName?: string) => Promise<void>;
  addMeetingDecision: (meetingId: string, decision: string) => Promise<void>;
  triggerSafetyAlert: (location: SafetyLocation, note?: string) => Promise<void>;
  updateSafetyAlert: (alertId: string, status: SafetyStatus, resolutionNote?: string) => Promise<void>;
  createVisitor: (payload: { fullName: string; visitingPerson: string; reason: string }) => Promise<void>;
  checkoutVisitor: (id: string) => Promise<void>;
  sendMessage: (channelId: string, text: string) => Promise<void>;
  openDirectChannel: (targetUser: User) => Promise<string>;
  createQrToken: (payload: {
    kind: QrTokenKind;
    targetId?: string;
    locationName?: string;
    persistent?: boolean;
    reuseExisting?: boolean;
    label: string;
  }) => Promise<QrToken>;
  ensureQrTokensBatch: (
    items: {
      kind: QrTokenKind;
      targetId?: string;
      locationName?: string;
      persistent?: boolean;
      label: string;
    }[]
  ) => Promise<QrToken[]>;
  deleteQrToken: (id: string) => Promise<void>;
  verifyQrCode: (code: string) => Promise<QrVerifyResponse>;
  saveExamPanel: (examPanel: ExamPanelState, notifyMessage?: string) => Promise<void>;
  updateExamAvailability: (unavailableKeys: string[], teacherId?: string) => Promise<void>;
  updateExamTracking: (
    slotId: string,
    payload: { flagsPatch?: Partial<ExamTrackingFlags>; trackingStatus?: ExamTrackingStatus }
  ) => Promise<void>;
  publishExamTerm: (termId: string) => Promise<void>;
  syncExamsFromSchedule: () => Promise<{
    addedClasses: number;
    addedRooms: number;
    addedCourses: number;
  }>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(EMPTY_STATE);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [sseConnected, setSseConnected] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pendingAdminRoleSelect, setPendingAdminRoleSelect] = useState(false);
  const [preferences, setPreferences] = useState<AppPreferences>(() => loadPreferences());
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [pwaModalOpen, setPwaModalOpen] = useState(false);
  const [deferredInstall, setDeferredInstall] = useState<BeforeInstallPromptEvent | null>(null);
  const [swUpdateReady, setSwUpdateReady] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [confirmState, setConfirmState] = useState<
    (ConfirmDialogOptions & { resolve: (ok: boolean) => void }) | null
  >(null);

  const prefsRef = useRef(preferences);
  prefsRef.current = preferences;
  const userRef = useRef(currentUser);
  userRef.current = currentUser;

  const resolvedTheme: 'dark' | 'light' =
    preferences.theme === 'system' ? (systemDark ? 'dark' : 'light') : preferences.theme;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Capture Android Chrome native install prompt
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredInstall(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  // Sync HTML theme classes AND dynamic mobile status bar theme-color
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.setAttribute('data-theme', resolvedTheme);
    root.classList.toggle('compact-mode', preferences.compactMode);
    root.classList.toggle('reduce-motion', preferences.reducedMotion);
    root.classList.toggle('large-text', preferences.fontScale === 'large');

    const themeColor = resolvedTheme === 'dark' ? '#08080A' : '#F6F7F9';
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.setAttribute('content', themeColor);
    });
  }, [resolvedTheme, preferences.compactMode, preferences.reducedMotion, preferences.fontScale]);

  // Register Service Worker & check existing push subscription
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        if (reg.waiting) {
          setWaitingWorker(reg.waiting);
          setSwUpdateReady(true);
        }
        reg.pushManager?.getSubscription().then((sub) => {
          setPushSubscribed(Boolean(sub));
        });
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              setWaitingWorker(installing);
              setSwUpdateReady(true);
            }
          });
        });
      })
      .catch(() => {});
  }, []);

  const notify = useCallback(
    (
      title: string,
      description?: string,
      soundKind: 'normal' | 'urgent' | 'message' = 'normal',
      variant: ToastItem['variant'] = 'info'
    ) => {
      if (!prefsRef.current.notificationsEnabled) return;
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      if (prefsRef.current.notificationSound) {
        playAppNotificationSound(soundKind);
      }
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const confirmAction = useCallback((opts: ConfirmDialogOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setConfirmState({ ...opts, resolve });
    });
  }, []);

  const closeConfirm = useCallback((accepted: boolean) => {
    setConfirmState((prev) => {
      if (prev) prev.resolve(accepted);
      return null;
    });
  }, []);

  const triggerNativeInstall = useCallback(async (): Promise<boolean> => {
    if (!deferredInstall) return false;
    try {
      await deferredInstall.prompt();
      const choice = await deferredInstall.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredInstall(null);
        setPwaModalOpen(false);
        notify('Uygulama kuruluyor', 'Ana ekranınıza başarıyla eklendi.', 'normal', 'success');
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  }, [deferredInstall, notify]);

  const refreshStateSilently = useCallback(async () => {
    const token = getStoredToken();
    if (!token) return;
    try {
      const res = await apiClient.getState();
      setCurrentUser(res.user);
      setState(res.state);
    } catch {
      // ignore transient offline
    }
  }, []);

  // Restore session on boot
  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthLoading(false);
      return;
    }
    apiClient
      .getState()
      .then((res) => {
        setCurrentUser(res.user);
        setState(res.state);
      })
      .catch(() => {
        setStoredToken(null);
        setCurrentUser(null);
      })
      .finally(() => setAuthLoading(false));
  }, []);

  // Mobile wake-up & network recovery sync (fixes iOS Safari background tab suspension)
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && userRef.current) {
        refreshStateSilently();
      }
    };
    const onOnline = () => {
      if (userRef.current) refreshStateSilently();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [refreshStateSilently]);

  // Live SSE Real-Time Sync across all devices
  useEffect(() => {
    const token = getStoredToken();
    if (!token || !currentUser) {
      setSseConnected(false);
      return;
    }
    const es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
    let hadOpen = false;
    es.onopen = () => {
      setSseConnected(true);
      if (hadOpen) {
        refreshStateSilently();
      }
      hadOpen = true;
    };
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'connected') {
          setSseConnected(true);
        } else if (msg.type === 'sync' && msg.state) {
          setState(msg.state);
          const updatedSelf = (msg.state.users as User[]).find((u) => u.id === currentUser.id);
          if (updatedSelf) {
            setCurrentUser((prev) =>
              prev?.inPerspectivePreview
                ? {
                    ...updatedSelf,
                    role: prev.role,
                    staffType: prev.staffType,
                    inPerspectivePreview: true,
                  }
                : updatedSelf
            );
          }
          // Only play SSE event toast if triggered by ANOTHER user (prevents duplicate self-toasts)
          if (msg.event && msg.event.title && msg.actorId !== currentUser.id) {
            const soundKind =
              msg.event.kind === 'urgent'
                ? 'urgent'
                : msg.event.kind === 'message'
                ? 'message'
                : 'normal';
            const variant = msg.event.kind === 'urgent' ? 'danger' : 'info';
            notify(msg.event.title, msg.event.body, soundKind, variant);
          }
        }
      } catch {
        // ignore parse errors
      }
    };
    es.onerror = () => {
      setSseConnected(false);
    };
    return () => {
      es.close();
      setSseConnected(false);
    };
  }, [currentUser?.id, currentUser?.role, notify]);

  const applySwUpdate = useCallback(() => {
    if (waitingWorker) waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    setSwUpdateReady(false);
    window.location.reload();
  }, [waitingWorker]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const updatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      savePreferences(next);
      return next;
    });
  }, []);

  const cycleTheme = useCallback(() => {
    const order: ThemePreference[] = ['dark', 'light', 'system'];
    const next = order[(order.indexOf(preferences.theme) + 1) % order.length];
    updatePreferences({ theme: next });
  }, [preferences.theme, updatePreferences]);

  const enableWebPush = useCallback(async (): Promise<boolean> => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      notify(
        'Tarayıcı desteklemiyor',
        'iPhone için uygulamayı önce Safari ile Ana Ekrana eklemelisiniz.',
        'normal',
        'warning'
      );
      return false;
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      notify(
        'Bildirim izni verilmedi',
        'Tarayıcı ayarlarından bildirimlere izin verin.',
        'normal',
        'warning'
      );
      return false;
    }
    const { publicKey } = await apiClient.getVapidPublicKey();
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as unknown as BufferSource,
    });
    await apiClient.subscribePush(sub.toJSON());
    setPushSubscribed(true);
    notify(
      'Anlık Push Bildirimleri Aktif',
      'Telefon kilitliyken bile acil bildirimler ulaşacaktır.',
      'normal',
      'success'
    );
    return true;
  }, [notify]);

  const sendTestPush = useCallback(async () => {
    await apiClient.sendTestPush();
    notify('Test Push gönderildi', undefined, 'normal', 'success');
  }, [notify]);

  const loginWithCredentials = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await apiClient.login(email, password);
        setStoredToken(res.token);
        setCurrentUser(res.user);
        setState(res.state);
        if (res.requiresRoleSelect) {
          setPendingAdminRoleSelect(true);
          notify('Yönetici Girişi Doğrulandı', 'Devam etmek istediğiniz rol görünümünü seçin.', 'normal', 'success');
        } else {
          setPendingAdminRoleSelect(false);
          notify(`Hoş geldiniz, ${res.user.name}`, res.user.title, 'normal', 'success');
        }
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Giriş yapılamadı.',
        };
      }
    },
    [notify]
  );

  const selectAdminRole = useCallback(
    async (role: UserRole, staffType?: StaffType) => {
      const res = await apiClient.selectAdminRole(role, staffType);
      setStoredToken(res.token);
      setCurrentUser(res.user);
      setState(res.state);
      setPendingAdminRoleSelect(false);
    },
    []
  );

  const cancelAdminRoleSelect = useCallback(() => {
    setPendingAdminRoleSelect(false);
    setStoredToken(null);
    setCurrentUser(null);
    setState(EMPTY_STATE);
  }, []);

  const openAdminRoleSelector = useCallback(() => {
    if (currentUser?.isSuperAdmin) {
      setPendingAdminRoleSelect(true);
    }
  }, [currentUser?.isSuperAdmin]);

  const logout = useCallback(() => {
    setPendingAdminRoleSelect(false);
    setStoredToken(null);
    setCurrentUser(null);
    setState(EMPTY_STATE);
    notify('Oturum kapatıldı');
  }, [notify]);

  const runAction = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T> => {
      try {
        return await fn();
      } catch (err) {
        notify(
          'İşlem başarısız',
          err instanceof Error ? err.message : 'Beklenmeyen hata',
          'normal',
          'danger'
        );
        throw err;
      }
    },
    [notify]
  );

  const runMutation = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T> => {
      const result = await runAction(fn);
      await refreshStateSilently();
      return result;
    },
    [runAction, refreshStateSilently]
  );

  return (
    <AppContext.Provider
      value={{
        state,
        currentUser,
        authLoading,
        sseConnected,
        pushSubscribed,
        pendingAdminRoleSelect,
        preferences,
        resolvedTheme,
        toasts,
        pwaModalOpen,
        canNativeInstall: Boolean(deferredInstall),
        swUpdateReady,
        confirmState,
        setPwaModalOpen,
        triggerNativeInstall,
        applySwUpdate,
        confirmAction,
        closeConfirm,
        notify,
        dismissToast,
        loginWithCredentials,
        changePassword: (cur, next) =>
          runAction(() => apiClient.changePassword(cur, next).then(() => undefined)),
        selectAdminRole,
        cancelAdminRoleSelect,
        openAdminRoleSelector,
        logout,
        updatePreferences,
        cycleTheme,
        enableWebPush,
        sendTestPush,
        createUser: (p) => runMutation(() => apiClient.createUser(p).then(() => undefined)),
        updateUser: (id, p) => runMutation(() => apiClient.updateUser(id, p).then(() => undefined)),
        updateRolePermissions: (m) =>
          runMutation(() => apiClient.updateRolePermissions(m).then(() => undefined)),
        updateBellSchedule: (s) =>
          runMutation(() => apiClient.updateBellSchedule(s).then(() => undefined)),
        createAnnouncement: (p) =>
          runMutation(() => apiClient.createAnnouncement(p).then(() => undefined)),
        markAnnouncementRead: (id) =>
          runMutation(() => apiClient.markAnnouncementRead(id).then(() => undefined)),
        deleteAnnouncement: (id) =>
          runMutation(() => apiClient.deleteAnnouncement(id).then(() => undefined)),
        createLesson: (p) => runMutation(() => apiClient.createLesson(p).then(() => undefined)),
        importLessons: (l, r) =>
          runMutation(() => apiClient.importLessons(l, r).then(() => undefined)),
        deleteLesson: (id) => runMutation(() => apiClient.deleteLesson(id).then(() => undefined)),
        assignSubstitution: (id, sub, note) =>
          runMutation(() => apiClient.assignSubstitution(id, sub, note).then(() => undefined)),
        createDuty: (p) => runMutation(() => apiClient.createDuty(p).then(() => undefined)),
        deleteDuty: (id) => runMutation(() => apiClient.deleteDuty(id).then(() => undefined)),
        createDutyLog: (p) => runMutation(() => apiClient.createDutyLog(p).then(() => undefined)),
        createDykCourse: (p) => runMutation(() => apiClient.createDykCourse(p).then(() => undefined)),
        deleteDykCourse: (id) => runMutation(() => apiClient.deleteDykCourse(id).then(() => undefined)),
        createWorkOrder: (p) => runMutation(() => apiClient.createWorkOrder(p).then(() => undefined)),
        updateWorkOrder: (id, p) =>
          runMutation(() => apiClient.updateWorkOrder(id, p).then(() => undefined)),
        deleteWorkOrder: (id) =>
          runMutation(() => apiClient.deleteWorkOrder(id).then(() => undefined)),
        createRequest: (p) => runMutation(() => apiClient.createRequest(p).then(() => undefined)),
        updateRequestStatus: (id, s, n) =>
          runMutation(() => apiClient.updateRequestStatus(id, s, n).then(() => undefined)),
        createMeeting: (p) => runMutation(() => apiClient.createMeeting(p).then(() => undefined)),
        updateMeetingStatus: (id, status) =>
          runMutation(() => apiClient.updateMeetingStatus(id, status).then(() => undefined)),
        deleteMeeting: (id) =>
          runMutation(() => apiClient.deleteMeeting(id).then(() => undefined)),
        toggleMeetingAction: (mId, aId) =>
          runMutation(() =>
            apiClient.toggleOrAddMeetingAction(mId, { actionId: aId }).then(() => undefined)
          ),
        addMeetingAction: (mId, text, ownerName) =>
          runMutation(() =>
            apiClient.toggleOrAddMeetingAction(mId, { text, ownerName }).then(() => undefined)
          ),
        addMeetingDecision: (mId, d) =>
          runMutation(() => apiClient.addMeetingDecision(mId, d).then(() => undefined)),
        triggerSafetyAlert: (loc, note) =>
          runMutation(() => apiClient.triggerSafetyAlert(loc, note).then(() => undefined)),
        updateSafetyAlert: (id, s, note) =>
          runMutation(() => apiClient.updateSafetyAlert(id, s, note).then(() => undefined)),
        createVisitor: (p) => runMutation(() => apiClient.createVisitor(p).then(() => undefined)),
        checkoutVisitor: (id) =>
          runMutation(() => apiClient.checkoutVisitor(id).then(() => undefined)),
        sendMessage: (chId, text) =>
          runMutation(() => apiClient.sendMessage(chId, text).then(() => undefined)),
        openDirectChannel: (target) =>
          runMutation(() => apiClient.openDirectChannel(target.id).then((r) => r.channel.id)),
        createQrToken: (p) => runMutation(() => apiClient.createQrToken(p).then((r) => r.qrToken)),
        ensureQrTokensBatch: (items) =>
          runMutation(() => apiClient.ensureQrTokensBatch(items).then((r) => r.qrTokens)),
        deleteQrToken: (id) =>
          runMutation(() => apiClient.deleteQrToken(id).then(() => undefined)),
        verifyQrCode: (code) => runMutation(() => apiClient.verifyQrCode(code)),
        saveExamPanel: (panel, msg) =>
          runAction(() =>
            apiClient.saveExamPanel(panel, msg).then((res) => {
              setState((prev) => ({ ...prev, examPanel: res.examPanel }));
            })
          ),
        updateExamAvailability: (keys, teacherId) =>
          runAction(() =>
            apiClient.updateExamAvailability(keys, teacherId).then((res) => {
              setState((prev) => ({
                ...prev,
                examPanel: { ...prev.examPanel, availability: res.availability },
              }));
            })
          ),
        updateExamTracking: (slotId, payload) =>
          runAction(() =>
            apiClient.updateExamTracking(slotId, payload).then((res) => {
              setState((prev) => ({
                ...prev,
                examPanel: {
                  ...prev.examPanel,
                  slots: prev.examPanel.slots.map((s) => (s.id === slotId ? res.slot : s)),
                },
              }));
            })
          ),
        publishExamTerm: (termId) =>
          runAction(() =>
            apiClient.publishExamTerm(termId).then((res) => {
              setState((prev) => ({ ...prev, examPanel: res.examPanel }));
              notify('Sınav Programı Yayınlandı', res.term.title, 'normal', 'success');
            })
          ),
        syncExamsFromSchedule: () =>
          runAction(() =>
            apiClient.syncExamsFromSchedule().then((res) => {
              setState((prev) => ({ ...prev, examPanel: res.examPanel }));
              notify(
                'Ders Programından Senkronize Edildi',
                `+${res.addedClasses} şube, +${res.addedRooms} derslik, +${res.addedCourses} ders`,
                'normal',
                'success'
              );
              return {
                addedClasses: res.addedClasses,
                addedRooms: res.addedRooms,
                addedCourses: res.addedCourses,
              };
            })
          ),
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
