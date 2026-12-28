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
  /** True when SuperAdmin is previewing another role's exact permissions */
  inPerspectivePreview?: boolean;
  title: string;
  branch?: string;
  /** Multi-branch support (e.g. ["Sosyal Bilgiler", "T.C. İnkılap Tarihi"]) */
  branches?: string[];
  staffType?: StaffType;
  shift?: string;
  room?: string;
  avatarInitials: string;
  extraPermissions?: PermissionKey[];
  customResponsibilities?: string[];
  /** Exam Panel Invigilation Settings */
  canInvigilate?: boolean;
  exemptReason?: string;
  maxDailyExams?: number;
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
  attachmentDataUrl?: string;
  attachmentMime?: string;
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
  pinned?: boolean;
  curriculumId?: string;
  isBlockSecond?: boolean;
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
  attachmentName?: string;
  attachmentDataUrl?: string;
  attachmentMime?: string;
  requesterId: string;
  requesterName: string;
  requesterTitle: string;
  status: RequestStatus;
  reviewerNote?: string;
  qrVerified?: boolean;
  qrDeliveredBy?: string;
  qrDeliveredAt?: string;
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

export interface MeetingStudentNote {
  id: string;
  studentId: string;
  studentNo: string;
  studentName: string;
  className: string;
  note: string;
  authorName: string;
  createdAt: string;
}

export interface Meeting {
  id: string;
  title: string;
  group: string;
  targetClassName?: string;
  date: string;
  time: string;
  location: string;
  status: 'Yaklaşan' | 'Tamamlandı';
  agenda: string[];
  decisions: string[];
  actionItems: MeetingActionItem[];
  attendees?: MeetingAttendee[];
  studentNotes?: MeetingStudentNote[];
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
  verifiedByName?: string;
  verifiedAt?: string;
  checkedOutByName?: string;
}

export interface ChatMessageReply {
  id: string;
  senderName: string;
  text: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderTitle: string;
  text: string;
  timestamp: string;
  editedAt?: string;
  replyTo?: ChatMessageReply;
}

export interface MessageChannel {
  id: string;
  name: string;
  type: 'group' | 'direct';
  description: string;
  participantIds: string[];
  /** Roles allowed to view/read this group channel */
  readRoles?: UserRole[];
  /** Roles allowed to post messages in this group channel (enables Read-Only Announcement Channels) */
  writeRoles?: UserRole[];
  /** userId -> ISO timestamp of last read */
  lastReadBy?: Record<string, string>;
  createdById?: string;
  messages: ChatMessage[];
}

export type QrTokenKind =
  | 'duty_checkin'
  | 'meeting_attendance'
  | 'task_close'
  | 'task_report_location'
  | 'visitor_pass'
  | 'exam_envelope'
  | 'request_delivery';

export interface QrVerificationRecord {
  userId: string;
  userName: string;
  userTitle: string;
  timestamp: string;
  actionSummary?: string;
}

export interface QrToken {
  id: string;
  code: string;
  kind: QrTokenKind;
  targetId?: string;
  locationName?: string;
  persistent?: boolean;
  label: string;
  createdById: string;
  createdByName: string;
  createdAt: string;
  verifications: QrVerificationRecord[];
}

export interface QrVerifyResponse {
  ok: boolean;
  qrToken: QrToken;
  actionTitle: string;
  actionDetail: string;
  redirectUrl: string;
}

// ============================================================================
// SINAV PANOSU (BIGA MYO FULL ENGINE ADAPTED FOR TURGUT OZAL ORTAOKULU / MEB)
// ============================================================================

export type ExamKind =
  | '1. Ortak Yazılı'
  | '2. Ortak Yazılı'
  | 'LGS Deneme Sınavı'
  | 'Mazeret Sınavı'
  | 'Tarama / Kazanım';

export type DocTheme = 'corporate' | 'odak' | 'mono';

export type ExamDeliveryMode = 'standard' | 'butterfly' | 'practice' | 'central_trial';

export interface ExamSignatory {
  role: string;
  name: string;
  title: string;
}

export interface ExamDocSettings {
  governorateTitle: string;
  schoolTitle: string;
  defaultDocTheme: DocTheme;
  rulesText: string;
  signatories: ExamSignatory[];
  availabilityLocked: boolean;
}

