import {
  Announcement,
  AnnouncementAudience,
  AppPreferences,
  AppState,
  AuditLogEntry,
  BellConfig,
  BellPeriod,
  BepPlanRecord,
  ChatMessage,
  ChatMessageReply,
  CleaningCheckItem,
  CleanlinessScore,
  CommitteeKind,
  DayOfWeek,
  DutySlot,
  DutyStudentAssignment,
  EkDersAdjustment,
  EkDersTeacherRow,
  ExamPanelState,
  ExamSlot,
  ExamTerm,
  ExamTrackingFlags,
  ExamTrackingStatus,
  FacilityKind,
  FacilityReservation,
  LessonAttendanceRecord,
  LessonSlot,
  LgsStudentResult,
  LgsTrialExam,
  LibraryBook,
  LibraryLoan,
  Meeting,
  MessageChannel,
  ParentAccessCode,
  ParentAppointment,
  ParentAppointmentStatus,
  PdrCategory,
  PdrConfidentialSession,
  PdrReferral,
  PdrReferralStatus,
  PermissionKey,
  PreschoolMenuDay,
  PreschoolPickupRecord,
  PublicExamScheduleDTO,
  PublicParentPortalDTO,
  PublicTvBoardDTO,
  QrToken,
  QrTokenKind,
  QrVerifyResponse,
  RequestStatus,
  RolePermissionMatrix,
  SafetyLocation,
  SafetyStatus,
  ScheduleStudioState,
  SchoolBusRoute,
  SchoolCommittee,
  SchoolFacility,
  SchoolPoll,
  SchoolRequest,
  ShiftKind,
  SpecialDayEvent,
  StaffType,
  StorageStatsDTO,
  StudentOperationalLog,
  StudentOperationalLogType,
  StudentRecord,
  SubstitutionSuggestionSlot,
  TaskStatus,
  TeacherOfficeHour,
  User,
  UserRole,
  WorkOrder,
  AbsenceLetterRecord,
  MonthlyInspectionRecord,
  IsgAssetRecord,
  BehaviorCaseRecord,
  AdminCalendarTask,
  LostItemRecord,
  PhoneCustodyRecord,
  InventoryAssetRecord,
  TextbookStockRecord,
  SchoolTripRecord,
  SocialActivityRecord,
  ExamOutcomeAnalysis,
  TermClosureCheck,
  ShiftHandoverNote,
  ElectiveChoiceRecord,
  PrintJobRecord,
  SupplyStockRecord,
  ClassroomMarkRecord,
  SchoolTournament,
  StaffCertificateRecord,
} from '@/types';

const TOKEN_KEY = 'too_auth_token_v2';
const PREFS_KEY = 'too_app_prefs_v2';

