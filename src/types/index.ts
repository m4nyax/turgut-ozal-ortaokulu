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
  | 'qr_manage'
  | 'pdr_manage'
  | 'library_manage'
  | 'ek_ders_manage';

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

export type ShiftKind = 'morning' | 'afternoon';

export interface BellPeriod {
  period: number;
  label: string;
  start: string; // "07:50"
  end: string;   // "08:30"
}

export interface BellConfig {
  shiftMode: 'single' | 'dual';
  morningLabel: string;
  afternoonLabel: string;
  morningGrades: string[];
  afternoonGrades: string[];
  morningSchedule: BellPeriod[];
  afternoonSchedule: BellPeriod[];
  lgsDate?: string; // e.g. "2027-06-06"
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
  requiresSignature?: boolean;
  acknowledgedBy?: { userId: string; userName: string; timestamp: string }[];
}

export type DayOfWeek = 'Pazartesi' | 'Salı' | 'Çarşamba' | 'Perşembe' | 'Cuma';

export interface LessonSlot {
  id: string;
  day: DayOfWeek;
  period: number;
  shift?: ShiftKind;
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
  shift?: ShiftKind;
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
  | 'request_delivery'
  | 'facility_checkin'
  | 'library_book';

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
  dismissalMode?: 'Servis' | 'Veli Alımı' | 'Yaya';
  busId?: string;
  healthAlert?: {
    condition: string;
    actionPlan: string;
    allowHealthPhone?: boolean;
    emergencyPhone?: string;
    updatedAt?: string;
  };
  mediaConsent?: 'approved' | 'denied' | 'pending';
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
  shift?: ShiftKind;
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

// ============================================================================
// 16 MODÜLLÜK KURUMSAL EKOSİSTEM GENİŞLEMELERİ (PURSAKLAR TURGUT ÖZAL ORTAOKULU)
// ============================================================================

// Modül 2: Ortak Mekan & Laboratuvar Rezervasyonu
export type FacilityKind = 'lab' | 'computer' | 'workshop' | 'hall' | 'library' | 'playroom' | 'other';

export interface SchoolFacility {
  id: string;
  name: string;
  kind: FacilityKind;
  floor: string;
  capacity: number;
  features: string[];
  active: boolean;
}

export interface FacilityReservation {
  id: string;
  facilityId: string;
  facilityName: string;
  date: string; // YYYY-MM-DD
  shift: ShiftKind;
  period: number;
  timeRange: string;
  className: string;
  purpose: string;
  teacherId: string;
  teacherName: string;
  techRequestNote?: string;
  qrVerified?: boolean;
  qrVerifiedAt?: string;
  createdAt: string;
}

// Modül 3: "Temiz Sınıflar" Günlük Puanlama & Temizlik Kontrol
export interface CleanlinessScore {
  id: string;
  date: string; // YYYY-MM-DD
  shift: ShiftKind;
  className: string;
  deskOrder: number;   // 1-5
  boardFloor: number;  // 1-5
  recycling: number;   // 1-5
  averageScore: number;
  note?: string;
  scorerId: string;
  scorerName: string;
  createdAt: string;
}

export interface CleaningCheckItem {
  id: string;
  date: string; // YYYY-MM-DD
  shift: ShiftKind;
  zone: string;
  completed: boolean;
  completedById?: string;
  completedByName?: string;
  completedAt?: string;
  note?: string;
}

// Modül 4: Okul Kütüphanesi (QR / ISBN Barkod)
export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  isbn: string;
  category: string;
  shelf: string;
  copiesTotal: number;
  copiesAvailable: number;
  createdAt: string;
}

export interface LibraryLoan {
  id: string;
  bookId: string;
  bookTitle: string;
  bookIsbn: string;
  studentId: string;
  studentNo: string;
  studentName: string;
  className: string;
  borrowedAt: string;
  dueDate: string; // YYYY-MM-DD
  returnedAt?: string;
  issuedById: string;
  issuedByName: string;
}

// Modül 5: Anasınıfı (3 Şube) & Özel Eğitim / Destek Eğitim / BEP
export interface PreschoolMenuDay {
  day: DayOfWeek;
  breakfast: string;
  lunch: string;
  snack: string;
  allergenNote?: string;
}

