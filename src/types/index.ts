// RBAC Role Definitions (parent is defined for Phase 2 extensibility, disabled in Phase 1)
export type UserRole = 'principal' | 'admin' | 'teacher' | 'staff' | 'parent';
export type StaffType = 'memur' | 'hizmetli' | 'guvenlik';

export type PermissionKey =
  | 'announcements_create'
  | 'exams_manage'
  | 'schedule_manage'
  | 'duty_manage'
  | 'tasks_assign'
  | 'requests_review'
  | 'meetings_manage'
  | 'safety_manage'
  | 'staff_manage'
  | 'qr_manage';

export type RolePermissionMatrix = Record<UserRole, PermissionKey[]>;

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isSuperAdmin?: boolean;
  title: string;
  branch?: string;
  staffType?: StaffType;
  shift?: string;
  room?: string;
  avatarInitials: string;
  extraPermissions?: PermissionKey[];
  customResponsibilities?: string[];
  active: boolean;
}

export interface BellPeriod {
  period: number;
  label: string;
  start: string; // "08:30"
  end: string;   // "09:10"
}

export type AnnouncementPriority = 'normal' | 'urgent';
export type AnnouncementAudience = 'all' | 'admin' | 'teachers' | 'staff' | 'department';

export interface Announcement {
  id: string;
  title: string;
  content: string;
  priority: AnnouncementPriority;
  audience: AnnouncementAudience;
  departmentName?: string;
  attachmentName?: string;
  authorId: string;
  authorName: string;
  authorTitle: string;
  createdAt: string;
  readBy: string[];
  targetUserIds: string[];
}

export type DayOfWeek = 'Pazartesi' | 'Salı' | 'Çarşamba' | 'Perşembe' | 'Cuma';

export interface LessonSlot {
  id: string;
  day: DayOfWeek;
  period: number;
  timeRange: string;
  className: string;
  subject: string;
  teacherId: string;
  room: string;
  substituteTeacherId?: string;
  substitutionNote?: string;
  substitutionDate?: string;
}

export interface DutySlot {
  id: string;
  day: DayOfWeek;
  location: string;
  timeRange: string;
  userId: string;
  roleLabel: string;
}

export interface DutyLog {
  id: string;
  dutyId?: string;
  location: string;
  status: 'Sorunsuz Tamamlandı' | 'Olay / Eksik Bildirimi';
  note?: string;
  qrVerified: boolean;
  userId: string;
  userName: string;
  createdAt: string;
}

export interface DykCourse {
  id: string;
  title: string;
  grade: string;
  day: string;
  timeRange: string;
  room: string;
  teacherId: string;
  note?: string;
}

export type TaskCategory =
  | 'Akıllı Tahta'
  | 'Elektrik/Aydınlatma'
  | 'Temizlik'
  | 'Sıra/Mobilya'
  | 'Diğer';

export type TaskStatus = 'Açık' | 'Atandı' | 'Sürüyor' | 'Çözüldü';
export type TaskPriority = 'Normal' | 'Yüksek' | 'Acil';

