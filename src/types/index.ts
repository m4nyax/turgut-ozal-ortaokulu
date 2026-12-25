// RBAC Role Definitions (parent is defined for Phase 2 extensibility, disabled in Phase 1)
export type UserRole = 'principal' | 'admin' | 'teacher' | 'staff' | 'parent';

export type StaffType = 'memur' | 'hizmetli' | 'guvenlik';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  branch?: string;
  staffType?: StaffType;
  shift?: string;
  room?: string;
  avatarInitials: string;
  active: boolean;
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
  readBy: string[]; // user IDs
  targetUserIds: string[]; // computed or explicit target user IDs
}

export type DayOfWeek = 'Pazartesi' | 'Salı' | 'Çarşamba' | 'Perşembe' | 'Cuma';

export interface LessonSlot {
  id: string;
  day: DayOfWeek;
  period: number; // 1..7
  timeRange: string;
  className: string;
  subject: string;
  teacherId: string;
  room: string;
  substituteTeacherId?: string;
  substitutionNote?: string;
}

export interface DutySlot {
  id: string;
  day: DayOfWeek;
  location: string;
  timeRange: string;
  userId: string;
  roleLabel: string;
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
  createdAt: string;
  updatedAt: string;
}

export type RequestType = 'İzin / Rapor Ön Bildirimi' | 'Fotokopi / Baskı' | 'Malzeme Talebi' | 'Görevlendirme Dilekçesi';
export type RequestStatus = 'Bekliyor' | 'İnceleniyor' | 'Onaylandı' | 'Revize' | 'Reddedildi' | 'Tamamlandı';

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

export type ThemePreference = 'system' | 'dark' | 'light';

export interface AppPreferences {
  theme: ThemePreference;
  notificationsEnabled: boolean;
  notificationSound: boolean;
  compactMode: boolean;
  reducedMotion: boolean;
  sidebarDefaultCollapsed: boolean;
  pwaGuideDismissed: boolean;
}

export interface AppState {
  users: User[];
  announcements: Announcement[];
  lessons: LessonSlot[];
  duties: DutySlot[];
  workOrders: WorkOrder[];
  requests: SchoolRequest[];
  meetings: Meeting[];
  safetyAlerts: SafetyAlert[];
  channels: MessageChannel[];
}