export interface PreschoolPickupRecord {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  authorizedGuardians: string[];
  handedOverDate?: string;
  handedOverTime?: string;
  handedOverTo?: string;
  handedOverByName?: string;
  note?: string;
}

export interface BepPlanRecord {
  id: string;
  studentId: string;
  studentNo: string;
  studentName: string;
  className: string;
  supportRoomHours: number;
  supportTeacherId?: string;
  supportTeacherName?: string;
  supportScheduleText: string;
  nextMeetingDate: string;
  goalsSummary: string;
  status: 'Aktif' | 'Gözden Geçirilecek' | 'Tamamlandı';
  updatedAt: string;
}

// Modül 6: Ek Ders Puantaj & KBS
export interface EkDersAdjustment {
  id: string;
  month: string; // YYYY-MM
  teacherId: string;
  extraHours: number;
  deductionHours: number;
  note?: string;
  updatedAt: string;
}

export interface EkDersTeacherRow {
  teacherId: string;
  teacherName: string;
  title: string;
  branch: string;
  weeklyLessonHours: number;
  monthlyLessonExtra: number;
  dutyExtraHours: number;
  dykExtraHours: number;
  substitutionHours: number;
  examDutyHours: number;
  approvedLeaveDeduction: number;
  manualExtraHours: number;
  manualDeductionHours: number;
  manualNote?: string;
  totalPayableHours: number;
}

// Modül 8: Veli Görüşme & Randevu Takvimi
export interface TeacherOfficeHour {
  id: string;
  teacherId: string;
  day: DayOfWeek;
  timeRange: string;
  location: string;
}

export type ParentAppointmentStatus = 'Bekliyor' | 'Onaylandı' | 'Kapıda' | 'Tamamlandı' | 'İptal';

export interface ParentAppointment {
  id: string;
  teacherId: string;
  teacherName: string;
  parentName: string;
  parentPhone?: string;
  studentName: string;
  className: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  topic: string;
  status: ParentAppointmentStatus;
  visitorRecordId?: string;
  note?: string;
  createdAt: string;
}

// Modül 9: İzin/Rapor -> Otomatik İkame Önerisi
export interface SubstitutionSuggestionSlot {
  lessonId: string;
  day: DayOfWeek;
  period: number;
  shift: ShiftKind;
  timeRange: string;
  className: string;
  subject: string;
  room: string;
  currentSubstituteId?: string;
  candidates: {
    teacherId: string;
    teacherName: string;
    sameBranch: boolean;
    dailyLoad: number;
    branches: string[];
  }[];
}

// Modül 10: PDR / Rehberlik Servisi (Yüksek KVKK İzolasyonu)
export type PdrReferralStatus = 'Bekliyor' | 'Görüşüldü' | 'Takip Ediliyor' | 'Kapandı';
export type PdrCategory =
  | 'Devamsızlık'
  | 'Akademik Destek'
  | 'Akran İlişkileri'
  | 'Duygusal/Sosyal'
  | 'Aile/Veli Görüşmesi'
  | 'Diğer';

export interface PdrReferral {
  id: string;
  studentId: string;
  studentNo: string;
  studentName: string;
  className: string;
  category: PdrCategory;
  urgency: 'Normal' | 'Öncelikli' | 'Acil';
  briefReason: string;
  status: PdrReferralStatus;
  referrerId: string;
  referrerName: string;
  counselorStatusNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PdrConfidentialSession {
  id: string;
  referralId?: string;
  studentId: string;
  studentNo: string;
  studentName: string;
  className: string;
  date: string;
  sessionType: 'Bireysel Öğrenci' | 'Veli Görüşmesi' | 'Öğretmen Müşavirliği' | 'Risk Takibi';
  confidentialNotes: string;
  followUpDate?: string;
  riskLevel: 'Düşük' | 'Orta' | 'Yüksek';
  counselorId: string;
  counselorName: string;
  createdAt: string;
}

// Modül 11: Kurul, Komisyon, Kulüp, Proje (TÜBİTAK/eTwinning) & Belirli Günler
export type CommitteeKind = 'Kurul' | 'Komisyon' | 'Kulüp' | 'Proje (TÜBİTAK / eTwinning)';

export interface SchoolCommittee {
  id: string;
  kind: CommitteeKind;
  name: string;
  leadTeacherId?: string;
  memberIds: string[];
  description?: string;
  meetingSchedule?: string;
  deliverables: { id: string; title: string; dueDate?: string; completed: boolean }[];
  createdAt: string;
}

export interface SpecialDayEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  category: 'Resmî Bayram' | 'Anma Günü' | 'Belirli Hafta' | 'Okul Etkinliği / Fuar';
  responsibleTeacherIds: string[];
  responsibleClass?: string;
  note?: string;
  completed?: boolean;
}

