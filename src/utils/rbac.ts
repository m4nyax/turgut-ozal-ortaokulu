import { PermissionKey, RolePermissionMatrix, StaffType, User, UserRole } from '@/types';

export const PHASE_1_ACTIVE_ROLES: UserRole[] = ['principal', 'admin', 'teacher', 'staff'];

export const ALL_PERMISSIONS: { key: PermissionKey; label: string; description: string }[] = [
  {
    key: 'exams_manage',
    label: 'Sınav Panosu Yönetimi',
    description: 'Sınav stüdyosu, kelebek dağıtım, gözetmen atama ve A4 baskı merkezi',
  },
  {
    key: 'schedule_manage',
    label: 'Ders Programı & DYK',
    description: 'Ders ekleme, Bilsa/Excel içe aktarma, ikame atama, DYK ve zil saatleri',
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
    description: 'Arıza/bakım iş emirlerini personele atama ve yönetme',
  },
  {
    key: 'requests_review',
    label: 'Talep & Evrak Onayı',
    description: 'İzin, fotokopi, malzeme ve görevlendirme taleplerini onaylama',
  },
  {
    key: 'meetings_manage',
    label: 'Toplantı Yönetimi',
    description: 'Zümre/kurul toplantısı açma, karar notu ve yoklama yönetimi',
  },
  {
    key: 'safety_manage',
    label: 'Güvenlik & Ziyaretçi',
    description: 'Acil çağrı müdahalesi ve ana kapı ziyaretçi kontrolü',
  },
  {
    key: 'qr_manage',
    label: 'QR Onay Noktaları',
    description: 'Nöbet, toplantı, iş emri, sınav zarfı ve ziyaretçi QR kodları üretme',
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
  // When SuperAdmin switches to another role perspective, simulate that role's exact permissions
  if (user.inPerspectivePreview) {
    if (user.role === 'principal') return true;
    if (rolePermissions && rolePermissions[user.role]?.includes(perm)) return true;
    return false;
  }
  if (user.isSuperAdmin || user.role === 'principal') return true;
  if (user.extraPermissions?.includes(perm)) return true;
  if (rolePermissions && rolePermissions[user.role]?.includes(perm)) return true;
  return false;
}

export function getUserBranches(user?: Pick<User, 'branch' | 'branches'> | null): string[] {
  if (!user) return [];
  if (Array.isArray(user.branches) && user.branches.length > 0) {
    return user.branches.map((b) => b.trim()).filter(Boolean);
  }
  if (user.branch) {
    return user.branch
      .split(/[,•;/|]+/)
      .map((b) => b.trim())
      .filter(Boolean);
  }
  return [];
}

export function isAnnouncementVisibleToUser(
  audience: string,
  user: User,
  targetUserIds?: string[],
  departmentName?: string
): boolean {
  if (isManagement(user.role) || (user.isSuperAdmin && !user.inPerspectivePreview)) return true;
  if (audience === 'all') return true;
  if (audience === 'admin') return isManagement(user.role);
  if (audience === 'teachers') return user.role === 'teacher';
  if (audience === 'staff') return user.role === 'staff';
  if (audience === 'department') {
    if (user.role !== 'teacher') return false;
    if (!departmentName || departmentName === 'Genel Zümre') return true;
    const branches = getUserBranches(user);
    if (branches.length > 0) {
      const normDept = departmentName.toLocaleLowerCase('tr-TR');
      const matched = branches.some((b) => {
        const nb = b.toLocaleLowerCase('tr-TR');
        return normDept.includes(nb) || nb.includes(normDept);
      });
      if (matched) return true;
    }
    return targetUserIds ? targetUserIds.includes(user.id) : false;
  }
  if (targetUserIds && targetUserIds.includes(user.id)) return true;
  return false;
}