export interface ExamTerm {
  id: string;
  academicYear: string;
  semester: '1. Dönem' | '2. Dönem';
  examKind: ExamKind;
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  excludedDates: string[];
  sessionTimes: string[]; // ["08:30", "10:10", "11:50", "13:20"]
  maxExamsPerDayPerClass: number; // MEB default: 2
  minRestMinutes: number;         // default: 15
  respectWeeklyLessons: boolean;
  respectDutyTeachers: boolean;
  status: 'draft' | 'published';
  versionLabel: string;
  publishedAt?: string;
  publicCode: string;
}

export interface ExamClass {
  id: string;
  name: string; // e.g. "8-A"
  grade: string; // "5. Sınıf" | "6. Sınıf" | "7. Sınıf" | "8. Sınıf"
  studentCount: number;
  homeroomName?: string;
  advisorTeacherId?: string;
}

export interface ExamRoom {
  id: string;
  code?: string; // e.g. "S-201"
  name: string;  // e.g. "Salon 201 (8-A)"
  normalCapacity?: number;
  examCapacity: number;
  rows: number;
  cols: number;
  floor: string;
  features?: string[];
  active?: boolean;
}

export interface ExamCourse {
  id: string;
  code?: string; // e.g. "MAT-8"
  name: string;  // e.g. "Matematik"
  grade?: string; // e.g. "8. Sınıf"
  classIds: string[]; // supports Ortak Sınav (multiple classes at same slot)
  commonGroup?: string; // e.g. "8. Sınıf Matematik Ortak" or "Kelebek Grup-1"
  durationMin: number;
  studentCount: number;
  ownerTeacherId?: string;
  teacherIds?: string[];
  deliveryMode?: ExamDeliveryMode;
  colorHex?: string;
  notes?: string;
}

export interface ExamRoomAllocation {
  roomId: string;
  allocatedCount: number;
  classBreakdown?: { classId: string; className: string; count: number }[];
}

export interface ExamInvigilatorAssignment {
  roomId: string | null;
  teacherId: string;
  role: 'primary' | 'reserve';
}

export interface ExamTrackingFlags {
  questionsReady: boolean;
  printedAndSealed: boolean;
  deliveredToInvigilator: boolean;
  returnedToOffice?: boolean;
  papersGraded: boolean;
  eOkulEntered: boolean;
  qrVerifiedAt?: string;
  qrVerifiedBy?: string;
  qrReturnedAt?: string;
  qrReturnedBy?: string;
  updatedAt?: string;
}

export type ExamTrackingStatus =
  | 'Planlandı'
  | 'Soru Hazır'
  | 'Zarf Basıldı'
  | 'Gözetmene Teslim'
  | 'Okundu'
  | 'e-Okul Girildi'
  | 'İdareye Teslim';

export interface ExamSlot {
  id: string;
  termId?: string;
  courseId: string;
  date: string; // YYYY-MM-DD
  time: string; // "08:30"
  durationMin?: number;
  roomIds: string[];
  allocations?: ExamRoomAllocation[];
  invigilatorIds: string[];
  invigilators?: ExamInvigilatorAssignment[];
  pinned: boolean;
  revised?: boolean;
  previousSnapshot?: { date: string; time: string };
  note?: string;
  trackingStatus: ExamTrackingStatus;
  trackingFlags?: ExamTrackingFlags;
}

export interface PublicExamScheduleDTO {
  governorateTitle: string;
  schoolTitle: string;
  rulesText: string;
  term: {
    title: string;
    academicYear: string;
    semester: string;
    examKind: string;
    versionLabel: string;
    status: 'draft' | 'published';
    publishedAt?: string;
    publicCode: string;
  };
  classes: { id: string; name: string; grade: string }[];
  exams: {
    id: string;
    date: string;
    time: string;
    durationMin: number;
    courseCode: string;
    courseName: string;
    grade: string;
    classIds: string[];
    classNames: string[];
    deliveryMode: ExamDeliveryMode;
    revised: boolean;
    previousDate?: string;
    previousTime?: string;
    rooms: { name: string; floor: string; allocatedCount: number }[];
  }[];
}

