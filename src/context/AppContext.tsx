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
  QrToken,
  QrTokenKind,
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
  swUpdateReady: boolean;
  setPwaModalOpen: (open: boolean) => void;
  applySwUpdate: () => void;
  notify: (title: string, description?: string, soundKind?: 'normal' | 'urgent' | 'message') => void;
  dismissToast: (id: string) => void;
  loginWithCredentials: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  selectAdminRole: (role: UserRole, staffType?: StaffType) => Promise<void>;
  cancelAdminRoleSelect: () => void;
  openAdminRoleSelector: () => void;
  logout: () => void;
  updatePreferences: (patch: Partial<AppPreferences>) => void;
  cycleTheme: () => void;
  enableWebPush: () => Promise<boolean>;
  sendTestPush: () => Promise<void>;
  // Domain actions (all real-time synced via backend API + SSE)
  createUser: (payload: Parameters<typeof apiClient.createUser>[0]) => Promise<void>;
  updateUser: (id: string, patch: Partial<User> & { password?: string }) => Promise<void>;
  updateRolePermissions: (matrix: RolePermissionMatrix) => Promise<void>;
  updateBellSchedule: (schedule: BellPeriod[]) => Promise<void>;
  createAnnouncement: (
    payload: Omit<Announcement, 'id' | 'createdAt' | 'readBy' | 'targetUserIds' | 'authorId' | 'authorName' | 'authorTitle'>
  ) => Promise<void>;
  markAnnouncementRead: (announcementId: string) => Promise<void>;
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
  toggleMeetingAction: (meetingId: string, actionId: string) => Promise<void>;
  addMeetingAction: (meetingId: string, text: string, ownerName?: string) => Promise<void>;
  addMeetingDecision: (meetingId: string, decision: string) => Promise<void>;
  triggerSafetyAlert: (location: SafetyLocation, note?: string) => Promise<void>;
  updateSafetyAlert: (alertId: string, status: SafetyStatus, resolutionNote?: string) => Promise<void>;
  createVisitor: (payload: { fullName: string; visitingPerson: string; reason: string }) => Promise<void>;
  checkoutVisitor: (id: string) => Promise<void>;
  sendMessage: (channelId: string, text: string) => Promise<void>;
  openDirectChannel: (targetUser: User) => Promise<string>;
  createQrToken: (payload: { kind: QrTokenKind; targetId?: string; label: string }) => Promise<QrToken>;
  verifyQrCode: (code: string) => Promise<QrToken>;
  saveExamPanel: (examPanel: ExamPanelState, notifyMessage?: string) => Promise<void>;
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
  const [swUpdateReady, setSwUpdateReady] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  const prefsRef = useRef(preferences);
  prefsRef.current = preferences;

  const resolvedTheme: 'dark' | 'light' =
    preferences.theme === 'system' ? (systemDark ? 'dark' : 'light') : preferences.theme;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.setAttribute('data-theme', resolvedTheme);
    root.classList.toggle('compact-mode', preferences.compactMode);
    root.classList.toggle('reduce-motion', preferences.reducedMotion);
    root.classList.toggle('large-text', preferences.fontScale === 'large');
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
    (title: string, description?: string, soundKind: 'normal' | 'urgent' | 'message' = 'normal') => {
      if (!prefsRef.current.notificationsEnabled) return;
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description }]);
      if (prefsRef.current.notificationSound) {
        playAppNotificationSound(soundKind);
      }
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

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

  // Live SSE Real-Time Sync across all devices
  useEffect(() => {
    const token = getStoredToken();
    if (!token || !currentUser) {
      setSseConnected(false);
      return;
    }
    const es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
    es.onopen = () => setSseConnected(true);
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'connected') {
          setSseConnected(true);
        } else if (msg.type === 'sync' && msg.state) {
          setState(msg.state);
          const updatedSelf = (msg.state.users as User[]).find((u) => u.id === currentUser.id);
          if (updatedSelf) setCurrentUser(updatedSelf);
          if (msg.event && msg.event.title) {
            const soundKind =
              msg.event.kind === 'urgent'
                ? 'urgent'
                : msg.event.kind === 'message'
                ? 'message'
                : 'normal';
            notify(msg.event.title, msg.event.body, soundKind);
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
  }, [currentUser?.id, notify]);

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
      notify('Tarayıcı desteklemiyor', 'iOS için uygulamayı önce Ana Ekrana eklemelisiniz.');
      return false;
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      notify('Bildirim izni verilmedi', 'Tarayıcı ayarlarından bildirimlere izin verin.');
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
    notify('Anlık Push Bildirimleri Aktif', 'Telefon kilitliyken bile acil bildirimler ulaşacaktır.');
    return true;
  }, [notify]);

  const sendTestPush = useCallback(async () => {
    await apiClient.sendTestPush();
    notify('Test Push gönderildi');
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
          notify('Yönetici Girişi Doğrulandı', 'Devam etmek istediğiniz rol görünümünü seçin.');
        } else {
          setPendingAdminRoleSelect(false);
          notify(`Hoş geldiniz, ${res.user.name}`, res.user.title);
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

  // Wrapped domain actions with error toast
  const runAction = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T> => {
      try {
        return await fn();
      } catch (err) {
        notify('İşlem başarısız', err instanceof Error ? err.message : 'Beklenmeyen hata');
        throw err;
      }
    },
    [notify]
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
        swUpdateReady,
        setPwaModalOpen,
        applySwUpdate,
        notify,
        dismissToast,
        loginWithCredentials,
        selectAdminRole,
        cancelAdminRoleSelect,
        openAdminRoleSelector,
        logout,
        updatePreferences,
        cycleTheme,
        enableWebPush,
        sendTestPush,
        createUser: (p) => runAction(() => apiClient.createUser(p).then(() => undefined)),
        updateUser: (id, p) => runAction(() => apiClient.updateUser(id, p).then(() => undefined)),
        updateRolePermissions: (m) =>
          runAction(() => apiClient.updateRolePermissions(m).then(() => undefined)),
        updateBellSchedule: (s) =>
          runAction(() => apiClient.updateBellSchedule(s).then(() => undefined)),
        createAnnouncement: (p) =>
          runAction(() => apiClient.createAnnouncement(p).then(() => undefined)),
        markAnnouncementRead: (id) =>
          runAction(() => apiClient.markAnnouncementRead(id).then(() => undefined)),
        createLesson: (p) => runAction(() => apiClient.createLesson(p).then(() => undefined)),
        importLessons: (l, r) =>
          runAction(() => apiClient.importLessons(l, r).then(() => undefined)),
        deleteLesson: (id) => runAction(() => apiClient.deleteLesson(id).then(() => undefined)),
        assignSubstitution: (id, sub, note) =>
          runAction(() => apiClient.assignSubstitution(id, sub, note).then(() => undefined)),
        createDuty: (p) => runAction(() => apiClient.createDuty(p).then(() => undefined)),
        deleteDuty: (id) => runAction(() => apiClient.deleteDuty(id).then(() => undefined)),
        createDutyLog: (p) => runAction(() => apiClient.createDutyLog(p).then(() => undefined)),
        createDykCourse: (p) => runAction(() => apiClient.createDykCourse(p).then(() => undefined)),
        deleteDykCourse: (id) => runAction(() => apiClient.deleteDykCourse(id).then(() => undefined)),
        createWorkOrder: (p) => runAction(() => apiClient.createWorkOrder(p).then(() => undefined)),
        updateWorkOrder: (id, p) =>
          runAction(() => apiClient.updateWorkOrder(id, p).then(() => undefined)),
        createRequest: (p) => runAction(() => apiClient.createRequest(p).then(() => undefined)),
        updateRequestStatus: (id, s, n) =>
          runAction(() => apiClient.updateRequestStatus(id, s, n).then(() => undefined)),
        createMeeting: (p) => runAction(() => apiClient.createMeeting(p).then(() => undefined)),
        toggleMeetingAction: (mId, aId) =>
          runAction(() =>
            apiClient.toggleOrAddMeetingAction(mId, { actionId: aId }).then(() => undefined)
          ),
        addMeetingAction: (mId, text, ownerName) =>
          runAction(() =>
            apiClient.toggleOrAddMeetingAction(mId, { text, ownerName }).then(() => undefined)
          ),
        addMeetingDecision: (mId, d) =>
          runAction(() => apiClient.addMeetingDecision(mId, d).then(() => undefined)),
        triggerSafetyAlert: (loc, note) =>
          runAction(() => apiClient.triggerSafetyAlert(loc, note).then(() => undefined)),
        updateSafetyAlert: (id, s, note) =>
          runAction(() => apiClient.updateSafetyAlert(id, s, note).then(() => undefined)),
        createVisitor: (p) => runAction(() => apiClient.createVisitor(p).then(() => undefined)),
        checkoutVisitor: (id) =>
          runAction(() => apiClient.checkoutVisitor(id).then(() => undefined)),
        sendMessage: (chId, text) =>
          runAction(() => apiClient.sendMessage(chId, text).then(() => undefined)),
        openDirectChannel: (target) =>
          runAction(() => apiClient.openDirectChannel(target.id).then((r) => r.channel.id)),
        createQrToken: (p) => runAction(() => apiClient.createQrToken(p).then((r) => r.qrToken)),
        verifyQrCode: (code) => runAction(() => apiClient.verifyQrCode(code).then((r) => r.qrToken)),
        saveExamPanel: (panel, msg) =>
          runAction(() => apiClient.saveExamPanel(panel, msg).then(() => undefined)),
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
