import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  ApiError,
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
  BellConfig,
  BellPeriod,
  ChatMessage,
  ChatMessageReply,
  DayOfWeek,
  DutySlot,
  ExamPanelState,
  ExamTrackingFlags,
  ExamTrackingStatus,
  LessonSlot,
  MessageChannel,
  QrToken,
  QrTokenKind,
  QrVerifyResponse,
  RequestStatus,
  RolePermissionMatrix,
  SafetyLocation,
  SafetyStatus,
  ScheduleStudioState,
  SchoolRequest,
  ShiftKind,
  StaffType,
  TaskStatus,
  ThemePreference,
  User,
  UserRole,
  WorkOrder,
} from '@/types';
import { playAppNotificationSound } from '@/utils/sound';
import { runTelegramThemeTransition, TransitionOrigin } from '@/utils/themeTransition';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: 'info' | 'success' | 'warning' | 'danger';
  url?: string;
}

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export interface TypingUserEntry {
  userId: string;
  userName: string;
  expiresAt: number;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DEFAULT_BELL_CONFIG_CLIENT: BellConfig = {
  shiftMode: 'dual',
  morningLabel: 'Sabahçı (6 ve 8. Sınıflar)',
  afternoonLabel: 'Öğleci (5 ve 7. Sınıflar)',
  morningGrades: ['6', '8'],
  afternoonGrades: ['5', '7'],
  morningSchedule: [
    { period: 1, label: '1. Ders', start: '07:50', end: '08:30' },
    { period: 2, label: '2. Ders', start: '08:40', end: '09:20' },
    { period: 3, label: '3. Ders', start: '09:30', end: '10:10' },
    { period: 4, label: '4. Ders', start: '10:20', end: '11:00' },
    { period: 5, label: '5. Ders', start: '11:10', end: '11:50' },
    { period: 6, label: '6. Ders', start: '12:00', end: '12:40' },
    { period: 7, label: '7. Ders', start: '12:50', end: '13:30' },
  ],
  afternoonSchedule: [
    { period: 1, label: '1. Ders', start: '13:40', end: '14:20' },
    { period: 2, label: '2. Ders', start: '14:30', end: '15:10' },
    { period: 3, label: '3. Ders', start: '15:20', end: '16:00' },
    { period: 4, label: '4. Ders', start: '16:10', end: '16:50' },
    { period: 5, label: '5. Ders', start: '17:00', end: '17:40' },
    { period: 6, label: '6. Ders', start: '17:50', end: '18:30' },
    { period: 7, label: '7. Ders', start: '18:40', end: '19:20' },
  ],
  lgsDate: '2027-06-06',
};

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
      'pdr_manage',
      'library_manage',
      'ek_ders_manage',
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
      'library_manage',
      'ek_ders_manage',
    ],
    teacher: [],
    staff: [],
    parent: [],
  },
  bellSchedule: [],
  bellConfig: DEFAULT_BELL_CONFIG_CLIENT,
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
  students: [],
  attendanceRecords: [],
  studentLogs: [],
  scheduleStudio: {
    classes: [],
    rooms: [],
    curriculum: [],
    teacherConstraints: {},
  },
  facilities: [],
  reservations: [],
  cleanlinessScores: [],
  cleaningChecks: [],
  libraryBooks: [],
  libraryLoans: [],
  preschoolMenus: [],
  preschoolPickups: [],
  bepPlans: [],
  ekDersAdjustments: [],
  teacherOfficeHours: [],
  parentAppointments: [],
  pdrReferrals: [],
  pdrSessions: [],
  committees: [],
  specialDays: [],
  lgsTrials: [],
  dutyStudents: [],
  schoolBuses: [],
  polls: [],
  parentAccessCodes: [],
  absenceLetters: [],
  inspections: [],
  isgAssets: [],
  behaviorCases: [],
  adminCalendarTasks: [],
  lostItems: [],
  phoneCustodyLogs: [],
  inventoryItems: [],
  textbookStocks: [],
  schoolTrips: [],
  socialActivities: [],
  examOutcomeAnalyses: [],
  termClosureChecks: [],
  shiftHandovers: [],
  electiveChoices: [],
  printJobs: [],
  supplyStocks: [],
  classroomMarks: [],
  tournaments: [],
  staffCertificates: [],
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

