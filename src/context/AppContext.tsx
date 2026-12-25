import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { dataService } from '@/services/dataService';
import {
  Announcement,
  AppPreferences,
  AppState,
  RequestStatus,
  SafetyLocation,
  SafetyStatus,
  SchoolRequest,
  TaskStatus,
  ThemePreference,
  User,
  WorkOrder,
} from '@/types';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
}

interface AppContextValue {
  state: AppState;
  currentUser: User | null;
  pendingAdminRoleSelect: boolean;
  preferences: AppPreferences;
  resolvedTheme: 'dark' | 'light';
  toasts: ToastItem[];
  pwaModalOpen: boolean;
  swUpdateReady: boolean;
  setPwaModalOpen: (open: boolean) => void;
  applySwUpdate: () => void;
  notify: (title: string, description?: string) => void;
  dismissToast: (id: string) => void;
  loginWithCredentials: (
    email: string,
    password: string
  ) => 'ok' | 'select_role' | 'invalid_password' | 'not_found';
  selectAdminRole: (userId: string) => void;
  cancelAdminRoleSelect: () => void;
  loginAsUser: (userId: string) => void;
  logout: () => void;
  updatePreferences: (patch: Partial<AppPreferences>) => void;
  cycleTheme: () => void;
  resetDemoData: () => void;
  // Domain actions
  createAnnouncement: (payload: Omit<Announcement, 'id' | 'createdAt' | 'readBy' | 'targetUserIds'>) => void;
  markAnnouncementRead: (announcementId: string) => void;
  assignSubstitution: (lessonId: string, substituteTeacherId: string | undefined, note?: string) => void;
  createWorkOrder: (payload: Omit<WorkOrder, 'id' | 'createdAt' | 'updatedAt' | 'status'>) => void;
  updateWorkOrder: (
    orderId: string,
    patch: { status?: TaskStatus; assignedToId?: string; assignedToName?: string; closingNote?: string }
  ) => void;
  createRequest: (payload: Omit<SchoolRequest, 'id' | 'createdAt' | 'status' | 'timeline'>) => void;
  updateRequestStatus: (requestId: string, status: RequestStatus, note?: string) => void;
  createMeeting: (payload: {
    title: string;
    group: string;
    date: string;
    time: string;
    location: string;
    agenda: string[];
  }) => void;
  toggleMeetingAction: (meetingId: string, actionId: string) => void;
  addMeetingDecision: (meetingId: string, decision: string) => void;
  triggerSafetyAlert: (location: SafetyLocation, note?: string) => void;
  updateSafetyAlert: (alertId: string, status: SafetyStatus, resolutionNote?: string) => void;
  sendMessage: (channelId: string, text: string) => void;
  openDirectChannel: (targetUser: User) => string;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() => dataService.loadState());
  const [preferences, setPreferences] = useState<AppPreferences>(() =>
    dataService.loadPreferences()
  );
  const [activeUserId, setActiveUserId] = useState<string | null>(() =>
    dataService.getSessionUserId()
  );
  const [pendingAdminRoleSelect, setPendingAdminRoleSelect] = useState(false);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [pwaModalOpen, setPwaModalOpen] = useState(false);
  const [swUpdateReady, setSwUpdateReady] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === activeUserId && u.role !== 'parent') ?? null,
    [state.users, activeUserId]
  );

  const resolvedTheme: 'dark' | 'light' =
    preferences.theme === 'system' ? (systemDark ? 'dark' : 'light') : preferences.theme;

  // Listen to OS theme preference
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Apply theme, compact mode, and reduced motion classes to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.setAttribute('data-theme', resolvedTheme);
    root.classList.toggle('compact-mode', preferences.compactMode);
    root.classList.toggle('reduce-motion', preferences.reducedMotion);
  }, [resolvedTheme, preferences.compactMode, preferences.reducedMotion]);

  // Register Service Worker for PWA
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        if (reg.waiting) {
          setWaitingWorker(reg.waiting);
          setSwUpdateReady(true);
        }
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

  const applySwUpdate = useCallback(() => {
    if (waitingWorker) {
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    }
    setSwUpdateReady(false);
    window.location.reload();
  }, [waitingWorker]);

  const notify = useCallback(
    (title: string, description?: string) => {
      if (!preferences.notificationsEnabled) return;
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description }]);
      if (preferences.notificationSound && typeof window !== 'undefined') {
        try {
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (AudioCtx) {
            const ctx = new AudioCtx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(740, ctx.currentTime);
            gain.gain.setValueAtTime(0.03, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.14);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.15);
          }
        } catch {
          // ignore autoplay restrictions
        }
      }
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    [preferences.notificationsEnabled, preferences.notificationSound]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const updatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      dataService.savePreferences(next);
      return next;
    });
  }, []);

  const cycleTheme = useCallback(() => {
    const order: ThemePreference[] = ['dark', 'light', 'system'];
    const idx = order.indexOf(preferences.theme);
    const next = order[(idx + 1) % order.length];
    updatePreferences({ theme: next });
    const labels: Record<ThemePreference, string> = {
      dark: 'Koyu Tema',
      light: 'Açık Tema',
      system: 'Sistem Teması',
    };
    notify('Tema güncellendi', labels[next]);
  }, [preferences.theme, updatePreferences, notify]);

  const loginWithCredentials = useCallback(
    (
      email: string,
      password: string
    ): 'ok' | 'select_role' | 'invalid_password' | 'not_found' => {
      const result = dataService.authenticate(email, password);
      if (result.status === 'select_role') {
        setPendingAdminRoleSelect(true);
        notify('Admin girişi doğrulandı', 'Lütfen devam etmek istediğiniz rolü seçin.');
        return 'select_role';
      }
      if (result.status === 'authenticated') {
        setPendingAdminRoleSelect(false);
        setActiveUserId(result.user.id);
        dataService.setSessionUserId(result.user.id);
        notify(`Hoş geldiniz, ${result.user.name}`, result.user.title);
        return 'ok';
      }
      return result.status;
    },
    [notify]
  );

  const selectAdminRole = useCallback(
    (userId: string) => {
      const user = state.users.find((u) => u.id === userId && u.role !== 'parent');
      if (!user) return;
      setPendingAdminRoleSelect(false);
      setActiveUserId(user.id);
      dataService.setSessionUserId(user.id);
      notify(`Admin Oturumu: ${user.name}`, user.title);
    },
    [state.users, notify]
  );

  const cancelAdminRoleSelect = useCallback(() => {
    setPendingAdminRoleSelect(false);
    setActiveUserId(null);
    dataService.setSessionUserId(null);
  }, []);

  const loginAsUser = useCallback(
    (userId: string) => {
      const user = state.users.find((u) => u.id === userId && u.role !== 'parent');
      if (!user) return;
      setPendingAdminRoleSelect(false);
      setActiveUserId(user.id);
      dataService.setSessionUserId(user.id);
      notify(`Oturum: ${user.name}`, user.title);
    },
    [state.users, notify]
  );

  const logout = useCallback(() => {
    setPendingAdminRoleSelect(false);
    setActiveUserId(null);
    dataService.setSessionUserId(null);
    notify('Oturum kapatıldı');
  }, [notify]);

  const resetDemoData = useCallback(() => {
    const fresh = dataService.resetAllData();
    setState(fresh);
    notify('Mock veriler sıfırlandı', 'Başlangıç verileri geri yüklendi.');
  }, [notify]);

  const createAnnouncement = useCallback(
    (payload: Omit<Announcement, 'id' | 'createdAt' | 'readBy' | 'targetUserIds'>) => {
      setState((prev) => dataService.createAnnouncement(prev, payload));
      notify('Duyuru yayınlandı', payload.title);
    },
    [notify]
  );

  const markAnnouncementRead = useCallback(
    (announcementId: string) => {
      if (!currentUser) return;
      setState((prev) => dataService.markAnnouncementRead(prev, announcementId, currentUser.id));
      notify('Okundu onayı kaydedildi');
    },
    [currentUser, notify]
  );

  const assignSubstitution = useCallback(
    (lessonId: string, substituteTeacherId: string | undefined, note?: string) => {
      setState((prev) => dataService.assignSubstitution(prev, lessonId, substituteTeacherId, note));
      notify(
        substituteTeacherId ? 'İkame öğretmen atandı' : 'İkame ataması kaldırıldı',
        substituteTeacherId ? 'İlgili öğretmenin ekranına bildirim iletildi.' : undefined
      );
    },
    [notify]
  );

  const createWorkOrder = useCallback(
    (payload: Omit<WorkOrder, 'id' | 'createdAt' | 'updatedAt' | 'status'>) => {
      setState((prev) => dataService.createWorkOrder(prev, payload));
      notify('İş emri oluşturuldu', payload.title);
    },
    [notify]
  );

  const updateWorkOrder = useCallback(
    (
      orderId: string,
      patch: { status?: TaskStatus; assignedToId?: string; assignedToName?: string; closingNote?: string }
    ) => {
      setState((prev) => dataService.updateWorkOrder(prev, orderId, patch));
      notify('İş emri güncellendi', patch.status ? `Durum: ${patch.status}` : undefined);
    },
    [notify]
  );

  const createRequest = useCallback(
    (payload: Omit<SchoolRequest, 'id' | 'createdAt' | 'status' | 'timeline'>) => {
      setState((prev) => dataService.createRequest(prev, payload));
      notify('Talep iletildi', payload.title);
    },
    [notify]
  );

  const updateRequestStatus = useCallback(
    (requestId: string, status: RequestStatus, note?: string) => {
      if (!currentUser) return;
      setState((prev) =>
        dataService.updateRequestStatus(prev, requestId, status, currentUser.name, note)
      );
      notify('Talep güncellendi', `Yeni durum: ${status}`);
    },
    [currentUser, notify]
  );

  const createMeeting = useCallback(
    (payload: {
      title: string;
      group: string;
      date: string;
      time: string;
      location: string;
      agenda: string[];
    }) => {
      if (!currentUser) return;
      setState((prev) =>
        dataService.createMeeting(prev, { ...payload, organizerName: currentUser.name })
      );
      notify('Toplantı oluşturuldu', payload.title);
    },
    [currentUser, notify]
  );

  const toggleMeetingAction = useCallback((meetingId: string, actionId: string) => {
    setState((prev) => dataService.toggleMeetingAction(prev, meetingId, actionId));
  }, []);

  const addMeetingDecision = useCallback(
    (meetingId: string, decision: string) => {
      setState((prev) => dataService.addMeetingDecision(prev, meetingId, decision));
      notify('Karar notu eklendi');
    },
    [notify]
  );

  const triggerSafetyAlert = useCallback(
    (location: SafetyLocation, note?: string) => {
      if (!currentUser) return;
      setState((prev) => dataService.triggerSafetyAlert(prev, { location, note, user: currentUser }));
      notify('ACİL GÜVENLİK ÇAĞRISI İLETİLDİ', `${location} — İdare ve güvenlik bilgilendirildi.`);
    },
    [currentUser, notify]
  );

  const updateSafetyAlert = useCallback(
    (alertId: string, status: SafetyStatus, resolutionNote?: string) => {
      if (!currentUser) return;
      setState((prev) =>
        dataService.updateSafetyAlert(prev, alertId, status, currentUser.name, resolutionNote)
      );
      notify('Güvenlik çağrısı güncellendi', `Durum: ${status}`);
    },
    [currentUser, notify]
  );

  const sendMessage = useCallback(
    (channelId: string, text: string) => {
      if (!currentUser) return;
      setState((prev) => dataService.sendMessage(prev, channelId, currentUser, text));
    },
    [currentUser]
  );

  const openDirectChannel = useCallback(
    (targetUser: User): string => {
      if (!currentUser) return '';
      const result = dataService.ensureDirectChannel(state, currentUser, targetUser);
      if (result.state !== state) {
        setState(result.state);
      }
      return result.channelId;
    },
    [currentUser, state]
  );

  return (
    <AppContext.Provider
      value={{
        state,
        currentUser,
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
        loginAsUser,
        logout,
        updatePreferences,
        cycleTheme,
        resetDemoData,
        createAnnouncement,
        markAnnouncementRead,
        assignSubstitution,
        createWorkOrder,
        updateWorkOrder,
        createRequest,
        updateRequestStatus,
        createMeeting,
        toggleMeetingAction,
        addMeetingDecision,
        triggerSafetyAlert,
        updateSafetyAlert,
        sendMessage,
        openDirectChannel,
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