// Modül 12: LGS & Deneme Sınavı Analizi
export interface LgsStudentResult {
  studentId?: string;
  studentNo: string;
  studentName: string;
  className: string;
  turkce: number;
  mat: number;
  fen: number;
  inkilap: number;
  din: number;
  ing: number;
  totalNet: number;
  score: number;
}

export interface LgsTrialExam {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  grade: string;
  results: LgsStudentResult[];
  createdById: string;
  createdByName: string;
  createdAt: string;
}

// Modül 13: Nöbetçi Öğrenci & Okul Servisi / Çıkış
export interface DutyStudentAssignment {
  id: string;
  date: string; // YYYY-MM-DD
  day: DayOfWeek;
  shift: ShiftKind;
  location: string;
  studentId: string;
  studentNo: string;
  studentName: string;
  className: string;
  createdAt: string;
}

export interface SchoolBusRoute {
  id: string;
  plate: string;
  routeName: string;
  driverName: string;
  driverPhone: string;
  hostessName?: string;
  shift: ShiftKind | 'both';
  studentIds: string[];
  note?: string;
}

// Modül 14: Kurum İçi Hızlı Anket / Oylama
export interface SchoolPollOption {
  id: string;
  text: string;
  voterIds: string[];
}

export interface SchoolPoll {
  id: string;
  title: string;
  description?: string;
  audience: AnnouncementAudience;
  anonymous: boolean;
  closed: boolean;
  options: SchoolPollOption[];
  authorId: string;
  authorName: string;
  createdAt: string;
}

// Modül 15: SQLite Denetim Kaydı (Audit Log)
export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId?: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  meta?: Record<string, unknown>;
}

export interface StorageStatsDTO {
  engine: string;
  journalMode: string;
  filePath: string;
  sizeBytes: number;
  bucketCount: number;
  auditLogCount: number;
}

// Modül 16: Salt-Okunur Veli Bilgilendirme Portalı
export interface ParentAccessCode {
  id: string;
  code: string;
  studentId: string;
  studentNo: string;
  studentName: string;
  className: string;
  active: boolean;
  createdAt: string;
}

export interface PublicTvBoardDTO {
  schoolTitle: string;
  schoolCode: string;
  serverTimeIso: string;
  turkeyDate: string;
  turkeyTime: string;
  todayName: string;
  bellConfig: BellConfig;
  todayLessons: {
    id: string;
    shift: ShiftKind;
    period: number;
    timeRange: string;
    className: string;
    subject: string;
    teacherName: string;
    room: string;
    isSubstituted: boolean;
  }[];
  todayDuties: {
    id: string;
    shift: ShiftKind;
    location: string;
    timeRange: string;
    teacherName: string;
    roleLabel: string;
  }[];
  announcements: {
    id: string;
    title: string;
    content: string;
    priority: AnnouncementPriority;
    createdAt: string;
  }[];
  upcomingExams: {
    id: string;
    date: string;
    time: string;
    courseName: string;
    classNames: string[];
  }[];
  cleanestClassesMorning: { className: string; avgScore: number; count: number }[];
  cleanestClassesAfternoon: { className: string; avgScore: number; count: number }[];
  upcomingSpecialDays: { id: string; title: string; date: string; category: string }[];
  activeTournaments?: {
    id: string;
    title: string;
    category: string;
    leaderName?: string;
    matchesCount: number;
    recentMatch?: string;
  }[];
  lgsDate: string;
}

