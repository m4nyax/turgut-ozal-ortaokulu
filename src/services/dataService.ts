import { createInitialSeedState } from '@/data/seed';
import {
  Announcement,
  AppPreferences,
  AppState,
  ChatMessage,
  RequestStatus,
  SafetyAlert,
  SafetyLocation,
  SafetyStatus,
  SchoolRequest,
  TaskStatus,
  User,
  WorkOrder,
} from '@/types';

const STORAGE_KEY = 'too_app_state_v1';
const PREFS_KEY = 'too_app_prefs_v1';
const SESSION_KEY = 'too_active_user_id_v1';

export const DEFAULT_PREFERENCES: AppPreferences = {
  theme: 'system',
  notificationsEnabled: true,
  notificationSound: true,
  compactMode: false,
  reducedMotion: false,
  sidebarDefaultCollapsed: false,
  pwaGuideDismissed: false,
};

/**
 * Backend-Ready Repository Abstraction
 * Phase 1: LocalStorageRepository (Mock-First)
 * Phase 2: Can be swapped with SupabaseRepository or FirebaseRepository without touching UI components.
 */
export interface DataRepository {
  getState(): AppState;
  saveState(state: AppState): void;
  resetState(): AppState;
  getPreferences(): AppPreferences;
  savePreferences(prefs: AppPreferences): void;
  getSessionUserId(): string | null;
  setSessionUserId(userId: string | null): void;
}