export const DEFAULT_PREFERENCES: AppPreferences = {
  theme: 'system',
  accentTheme: 'lime',
  fontScale: 'normal',
  notificationsEnabled: true,
  notificationSound: true,
  compactMode: false,
  reducedMotion: false,
  sidebarDefaultCollapsed: false,
  pwaGuideDismissed: false,
  onboardingCompleted: false,
  notificationPromptDismissed: false,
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
    localStorage.setItem('too_accent_pref', prefs.accentTheme || 'lime');
  } catch {
    // ignore
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const enc = (v: string) => encodeURIComponent(v);

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 25000);
  let res: Response;
  try {
    res = await fetch(path, { ...options, headers, signal: options.signal ?? controller.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('Sunucu yanıt vermedi (zaman aşımı). Lütfen bağlantınızı kontrol edin.', 0);
    }
    throw new ApiError('Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edin.', 0);
  } finally {
    window.clearTimeout(timeoutId);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.error || `Sunucu hatası (${res.status})`, res.status);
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
    request<{ ok: boolean; token?: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  logout: (endpoint?: string) =>
    request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ endpoint }),
    }),

  getState: () => request<{ user: User; state: AppState }>('/api/state'),

  // Unauthenticated Public Student/Parent Exam Schedule
  getPublicExamSchedule: (publicCode: string) =>
    request<PublicExamScheduleDTO>(`/api/public/exam-schedule/${enc(publicCode)}`),

  // Push notifications
  getVapidPublicKey: () => request<{ publicKey: string }>('/api/push/public-key'),
  subscribePush: (subscription: PushSubscriptionJSON) =>
    request<{ ok: boolean }>('/api/push/subscribe', {
      method: 'POST',
      body: JSON.stringify({ subscription }),
    }),
  unsubscribePush: (endpoint?: string) =>
    request<{ ok: boolean }>('/api/push/unsubscribe', {
      method: 'POST',
      body: JSON.stringify({ endpoint }),
    }),
  sendTestPush: () => request<{ ok: boolean; sent?: number }>('/api/push/test', { method: 'POST' }),

  // Users & Dynamic RBAC (supports multi-branch `branches`)
  createUser: (payload: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    staffType?: StaffType;
    title: string;
    branch?: string;
    branches?: string[];
    shift?: string;
    room?: string;
    extraPermissions?: PermissionKey[];
    customResponsibilities?: string[];
    canInvigilate?: boolean;
    exemptReason?: string;
    maxDailyExams?: number;
  }) => request<{ user: User }>('/api/users', { method: 'POST', body: JSON.stringify(payload) }),

  updateUser: (id: string, patch: Partial<User> & { password?: string }) =>
    request<{ user: User }>(`/api/users/${enc(id)}`, {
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

  updateAnnouncement: (id: string, patch: { title?: string; content?: string; priority?: 'normal' | 'urgent' }) =>
    request<{ announcement: Announcement }>(`/api/announcements/${enc(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  markAnnouncementRead: (id: string) =>
    request(`/api/announcements/${enc(id)}/read`, { method: 'POST' }),

  deleteAnnouncement: (id: string) =>
    request<{ ok: boolean }>(`/api/announcements/${enc(id)}`, { method: 'DELETE' }),

  // Schedule, Bilsa import, Substitutions, Duties, Duty Logs, DYK
  createLesson: (payload: {
    day: DayOfWeek;
    period: number;
    shift?: ShiftKind;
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
      shift?: ShiftKind;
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
    shift?: ShiftKind;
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

  // Drag-and-Drop Lesson Schedule Studio Atomic Save
  saveScheduleStudio: (payload: {
    scheduleStudio?: ScheduleStudioState;
    lessons?: LessonSlot[];
    bellSchedule?: BellPeriod[];
    duties?: DutySlot[];
    notifyMessage?: string;
  }) =>
    request<{
      scheduleStudio: ScheduleStudioState;
      lessons: LessonSlot[];
      bellSchedule: BellPeriod[];
      duties: DutySlot[];
    }>('/api/schedule-studio', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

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

  resubmitRequest: (
    id: string,
    payload: {
      title?: string;
      description?: string;
      dateRange?: string;
      quantity?: string;
      attachmentName?: string;
      attachmentDataUrl?: string;
      attachmentMime?: string;
    }
  ) => request(`/api/requests/${enc(id)}/resubmit`, { method: 'PATCH', body: JSON.stringify(payload) }),

  deleteRequest: (id: string) =>
    request<{ ok: boolean }>(`/api/requests/${enc(id)}`, { method: 'DELETE' }),

  updateRequestStatus: (id: string, status: RequestStatus, note?: string) =>
    request(`/api/requests/${enc(id)}`, { method: 'PATCH', body: JSON.stringify({ status, note }) }),

  // Meetings & ŞÖK Student Notes
  createMeeting: (payload: {
    title: string;
    group: string;
    targetClassName?: string;
    date: string;
    time: string;
    location: string;
    agenda: string[];
  }) => request<{ meeting: Meeting }>('/api/meetings', { method: 'POST', body: JSON.stringify(payload) }),

  updateMeetingStatus: (id: string, status: 'Yaklaşan' | 'Tamamlandı', targetClassName?: string) =>
    request<{ meeting: Meeting }>(`/api/meetings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(targetClassName !== undefined ? { targetClassName } : {}) }),
    }),

  deleteMeeting: (id: string) =>
    request<{ ok: boolean }>(`/api/meetings/${id}`, { method: 'DELETE' }),

  addMeetingDecision: (id: string, decision: string) =>
    request(`/api/meetings/${id}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    }),

  toggleOrAddMeetingAction: (id: string, payload: { actionId?: string; text?: string; ownerName?: string }) =>
    request(`/api/meetings/${id}/action`, { method: 'POST', body: JSON.stringify(payload) }),

  addMeetingStudentNote: (meetingId: string, studentId: string, note: string) =>
    request<{ meeting: Meeting }>(`/api/meetings/${meetingId}/student-notes`, {
      method: 'POST',
      body: JSON.stringify({ studentId, note }),
    }),

  deleteMeetingStudentNote: (meetingId: string, noteId: string) =>
    request<{ meeting: Meeting }>(`/api/meetings/${meetingId}/student-notes/${noteId}`, {
      method: 'DELETE',
    }),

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

  // Next-Gen Messaging (Principal Channels, Role Permissions, Typing, Reply, 30s Edit, Delete)
  createChannel: (payload: {
    name: string;
    description?: string;
    readRoles: UserRole[];
    writeRoles: UserRole[];
  }) =>
    request<{ channel: MessageChannel }>('/api/channels', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateChannel: (
    channelId: string,
    patch: {
      name?: string;
      description?: string;
      readRoles?: UserRole[];
      writeRoles?: UserRole[];
    }
  ) =>
    request<{ channel: MessageChannel }>(`/api/channels/${channelId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteChannel: (channelId: string) =>
    request<{ ok: boolean }>(`/api/channels/${channelId}`, {
      method: 'DELETE',
    }),

  markChannelRead: (channelId: string) =>
    request<{ ok: boolean }>(`/api/channels/${channelId}/read`, {
      method: 'POST',
    }),

  sendTyping: (channelId: string, isTyping = true) =>
    request<{ ok: boolean }>(`/api/channels/${channelId}/typing`, {
      method: 'POST',
      body: JSON.stringify({ isTyping }),
    }),

  openDirectChannel: (targetUserId: string) =>
    request<{ channel: { id: string } }>('/api/channels/direct', {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    }),

  sendMessage: (channelId: string, text: string, replyTo?: ChatMessageReply) =>
    request<{ message: ChatMessage }>(`/api/channels/${channelId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ text, replyTo }),
    }),

  editMessage: (channelId: string, msgId: string, text: string) =>
    request<{ message: ChatMessage }>(`/api/channels/${channelId}/messages/${msgId}`, {
      method: 'PATCH',
      body: JSON.stringify({ text }),
    }),

  deleteMessage: (channelId: string, msgId: string) =>
    request<{ ok: boolean }>(`/api/channels/${channelId}/messages/${msgId}`, {
      method: 'DELETE',
    }),

  // Class Student Roster, 10-Second Attendance & Quick Student Slips (KVKK)
  upsertStudents: (
    students: {
      studentNo: string;
      fullName: string;
      className: string;
      grade?: string;
      gender?: 'K' | 'E';
      frontRowPreferred?: boolean;
      specialNeedsNote?: string;
      parentContactNote?: string;
    }[]
  ) =>
    request<{ added: number; updated: number; total: number }>('/api/students', {
      method: 'POST',
      body: JSON.stringify({ students }),
    }),

  updateStudent: (
    id: string,
    patch: Partial<
      Pick<
        StudentRecord,
        | 'studentNo'
        | 'fullName'
        | 'className'
        | 'gender'
        | 'frontRowPreferred'
        | 'specialNeedsNote'
        | 'parentContactNote'
      >
    >
  ) =>
    request<{ student: StudentRecord }>(`/api/students/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteStudent: (id: string) =>
    request<{ ok: boolean }>(`/api/students/${id}`, {
      method: 'DELETE',
    }),

  clearClassStudents: (className: string) =>
    request<{ ok: boolean }>('/api/students/clear-class', {
      method: 'POST',
      body: JSON.stringify({ className }),
    }),

  saveAttendance: (payload: {
    date: string;
    day: string;
    period: number;
    className: string;
    subject: string;
    kind: 'lesson' | 'dyk';
    sourceId?: string;
    absentStudentIds: string[];
    lateStudentIds: string[];
    excusedStudentIds: string[];
    note?: string;
  }) =>
    request<{ attendance: LessonAttendanceRecord }>('/api/attendance', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createStudentLog: (payload: {
    studentId: string;
    type: StudentOperationalLogType;
    note?: string;
    date?: string;
    time?: string;
  }) =>
    request<{ studentLog: StudentOperationalLog }>('/api/student-logs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteStudentLog: (id: string) =>
    request<{ ok: boolean }>(`/api/student-logs/${id}`, {
      method: 'DELETE',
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

  // ============================================================================
  // 16-MODULE ECOSYSTEM API METHODS
  // ============================================================================

  // Module 1: Dual-Shift Bell Configuration
  updateBellConfig: (config: Partial<BellConfig>) =>
    request<{ bellConfig: BellConfig; bellSchedule: BellPeriod[] }>('/api/bell-config', {
      method: 'PUT',
      body: JSON.stringify(config),
    }),

  // Module 2: Facilities & Lab Reservations
  createFacility: (payload: {
    name: string;
    kind: FacilityKind;
    floor: string;
    capacity: number;
    features: string[];
  }) => request<{ facility: SchoolFacility }>('/api/facilities', { method: 'POST', body: JSON.stringify(payload) }),

  deleteFacility: (id: string) => request<{ ok: boolean }>(`/api/facilities/${enc(id)}`, { method: 'DELETE' }),

  createReservation: (payload: {
    facilityId: string;
    date: string;
    shift: ShiftKind;
    period: number;
    className: string;
    purpose: string;
    techRequestNote?: string;
    createWorkOrder?: boolean;
  }) =>
    request<{ reservation: FacilityReservation }>('/api/reservations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteReservation: (id: string) => request<{ ok: boolean }>(`/api/reservations/${enc(id)}`, { method: 'DELETE' }),

  // Module 3: "Temiz Sınıflar" & Cleaning Checklist
  saveCleanlinessScore: (payload: {
    date: string;
    shift: ShiftKind;
    className: string;
    deskOrder: number;
    boardFloor: number;
    recycling: number;
    note?: string;
  }) =>
    request<{ score: CleanlinessScore }>('/api/cleanliness/scores', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteCleanlinessScore: (id: string) =>
    request<{ ok: boolean }>(`/api/cleanliness/scores/${enc(id)}`, { method: 'DELETE' }),

  saveCleaningCheck: (payload: {
    date: string;
    shift: ShiftKind;
    zone: string;
    completed: boolean;
    note?: string;
  }) =>
    request<{ check: CleaningCheckItem }>('/api/cleanliness/cleaning-check', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Module 4: School Library (QR / ISBN)
  addLibraryBooks: (
    books: {
      title: string;
      author: string;
      isbn?: string;
      category?: string;
      shelf?: string;
      copiesTotal?: number;
    }[]
  ) =>
    request<{ added: number; books: LibraryBook[] }>('/api/library/books', {
      method: 'POST',
      body: JSON.stringify({ books }),
    }),

  deleteLibraryBook: (id: string) =>
    request<{ ok: boolean }>(`/api/library/books/${enc(id)}`, { method: 'DELETE' }),

  createLibraryLoan: (payload: { bookId: string; studentId: string; dueDays?: number }) =>
    request<{ loan: LibraryLoan }>('/api/library/loans', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  returnLibraryLoan: (id: string) =>
    request<{ loan: LibraryLoan }>(`/api/library/loans/${enc(id)}/return`, { method: 'POST' }),

  // Module 5: Preschool & Special Ed / BEP
  updatePreschoolMenu: (menus: PreschoolMenuDay[]) =>
    request<{ preschoolMenus: PreschoolMenuDay[] }>('/api/preschool/menu', {
      method: 'PUT',
      body: JSON.stringify({ menus }),
    }),

  createPreschoolPickup: (payload: {
    studentId?: string;
    studentName?: string;
    className?: string;
    authorizedGuardians: string[];
    note?: string;
  }) =>
    request<{ pickup: PreschoolPickupRecord }>('/api/preschool/pickups', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  handoverPreschoolPickup: (id: string, handedOverTo: string, note?: string) =>
    request<{ pickup: PreschoolPickupRecord }>(`/api/preschool/pickups/${enc(id)}/handover`, {
      method: 'PATCH',
      body: JSON.stringify({ handedOverTo, note }),
    }),

  deletePreschoolPickup: (id: string) =>
    request<{ ok: boolean }>(`/api/preschool/pickups/${enc(id)}`, { method: 'DELETE' }),

  createBepPlan: (payload: {
    studentId: string;
    supportRoomHours: number;
    supportTeacherId?: string;
    supportScheduleText: string;
    nextMeetingDate: string;
    goalsSummary: string;
    status?: BepPlanRecord['status'];
  }) => request<{ plan: BepPlanRecord }>('/api/bep/plans', { method: 'POST', body: JSON.stringify(payload) }),

  updateBepPlan: (id: string, patch: Partial<BepPlanRecord>) =>
    request<{ plan: BepPlanRecord }>(`/api/bep/plans/${enc(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteBepPlan: (id: string) => request<{ ok: boolean }>(`/api/bep/plans/${enc(id)}`, { method: 'DELETE' }),

  // Module 6: Ek Ders & KBS
  getEkDersReport: (month: string) =>
    request<{ month: string; rows: EkDersTeacherRow[] }>(`/api/ek-ders/report?month=${enc(month)}`),

  saveEkDersAdjustment: (payload: {
    month: string;
    teacherId: string;
    extraHours: number;
    deductionHours: number;
    note?: string;
  }) =>
    request<{ adjustment: EkDersAdjustment }>('/api/ek-ders/adjustments', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Module 7: Public TV Board
  getPublicTvBoard: () => request<PublicTvBoardDTO>('/api/public/tv-board'),

  // Module 8: Parent Appointments & Office Hours
  saveOfficeHours: (slots: { day: DayOfWeek; timeRange: string; location: string }[], teacherId?: string) =>
    request<{ teacherOfficeHours: TeacherOfficeHour[] }>('/api/appointments/office-hours', {
      method: 'PUT',
      body: JSON.stringify({ slots, teacherId }),
    }),

  createParentAppointment: (payload: {
    teacherId?: string;
    parentName: string;
    parentPhone?: string;
    studentName: string;
    className: string;
    date: string;
    time: string;
    topic: string;
    note?: string;
  }) =>
    request<{ appointment: ParentAppointment }>('/api/appointments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateParentAppointment: (
    id: string,
    patch: { status?: ParentAppointmentStatus; note?: string; createVisitor?: boolean }
  ) =>
    request<{ appointment: ParentAppointment }>(`/api/appointments/${enc(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteParentAppointment: (id: string) =>
    request<{ ok: boolean }>(`/api/appointments/${enc(id)}`, { method: 'DELETE' }),

  // Module 9: Leave -> Auto Substitution Recommender
  getSubstitutionSuggestions: (requestId: string, day?: string) =>
    request<{ requestId: string; requesterName: string; suggestions: SubstitutionSuggestionSlot[] }>(
      `/api/requests/${enc(requestId)}/substitution-suggestions${day ? `?day=${enc(day)}` : ''}`
    ),

  applyAutoSubstitutions: (
    requestId: string,
    assignments: { lessonId: string; substituteTeacherId: string }[],
    note?: string
  ) =>
    request<{ assignedCount: number }>(`/api/requests/${enc(requestId)}/auto-substitute`, {
      method: 'POST',
      body: JSON.stringify({ assignments, note }),
    }),

  // Module 10: PDR / Rehberlik (KVKK Isolated)
  createPdrReferral: (payload: {
    studentId: string;
    category: PdrCategory;
    urgency: 'Normal' | 'Öncelikli' | 'Acil';
    briefReason: string;
  }) =>
    request<{ referral: PdrReferral }>('/api/pdr/referrals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePdrReferral: (id: string, patch: { status?: PdrReferralStatus; counselorStatusNote?: string }) =>
    request<{ referral: PdrReferral }>(`/api/pdr/referrals/${enc(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deletePdrReferral: (id: string) =>
    request<{ ok: boolean }>(`/api/pdr/referrals/${enc(id)}`, { method: 'DELETE' }),

  createPdrSession: (payload: {
    referralId?: string;
    studentId: string;
    date: string;
    sessionType: PdrConfidentialSession['sessionType'];
    confidentialNotes: string;
    followUpDate?: string;
    riskLevel: PdrConfidentialSession['riskLevel'];
  }) =>
    request<{ session: PdrConfidentialSession }>('/api/pdr/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deletePdrSession: (id: string) =>
    request<{ ok: boolean }>(`/api/pdr/sessions/${enc(id)}`, { method: 'DELETE' }),

  // Module 11: Committees, Clubs, Projects & Special Days
  createCommittee: (payload: {
    kind: CommitteeKind;
    name: string;
    leadTeacherId?: string;
    memberIds: string[];
    description?: string;
    meetingSchedule?: string;
  }) =>
    request<{ committee: SchoolCommittee }>('/api/committees', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  addCommitteeDeliverable: (committeeId: string, title: string, dueDate?: string) =>
    request<{ committee: SchoolCommittee }>(`/api/committees/${enc(committeeId)}/deliverables`, {
      method: 'POST',
      body: JSON.stringify({ title, dueDate }),
    }),

  toggleCommitteeDeliverable: (committeeId: string, delId: string) =>
    request<{ committee: SchoolCommittee }>(
      `/api/committees/${enc(committeeId)}/deliverables/${enc(delId)}`,
      { method: 'PATCH' }
    ),

  deleteCommittee: (id: string) =>
    request<{ ok: boolean }>(`/api/committees/${enc(id)}`, { method: 'DELETE' }),

  createSpecialDay: (payload: {
    title: string;
    date: string;
    category: SpecialDayEvent['category'];
    responsibleTeacherIds: string[];
    responsibleClass?: string;
    note?: string;
  }) =>
    request<{ specialDay: SpecialDayEvent }>('/api/special-days', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSpecialDay: (id: string, patch: Partial<SpecialDayEvent>) =>
    request<{ specialDay: SpecialDayEvent }>(`/api/special-days/${enc(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteSpecialDay: (id: string) =>
    request<{ ok: boolean }>(`/api/special-days/${enc(id)}`, { method: 'DELETE' }),

  // Module 12: LGS & Trial Exam Analysis
  createLgsTrial: (payload: {
    title: string;
    date: string;
    grade: string;
    results: Partial<LgsStudentResult>[];
  }) =>
    request<{ trial: LgsTrialExam }>('/api/lgs/trials', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteLgsTrial: (id: string) =>
    request<{ ok: boolean }>(`/api/lgs/trials/${enc(id)}`, { method: 'DELETE' }),

  // Module 13: Duty Students & School Buses / Dismissal
  createDutyStudent: (payload: {
    date: string;
    day?: DayOfWeek;
    shift?: ShiftKind;
    location: string;
    studentId: string;
  }) =>
    request<{ dutyStudent: DutyStudentAssignment }>('/api/duty-students', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  autoGenerateDutyStudents: (payload: {
    startDate?: string;
    shift: ShiftKind;
    className?: string;
    location?: string;
  }) =>
    request<{ created: DutyStudentAssignment[] }>('/api/duty-students/auto-generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteDutyStudent: (id: string) =>
    request<{ ok: boolean }>(`/api/duty-students/${enc(id)}`, { method: 'DELETE' }),

  createSchoolBus: (payload: {
    plate: string;
    routeName: string;
    driverName: string;
    driverPhone: string;
    hostessName?: string;
    shift: ShiftKind | 'both';
    note?: string;
  }) =>
    request<{ bus: SchoolBusRoute }>('/api/school-buses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteSchoolBus: (id: string) =>
    request<{ ok: boolean }>(`/api/school-buses/${enc(id)}`, { method: 'DELETE' }),

  updateStudentDismissal: (studentId: string, dismissalMode: 'Servis' | 'Veli Alımı' | 'Yaya', busId?: string) =>
    request<{ student: StudentRecord }>(`/api/students/${enc(studentId)}/dismissal`, {
      method: 'PATCH',
      body: JSON.stringify({ dismissalMode, busId }),
    }),

  // Module 14: School Polls
  createPoll: (payload: {
    title: string;
    description?: string;
    audience: AnnouncementAudience;
    anonymous?: boolean;
    options: string[];
  }) => request<{ poll: SchoolPoll }>('/api/polls', { method: 'POST', body: JSON.stringify(payload) }),

  votePoll: (pollId: string, optionId: string) =>
    request<{ poll: SchoolPoll }>(`/api/polls/${enc(pollId)}/vote`, {
      method: 'POST',
      body: JSON.stringify({ optionId }),
    }),

  toggleClosePoll: (pollId: string) =>
    request<{ poll: SchoolPoll }>(`/api/polls/${enc(pollId)}/close`, { method: 'PATCH' }),

  deletePoll: (pollId: string) =>
    request<{ ok: boolean }>(`/api/polls/${enc(pollId)}`, { method: 'DELETE' }),

  // Module 15: Audit Logs & SQLite Stats
  getAuditLogs: (params?: { limit?: number; entityType?: string; action?: string; search?: string }) => {
    const q = new URLSearchParams();
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.entityType && params.entityType !== 'all') q.set('entityType', params.entityType);
    if (params?.action && params.action !== 'all') q.set('action', params.action);
    if (params?.search) q.set('search', params.search);
    return request<{ logs: AuditLogEntry[]; stats: StorageStatsDTO }>(
      `/api/audit-logs${q.toString() ? `?${q.toString()}` : ''}`
    );
  },

  // Module 16: Parent Portal Access Codes & Public Lookup
  generateParentCodes: (payload: { studentId?: string; className?: string }) =>
    request<{ codes: ParentAccessCode[] }>('/api/parent-codes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteParentCode: (id: string) =>
    request<{ ok: boolean }>(`/api/parent-codes/${enc(id)}`, { method: 'DELETE' }),

  lookupParentPortal: (code: string) =>
    request<PublicParentPortalDTO>('/api/public/parent-portal/lookup', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),

  requestParentPortalAppointment: (payload: {
    code: string;
    teacherId: string;
    parentName: string;
    parentPhone?: string;
    date: string;
    time: string;
    topic: string;
  }) =>
    request<{ ok: boolean; appointment: ParentAppointment }>('/api/public/parent-portal/appointment', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // ============================================================================
  // 20 PRO MEB MODULES API CLIENT METHODS
  // ============================================================================

  // #1 Absence Warning Letters (5/10/15 Day)
  createAbsenceLetter: (payload: {
    studentId: string;
    thresholdDays: 5 | 10 | 15;
    absentDaysAtIssue: number;
    deliveryMethod?: AbsenceLetterRecord['deliveryMethod'];
    note?: string;
  }) =>
    request<{ letter: AbsenceLetterRecord }>('/api/absence-letters', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAbsenceLetter: (
    id: string,
    patch: {
      status?: AbsenceLetterRecord['status'];
      deliveryMethod?: AbsenceLetterRecord['deliveryMethod'];
      note?: string;
    }
  ) =>
    request<{ letter: AbsenceLetterRecord }>(`/api/absence-letters/${enc(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteAbsenceLetter: (id: string) =>
    request<{ ok: boolean }>(`/api/absence-letters/${enc(id)}`, { method: 'DELETE' }),

  // #6 & #12 Student Chronic Health Alert & KVKK Media Consent
  updateStudentHealthConsent: (
    studentId: string,
    payload: {
      healthAlert?: StudentRecord['healthAlert'] | null;
      mediaConsent?: 'approved' | 'denied' | 'pending';
    }
  ) =>
    request<{ student: StudentRecord }>(`/api/students/${enc(studentId)}/health-consent`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // #2 Inspections (EK-1 Canteen / EK-6 Bus) & İSG Assets
  createInspection: (payload: {
    kind: MonthlyInspectionRecord['kind'];
    month: string;
    date: string;
    targetName: string;
    commissionMembers: string;
    items: MonthlyInspectionRecord['items'];
    overallResult: MonthlyInspectionRecord['overallResult'];
    summaryNote?: string;
    photoDataUrl?: string;
  }) =>
    request<{ inspection: MonthlyInspectionRecord }>('/api/inspections', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteInspection: (id: string) =>
    request<{ ok: boolean }>(`/api/inspections/${enc(id)}`, { method: 'DELETE' }),

  createIsgAsset: (payload: {
    kind: IsgAssetRecord['kind'];
    name: string;
    location: string;
    lastCheckedDate: string;
    nextDueDate: string;
    responsibleName?: string;
    status?: IsgAssetRecord['status'];
    note?: string;
  }) =>
    request<{ asset: IsgAssetRecord }>('/api/isg-assets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateIsgAsset: (
    id: string,
    patch: Partial<Pick<IsgAssetRecord, 'lastCheckedDate' | 'nextDueDate' | 'status' | 'note'>>
  ) =>
    request<{ asset: IsgAssetRecord }>(`/api/isg-assets/${enc(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteIsgAsset: (id: string) =>
    request<{ ok: boolean }>(`/api/isg-assets/${enc(id)}`, { method: 'DELETE' }),

  // #3 ÖDDK Behavior Board (KVKK Isolated)
  createBehaviorCase: (payload: {
    studentId: string;
    stage?: BehaviorCaseRecord['stage'];
    incidentDate: string;
    summary: string;
    parentNotified?: boolean;
    referToPdr?: boolean;
  }) =>
    request<{ behaviorCase: BehaviorCaseRecord }>('/api/behavior-cases', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBehaviorCase: (
    id: string,
    patch: {
      stage?: BehaviorCaseRecord['stage'];
      decision?: BehaviorCaseRecord['decision'];
      parentNotified?: boolean;
      summary?: string;
    }
  ) =>
    request<{ behaviorCase: BehaviorCaseRecord }>(`/api/behavior-cases/${enc(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteBehaviorCase: (id: string) =>
    request<{ ok: boolean }>(`/api/behavior-cases/${enc(id)}`, { method: 'DELETE' }),

  // #4 12-Month Admin Compliance Calendar
  createAdminCalendarTask: (payload: {
    month: number;
    title: string;
    category: AdminCalendarTask['category'];
    dueDayHint?: string;
    assigneeId?: string;
    note?: string;
  }) =>
    request<{ task: AdminCalendarTask }>('/api/admin-calendar', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminCalendarTask: (
    id: string,
    patch: { completed?: boolean; assigneeId?: string; note?: string }
  ) =>
    request<{ task: AdminCalendarTask }>(`/api/admin-calendar/${enc(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteAdminCalendarTask: (id: string) =>
    request<{ ok: boolean }>(`/api/admin-calendar/${enc(id)}`, { method: 'DELETE' }),

  // #5 Lost & Found + Phone Custody Box
  createLostItem: (payload: {
    title: string;
    category: LostItemRecord['category'];
    foundLocation: string;
    foundDate?: string;
    description?: string;
    photoDataUrl?: string;
  }) =>
    request<{ item: LostItemRecord }>('/api/lost-items', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  claimLostItem: (id: string, claimedByName: string) =>
    request<{ item: LostItemRecord }>(`/api/lost-items/${enc(id)}/claim`, {
      method: 'PATCH',
      body: JSON.stringify({ claimedByName }),
    }),

  deleteLostItem: (id: string) =>
    request<{ ok: boolean }>(`/api/lost-items/${enc(id)}`, { method: 'DELETE' }),

  createPhoneCustody: (payload: {
    date?: string;
    shift?: ShiftKind;
    studentId?: string;
    studentName?: string;
    className?: string;
    deviceLabel: string;
    kind?: PhoneCustodyRecord['kind'];
    note?: string;
  }) =>
    request<{ log: PhoneCustodyRecord }>('/api/phone-custody', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  returnPhoneCustody: (id: string, returnedToName?: string) =>
    request<{ log: PhoneCustodyRecord }>(`/api/phone-custody/${enc(id)}/return`, {
      method: 'PATCH',
      body: JSON.stringify({ returnedToName }),
    }),

  deletePhoneCustody: (id: string) =>
    request<{ ok: boolean }>(`/api/phone-custody/${enc(id)}`, { method: 'DELETE' }),

  // #7 School Inventory & ETAP Smartboard Registry
  createInventoryItem: (payload: {
    code?: string;
    name: string;
    category: InventoryAssetRecord['category'];
    location: string;
    serialNo?: string;
    assignedToName?: string;
    condition?: InventoryAssetRecord['condition'];
    note?: string;
  }) =>
    request<{ item: InventoryAssetRecord }>('/api/inventory', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateInventoryItem: (
    id: string,
    patch: Partial<Pick<InventoryAssetRecord, 'condition' | 'assignedToName' | 'location' | 'note'>>
  ) =>
    request<{ item: InventoryAssetRecord }>(`/api/inventory/${enc(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  reportInventoryFault: (id: string, description?: string) =>
    request<{ item: InventoryAssetRecord; workOrder: WorkOrder }>(`/api/inventory/${enc(id)}/report-fault`, {
      method: 'POST',
      body: JSON.stringify({ description }),
    }),

  deleteInventoryItem: (id: string) =>
    request<{ ok: boolean }>(`/api/inventory/${enc(id)}`, { method: 'DELETE' }),

  // #8 MEB Free Textbook Stock
  createTextbookStock: (payload: {
    grade: TextbookStockRecord['grade'];
    subject: string;
    neededCount: number;
    receivedCount: number;
    distributedCount: number;
    note?: string;
  }) =>
    request<{ stock: TextbookStockRecord }>('/api/textbooks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTextbookStock: (
    id: string,
    patch: Partial<Pick<TextbookStockRecord, 'neededCount' | 'receivedCount' | 'distributedCount' | 'note'>>
  ) =>
    request<{ stock: TextbookStockRecord }>(`/api/textbooks/${enc(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteTextbookStock: (id: string) =>
    request<{ ok: boolean }>(`/api/textbooks/${enc(id)}`, { method: 'DELETE' }),

  // #9 School Trips & e-Okul Social Activities
  createSchoolTrip: (payload: {
    title: string;
    destination: string;
    date: string;
    departureTime: string;
    returnTime: string;
    classNames: string[];
    vehicleInfo?: string;
    participantStudentIds: string[];
  }) =>
    request<{ trip: SchoolTripRecord }>('/api/trips', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSchoolTrip: (
    id: string,
    patch: { status?: SchoolTripRecord['status']; approvedConsentStudentIds?: string[] }
  ) =>
    request<{ trip: SchoolTripRecord }>(`/api/trips/${enc(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteSchoolTrip: (id: string) =>
    request<{ ok: boolean }>(`/api/trips/${enc(id)}`, { method: 'DELETE' }),

  createSocialActivity: (payload: {
    title: string;
    date: string;
    area: SocialActivityRecord['area'];
    level: SocialActivityRecord['level'];
    scope: SocialActivityRecord['scope'];
    studentNames: string;
  }) =>
    request<{ activity: SocialActivityRecord }>('/api/social-activities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSocialActivity: (
    id: string,
    patch: { eOkulStatus: SocialActivityRecord['eOkulStatus'] }
  ) =>
    request<{ activity: SocialActivityRecord }>(`/api/social-activities/${enc(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteSocialActivity: (id: string) =>
    request<{ ok: boolean }>(`/api/social-activities/${enc(id)}`, { method: 'DELETE' }),

  // #10 Maarif Exam Outcome Analysis
  createExamOutcome: (payload: {
    title: string;
    grade: string;
    subject: string;
    term: string;
    maarifPlanNote?: string;
    questions: { no: number; outcomeText: string; successPct: number }[];
  }) =>
    request<{ analysis: ExamOutcomeAnalysis }>('/api/exam-outcomes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteExamOutcome: (id: string) =>
    request<{ ok: boolean }>(`/api/exam-outcomes/${enc(id)}`, { method: 'DELETE' }),

  // #11 1-Click Auto Substitute Assignment
  autoAssignSubstitute: (payload: { lessonId: string; substituteTeacherId: string; note?: string }) =>
    request<{ lesson: LessonSlot }>('/api/schedule/auto-substitute', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // #13 Term Closure Checklist
  upsertTermClosure: (payload: {
    className: string;
    subject: string;
    exam1Done: boolean;
    exam2Done: boolean;
    participationDone: boolean;
    projectDone: boolean;
    reportCommentDone: boolean;
    teacherId?: string;
  }) =>
    request<{ check: TermClosureCheck }>('/api/term-closure', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteTermClosure: (id: string) =>
    request<{ ok: boolean }>(`/api/term-closure/${enc(id)}`, { method: 'DELETE' }),

  // #14 Official Tebliğ-Tebellüğ
  acknowledgeAnnouncement: (id: string) =>
    request<{ announcement: Announcement }>(`/api/announcements/${enc(id)}/acknowledge`, {
      method: 'POST',
    }),

  // #15 Morning -> Afternoon Shift Handover
  createShiftHandover: (payload: {
    date?: string;
    fromShift?: ShiftKind;
    location: string;
    priority?: ShiftHandoverNote['priority'];
    note: string;
  }) =>
    request<{ handover: ShiftHandoverNote }>('/api/shift-handovers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  acknowledgeShiftHandover: (id: string) =>
    request<{ handover: ShiftHandoverNote }>(`/api/shift-handovers/${enc(id)}/ack`, {
      method: 'PATCH',
    }),

  convertHandoverToWorkOrder: (id: string) =>
    request<{ handover: ShiftHandoverNote; workOrder: WorkOrder }>(
      `/api/shift-handovers/${enc(id)}/to-work-order`,
      { method: 'POST' }
    ),

  deleteShiftHandover: (id: string) =>
    request<{ ok: boolean }>(`/api/shift-handovers/${enc(id)}`, { method: 'DELETE' }),

  // #16 Elective Course Choices (Staff & Public Parent Portal)
  saveElectiveChoice: (payload: {
    studentId: string;
    targetGrade?: string;
    choice1: string;
    choice2?: string;
    choice3?: string;
  }) =>
    request<{ choice: ElectiveChoiceRecord }>('/api/electives', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitPublicParentElectives: (payload: {
    code: string;
    choice1: string;
    choice2?: string;
    choice3?: string;
  }) =>
    request<{ ok: boolean; choice: ElectiveChoiceRecord }>('/api/public/parent-portal/electives', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // #17 Photocopy Print Queue & Supply Stocks
  createPrintJob: (payload: {
    title: string;
    className?: string;
    copies: number;
    pagesPerCopy: number;
    duplex?: boolean;
    fileName?: string;
    fileDataUrl?: string;
  }) =>
    request<{ job: PrintJobRecord }>('/api/print-jobs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePrintJob: (id: string, patch: { status: PrintJobRecord['status'] }) =>
    request<{ job: PrintJobRecord }>(`/api/print-jobs/${enc(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deletePrintJob: (id: string) =>
    request<{ ok: boolean }>(`/api/print-jobs/${enc(id)}`, { method: 'DELETE' }),

  updateSupplyStock: (id: string, patch: { quantity?: number; minThreshold?: number }) =>
    request<{ stock: SupplyStockRecord }>(`/api/supplies/${enc(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  // #18 Classroom Marks (+/-/HW)
  bumpClassroomMark: (payload: {
    className: string;
    studentId: string;
    subject: string;
    field: 'plusCount' | 'minusCount' | 'homeworkDone' | 'homeworkMissing';
    delta?: number;
  }) =>
    request<{ mark: ClassroomMarkRecord }>('/api/classroom-marks/bump', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // #19 School Tournaments
  createTournament: (payload: {
    title: string;
    category: SchoolTournament['category'];
    teams: string[];
  }) =>
    request<{ tournament: SchoolTournament }>('/api/tournaments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTournamentMatch: (
    tournamentId: string,
    matchId: string,
    payload: { scoreA: number; scoreB: number; champion?: string }
  ) =>
    request<{ tournament: SchoolTournament }>(
      `/api/tournaments/${enc(tournamentId)}/match/${enc(matchId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    ),

  deleteTournament: (id: string) =>
    request<{ ok: boolean }>(`/api/tournaments/${enc(id)}`, { method: 'DELETE' }),

  // #20 Staff Certificates & ÖBA Seminars
  createStaffCertificate: (payload: {
    userId?: string;
    title: string;
    category: StaffCertificateRecord['category'];
    issuedDate: string;
    expiresDate?: string;
    note?: string;
  }) =>
    request<{ certificate: StaffCertificateRecord }>('/api/staff-certificates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteStaffCertificate: (id: string) =>
    request<{ ok: boolean }>(`/api/staff-certificates/${enc(id)}`, { method: 'DELETE' }),
};