export interface ExamPanelState {
  activeTermId?: string;
  termName: string;
  terms?: ExamTerm[];
  classes: ExamClass[];
  rooms: ExamRoom[];
  courses: ExamCourse[];
  slots: ExamSlot[];
  /** teacherId -> array of unavailable slot keys "YYYY-MM-DD|HH:MM" or "DOW:1..5|HH:MM" */
  availability: Record<string, string[]>;
  docSettings?: ExamDocSettings;
  tracking?: { slotId: string; note: string; updatedAt: string }[];
}

// ============================================================================
// SINIF ÖĞRENCİ LİSTESİ & EKOSİSTEM ENTEGRASYONLARI (KVKK UYUMLU • SIFIR T.C.)
// ============================================================================

export interface StudentRecord {
  id: string;
  studentNo: string;
  fullName: string;
  className: string; // "8-A"
  grade: string;     // "8. Sınıf"
  gender?: 'K' | 'E';
  frontRowPreferred?: boolean;
  specialNeedsNote?: string;
  parentContactNote?: string;
  createdAt: string;
}

export interface LessonAttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  day: string;
  period: number;
  className: string;
  subject: string;
  kind: 'lesson' | 'dyk';
  sourceId?: string;
  teacherId: string;
  teacherName: string;
  totalStudents: number;
  absentStudentIds: string[];
  lateStudentIds: string[];
  excusedStudentIds: string[];
  note?: string;
  updatedAt: string;
}

export type StudentOperationalLogType =
  | 'late_slip'
  | 'infirmary'
  | 'early_leave'
  | 'guidance_referral';

export interface StudentOperationalLog {
  id: string;
  studentId: string;
  studentNo: string;
  studentName: string;
  className: string;
  type: StudentOperationalLogType;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  note?: string;
  recordedById: string;
  recordedByName: string;
  createdAt: string;
}

// ============================================================================
// SÜRÜKLE-BIRAK DERS PROGRAMI STÜDYOSU (MEB ORTAOKUL)
// ============================================================================

export interface ScheduleStudioClass {
  id: string;
  name: string;        // "8-A"
  grade: string;       // "8. Sınıf"
  defaultRoom: string; // "D-201"
  studentCount: number;
}

export interface ScheduleStudioRoom {
  id: string;
  name: string; // "Fen Laboratuvarı"
  kind: 'classroom' | 'lab' | 'workshop' | 'gym';
  capacity: number;
}

export interface ScheduleCurriculumItem {
  id: string;
  className: string;
  subject: string;
  teacherId: string;
  weeklyHours: number;
  blockMode: 'single' | '2_block';
  room?: string;
  colorHex?: string;
}

export interface TeacherScheduleConstraint {
  closedSlots: string[]; // e.g. ["Pazartesi|1", "Cuma|7"]
  preferredFreeDay?: DayOfWeek;
  maxDailyHours?: number;
}

export interface ScheduleStudioState {
  classes: ScheduleStudioClass[];
  rooms: ScheduleStudioRoom[];
  curriculum: ScheduleCurriculumItem[];
  teacherConstraints: Record<string, TeacherScheduleConstraint>;
  updatedAt?: string;
}

export type ThemePreference = 'system' | 'dark' | 'light';
export type FontScalePreference = 'normal' | 'large';
export type AccentTheme =
  | 'lime'
  | 'matte_yellow'
  | 'matte_pink'
  | 'bright_pink'
  | 'red'
  | 'blue'
  | 'purple'
  | 'emerald';

export interface AppPreferences {
  theme: ThemePreference;
  accentTheme: AccentTheme;
  fontScale: FontScalePreference;
  notificationsEnabled: boolean;
  notificationSound: boolean;
  compactMode: boolean;
  reducedMotion: boolean;
  sidebarDefaultCollapsed: boolean;
  pwaGuideDismissed: boolean;
  onboardingCompleted: boolean;
  notificationPromptDismissed: boolean;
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
  students: StudentRecord[];
  attendanceRecords: LessonAttendanceRecord[];
  studentLogs: StudentOperationalLog[];
  scheduleStudio: ScheduleStudioState;
}