export interface PublicParentPortalDTO {
  student: {
    studentNo: string;
    fullName: string;
    className: string;
    grade: string;
    dismissalMode?: string;
    mediaConsent?: 'approved' | 'denied' | 'pending';
    busInfo?: { plate: string; routeName: string; driverName: string; driverPhone: string };
  };
  attendanceSummary: {
    absentCount: number;
    lateCount: number;
    excusedCount: number;
    recentLogs: { date: string; time: string; type: string }[];
  };
  upcomingExams: {
    id: string;
    date: string;
    time: string;
    courseName: string;
    rooms: string[];
  }[];
  preschoolMenu: PreschoolMenuDay[];
  teacherOfficeHours: {
    teacherId: string;
    teacherName: string;
    branch: string;
    day: DayOfWeek;
    timeRange: string;
    location: string;
  }[];
  schoolAnnouncements: {
    id: string;
    title: string;
    content: string;
    createdAt: string;
  }[];
  lostItems?: {
    id: string;
    title: string;
    category: string;
    foundLocation: string;
    foundDate: string;
    photoDataUrl?: string;
  }[];
  currentElectiveChoice?: {
    choice1: string;
    choice2: string;
    choice3: string;
    updatedAt: string;
  };
}

// ============================================================================
// 20-FEATURE PRO SCHOOL OPERATIONS TYPES
// ============================================================================

export interface AbsenceLetterRecord {
  id: string;
  studentId: string;
  studentNo: string;
  studentName: string;
  className: string;
  thresholdDays: 5 | 10 | 15;
  absentDaysAtIssue: number;
  status: 'Hazırlandı' | 'Veliye Gönderildi' | 'İmzalı Teslim Alındı';
  deliveryMethod?: 'Elden' | 'Posta / İadeli Taahhütlü' | 'WhatsApp / SMS + İmza';
  note?: string;
  issuedByName: string;
  createdAt: string;
  deliveredAt?: string;
}

export interface InspectionCheckItem {
  id: string;
  label: string;
  passed: boolean;
  note?: string;
}

export interface MonthlyInspectionRecord {
  id: string;
  kind: 'kantin_ek1' | 'servis_ek6';
  month: string; // YYYY-MM
  date: string;
  targetName: string; // Kantin or Bus plate
  commissionMembers: string;
  items: InspectionCheckItem[];
  overallResult: 'Uygun' | 'Eksik Var / Süre Verildi' | 'Uygun Değil';
  summaryNote?: string;
  photoDataUrl?: string;
  createdByName: string;
  createdAt: string;
}

export interface IsgAssetRecord {
  id: string;
  kind: 'Yangın Tüpü' | 'Ecza Dolabı' | 'Tahliye Tatbikatı' | 'Elektrik / Kazan Bakımı';
  name: string;
  location: string;
  lastCheckedDate: string;
  nextDueDate: string; // YYYY-MM-DD
  responsibleName: string;
  status: 'Uygun' | 'Bakım Gerekli' | 'Süresi Geçti';
  note?: string;
  createdAt: string;
}