class LocalStorageRepository implements DataRepository {
  getState(): AppState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppState;
        if (parsed && Array.isArray(parsed.users) && parsed.users.length > 0) {
          return parsed;
        }
      }
    } catch {
      // fallback to seed
    }
    const seed = createInitialSeedState();
    this.saveState(seed);
    return seed;
  }

  saveState(state: AppState): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }

  resetState(): AppState {
    const seed = createInitialSeedState();
    this.saveState(seed);
    return seed;
  }

  getPreferences(): AppPreferences {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) };
      }
    } catch {
      // ignore
    }
    return DEFAULT_PREFERENCES;
  }

  savePreferences(prefs: AppPreferences): void {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
      localStorage.setItem('too_theme_pref', prefs.theme);
    } catch {
      // ignore
    }
  }

  getSessionUserId(): string | null {
    try {
      return localStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  }

  setSessionUserId(userId: string | null): void {
    try {
      if (userId) {
        localStorage.setItem(SESSION_KEY, userId);
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }
}

const repo: DataRepository = new LocalStorageRepository();

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export const dataService = {
  loadState: (): AppState => repo.getState(),
  resetAllData: (): AppState => repo.resetState(),
  loadPreferences: (): AppPreferences => repo.getPreferences(),
  savePreferences: (prefs: AppPreferences): void => repo.savePreferences(prefs),
  getSessionUserId: (): string | null => repo.getSessionUserId(),
  setSessionUserId: (id: string | null): void => repo.setSessionUserId(id),

  authenticate(email: string, password: string):
    | { status: 'authenticated'; user: User }
    | { status: 'select_role'; adminEmail: string }
    | { status: 'invalid_password' }
    | { status: 'not_found' } {
    const normalized = email.trim().toLowerCase();
    const pass = password.trim();

    // Master Admin Account -> opens Role Selection Screen
    if (normalized === 'sayinenes66123@gmail.com') {
      if (pass === 'me09042007') {
        return { status: 'select_role', adminEmail: normalized };
      }
      return { status: 'invalid_password' };
    }

    const state = repo.getState();
    const match = state.users.find(
      (u) => u.email.toLowerCase() === normalized && u.role !== 'parent' && u.active
    );
    if (match) return { status: 'authenticated', user: match };
    // Allow demo email login even with shortened prefix
    if (normalized.includes('mudur')) {
      const u = state.users.find((x) => x.role === 'principal');
      if (u) return { status: 'authenticated', user: u };
    }
    if (normalized.includes('idare')) {
      const u = state.users.find((x) => x.role === 'admin');
      if (u) return { status: 'authenticated', user: u };
    }
    if (normalized.includes('ogretmen')) {
      const u = state.users.find((x) => x.role === 'teacher');
      if (u) return { status: 'authenticated', user: u };
    }
    return { status: 'not_found' };
  },

  createAnnouncement(
    state: AppState,
    payload: Omit<Announcement, 'id' | 'createdAt' | 'readBy' | 'targetUserIds'>
  ): AppState {
    const targetUserIds = state.users
      .filter((u) => {
        if (u.role === 'parent') return false;
        if (payload.audience === 'all') return true;
        if (payload.audience === 'admin') return u.role === 'principal' || u.role === 'admin';
        if (payload.audience === 'teachers') return u.role === 'principal' || u.role === 'admin' || u.role === 'teacher';
        if (payload.audience === 'staff') return u.role === 'principal' || u.role === 'admin' || u.role === 'staff';
        if (payload.audience === 'department') return u.role === 'principal' || u.role === 'admin' || u.role === 'teacher';
        return true;
      })
      .map((u) => u.id);

    const next: Announcement = {
      ...payload,
      id: uid('ann'),
      createdAt: new Date().toISOString(),
      readBy: [payload.authorId],
      targetUserIds,
    };

    const updated: AppState = {
      ...state,
      announcements: [next, ...state.announcements],
    };
    repo.saveState(updated);
    return updated;
  },

  markAnnouncementRead(state: AppState, announcementId: string, userId: string): AppState {
    const updated: AppState = {
      ...state,
      announcements: state.announcements.map((a) =>
        a.id === announcementId && !a.readBy.includes(userId)
          ? { ...a, readBy: [...a.readBy, userId] }
          : a
      ),
    };
    repo.saveState(updated);
    return updated;
  },

  assignSubstitution(
    state: AppState,
    lessonId: string,
    substituteTeacherId: string | undefined,
    note?: string
  ): AppState {
    const updated: AppState = {
      ...state,
      lessons: state.lessons.map((l) =>
        l.id === lessonId
          ? {
              ...l,
              substituteTeacherId,
              substitutionNote: substituteTeacherId ? note || 'İdare tarafından ikame atandı' : undefined,
            }
          : l
      ),
    };
    repo.saveState(updated);
    return updated;
  },

  createWorkOrder(
    state: AppState,
    payload: Omit<WorkOrder, 'id' | 'createdAt' | 'updatedAt' | 'status'>
  ): AppState {
    const now = new Date().toISOString();
    const order: WorkOrder = {
      ...payload,
      id: uid('wo'),
      status: payload.assignedToId ? 'Atandı' : 'Açık',
      createdAt: now,
      updatedAt: now,
    };
    const updated: AppState = {
      ...state,
      workOrders: [order, ...state.workOrders],
    };
    repo.saveState(updated);
    return updated;
  },

  updateWorkOrder(
    state: AppState,
    orderId: string,
    patch: { status?: TaskStatus; assignedToId?: string; assignedToName?: string; closingNote?: string }
  ): AppState {
    const updated: AppState = {
      ...state,
      workOrders: state.workOrders.map((wo) =>
        wo.id === orderId
          ? {
              ...wo,
              ...patch,
              updatedAt: new Date().toISOString(),
            }
          : wo
      ),
    };
    repo.saveState(updated);
    return updated;
  },

  createRequest(
    state: AppState,
    payload: Omit<SchoolRequest, 'id' | 'createdAt' | 'status' | 'timeline'>
  ): AppState {
    const now = new Date().toISOString();
    const req: SchoolRequest = {
      ...payload,
      id: uid('req'),
      status: 'Bekliyor',
      createdAt: now,
      timeline: [
        {
          status: 'Bekliyor',
          note: 'Talep oluşturuldu',
          actorName: payload.requesterName,
          timestamp: now,
        },
      ],
    };
    const updated: AppState = {
      ...state,
      requests: [req, ...state.requests],
    };
    repo.saveState(updated);
    return updated;
  },

  updateRequestStatus(
    state: AppState,
    requestId: string,
    status: RequestStatus,
    actorName: string,
    note?: string
  ): AppState {
    const now = new Date().toISOString();
    const updated: AppState = {
      ...state,
      requests: state.requests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status,
              reviewerNote: note || r.reviewerNote,
              timeline: [
                ...r.timeline,
                {
                  status,
                  note: note || `Durum "${status}" olarak güncellendi`,
                  actorName,
                  timestamp: now,
                },
              ],
            }
          : r
      ),
    };
    repo.saveState(updated);
    return updated;
  },

  createMeeting(
    state: AppState,
    payload: {
      title: string;
      group: string;
      date: string;
      time: string;
      location: string;
      agenda: string[];
      organizerName: string;
    }
  ): AppState {
    const meeting = {
      id: uid('meet'),
      title: payload.title.trim(),
      group: payload.group.trim(),
      date: payload.date.trim(),
      time: payload.time.trim(),
      location: payload.location.trim(),
      status: 'Yaklaşan' as const,
      organizerName: payload.organizerName,
      agenda: payload.agenda.filter((a) => a.trim().length > 0),
      decisions: [],
      actionItems: [],
    };
    const updated: AppState = {
      ...state,
      meetings: [meeting, ...state.meetings],
    };
    repo.saveState(updated);
    return updated;
  },

  toggleMeetingAction(state: AppState, meetingId: string, actionId: string): AppState {
    const updated: AppState = {
      ...state,
      meetings: state.meetings.map((m) =>
        m.id === meetingId
          ? {
              ...m,
              actionItems: m.actionItems.map((ai) =>
                ai.id === actionId ? { ...ai, completed: !ai.completed } : ai
              ),
            }
          : m
      ),
    };
    repo.saveState(updated);
    return updated;
  },

  addMeetingDecision(state: AppState, meetingId: string, decision: string): AppState {
    const trimmed = decision.trim();
    if (!trimmed) return state;
    const updated: AppState = {
      ...state,
      meetings: state.meetings.map((m) =>
        m.id === meetingId ? { ...m, decisions: [...m.decisions, trimmed] } : m
      ),
    };
    repo.saveState(updated);
    return updated;
  },

  triggerSafetyAlert(
    state: AppState,
    payload: { location: SafetyLocation; note?: string; user: User }
  ): AppState {
    const now = new Date().toISOString();
    const alert: SafetyAlert = {
      id: uid('safe'),
      location: payload.location,
      note: payload.note?.trim() || undefined,
      triggeredById: payload.user.id,
      triggeredByName: payload.user.name,
      triggeredByTitle: payload.user.title,
      status: 'Aktif',
      createdAt: now,
      updatedAt: now,
    };
    const updated: AppState = {
      ...state,
      safetyAlerts: [alert, ...state.safetyAlerts],
    };
    repo.saveState(updated);
    return updated;
  },

  updateSafetyAlert(
    state: AppState,
    alertId: string,
    status: SafetyStatus,
    responderName: string,
    resolutionNote?: string
  ): AppState {
    const updated: AppState = {
      ...state,
      safetyAlerts: state.safetyAlerts.map((a) =>
        a.id === alertId
          ? {
              ...a,
              status,
              responderName,
              resolutionNote: resolutionNote || a.resolutionNote,
              updatedAt: new Date().toISOString(),
            }
          : a
      ),
    };
    repo.saveState(updated);
    return updated;
  },

  sendMessage(state: AppState, channelId: string, sender: User, text: string): AppState {
    const trimmed = text.trim();
    if (!trimmed) return state;
    const msg: ChatMessage = {
      id: uid('msg'),
      senderId: sender.id,
      senderName: sender.name,
      senderTitle: sender.title,
      text: trimmed,
      timestamp: new Date().toISOString(),
    };
    const updated: AppState = {
      ...state,
      channels: state.channels.map((ch) =>
        ch.id === channelId ? { ...ch, messages: [...ch.messages, msg] } : ch
      ),
    };
    repo.saveState(updated);
    return updated;
  },

  ensureDirectChannel(state: AppState, currentUser: User, targetUser: User): { state: AppState; channelId: string } {
    const existing = state.channels.find(
      (c) =>
        c.type === 'direct' &&
        c.participantIds.includes(currentUser.id) &&
        c.participantIds.includes(targetUser.id)
    );
    if (existing) return { state, channelId: existing.id };

    const newChannel = {
      id: uid('ch'),
      name: `${targetUser.name} (${targetUser.title})`,
      type: 'direct' as const,
      description: 'Doğrudan resmi iletişim',
      participantIds: [currentUser.id, targetUser.id],
      messages: [],
    };
    const updated: AppState = {
      ...state,
      channels: [newChannel, ...state.channels],
    };
    repo.saveState(updated);
    return { state: updated, channelId: newChannel.id };
  },
};