export interface WorkOrder {
  id: string;
  title: string;
  category: TaskCategory;
  location: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  createdById: string;
  createdByName: string;
  assignedToId?: string;
  assignedToName?: string;
  photoDataUrl?: string;
  closingNote?: string;
  qrVerified?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type RequestType =
  | 'İzin / Rapor Ön Bildirimi'
  | 'Fotokopi / Baskı'
  | 'Malzeme Talebi'
  | 'Görevlendirme Dilekçesi';

export type RequestStatus =
  | 'Bekliyor'
  | 'İnceleniyor'
  | 'Onaylandı'
  | 'Revize'
  | 'Reddedildi'
  | 'Tamamlandı';

export interface RequestTimelineItem {
  status: RequestStatus;
  note?: string;
  actorName: string;
  timestamp: string;
}

export interface SchoolRequest {
  id: string;
  type: RequestType;
  title: string;
  description: string;
  dateRange?: string;
  quantity?: string;
  requesterId: string;
  requesterName: string;
  requesterTitle: string;
  status: RequestStatus;
  reviewerNote?: string;
  createdAt: string;
  timeline: RequestTimelineItem[];
}

export interface MeetingActionItem {
  id: string;
  text: string;
  ownerName: string;
  completed: boolean;
}

export interface MeetingAttendee {
  userId: string;
  name: string;
  timestamp: string;
  viaQr: boolean;
}

export interface Meeting {
  id: string;
  title: string;
  group: string;
  date: string;
  time: string;
  location: string;
  status: 'Yaklaşan' | 'Tamamlandı';
  agenda: string[];
  decisions: string[];
  actionItems: MeetingActionItem[];
  attendees?: MeetingAttendee[];
  organizerName: string;
}

export type SafetyLocation =
  | 'Ana Kapı'
  | 'Arka Bahçe'
  | 'Zemin Kat Koridor'
  | '1. Kat'
  | '2. Kat'
  | 'Kantin / Yemekhane';

export type SafetyStatus = 'Aktif' | 'Müdahale Ediliyor' | 'Çözüldü';

export interface SafetyAlert {
  id: string;
  location: SafetyLocation;
  note?: string;
  triggeredById: string;
  triggeredByName: string;
  triggeredByTitle: string;
  status: SafetyStatus;
  responderName?: string;
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VisitorRecord {
  id: string;
  fullName: string;
  visitingPerson: string;
  reason: string;
  checkInAt: string;
  checkOutAt?: string;
  recordedBy: string;
  qrVerified?: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderTitle: string;
  text: string;
  timestamp: string;
}

export interface MessageChannel {
  id: string;
  name: string;
  type: 'group' | 'direct';
  description: string;
  participantIds: string[];
  messages: ChatMessage[];
}

export type QrTokenKind = 'duty_checkin' | 'meeting_attendance' | 'task_close' | 'visitor_pass';

export interface QrVerificationRecord {
  userId: string;
  userName: string;
  userTitle: string;
  timestamp: string;
}

export interface QrToken {
  id: string;
  code: string;
  kind: QrTokenKind;
  targetId?: string;
  label: string;
  createdById: string;
  createdByName: string;
  createdAt: string;
  verifications: QrVerificationRecord[];
}

// === SINAV PANOSU (BIGA MYO FEATURE PARITY, ADAPTED FOR TURGUT OZAL ORTAOKULU) ===
export interface ExamClass {
  id: string;
  name: string; // e.g. "8-A"
  grade: string; // "5. Sınıf" | "6. Sınıf" | "7. Sınıf" | "8. Sınıf"
  studentCount: number;
}

export interface ExamRoom {
  id: string;
  name: string; // e.g. "Salon 101 (8-A)"
  examCapacity: number;
  rows: number;
  cols: number;
  floor: string;
}

export interface ExamCourse {
  id: string;
  name: string; // e.g. "Matematik"
  classIds: string[]; // supports Ortak Sınav (multiple classes at same slot)
  commonGroup?: string; // e.g. "8. Sınıf Ortak"
  durationMin: number;
  studentCount: number;
  ownerTeacherId?: string;
}

export interface ExamSlot {
  id: string;
  courseId: string;
  date: string; // YYYY-MM-DD
  time: string; // "09:00"
  roomIds: string[]; // supports automatic multi-room splitting
  invigilatorIds: string[]; // 1 per room
  pinned: boolean;
  revised?: boolean;
  trackingStatus: 'Planlandı' | 'Zarf Basıldı' | 'Gözetmene Teslim' | 'İdareye Teslim';
}

export interface ExamPanelState {
  termName: string;
  classes: ExamClass[];
  rooms: ExamRoom[];
  courses: ExamCourse[];
  slots: ExamSlot[];
  /** teacherId -> array of unavailable slot keys "YYYY-MM-DD|HH:MM" */
  availability: Record<string, string[]>;
  tracking?: { slotId: string; note: string; updatedAt: string }[];
}

export type ThemePreference = 'system' | 'dark' | 'light';
export type FontScalePreference = 'normal' | 'large';

export interface AppPreferences {
  theme: ThemePreference;
  fontScale: FontScalePreference;
  notificationsEnabled: boolean;
  notificationSound: boolean;
  compactMode: boolean;
  reducedMotion: boolean;
  sidebarDefaultCollapsed: boolean;
  pwaGuideDismissed: boolean;
}

export interface AppState {
  revision: number;
  users: User[];
  rolePermissions: RolePermissionMatrix;
  bellSchedule: BellPeriod[];
  announcements: Announcement[];
  lessons: LessonSlot[];
  duties: DutySlot[];
  dutyLogs: DutyLog[];
  dykCourses: DykCourse[];
  workOrders: WorkOrder[];
  requests: SchoolRequest[];
  meetings: Meeting[];
  safetyAlerts: SafetyAlert[];
  visitors: VisitorRecord[];
  channels: MessageChannel[];
  qrTokens: QrToken[];
  examPanel: ExamPanelState;
}
