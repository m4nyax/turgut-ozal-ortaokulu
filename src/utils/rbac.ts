import { StaffType, User, UserRole } from '@/types';

export const PHASE_1_ACTIVE_ROLES: UserRole[] = ['principal', 'admin', 'teacher', 'staff'];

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

export function canCreateAnnouncement(user: User): boolean {
  return isManagement(user.role);
}

export function canAssignSubstitution(user: User): boolean {
  return isManagement(user.role);
}

export function canReviewRequests(user: User): boolean {
  return isManagement(user.role);
}

export function canAssignWorkOrders(user: User): boolean {
  return isManagement(user.role);
}

export function canTriggerSafetyAlert(user: User): boolean {
  return user.role !== 'parent';
}

export function canManageSafetyAlert(user: User): boolean {
  return isManagement(user.role) || (user.role === 'staff' && user.staffType === 'guvenlik');
}

export function isAnnouncementVisibleToUser(
  audience: string,
  user: User,
  targetUserIds?: string[]
): boolean {
  if (isManagement(user.role)) return true;
  if (targetUserIds && targetUserIds.includes(user.id)) return true;
  if (audience === 'all') return true;
  if (audience === 'teachers' && user.role === 'teacher') return true;
  if (audience === 'staff' && user.role === 'staff') return true;
  if (audience === 'department' && user.role === 'teacher') return true;
  return false;
}
