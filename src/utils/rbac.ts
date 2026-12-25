import { PermissionKey, RolePermissionMatrix, StaffType, User, UserRole } from '@/types';

export const PHASE_1_ACTIVE_ROLES: UserRole[] = ['principal', 'admin', 'teacher', 'staff'];

export const ALL_PERMISSIONS: { key: PermissionKey; label: string; description: string }[] = [
  {
    key: 'exams_manage',
    label: 'Sınav Panosu',
    description: 'Sınav takvimi, otomatik dağıtım, gözetmen ve A4 baskı stüdyosu',
  },
  {
    key: 'schedule_manage',
    label: 'Ders Programı & DYK',
    description: 'Ders ekleme, Bilsa içe aktarma, ikame atama, DYK ve zil saatleri',
  },
  {
    key: 'duty_manage',
    label: 'Nöbet Çizelgesi',
    description: 'Nöbet noktaları oluşturma ve haftalık nöbet raporlama',
  },
  {
    key: 'announcements_create',
    label: 'Duyuru Yayınlama',
    description: 'Duyuru ve acil duyuru yayınlama, okundu analizi',
  },
  {
    key: 'tasks_assign',
    label: 'İş Emri Atama',
    description: 'Arıza/bakım iş emirlerini personele atama',
  },
  {
    key: 'requests_review',
    label: 'Talep & Evrak Onayı',
    description: 'İzin, fotokopi, malzeme ve görevlendirme taleplerini onaylama',
  },
  {
    key: 'meetings_manage',
    label: 'Toplantı Yönetimi',
    description: 'Zümre/kurul toplantısı açma ve karar notu ekleme',
  },
  {
    key: 'safety_manage',
    label: 'Güvenlik & Ziyaretçi',
    description: 'Acil çağrı müdahalesi ve ana kapı ziyaretçi kontrolü',
  },
  {
    key: 'qr_manage',
    label: 'QR Onay Noktaları',
    description: 'Nöbet, toplantı, iş emri ve ziyaretçi QR kodları üretme',
  },
  {
    key: 'staff_manage',
    label: 'Personel & Yetki Yönetimi',
    description: 'Yeni personel oluşturma, rollere ve kişilere sorumluluk atama',
  },
];

export function isManagement(role: UserRole): boolean {
  return role === 'principal' || role === 'admin';
}

export function getRoleLabel(role: UserRole, staffType?: StaffType): string {
  switch (role) {
    case 'principal':
      return 'Okul Müdürü';
    case 'admin':
      return 'Müdür Yardımcısı';
    case 'teacher':
      return 'Öğretmen';
    case 'staff':
      if (staffType === 'memur') return 'Memur';
      if (staffType === 'hizmetli') return 'Hizmetli';
      if (staffType === 'guvenlik') return 'Güvenlik';
      return 'Destek Personeli';
    case 'parent':
      return 'Veli (Faz 2)';
  }
}

export function hasPermission(
  user: User,
  perm: PermissionKey,
  rolePermissions?: RolePermissionMatrix
): boolean {
  if (user.isSuperAdmin || user.role === 'principal') return true;
  if (user.extraPermissions?.includes(perm)) return true;
  if (rolePermissions && rolePermissions[user.role]?.includes(perm)) return true;
  return false;
}

export function isAnnouncementVisibleToUser(
  audience: string,
  user: User,
  targetUserIds?: string[]
): boolean {
  if (isManagement(user.role) || user.isSuperAdmin) return true;
  if (targetUserIds && targetUserIds.includes(user.id)) return true;
  if (audience === 'all') return true;
  if (audience === 'teachers' && user.role === 'teacher') return true;
  if (audience === 'staff' && user.role === 'staff') return true;
  if (audience === 'department' && user.role === 'teacher') return true;
  return false;
}