export interface BehaviorCaseRecord {
  id: string;
  studentId: string;
  studentNo: string;
  studentName: string;
  className: string;
  stage: 'Sözlü Uyarı (EK-1)' | 'Öğrenci Sözleşmesi' | 'Veli Görüşmesi' | 'ÖDDK Sevk / Savunma' | 'Kurul Kararı';
  decision?: 'Devam Ediyor' | 'Uyarma' | 'Kınama' | 'Okul Değiştirme' | 'Kapatıldı (Olumlu)';
  incidentDate: string;
  summary: string;
  parentNotified: boolean;
  referredToPdr: boolean;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCalendarTask {
  id: string;
  month: number; // 1-12
  title: string;
  category: 'Mevzuat' | 'Sınav & e-Okul' | 'İSG & Denetim' | 'Personel & KBS' | 'Sosyal & Kurul';
  dueDayHint: string;
  assigneeId?: string;
  assigneeName?: string;
  completed: boolean;
  completedAt?: string;
  note?: string;
}

export interface LostItemRecord {
  id: string;
  title: string;
  category: 'Giyim / Hırka' | 'Suluk / Beslenme' | 'Gözlük / Saat' | 'Çanta / Kırtasiye' | 'Anahtar / Kart' | 'Diğer';
  foundLocation: string;
  foundDate: string;
  description?: string;
  photoDataUrl?: string;
  status: 'Güvenlikte Bekliyor' | 'Teslim Edildi';
  claimedByName?: string;
  claimedAt?: string;
  createdByName: string;
  createdAt: string;
}

export interface PhoneCustodyRecord {
  id: string;
  date: string;
  shift: ShiftKind;
  studentId?: string;
  studentName: string;
  className: string;
  deviceLabel: string;
  kind: 'Günlük Emanet' | 'Kural İhlali (Veli Teslim)';
  status: 'Teslim Alındı' | 'İade Edildi';
  receivedByName: string;
  returnedAt?: string;
  returnedToName?: string;
  note?: string;
  createdAt: string;
}

export interface InventoryAssetRecord {
  id: string;
  code: string; // TİF / QR code
  name: string;
  category: 'Etkileşimli Tahta' | 'Bilgisayar / Yazıcı' | 'Laboratuvar' | 'Mobilya / Demirbaş' | 'Spor / Müzik';
  location: string;
  serialNo?: string;
  assignedToName: string;
  condition: 'Sağlam' | 'Arızalı' | 'Serviste' | 'Hurda';
  lastAuditDate?: string;
  note?: string;
  createdAt: string;
}

export interface TextbookStockRecord {
  id: string;
  grade: '5. Sınıf' | '6. Sınıf' | '7. Sınıf' | '8. Sınıf';
  subject: string;
  receivedCount: number;
  distributedCount: number;
  neededCount: number;
  note?: string;
  updatedAt: string;
}

export interface SchoolTripRecord {
  id: string;
  title: string;
  destination: string;
  date: string;
  departureTime: string;
  returnTime: string;
  leadTeacherId: string;
  leadTeacherName: string;
  classNames: string[];
  vehicleInfo?: string;
  participantStudentIds: string[];
  approvedConsentStudentIds: string[];
  status: 'Planlanıyor' | 'Onaylandı' | 'Tamamlandı';
  createdAt: string;
}

export interface SocialActivityRecord {
  id: string;
  title: string;
  date: string;
  area: 'Bilimsel' | 'Kültürel' | 'Sanatsal' | 'Sportif' | 'Toplum Hizmeti';
  level: 'Katılım' | 'Ürün Ortaya Koyma' | 'Performans Gösterme' | 'Derece';
  scope: 'Okul İçi' | 'İlçe' | 'İl' | 'Ulusal';
  studentNames: string;
  advisorName: string;
  eOkulStatus: 'Taslak' | 'Kurul Onayladı' | 'e-Okul İşlendi';
  createdAt: string;
}

export interface ExamOutcomeQuestion {
  no: number;
  outcomeText: string;
  successPct: number; // 0-100
}

export interface ExamOutcomeAnalysis {
  id: string;
  title: string;
  grade: string;
  subject: string;
  term: string;
  teacherName: string;
  maarifPlanNote?: string;
  questions: ExamOutcomeQuestion[];
  createdAt: string;
}

export interface TermClosureCheck {
  id: string;
  teacherId: string;
  teacherName: string;
  className: string;
  subject: string;
  exam1Done: boolean;
  exam2Done: boolean;
  participationDone: boolean;
  projectDone: boolean;
  reportCommentDone: boolean;
  updatedAt: string;
}

export interface ShiftHandoverNote {
  id: string;
  date: string;
  fromShift: ShiftKind;
  location: string;
  priority: 'Normal' | 'Önemli';
  note: string;
  authorId: string;
  authorName: string;
  acknowledgedByName?: string;
  convertedWorkOrderId?: string;
  createdAt: string;
}

export interface ElectiveChoiceRecord {
  id: string;
  studentId: string;
  studentNo: string;
  studentName: string;
  className: string;
  targetGrade: string;
  choice1: string;
  choice2: string;
  choice3: string;
  source: 'Veli Portalı' | 'Sınıf Öğretmeni';
  updatedAt: string;
}

export interface PrintJobRecord {
  id: string;
  title: string;
  className: string;
  copies: number;
  pagesPerCopy: number;
  duplex: boolean;
  fileName?: string;
  fileDataUrl?: string;
  requesterId: string;
  requesterName: string;
  status: 'Sırada' | 'Basılıyor' | 'Hazır' | 'Teslim Edildi';
  createdAt: string;
  readyAt?: string;
}

export interface SupplyStockRecord {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  minThreshold: number;
  updatedAt: string;
}

export interface ClassroomMarkRecord {
  id: string;
  className: string;
  subject: string;
  teacherId: string;
  studentId: string;
  plusCount: number;
  minusCount: number;
  homeworkDone: number;
  homeworkMissing: number;
  updatedAt: string;
}

export interface TournamentMatch {
  id: string;
  teamA: string;
  teamB: string;
  scoreA?: number;
  scoreB?: number;
  played: boolean;
  roundLabel?: string;
}

export interface SchoolTournament {
  id: string;
  title: string;
  category: 'Futbol' | 'Voleybol' | 'Basketbol' | 'Dart' | 'Satranç' | 'Bilgi Yarışması';
  teams: string[];
  matches: TournamentMatch[];
  status: 'Aktif' | 'Tamamlandı';
  champion?: string;
  createdByName: string;
  createdAt: string;
}

export interface StaffCertificateRecord {
  id: string;
  userId: string;
  userName: string;
  category: 'İlk Yardım' | 'İSG Eğitimi' | 'ÖBA Seminer' | 'Robotik / Zeka Oyunları' | 'Diğer';
  title: string;
  issuedDate: string;
  expiresDate?: string;
  note?: string;
  createdAt: string;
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
  bellConfig: BellConfig;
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
  // 16-Module Ecosystem Collections
  facilities: SchoolFacility[];
  reservations: FacilityReservation[];
  cleanlinessScores: CleanlinessScore[];
  cleaningChecks: CleaningCheckItem[];
  libraryBooks: LibraryBook[];
  libraryLoans: LibraryLoan[];
  preschoolMenus: PreschoolMenuDay[];
  preschoolPickups: PreschoolPickupRecord[];
  bepPlans: BepPlanRecord[];
  ekDersAdjustments: EkDersAdjustment[];
  teacherOfficeHours: TeacherOfficeHour[];
  parentAppointments: ParentAppointment[];
  pdrReferrals: PdrReferral[];
  pdrSessions: PdrConfidentialSession[];
  committees: SchoolCommittee[];
  specialDays: SpecialDayEvent[];
  lgsTrials: LgsTrialExam[];
  dutyStudents: DutyStudentAssignment[];
  schoolBuses: SchoolBusRoute[];
  polls: SchoolPoll[];
  parentAccessCodes: ParentAccessCode[];
  // 20-Feature Pro School Operations Collections
  absenceLetters: AbsenceLetterRecord[];
  inspections: MonthlyInspectionRecord[];
  isgAssets: IsgAssetRecord[];
  behaviorCases: BehaviorCaseRecord[];
  adminCalendarTasks: AdminCalendarTask[];
  lostItems: LostItemRecord[];
  phoneCustodyLogs: PhoneCustodyRecord[];
  inventoryItems: InventoryAssetRecord[];
  textbookStocks: TextbookStockRecord[];
  schoolTrips: SchoolTripRecord[];
  socialActivities: SocialActivityRecord[];
  examOutcomeAnalyses: ExamOutcomeAnalysis[];
  termClosureChecks: TermClosureCheck[];
  shiftHandovers: ShiftHandoverNote[];
  electiveChoices: ElectiveChoiceRecord[];
  printJobs: PrintJobRecord[];
  supplyStocks: SupplyStockRecord[];
  classroomMarks: ClassroomMarkRecord[];
  tournaments: SchoolTournament[];
  staffCertificates: StaffCertificateRecord[];
}