function normalizeIncomingState(incoming: Partial<AppState> | null | undefined): AppState {
  if (!incoming) return EMPTY_STATE;
  return {
    ...EMPTY_STATE,
    ...incoming,
    bellConfig:
      incoming.bellConfig && typeof incoming.bellConfig === 'object'
        ? {
            ...DEFAULT_BELL_CONFIG_CLIENT,
            ...incoming.bellConfig,
            morningSchedule: Array.isArray(incoming.bellConfig.morningSchedule)
              ? incoming.bellConfig.morningSchedule
              : DEFAULT_BELL_CONFIG_CLIENT.morningSchedule,
            afternoonSchedule: Array.isArray(incoming.bellConfig.afternoonSchedule)
              ? incoming.bellConfig.afternoonSchedule
              : DEFAULT_BELL_CONFIG_CLIENT.afternoonSchedule,
          }
        : DEFAULT_BELL_CONFIG_CLIENT,
    students: Array.isArray(incoming.students) ? incoming.students : [],
    attendanceRecords: Array.isArray(incoming.attendanceRecords) ? incoming.attendanceRecords : [],
    studentLogs: Array.isArray(incoming.studentLogs) ? incoming.studentLogs : [],
    scheduleStudio: incoming.scheduleStudio
      ? {
          classes: Array.isArray(incoming.scheduleStudio.classes) ? incoming.scheduleStudio.classes : [],
          rooms: Array.isArray(incoming.scheduleStudio.rooms) ? incoming.scheduleStudio.rooms : [],
          curriculum: Array.isArray(incoming.scheduleStudio.curriculum)
            ? incoming.scheduleStudio.curriculum
            : [],
          teacherConstraints:
            incoming.scheduleStudio.teacherConstraints &&
            typeof incoming.scheduleStudio.teacherConstraints === 'object'
              ? incoming.scheduleStudio.teacherConstraints
              : {},
          updatedAt: incoming.scheduleStudio.updatedAt,
        }
      : EMPTY_STATE.scheduleStudio,
    facilities: Array.isArray(incoming.facilities) ? incoming.facilities : [],
    reservations: Array.isArray(incoming.reservations) ? incoming.reservations : [],
    cleanlinessScores: Array.isArray(incoming.cleanlinessScores) ? incoming.cleanlinessScores : [],
    cleaningChecks: Array.isArray(incoming.cleaningChecks) ? incoming.cleaningChecks : [],
    libraryBooks: Array.isArray(incoming.libraryBooks) ? incoming.libraryBooks : [],
    libraryLoans: Array.isArray(incoming.libraryLoans) ? incoming.libraryLoans : [],
    preschoolMenus: Array.isArray(incoming.preschoolMenus) ? incoming.preschoolMenus : [],
    preschoolPickups: Array.isArray(incoming.preschoolPickups) ? incoming.preschoolPickups : [],
    bepPlans: Array.isArray(incoming.bepPlans) ? incoming.bepPlans : [],
    ekDersAdjustments: Array.isArray(incoming.ekDersAdjustments) ? incoming.ekDersAdjustments : [],
    teacherOfficeHours: Array.isArray(incoming.teacherOfficeHours) ? incoming.teacherOfficeHours : [],
    parentAppointments: Array.isArray(incoming.parentAppointments) ? incoming.parentAppointments : [],
    pdrReferrals: Array.isArray(incoming.pdrReferrals) ? incoming.pdrReferrals : [],
    pdrSessions: Array.isArray(incoming.pdrSessions) ? incoming.pdrSessions : [],
    committees: Array.isArray(incoming.committees) ? incoming.committees : [],
    specialDays: Array.isArray(incoming.specialDays) ? incoming.specialDays : [],
    lgsTrials: Array.isArray(incoming.lgsTrials) ? incoming.lgsTrials : [],
    dutyStudents: Array.isArray(incoming.dutyStudents) ? incoming.dutyStudents : [],
    schoolBuses: Array.isArray(incoming.schoolBuses) ? incoming.schoolBuses : [],
    polls: Array.isArray(incoming.polls) ? incoming.polls : [],
    parentAccessCodes: Array.isArray(incoming.parentAccessCodes) ? incoming.parentAccessCodes : [],
    absenceLetters: Array.isArray(incoming.absenceLetters) ? incoming.absenceLetters : [],
    inspections: Array.isArray(incoming.inspections) ? incoming.inspections : [],
    isgAssets: Array.isArray(incoming.isgAssets) ? incoming.isgAssets : [],
    behaviorCases: Array.isArray(incoming.behaviorCases) ? incoming.behaviorCases : [],
    adminCalendarTasks: Array.isArray(incoming.adminCalendarTasks) ? incoming.adminCalendarTasks : [],
    lostItems: Array.isArray(incoming.lostItems) ? incoming.lostItems : [],
    phoneCustodyLogs: Array.isArray(incoming.phoneCustodyLogs) ? incoming.phoneCustodyLogs : [],
    inventoryItems: Array.isArray(incoming.inventoryItems) ? incoming.inventoryItems : [],
    textbookStocks: Array.isArray(incoming.textbookStocks) ? incoming.textbookStocks : [],
    schoolTrips: Array.isArray(incoming.schoolTrips) ? incoming.schoolTrips : [],
    socialActivities: Array.isArray(incoming.socialActivities) ? incoming.socialActivities : [],
    examOutcomeAnalyses: Array.isArray(incoming.examOutcomeAnalyses) ? incoming.examOutcomeAnalyses : [],
    termClosureChecks: Array.isArray(incoming.termClosureChecks) ? incoming.termClosureChecks : [],
    shiftHandovers: Array.isArray(incoming.shiftHandovers) ? incoming.shiftHandovers : [],
    electiveChoices: Array.isArray(incoming.electiveChoices) ? incoming.electiveChoices : [],
    printJobs: Array.isArray(incoming.printJobs) ? incoming.printJobs : [],
    supplyStocks: Array.isArray(incoming.supplyStocks) ? incoming.supplyStocks : [],
    classroomMarks: Array.isArray(incoming.classroomMarks) ? incoming.classroomMarks : [],
    tournaments: Array.isArray(incoming.tournaments) ? incoming.tournaments : [],
    staffCertificates: Array.isArray(incoming.staffCertificates) ? incoming.staffCertificates : [],
  };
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
  onboardingOpen: boolean;
  canNativeInstall: boolean;
  swUpdateReady: boolean;
  typingUsersByChannel: Record<string, TypingUserEntry[]>;
  confirmState: (ConfirmDialogOptions & { resolve: (ok: boolean) => void }) | null;
  setPwaModalOpen: (open: boolean) => void;
  setOnboardingOpen: (open: boolean) => void;
  triggerNativeInstall: () => Promise<boolean>;
  applySwUpdate: () => void;
  confirmAction: (opts: ConfirmDialogOptions) => Promise<boolean>;
  closeConfirm: (accepted: boolean) => void;
  notify: (
    title: string,
    description?: string,
    soundKind?: 'normal' | 'urgent' | 'message',
    variant?: ToastItem['variant'],
    url?: string
  ) => void;
  dismissToast: (id: string) => void;
  loginWithCredentials: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  selectAdminRole: (role: UserRole, staffType?: StaffType) => Promise<void>;
  cancelAdminRoleSelect: () => void;
  openAdminRoleSelector: () => void;
  logout: () => void;
  updatePreferences: (patch: Partial<AppPreferences>) => void;
  setThemeWithTransition: (theme: ThemePreference, origin?: TransitionOrigin | null) => void;
  cycleTheme: (origin?: TransitionOrigin | null) => void;
  enableWebPush: () => Promise<boolean>;
  sendTestPush: () => Promise<void>;
  // Domain actions
  createUser: (payload: Parameters<typeof apiClient.createUser>[0]) => Promise<void>;
  updateUser: (id: string, patch: Partial<User> & { password?: string }) => Promise<void>;
  updateRolePermissions: (matrix: RolePermissionMatrix) => Promise<void>;
  updateBellSchedule: (schedule: BellPeriod[]) => Promise<void>;
  updateBellConfig: (config: Partial<BellConfig>) => Promise<void>;
  runEcosystemAction: <T>(fn: () => Promise<T>, successToast?: { title: string; description?: string }) => Promise<T>;
  createAnnouncement: (
    payload: Omit<Announcement, 'id' | 'createdAt' | 'readBy' | 'targetUserIds' | 'authorId' | 'authorName' | 'authorTitle'>
  ) => Promise<void>;
  updateAnnouncement: (
    id: string,
    patch: { title?: string; content?: string; priority?: 'normal' | 'urgent' }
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
    shift?: ShiftKind;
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
  saveScheduleStudio: (payload: {
    scheduleStudio?: ScheduleStudioState;
    lessons?: LessonSlot[];
    bellSchedule?: BellPeriod[];
    duties?: DutySlot[];
    notifyMessage?: string;
  }) => Promise<void>;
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
  resubmitRequest: (
    requestId: string,
    payload: Parameters<typeof apiClient.resubmitRequest>[1]
  ) => Promise<void>;
  deleteRequest: (requestId: string) => Promise<void>;
  updateRequestStatus: (requestId: string, status: RequestStatus, note?: string) => Promise<void>;
  createMeeting: (payload: {
    title: string;
    group: string;
    targetClassName?: string;
    date: string;
    time: string;
    location: string;
    agenda: string[];
  }) => Promise<void>;
  updateMeetingStatus: (meetingId: string, status: 'Yaklaşan' | 'Tamamlandı', targetClassName?: string) => Promise<void>;
  deleteMeeting: (meetingId: string) => Promise<void>;
  toggleMeetingAction: (meetingId: string, actionId: string) => Promise<void>;
  addMeetingAction: (meetingId: string, text: string, ownerName?: string) => Promise<void>;
  addMeetingDecision: (meetingId: string, decision: string) => Promise<void>;
  addMeetingStudentNote: (meetingId: string, studentId: string, note: string) => Promise<void>;
  deleteMeetingStudentNote: (meetingId: string, noteId: string) => Promise<void>;
  triggerSafetyAlert: (location: SafetyLocation, note?: string) => Promise<void>;
  updateSafetyAlert: (alertId: string, status: SafetyStatus, resolutionNote?: string) => Promise<void>;
  createVisitor: (payload: { fullName: string; visitingPerson: string; reason: string }) => Promise<void>;
  checkoutVisitor: (id: string) => Promise<void>;
  // Next-Gen Messaging
  createChannel: (payload: {
    name: string;
    description?: string;
    readRoles: UserRole[];
    writeRoles: UserRole[];
  }) => Promise<MessageChannel>;
  updateChannel: (
    channelId: string,
    patch: {
      name?: string;
      description?: string;
      readRoles?: UserRole[];
      writeRoles?: UserRole[];
    }
  ) => Promise<void>;
  deleteChannel: (channelId: string) => Promise<void>;
  markChannelRead: (channelId: string) => Promise<void>;
  sendTyping: (channelId: string, isTyping?: boolean) => Promise<void>;
  sendMessage: (channelId: string, text: string, replyTo?: ChatMessageReply) => Promise<void>;
  editMessage: (channelId: string, msgId: string, text: string) => Promise<void>;
  deleteMessage: (channelId: string, msgId: string) => Promise<void>;
  openDirectChannel: (targetUser: User) => Promise<string>;
  // Class Student Roster & Ecosystem
  upsertStudents: (
    students: Parameters<typeof apiClient.upsertStudents>[0]
  ) => Promise<{ added: number; updated: number; total: number }>;
  updateStudent: (id: string, patch: Parameters<typeof apiClient.updateStudent>[1]) => Promise<void>;
  deleteStudent: (id: string) => Promise<void>;
  clearClassStudents: (className: string) => Promise<void>;
  saveAttendance: (payload: Parameters<typeof apiClient.saveAttendance>[0]) => Promise<void>;
  createStudentLog: (payload: Parameters<typeof apiClient.createStudentLog>[0]) => Promise<void>;
  deleteStudentLog: (id: string) => Promise<void>;
  // QR & Exams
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
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [deferredInstall, setDeferredInstall] = useState<BeforeInstallPromptEvent | null>(null);
  const [swUpdateReady, setSwUpdateReady] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [typingUsersByChannel, setTypingUsersByChannel] = useState<Record<string, TypingUserEntry[]>>({});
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

  // Sync HTML theme classes, accent engine & True OLED status bar theme-color (#000000)
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.setAttribute('data-theme', resolvedTheme);
    root.setAttribute('data-accent', preferences.accentTheme || 'lime');
    root.classList.toggle('compact-mode', preferences.compactMode);
    root.classList.toggle('reduce-motion', preferences.reducedMotion);
    root.classList.toggle('large-text', preferences.fontScale === 'large');

    const themeColor = resolvedTheme === 'dark' ? '#000000' : '#F5F6F9';
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.removeAttribute('media');
      meta.setAttribute('content', themeColor);
    });
    const iosStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (iosStatus) {
      iosStatus.setAttribute('content', resolvedTheme === 'dark' ? 'black-translucent' : 'default');
    }
  }, [
    resolvedTheme,
    preferences.accentTheme,
    preferences.compactMode,
    preferences.reducedMotion,
    preferences.fontScale,
  ]);

  // Periodically prune expired typing indicators
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setTypingUsersByChannel((prev) => {
        let changed = false;
        const next: Record<string, TypingUserEntry[]> = {};
        for (const [chId, list] of Object.entries(prev)) {
          const alive = list.filter((item) => item.expiresAt > now);
          if (alive.length !== list.length) changed = true;
          if (alive.length > 0) next[chId] = alive;
        }
        return changed ? next : prev;
      });
    }, 1200);
    return () => window.clearInterval(timer);
  }, []);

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
      variant: ToastItem['variant'] = 'info',
      url?: string
    ) => {
      // Never suppress critical errors or urgent alerts even if passive toast notifications are muted
      if (!prefsRef.current.notificationsEnabled && variant !== 'danger' && soundKind !== 'urgent') {
        return;
      }
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant, url }]);
      if (prefsRef.current.notificationSound || soundKind === 'urgent') {
        playAppNotificationSound(soundKind);
      }
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const pushSubscribedRef = useRef(pushSubscribed);
  pushSubscribedRef.current = pushSubscribed;

  // Auto-sync Web Push subscription to server whenever authenticated & permission is already granted
  // Fixes silent notification loss after re-login, role switch, or server restart!
  useEffect(() => {
    if (!currentUser?.id) return;
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window)
    ) {
      return;
    }
    if (Notification.permission !== 'granted') return;

    let cancelled = false;
    (async () => {
      try {
        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          const { publicKey } = await apiClient.getVapidPublicKey();
          const appServerKey = urlBase64ToUint8Array(publicKey) as unknown as BufferSource;
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: appServerKey,
          });
        }
        if (sub && !cancelled) {
          await apiClient.subscribePush(sub.toJSON());
          if (!cancelled) setPushSubscribed(true);
        }
      } catch {
        // Non-fatal: user can manually re-enable from Settings
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentUser?.id]);

  const confirmAction = useCallback((opts: ConfirmDialogOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setConfirmState((prev) => {
        if (prev) prev.resolve(false);
        return { ...opts, resolve };
      });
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
        notify('Ana Ekrana Eklendi', 'Okul uygulamasına telefonunuzdan tek dokunuşla ulaşabilirsiniz.', 'normal', 'success');
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  }, [deferredInstall, notify]);

  const applyIncomingStateMonotonic = useCallback((incoming: Partial<AppState> | null | undefined, force = false) => {
    const normalized = normalizeIncomingState(incoming);
    setState((prev) => {
      if (!force && prev.revision > 0 && normalized.revision > 0 && normalized.revision < prev.revision) {
        return prev;
      }
      return normalized;
    });
  }, []);

  const refreshStateSilently = useCallback(async () => {
    const token = getStoredToken();
    if (!token) return;
    try {
      const res = await apiClient.getState();
      setCurrentUser(res.user);
      applyIncomingStateMonotonic(res.state);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setStoredToken(null);
        setCurrentUser(null);
        setPendingAdminRoleSelect(false);
        setState(EMPTY_STATE);
      }
    }
  }, [applyIncomingStateMonotonic]);

  // Restore session on boot (ONLY clear token on HTTP 401, never on transient offline/502!)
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
        applyIncomingStateMonotonic(res.state, true);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          setStoredToken(null);
          setCurrentUser(null);
        } else {
          notify(
            'Bağlantı Bekleniyor',
            'Sunucuya ulaşılamadı. İnternet bağlantınız geldiğinde otomatik yenilenecektir.',
            'normal',
            'warning'
          );
        }
      })
      .finally(() => setAuthLoading(false));
  }, [applyIncomingStateMonotonic, notify]);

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

  // Live SSE Real-Time Sync across all devices (including <50ms chat deltas & typing)
  useEffect(() => {
    const token = getStoredToken();
    if (!token || !currentUser) {
      setSseConnected(false);
      return;
    }

    const showLocalBgNotification = (title: string, body: string, url: string, urgent = false) => {
      if (
        typeof document === 'undefined' ||
        document.visibilityState === 'visible' ||
        !('Notification' in window) ||
        Notification.permission !== 'granted' ||
        pushSubscribedRef.current
      ) {
        return;
      }
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready
          .then((reg) =>
            reg.showNotification(title, {
              body,
              icon: '/icons/icon-192.png?v=20261229',
              badge: '/icons/badge-monochrome-96.png?v=20261229',
              tag: urgent ? `too-urgent-${Date.now()}` : `too-local-${url}`,
              data: { url },
            })
          )
          .catch(() => {});
      }
    };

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
        } else if (msg.type === 'typing' && msg.channelId && msg.userId && msg.userId !== currentUser.id) {
          if (msg.isTyping === false) {
            setTypingUsersByChannel((prev) => {
              const cur = prev[msg.channelId];
              if (!cur) return prev;
              const filtered = cur.filter((item) => item.userId !== msg.userId);
              if (filtered.length === cur.length) return prev;
              const next = { ...prev };
              if (filtered.length > 0) next[msg.channelId] = filtered;
              else delete next[msg.channelId];
              return next;
            });
            return;
          }
          const expiresAt = Date.now() + 4500;
          setTypingUsersByChannel((prev) => {
            const existing = (prev[msg.channelId] || []).filter((item) => item.userId !== msg.userId);
            return {
              ...prev,
              [msg.channelId]: [
                ...existing,
                { userId: String(msg.userId), userName: String(msg.userName || 'Personel'), expiresAt },
              ],
            };
          });
        } else if (msg.type === 'chat_message' && msg.channelId && msg.message) {
          const incoming = msg.message as ChatMessage;
          setState((prev) => {
            const rev = Math.max(prev.revision || 0, Number(msg.revision) || 0);
            const hasChannel = prev.channels.some((c) => c.id === msg.channelId);
            if (!hasChannel) {
              // Brand new channel not yet in local list -> silently fetch full state
              window.setTimeout(() => refreshStateSilently(), 10);
              return prev;
            }
            return {
              ...prev,
              revision: rev,
              channels: prev.channels.map((ch) => {
                if (ch.id !== msg.channelId) return ch;
                // Deduplicate real id or replace matching optimistic temp bubble
                const alreadyExists = ch.messages.some((m) => m.id === incoming.id);
                if (alreadyExists) return ch;
                const cleaned = ch.messages.filter(
                  (m) =>
                    !(
                      m.id.startsWith('temp-') &&
                      m.senderId === incoming.senderId &&
                      m.text === incoming.text
                    )
                );
                return {
                  ...ch,
                  messages: [...cleaned, incoming],
                  lastReadBy:
                    msg.actorId === currentUser.id
                      ? { ...(ch.lastReadBy || {}), [currentUser.id]: incoming.timestamp }
                      : ch.lastReadBy,
                };
              }),
            };
          });

          // Immediately clear sender's typing bubble
          if (msg.actorId) {
            setTypingUsersByChannel((prev) => {
              const cur = prev[msg.channelId];
              if (!cur) return prev;
              const filtered = cur.filter((item) => item.userId !== msg.actorId);
              if (filtered.length === cur.length) return prev;
              const next = { ...prev };
              if (filtered.length > 0) next[msg.channelId] = filtered;
              else delete next[msg.channelId];
              return next;
            });
          }

          // Smart foreground/background alert for messages from OTHER users
          if (msg.actorId !== currentUser.id && msg.event?.title) {
            const isViewingSameChat =
              typeof window !== 'undefined' &&
              document.visibilityState === 'visible' &&
              window.location.pathname === '/messages' &&
              (new URLSearchParams(window.location.search).get('channel') === msg.channelId ||
                (() => {
                  try {
                    return sessionStorage.getItem('too_active_chat_channel') === msg.channelId;
                  } catch {
                    return false;
                  }
                })());

            if (isViewingSameChat) {
              if (prefsRef.current.notificationSound) {
                playAppNotificationSound('message');
              }
            } else {
              const targetUrl = msg.event.url || `/messages?channel=${msg.channelId}`;
              notify(msg.event.title, msg.event.body, 'message', 'info', targetUrl);
              showLocalBgNotification(msg.event.title, msg.event.body || '', targetUrl, false);
            }
          }
        } else if (msg.type === 'chat_message_edited' && msg.channelId && msg.message) {
          const edited = msg.message as ChatMessage;
          setState((prev) => ({
            ...prev,
            revision: Math.max(prev.revision || 0, Number(msg.revision) || 0),
            channels: prev.channels.map((ch) =>
              ch.id !== msg.channelId
                ? ch
                : { ...ch, messages: ch.messages.map((m) => (m.id === edited.id ? edited : m)) }
            ),
          }));
        } else if (msg.type === 'chat_message_deleted' && msg.channelId && msg.msgId) {
          setState((prev) => ({
            ...prev,
            revision: Math.max(prev.revision || 0, Number(msg.revision) || 0),
            channels: prev.channels.map((ch) =>
              ch.id !== msg.channelId
                ? ch
                : { ...ch, messages: ch.messages.filter((m) => m.id !== msg.msgId) }
            ),
          }));
        } else if (msg.type === 'sync' && msg.state) {
          applyIncomingStateMonotonic(msg.state);
          const updatedSelf = (msg.state.users as User[]).find((u) => u.id === currentUser.id);
          if (updatedSelf && !updatedSelf.active) {
            setStoredToken(null);
            setCurrentUser(null);
            setState(EMPTY_STATE);
            notify('Oturum Sonlandırıldı', 'Hesabınız pasif duruma alındı.', 'normal', 'danger');
            return;
          }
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
          // Clear typing indicator when a message sync arrives from that actor
          if (msg.actorId && msg.event?.kind === 'message') {
            setTypingUsersByChannel((prev) => {
              const next: Record<string, TypingUserEntry[]> = {};
              for (const [chId, list] of Object.entries(prev)) {
                const filtered = list.filter((item) => item.userId !== msg.actorId);
                if (filtered.length > 0) next[chId] = filtered;
              }
              return next;
            });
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
            const targetUrl =
              msg.event.url ||
              (msg.event.kind === 'urgent' ? '/safety' : msg.event.kind === 'message' ? '/messages' : undefined);
            notify(msg.event.title, msg.event.body, soundKind, variant, targetUrl);
            showLocalBgNotification(
              msg.event.title,
              msg.event.body || '',
              targetUrl || '/',
              msg.event.kind === 'urgent'
            );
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
  }, [currentUser?.id, currentUser?.role, currentUser?.staffType, notify, refreshStateSilently, applyIncomingStateMonotonic]);

  const applySwUpdate = useCallback(() => {
    setSwUpdateReady(false);
    if (waitingWorker && 'serviceWorker' in navigator) {
      let reloaded = false;
      const doReload = () => {
        if (reloaded) return;
        reloaded = true;
        window.location.reload();
      };
      navigator.serviceWorker.addEventListener('controllerchange', doReload, { once: true });
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      window.setTimeout(doReload, 1200);
      return;
    }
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

  const setThemeWithTransition = useCallback(
    (nextTheme: ThemePreference, origin?: TransitionOrigin | null) => {
      const nextResolved: 'dark' | 'light' =
        nextTheme === 'system' ? (systemDark ? 'dark' : 'light') : nextTheme;

      if (nextResolved === resolvedTheme) {
        updatePreferences({ theme: nextTheme });
        return;
      }

      runTelegramThemeTransition(
        () => {
          flushSync(() => {
            setPreferences((prev) => {
              const next = { ...prev, theme: nextTheme };
              savePreferences(next);
              return next;
            });
          });
          const root = document.documentElement;
          root.classList.toggle('dark', nextResolved === 'dark');
          root.setAttribute('data-theme', nextResolved);
        },
        origin,
        prefsRef.current.reducedMotion
      );
    },
    [resolvedTheme, systemDark, updatePreferences]
  );

  const cycleTheme = useCallback(
    (origin?: TransitionOrigin | null) => {
      const order: ThemePreference[] = ['dark', 'light', 'system'];
      const next = order[(order.indexOf(preferences.theme) + 1) % order.length];
      setThemeWithTransition(next, origin);
    },
    [preferences.theme, setThemeWithTransition]
  );

  const enableWebPush = useCallback(async (): Promise<boolean> => {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        notify(
          'Önce Ana Ekrana Ekleyin',
          'iPhone cihazlarda bildirim alabilmek için uygulamayı Safari üzerinden Ana Ekrana eklemeniz gerekir.',
          'normal',
          'warning'
        );
        return false;
      }
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        notify(
          'Bildirim İzni Kapalı',
          'Telefon veya tarayıcı ayarlarından bildirim iznini açabilirsiniz.',
          'normal',
          'warning'
        );
        return false;
      }
      const { publicKey } = await apiClient.getVapidPublicKey();
      const reg = await navigator.serviceWorker.ready;
      const appServerKey = urlBase64ToUint8Array(publicKey) as unknown as BufferSource;
      let sub: PushSubscription;
      try {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey,
        });
      } catch {
        // Stale subscription with rotated VAPID key -> unsubscribe and retry once
        const existing = await reg.pushManager.getSubscription();
        if (existing) await existing.unsubscribe().catch(() => {});
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey,
        });
      }
      await apiClient.subscribePush(sub.toJSON());
      setPushSubscribed(true);
      updatePreferences({ notificationPromptDismissed: true });
      notify(
        'Anlık Bildirimler Açıldı',
        'Uygulama kapalıyken bile sınav, duyuru, mesaj ve acil güvenlik uyarıları ekranınıza düşecek.',
        'normal',
        'success'
      );
      return true;
    } catch (err) {
      notify(
        'Bildirim Etkinleştirilemedi',
        err instanceof Error ? err.message : 'Tarayıcı bildirim aboneliği kurulamadı.',
        'normal',
        'danger'
      );
      return false;
    }
  }, [notify, updatePreferences]);

  const sendTestPush = useCallback(async () => {
    try {
      await apiClient.sendTestPush();
      notify('Deneme Bildirimi Gönderildi', 'Telefonunuzun bildirim çubuğunu kontrol edin.', 'normal', 'success');
    } catch (err) {
      notify(
        'Deneme Bildirimi Gönderilemedi',
        err instanceof Error ? err.message : 'Önce anlık bildirimleri etkinleştirin.',
        'normal',
        'danger'
      );
    }
  }, [notify]);

  const loginWithCredentials = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await apiClient.login(email, password);
        setStoredToken(res.token);
        setCurrentUser(res.user);
        applyIncomingStateMonotonic(res.state, true);
        if (res.requiresRoleSelect) {
          setPendingAdminRoleSelect(true);
          notify('Yönetici Girişi Doğrulandı', 'Devam etmek istediğiniz görev görünümünü seçin.', 'normal', 'success');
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
    [notify, applyIncomingStateMonotonic]
  );

  const selectAdminRole = useCallback(
    async (role: UserRole, staffType?: StaffType) => {
      try {
        const res = await apiClient.selectAdminRole(role, staffType);
        setStoredToken(res.token);
        setCurrentUser(res.user);
        applyIncomingStateMonotonic(res.state, true);
        setPendingAdminRoleSelect(false);
      } catch (err) {
        notify(
          'Rol Seçilemedi',
          err instanceof Error ? err.message : 'Sunucu bağlantısı doğrulanamadı.',
          'normal',
          'danger'
        );
        throw err;
      }
    },
    [applyIncomingStateMonotonic, notify]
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
    // Unsubscribe push on logout so shared devices never receive the previous user's DMs/alerts
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then((reg) => reg.pushManager?.getSubscription())
        .then((sub) => {
          const endpoint = sub?.endpoint;
          if (endpoint) {
            apiClient.logout(endpoint).catch(() => {});
            sub?.unsubscribe().catch(() => {});
          } else {
            apiClient.logout().catch(() => {});
          }
        })
        .catch(() => {});
    } else {
      apiClient.logout().catch(() => {});
    }
    setPushSubscribed(false);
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
          'İşlem tamamlanamadı',
          err instanceof Error ? err.message : 'Beklenmeyen bir sorun oluştu',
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
        onboardingOpen,
        canNativeInstall: Boolean(deferredInstall),
        swUpdateReady,
        typingUsersByChannel,
        confirmState,
        setPwaModalOpen,
        setOnboardingOpen,
        triggerNativeInstall,
        applySwUpdate,
        confirmAction,
        closeConfirm,
        notify,
        dismissToast,
        loginWithCredentials,
        changePassword: (cur, next) =>
          runAction(async () => {
            const res = await apiClient.changePassword(cur, next);
            if (res.token) setStoredToken(res.token);
          }),
        selectAdminRole,
        cancelAdminRoleSelect,
        openAdminRoleSelector,
        logout,
        updatePreferences,
        setThemeWithTransition,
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
        updateAnnouncement: (id, p) =>
          runMutation(() => apiClient.updateAnnouncement(id, p).then(() => undefined)),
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
        saveScheduleStudio: (payload) =>
          runAction(() =>
            apiClient.saveScheduleStudio(payload).then((res) => {
              setState((prev) => ({
                ...prev,
                scheduleStudio: res.scheduleStudio,
                lessons: res.lessons,
                bellSchedule: res.bellSchedule,
                duties: res.duties,
              }));
            })
          ),
        createWorkOrder: (p) => runMutation(() => apiClient.createWorkOrder(p).then(() => undefined)),
        updateWorkOrder: (id, p) =>
          runMutation(() => apiClient.updateWorkOrder(id, p).then(() => undefined)),
        deleteWorkOrder: (id) =>
          runMutation(() => apiClient.deleteWorkOrder(id).then(() => undefined)),
        createRequest: (p) => runMutation(() => apiClient.createRequest(p).then(() => undefined)),
        resubmitRequest: (id, p) =>
          runMutation(() => apiClient.resubmitRequest(id, p).then(() => undefined)),
        deleteRequest: (id) =>
          runMutation(() => apiClient.deleteRequest(id).then(() => undefined)),
        updateRequestStatus: (id, s, n) =>
          runMutation(() => apiClient.updateRequestStatus(id, s, n).then(() => undefined)),
        createMeeting: (p) => runMutation(() => apiClient.createMeeting(p).then(() => undefined)),
        updateMeetingStatus: (id, status, targetClassName) =>
          runMutation(() =>
            apiClient.updateMeetingStatus(id, status, targetClassName).then(() => undefined)
          ),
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
        addMeetingStudentNote: (mId, sId, note) =>
          runMutation(() => apiClient.addMeetingStudentNote(mId, sId, note).then(() => undefined)),
        deleteMeetingStudentNote: (mId, nId) =>
          runMutation(() => apiClient.deleteMeetingStudentNote(mId, nId).then(() => undefined)),
        triggerSafetyAlert: (loc, note) =>
          runMutation(() => apiClient.triggerSafetyAlert(loc, note).then(() => undefined)),
        updateSafetyAlert: (id, s, note) =>
          runMutation(() => apiClient.updateSafetyAlert(id, s, note).then(() => undefined)),
        createVisitor: (p) => runMutation(() => apiClient.createVisitor(p).then(() => undefined)),
        checkoutVisitor: (id) =>
          runMutation(() => apiClient.checkoutVisitor(id).then(() => undefined)),
        createChannel: (p) => runMutation(() => apiClient.createChannel(p).then((r) => r.channel)),
        updateChannel: (id, p) =>
          runMutation(() => apiClient.updateChannel(id, p).then(() => undefined)),
        deleteChannel: (id) =>
          runMutation(() => apiClient.deleteChannel(id).then(() => undefined)),
        markChannelRead: async (id) => {
          const now = new Date().toISOString();
          if (userRef.current) {
            const uidSelf = userRef.current.id;
            setState((prev) => ({
              ...prev,
              channels: prev.channels.map((ch) =>
                ch.id === id
                  ? { ...ch, lastReadBy: { ...(ch.lastReadBy || {}), [uidSelf]: now } }
                  : ch
              ),
            }));
          }
          try {
            await apiClient.markChannelRead(id);
          } catch {
            // non-fatal
          }
        },
        sendTyping: async (channelId, isTyping = true) => {
          try {
            await apiClient.sendTyping(channelId, isTyping);
          } catch {
            // non-fatal
          }
        },
        sendMessage: async (chId, text, replyTo) => {
          const me = userRef.current;
          const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const nowIso = new Date().toISOString();
          if (me) {
            const optimisticMsg: ChatMessage = {
              id: tempId,
              senderId: me.id,
              senderName: me.name,
              senderTitle: me.title,
              text,
              timestamp: nowIso,
              replyTo,
            };
            setState((prev) => ({
              ...prev,
              channels: prev.channels.map((ch) =>
                ch.id === chId
                  ? {
                      ...ch,
                      messages: [...ch.messages, optimisticMsg],
                      lastReadBy: { ...(ch.lastReadBy || {}), [me.id]: nowIso },
                    }
                  : ch
              ),
            }));
          }
          try {
            const res = await apiClient.sendMessage(chId, text, replyTo);
            setState((prev) => ({
              ...prev,
              channels: prev.channels.map((ch) => {
                if (ch.id !== chId) return ch;
                const existsReal = ch.messages.some((m) => m.id === res.message.id);
                if (existsReal) {
                  return { ...ch, messages: ch.messages.filter((m) => m.id !== tempId) };
                }
                const hasTemp = ch.messages.some((m) => m.id === tempId);
                return {
                  ...ch,
                  messages: hasTemp
                    ? ch.messages.map((m) => (m.id === tempId ? res.message : m))
                    : [...ch.messages, res.message],
                  lastReadBy: me
                    ? { ...(ch.lastReadBy || {}), [me.id]: res.message.timestamp }
                    : ch.lastReadBy,
                };
              }),
            }));
          } catch (err) {
            // Roll back optimistic bubble on failure
            setState((prev) => ({
              ...prev,
              channels: prev.channels.map((ch) =>
                ch.id === chId ? { ...ch, messages: ch.messages.filter((m) => m.id !== tempId) } : ch
              ),
            }));
            notify(
              'Mesaj gönderilemedi',
              err instanceof Error ? err.message : 'Bağlantınızı kontrol edip tekrar deneyin.',
              'normal',
              'danger'
            );
            throw err;
          }
        },
        editMessage: async (chId, msgId, text) => {
          const res = await runAction(() => apiClient.editMessage(chId, msgId, text));
          setState((prev) => ({
            ...prev,
            channels: prev.channels.map((ch) =>
              ch.id !== chId
                ? ch
                : { ...ch, messages: ch.messages.map((m) => (m.id === msgId ? res.message : m)) }
            ),
          }));
        },
        deleteMessage: async (chId, msgId) => {
          await runAction(() => apiClient.deleteMessage(chId, msgId));
          setState((prev) => ({
            ...prev,
            channels: prev.channels.map((ch) =>
              ch.id !== chId ? ch : { ...ch, messages: ch.messages.filter((m) => m.id !== msgId) }
            ),
          }));
        },
        openDirectChannel: (target) =>
          runMutation(() => apiClient.openDirectChannel(target.id).then((r) => r.channel.id)),
        upsertStudents: (students) => runMutation(() => apiClient.upsertStudents(students)),
        updateStudent: (id, patch) =>
          runMutation(() => apiClient.updateStudent(id, patch).then(() => undefined)),
        deleteStudent: (id) =>
          runMutation(() => apiClient.deleteStudent(id).then(() => undefined)),
        clearClassStudents: (className) =>
          runMutation(() => apiClient.clearClassStudents(className).then(() => undefined)),
        saveAttendance: (p) =>
          runMutation(() => apiClient.saveAttendance(p).then(() => undefined)),
        createStudentLog: (p) =>
          runMutation(() => apiClient.createStudentLog(p).then(() => undefined)),
        deleteStudentLog: (id) =>
          runMutation(() => apiClient.deleteStudentLog(id).then(() => undefined)),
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
                'Ders Programından Aktarıldı',
                `+${res.addedClasses} şube, +${res.addedRooms} derslik, +${res.addedCourses} ders eklendi.`,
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
        updateBellConfig: (config) =>
          runMutation(() =>
            apiClient.updateBellConfig(config).then(() => {
              notify('Zil Düzeni Kaydedildi', 'Sabahçı / Öğleci zil saatleri güncellendi.', 'normal', 'success');
            })
          ),
        runEcosystemAction: async (fn, successToast) => {
          const result = await runMutation(fn);
          if (successToast) {
            notify(successToast.title, successToast.description, 'normal', 'success');
          }
          return result;
        },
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
