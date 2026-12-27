import {
  Announcement,
  AppPreferences,
  AppState,
  BellPeriod,
  DayOfWeek,
  ExamPanelState,
  ExamSlot,
  ExamTerm,
  ExamTrackingFlags,
  ExamTrackingStatus,
  PermissionKey,
  PublicExamScheduleDTO,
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
  User,
  UserRole,
  WorkOrder,
} from '@/types';

const TOKEN_KEY = 'too_auth_token_v2';
const PREFS_KEY = 'too_app_prefs_v2';

export const DEFAULT_PREFERENCES: AppPreferences = {
  theme: 'system',
  fontScale: 'normal',
  notificationsEnabled: true,
  notificationSound: true,
  compactMode: false,
  reducedMotion: false,
  sidebarDefaultCollapsed: false,
  pwaGuideDismissed: false,
};

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function loadPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return DEFAULT_PREFERENCES;
}

export function savePreferences(prefs: AppPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    localStorage.setItem('too_theme_pref', prefs.theme);
  } catch {
    // ignore
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Sunucu hatası (${res.status})`);
  }
  return data as T;
}

export const apiClient = {
  login: (email: string, password: string) =>
    request<{ token: string; user: User; requiresRoleSelect: boolean; state: AppState }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password }) }
    ),

  selectAdminRole: (role: UserRole, staffType?: StaffType) =>
    request<{ token: string; user: User; state: AppState }>('/api/auth/select-role', {
      method: 'POST',
      body: JSON.stringify({ role, staffType }),
    }),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  getState: () => request<{ user: User; state: AppState }>('/api/state'),

  // Unauthenticated Public Student/Parent Exam Schedule
  getPublicExamSchedule: (publicCode: string) =>
    request<PublicExamScheduleDTO>(`/api/public/exam-schedule/${encodeURIComponent(publicCode)}`),

  // Push notifications
  getVapidPublicKey: () => request<{ publicKey: string }>('/api/push/public-key'),
  subscribePush: (subscription: PushSubscriptionJSON) =>
    request<{ ok: boolean }>('/api/push/subscribe', {
      method: 'POST',
      body: JSON.stringify({ subscription }),
    }),
  sendTestPush: () => request<{ ok: boolean }>('/api/push/test', { method: 'POST' }),

  // Users & Dynamic RBAC
  createUser: (payload: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    staffType?: StaffType;
    title: string;
    branch?: string;
    shift?: string;
    room?: string;
    extraPermissions?: PermissionKey[];
    customResponsibilities?: string[];
    canInvigilate?: boolean;
    exemptReason?: string;
    maxDailyExams?: number;
  }) => request<{ user: User }>('/api/users', { method: 'POST', body: JSON.stringify(payload) }),

  updateUser: (id: string, patch: Partial<User> & { password?: string }) =>
    request<{ user: User }>(`/api/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  updateRolePermissions: (rolePermissions: RolePermissionMatrix) =>
    request<{ rolePermissions: RolePermissionMatrix }>('/api/role-permissions', {
      method: 'PUT',
      body: JSON.stringify({ rolePermissions }),
    }),

  updateBellSchedule: (bellSchedule: BellPeriod[]) =>
    request<{ bellSchedule: BellPeriod[] }>('/api/bell-schedule', {
      method: 'PUT',
      body: JSON.stringify({ bellSchedule }),
    }),

  // Announcements
  createAnnouncement: (
    payload: Omit<Announcement, 'id' | 'createdAt' | 'readBy' | 'targetUserIds' | 'authorId' | 'authorName' | 'authorTitle'>
  ) => request('/api/announcements', { method: 'POST', body: JSON.stringify(payload) }),

  markAnnouncementRead: (id: string) =>
    request(`/api/announcements/${id}/read`, { method: 'POST' }),

  deleteAnnouncement: (id: string) =>
    request<{ ok: boolean }>(`/api/announcements/${id}`, { method: 'DELETE' }),

  // Schedule, Bilsa import, Substitutions, Duties, Duty Logs, DYK
  createLesson: (payload: {
    day: DayOfWeek;
    period: number;
    timeRange: string;
    className: string;
    subject: string;
    teacherId: string;
    room: string;
  }) => request('/api/lessons', { method: 'POST', body: JSON.stringify(payload) }),

  importLessons: (
    lessons: {
      day: DayOfWeek;
      period: number;
      timeRange: string;
      className: string;
      subject: string;
      teacherId: string;
      room: string;
    }[],
    replaceExisting: boolean
  ) =>
    request<{ count: number }>('/api/lessons/import', {
      method: 'POST',
      body: JSON.stringify({ lessons, replaceExisting }),
    }),

  deleteLesson: (id: string) => request(`/api/lessons/${id}`, { method: 'DELETE' }),

  assignSubstitution: (lessonId: string, substituteTeacherId?: string, note?: string) =>
    request(`/api/lessons/${lessonId}/substitute`, {
      method: 'PATCH',
      body: JSON.stringify({ substituteTeacherId, note }),
    }),

  createDuty: (payload: {
    day: DayOfWeek;
    location: string;
    timeRange: string;
    userId: string;
    roleLabel: string;
  }) => request('/api/duties', { method: 'POST', body: JSON.stringify(payload) }),

  deleteDuty: (id: string) => request(`/api/duties/${id}`, { method: 'DELETE' }),

  createDutyLog: (payload: {
    dutyId?: string;
    location: string;
    status: 'ok' | 'issue';
    note?: string;
    qrVerified?: boolean;
  }) => request('/api/duty-logs', { method: 'POST', body: JSON.stringify(payload) }),

  createDykCourse: (payload: {
    title: string;
    grade: string;
    day: string;
    timeRange: string;
    room: string;
    teacherId: string;
    note?: string;
  }) => request('/api/dyk', { method: 'POST', body: JSON.stringify(payload) }),

  deleteDykCourse: (id: string) => request(`/api/dyk/${id}`, { method: 'DELETE' }),

  // Work Orders
  createWorkOrder: (
    payload: Omit<WorkOrder, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'createdById' | 'createdByName'>
  ) => request('/api/work-orders', { method: 'POST', body: JSON.stringify(payload) }),

  updateWorkOrder: (
    id: string,
    patch: { status?: TaskStatus; assignedToId?: string; assignedToName?: string; closingNote?: string; qrVerified?: boolean }
  ) => request(`/api/work-orders/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),

  deleteWorkOrder: (id: string) =>
    request<{ ok: boolean }>(`/api/work-orders/${id}`, { method: 'DELETE' }),

  // Requests
  createRequest: (
    payload: Omit<SchoolRequest, 'id' | 'createdAt' | 'status' | 'timeline' | 'requesterId' | 'requesterName' | 'requesterTitle'>
  ) => request('/api/requests', { method: 'POST', body: JSON.stringify(payload) }),

  updateRequestStatus: (id: string, status: RequestStatus, note?: string) =>
    request(`/api/requests/${id}`, { method: 'PATCH', body: JSON.stringify({ status, note }) }),

  // Meetings
  createMeeting: (payload: {
    title: string;
    group: string;
    date: string;
    time: string;
    location: string;
    agenda: string[];
  }) => request('/api/meetings', { method: 'POST', body: JSON.stringify(payload) }),

  updateMeetingStatus: (id: string, status: 'Yaklaşan' | 'Tamamlandı') =>
    request(`/api/meetings/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  deleteMeeting: (id: string) =>
    request<{ ok: boolean }>(`/api/meetings/${id}`, { method: 'DELETE' }),

  addMeetingDecision: (id: string, decision: string) =>
    request(`/api/meetings/${id}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    }),

  toggleOrAddMeetingAction: (id: string, payload: { actionId?: string; text?: string; ownerName?: string }) =>
    request(`/api/meetings/${id}/action`, { method: 'POST', body: JSON.stringify(payload) }),

  // Safety & Visitors
  triggerSafetyAlert: (location: SafetyLocation, note?: string) =>
    request('/api/safety', { method: 'POST', body: JSON.stringify({ location, note }) }),

  updateSafetyAlert: (id: string, status: SafetyStatus, resolutionNote?: string) =>
    request(`/api/safety/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, resolutionNote }),
    }),

  createVisitor: (payload: { fullName: string; visitingPerson: string; reason: string }) =>
    request('/api/visitors', { method: 'POST', body: JSON.stringify(payload) }),

  checkoutVisitor: (id: string) =>
    request(`/api/visitors/${id}/checkout`, { method: 'PATCH' }),

  // Messages
  openDirectChannel: (targetUserId: string) =>
    request<{ channel: { id: string } }>('/api/channels/direct', {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    }),

  sendMessage: (channelId: string, text: string) =>
    request(`/api/channels/${channelId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  // QR Approvals & Deep-Link Tokens
  createQrToken: (payload: {
    kind: QrTokenKind;
    targetId?: string;
    locationName?: string;
    persistent?: boolean;
    reuseExisting?: boolean;
    label: string;
  }) =>
    request<{ qrToken: QrToken }>('/api/qr/create', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  ensureQrTokensBatch: (
    items: {
      kind: QrTokenKind;
      targetId?: string;
      locationName?: string;
      persistent?: boolean;
      label: string;
    }[]
  ) =>
    request<{ qrTokens: QrToken[] }>('/api/qr/ensure-batch', {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),

  deleteQrToken: (id: string) =>
    request<{ ok: boolean }>(`/api/qr/${id}`, {
      method: 'DELETE',
    }),

  verifyQrCode: (code: string) =>
    request<QrVerifyResponse>('/api/qr/verify', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),

  // Exam Panel (Sınav Panosu — granular & real-time synced)
  saveExamPanel: (examPanel: ExamPanelState, notifyMessage?: string) =>
    request<{ examPanel: ExamPanelState }>('/api/exam-panel', {
      method: 'PUT',
      body: JSON.stringify({ examPanel, notifyMessage }),
    }),

  updateExamAvailability: (unavailableKeys: string[], teacherId?: string) =>
    request<{ availability: Record<string, string[]> }>('/api/exams/availability', {
      method: 'PUT',
      body: JSON.stringify({ teacherId, unavailableKeys }),
    }),

  updateExamTracking: (
    slotId: string,
    payload: { flagsPatch?: Partial<ExamTrackingFlags>; trackingStatus?: ExamTrackingStatus }
  ) =>
    request<{ slot: ExamSlot }>(`/api/exams/slots/${slotId}/tracking`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  publishExamTerm: (termId: string) =>
    request<{ term: ExamTerm; examPanel: ExamPanelState }>(`/api/exams/terms/${termId}/publish`, {
      method: 'POST',
    }),

  syncExamsFromSchedule: () =>
    request<{
      addedClasses: number;
      addedRooms: number;
      addedCourses: number;
      examPanel: ExamPanelState;
    }>('/api/exams/sync-from-schedule', { method: 'POST' }),
};
