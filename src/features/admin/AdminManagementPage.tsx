import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Copy,
  Database,
  ExternalLink,
  History,
  KeyRound,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  UserCog,
  UserPlus,
} from 'lucide-react';
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassModal,
  PageHeader,
  SegmentedRail,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { LiquidGlassToggle } from '@/components/ui/LiquidGlassToggle';
import { TurkishDateInput, TurkishTime24Input } from '@/components/ui/TurkishDateTimeInputs';
import { useApp } from '@/context/AppContext';
import { AdminCalendarTab, StaffCertificatesTab } from '@/features/admin/AdminProTabs';
import { apiClient } from '@/services/apiClient';
import {
  AuditLogEntry,
  BellConfig,
  BellPeriod,
  PermissionKey,
  RolePermissionMatrix,
  StaffType,
  StorageStatsDTO,
  User,
  UserRole,
} from '@/types';
import { ALL_PERMISSIONS, getRoleLabel, getUserBranches, hasPermission } from '@/utils/rbac';

const MEB_BRANCH_SUGGESTIONS = [
  'Türkçe',
  'Matematik',
  'Fen Bilimleri',
  'Sosyal Bilgiler',
  'T.C. İnkılap Tarihi',
  'İngilizce',
  'Din Kültürü',
  'Bilişim Teknolojileri',
  'Görsel Sanatlar',
  'Müzik',
  'Beden Eğitimi',
  'Teknoloji ve Tasarım',
  'Rehberlik',
];

function parseBranchList(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[,;/+]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
}

function arePermMatricesEqual(a: RolePermissionMatrix, b: RolePermissionMatrix): boolean {
  const roles: UserRole[] = ['admin', 'teacher', 'staff'];
  return roles.every((r) => {
    const la = [...(a[r] || [])].sort();
    const lb = [...(b[r] || [])].sort();
    return la.length === lb.length && la.every((v, i) => v === lb[i]);
  });
}

export const AdminManagementPage: React.FC = () => {
  const {
    state,
    currentUser,
    createUser,
    updateUser,
    updateRolePermissions,
    updateBellConfig,
    runEcosystemAction,
    confirmAction,
    notify,
  } = useApp();

  const [tab, setTab] = useState<
    'users' | 'roles' | 'bells' | 'calendar' | 'certificates' | 'audit' | 'parent_codes'
  >('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);

  // Create user form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('teacher');
  const [staffType, setStaffType] = useState<StaffType>('memur');
  const [title, setTitle] = useState('');
  const [branch, setBranch] = useState('');
  const [shift, setShift] = useState('');
  const [room, setRoom] = useState('');
  const [customRespText, setCustomRespText] = useState('');

  // Edit user fields (supports multiple branches!)
  const [editName, setEditName] = useState('');
  const [editPerms, setEditPerms] = useState<PermissionKey[]>([]);
  const [editResps, setEditResps] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('teacher');
  const [editStaffType, setEditStaffType] = useState<StaffType>('memur');
  const [editTitle, setEditTitle] = useState('');
  const [editBranch, setEditBranch] = useState('');
  const [editShift, setEditShift] = useState('');
  const [editRoom, setEditRoom] = useState('');
  const [editCanInvig, setEditCanInvig] = useState(true);
  const [editExemptReason, setEditExemptReason] = useState('');
  const [editMaxDaily, setEditMaxDaily] = useState('2');
  const [editActive, setEditActive] = useState(true);
  const [editPassword, setEditPassword] = useState('');

  // Role Permission Matrix local draft (never saves live without explicit Save + Confirm!)
  const [rolePermDraft, setRolePermDraft] = useState<RolePermissionMatrix>(() => state.rolePermissions);
  const [rolePermDirty, setRolePermDirty] = useState(false);
  const [savingPerms, setSavingPerms] = useState(false);

  // Dual-shift Bell schedule local editor (Module 1)
  const [bellDraft, setBellDraft] = useState<BellConfig>(() => state.bellConfig);
  const [bellShiftView, setBellShiftView] = useState<'morning' | 'afternoon'>('morning');

  // Audit Trail & SQLite health state (Module 15)
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [storageStats, setStorageStats] = useState<StorageStatsDTO | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState('all');

  // Parent Access Code generator state (Module 16)
  const [codeClassFilter, setCodeClassFilter] = useState('');

  const loadAuditLogs = useCallback(async () => {
    setAuditLoading(true);
    try {
      const res = await apiClient.getAuditLogs({
        limit: 120,
        action: auditActionFilter,
        search: auditSearch.trim() || undefined,
      });
      setAuditLogs(res.logs);
      setStorageStats(res.stats);
    } catch {
      // handled silently
    } finally {
      setAuditLoading(false);
    }
  }, [auditActionFilter, auditSearch]);

  useEffect(() => {
    if (tab === 'audit') {
      void loadAuditLogs();
    }
  }, [tab, loadAuditLogs]);

  const hasUnsavedPerms = useMemo(
    () => !arePermMatricesEqual(rolePermDraft, state.rolePermissions),
    [rolePermDraft, state.rolePermissions]
  );

  // Only hydrate rolePermDraft from SSE sync when admin is not actively editing permissions
  useEffect(() => {
    if (!rolePermDirty) {
      setRolePermDraft(state.rolePermissions);
    }
  }, [state.rolePermissions, rolePermDirty]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    if (!q) return state.users;
    return state.users.filter((u) => {
      const branchesText = getUserBranches(u).join(' ');
      return (
        u.name.toLocaleLowerCase('tr-TR').includes(q) ||
        u.email.toLocaleLowerCase('tr-TR').includes(q) ||
        u.title.toLocaleLowerCase('tr-TR').includes(q) ||
        branchesText.toLocaleLowerCase('tr-TR').includes(q)
      );
    });
  }, [state.users, searchQuery]);

  if (!currentUser) return null;
  const canManage = hasPermission(currentUser, 'staff_manage', state.rolePermissions);

  if (!canManage) {
    return (
      <GlassCard>
        <p className="text-sm font-bold">Yetkisiz Erişim</p>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          Personel, rol ve sorumluluk yönetimi yalnızca Okul Müdürü veya yetkili yöneticiler
          tarafından görüntülenebilir.
        </p>
      </GlassCard>
    );
  }

  const isStrongPassword = (pw: string) =>
    pw.length >= 8 && /[A-ZÇĞİÖŞÜ]/.test(pw) && /[a-zçğıöşü]/.test(pw) && /\d/.test(pw);

  const toggleBranchChip = (
    targetBranch: string,
    currentVal: string,
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    const list = parseBranchList(currentVal);
    const exists = list.some(
      (b) => b.toLocaleLowerCase('tr-TR') === targetBranch.toLocaleLowerCase('tr-TR')
    );
    const next = exists
      ? list.filter(
          (b) => b.toLocaleLowerCase('tr-TR') !== targetBranch.toLocaleLowerCase('tr-TR')
        )
      : [...list, targetBranch];
    setter(next.join(', '));
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !password.trim()) return;
    if (!isStrongPassword(password.trim())) {
      notify(
        'Güçlü şifre gerekli',
        'Şifre en az 8 karakter olmalı; büyük harf, küçük harf ve rakam içermelidir.',
        'normal',
        'warning'
      );
      return;
    }
    const branches = parseBranchList(branch);
    await createUser({
      name,
      email,
      password: password.trim(),
      role,
      staffType: role === 'staff' ? staffType : undefined,
      title: title.trim() || getRoleLabel(role, staffType),
      branch: branches[0] || undefined,
      branches,
      shift: shift.trim() || undefined,
      room: room.trim() || undefined,
      canInvigilate: role === 'teacher',
      maxDailyExams: 2,
      customResponsibilities: customRespText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setName('');
    setEmail('');
    setPassword('');
    setTitle('');
    setBranch('');
    setShift('');
    setRoom('');
    setCustomRespText('');
    setCreateOpen(false);
  };

  const openEditModal = (u: User) => {
    setEditUser(u);
    setEditName(u.name);
    setEditPerms(u.extraPermissions || []);
    setEditResps((u.customResponsibilities || []).join(', '));
    setEditRole(u.role);
    setEditStaffType(u.staffType || 'memur');
    setEditTitle(u.title);
    setEditBranch(getUserBranches(u).join(', '));
    setEditShift(u.shift || '');
    setEditRoom(u.room || '');
    setEditCanInvig(u.canInvigilate ?? (u.role === 'teacher'));
    setEditExemptReason(u.exemptReason || '');
    setEditMaxDaily(String(u.maxDailyExams || 2));
    setEditActive(u.active);
    setEditPassword('');
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    if (editPassword.trim() && !isStrongPassword(editPassword.trim())) {
      notify(
        'Güçlü şifre gerekli',
        'Yeni şifre en az 8 karakter olmalı; büyük harf, küçük harf ve rakam içermelidir.',
        'normal',
        'warning'
      );
      return;
    }
    const branches = parseBranchList(editBranch);
    await updateUser(editUser.id, {
      name: editName.trim() || editUser.name,
      role: editUser.isSuperAdmin ? editUser.role : editRole,
      staffType: editRole === 'staff' ? editStaffType : undefined,
      title: editTitle,
      branch: branches[0] || '',
      branches,
      shift: editShift.trim(),
      room: editRoom.trim(),
      canInvigilate: editCanInvig,
      exemptReason: editCanInvig ? '' : editExemptReason.trim(),
      maxDailyExams: Number(editMaxDaily) || 2,
      active: editUser.isSuperAdmin ? true : editActive,
      extraPermissions: editPerms,
      customResponsibilities: editResps
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      password: editPassword.trim() || undefined,
    });
    setEditUser(null);
  };

  const handleSaveBellSchedule = async () => {
    const toMin = (hhmm: string) => {
      const [h, m] = (hhmm || '').split(':').map(Number);
      return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : -1;
    };
    const validateList = (list: BellPeriod[], labelPrefix: string): boolean => {
      for (let i = 0; i < list.length; i++) {
        const s = toMin(list[i].start);
        const e = toMin(list[i].end);
        if (s < 0 || e < 0 || s >= e) {
          notify(
            'Geçersiz zil saati',
            `${labelPrefix} "${list[i].label}" için başlangıç saati bitiş saatinden önce olmalıdır.`,
            'normal',
            'warning'
          );
          return false;
        }
        if (i > 0 && s < toMin(list[i - 1].end)) {
          notify(
            'Zil saati çakışıyor',
            `${labelPrefix} "${list[i].label}" (${list[i].start}) önceki dersin bitişinden (${list[i - 1].end}) önce başlayamaz.`,
            'normal',
            'warning'
          );
          return false;
        }
      }
      return true;
    };
    if (!validateList(bellDraft.morningSchedule, 'Sabahçı')) return;
    if (bellDraft.shiftMode === 'dual' && !validateList(bellDraft.afternoonSchedule, 'Öğleci')) return;
    await updateBellConfig(bellDraft);
  };

  const activeBellPeriods =
    bellShiftView === 'afternoon' && bellDraft.shiftMode === 'dual'
      ? bellDraft.afternoonSchedule
      : bellDraft.morningSchedule;

  const setActiveBellPeriods = (updater: (prev: BellPeriod[]) => BellPeriod[]) => {
    setBellDraft((prev) => {
      if (bellShiftView === 'afternoon' && prev.shiftMode === 'dual') {
        return { ...prev, afternoonSchedule: updater(prev.afternoonSchedule) };
      }
      return { ...prev, morningSchedule: updater(prev.morningSchedule) };
    });
  };

  const studentClasses = Array.from(new Set(state.students.map((s) => s.className).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b, 'tr-TR')
  );

  const toggleRolePerm = (targetRole: UserRole, perm: PermissionKey) => {
    setRolePermDirty(true);
    setRolePermDraft((prev) => {
      const current = prev[targetRole] || [];
      const next = current.includes(perm)
        ? current.filter((p) => p !== perm)
        : [...current, perm];
      return {
        ...prev,
        [targetRole]: next,
      };
    });
  };

  const handleSaveRolePermissions = async () => {
    const ok = await confirmAction({
      title: 'Yetki Değişikliklerini Yayınla',
      message:
        'Rol Yetki Matrisindeki değişiklikler tüm bağlı kullanıcıların ekranlarına uygulanacaktır. Kaydetmek istediğinize emin misiniz?',
      confirmLabel: 'Evet, Kaydet ve Uygula',
      cancelLabel: 'Vazgeç',
    });
    if (!ok) return;
    setSavingPerms(true);
    try {
      await updateRolePermissions(rolePermDraft);
      setRolePermDirty(false);
    } finally {
      setSavingPerms(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<ShieldCheck className="w-5 h-5" />}
        title="Yetki, Zil & Sistem Denetimi"
        subtitle="Personel hesapları, rol yetki matrisi, ikili öğretim zil saatleri, 12 aylık mevzuat takvimi ve işlem günlüğü."
        badge={
          <GlassBadge variant="outline">
            {state.users.filter((u) => u.active).length} Aktif Personel
          </GlassBadge>
        }
        actions={
          tab === 'users' ? (
            <GlassButton size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
              <UserPlus className="w-4 h-4" />
              Yeni Personel Ekle
            </GlassButton>
          ) : undefined
        }
      />

      <SegmentedRail
        value={tab}
        onChange={(next) => {
          if (next === 'bells') setBellDraft(state.bellConfig);
          if (next === 'roles' && !hasUnsavedPerms) setRolePermDraft(state.rolePermissions);
          setTab(next);
        }}
        items={[
          { id: 'users', label: 'Personel', badge: state.users.length },
          {
            id: 'roles',
            label: 'Yetki Matrisi',
            badge: hasUnsavedPerms ? 'Taslak' : undefined,
          },
          {
            id: 'bells',
            label: 'Zil & İkili Öğretim',
            badge: state.bellConfig.shiftMode === 'dual' ? 'İkili' : 'Tekli',
          },
          {
            id: 'calendar',
            label: '12 Aylık İdare Takvimi',
            badge: state.adminCalendarTasks.filter((t) => !t.completed).length || undefined,
          },
          {
            id: 'certificates',
            label: 'Sertifika & ÖBA',
            badge: state.staffCertificates.length || undefined,
          },
          { id: 'audit', label: 'Sistem & İşlem Kayıtları' },
          { id: 'parent_codes', label: 'Veli Erişim Kodları', badge: state.parentAccessCodes.length },
        ]}
      />

      {/* TAB 1: USERS */}
      {tab === 'users' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ad, e-posta, görev veya branş ara..."
              className={`${inputClass} pl-10`}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredUsers.map((u) => {
              const uBranches = getUserBranches(u);
              return (
              <GlassCard key={u.id} highlighted={u.isSuperAdmin}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] font-extrabold text-xs flex items-center justify-center shrink-0">
                      {u.avatarInitials}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold truncate">{u.name}</h4>
                      <p className="text-xs text-[var(--text-secondary)] truncate">{u.email}</p>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">{u.title}</p>
                      {uBranches.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {uBranches.map((br) => (
                            <GlassBadge key={br} variant="default">
                              {br}
                            </GlassBadge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <GlassBadge variant={u.isSuperAdmin ? 'lime' : 'outline'}>
                      {getRoleLabel(u.role, u.staffType)}
                    </GlassBadge>
                    {!u.active && <GlassBadge variant="danger">Pasif</GlassBadge>}
                  </div>
                </div>

                {(u.customResponsibilities?.length || u.extraPermissions?.length) ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {u.customResponsibilities?.map((r, i) => (
                      <GlassBadge key={`r-${i}`} variant="lime">
                        {r}
                      </GlassBadge>
                    ))}
                    {u.extraPermissions?.map((p) => {
                      const meta = ALL_PERMISSIONS.find((x) => x.key === p);
                      return (
                        <GlassBadge key={p} variant="info">
                          +{meta?.label || p}
                        </GlassBadge>
                      );
                    })}
                  </div>
                ) : null}

                <div className="mt-4 pt-3 border-t border-[var(--border-glass)] flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {u.canInvigilate === false ? 'Gözetmenlik Muaf' : `Maks. ${u.maxDailyExams || 2} sınav/gün`}
                  </span>
                  <GlassButton size="sm" variant="secondary" onClick={() => openEditModal(u)}>
                    <UserCog className="w-3.5 h-3.5" />
                    Düzenle & Yetki Ata
                  </GlassButton>
                </div>
              </GlassCard>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: ROLE PERMISSION MATRIX (Draft + Explicit Save & Confirmation, Zero Overflow) */}
      {tab === 'roles' && (
        <div className="space-y-4">
          <GlassCard
            highlighted={hasUnsavedPerms}
            className="flex flex-col md:flex-row md:items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <ShieldCheck className="w-4 h-4 text-[var(--accent-ink)] shrink-0" />
                <h3 className="text-sm font-bold">Dinamik Rol Yetki Matrisi</h3>
                {hasUnsavedPerms && (
                  <GlassBadge variant="warning">Kaydedilmemiş değişiklikler var</GlassBadge>
                )}
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Anahtarları düzenledikten sonra “Değişiklikleri Kaydet” butonuna basıp onayladığınızda
                tüm cihazlara uygulanır. Okul Müdürü her zaman tam yetkiye sahiptir.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {hasUnsavedPerms && (
                <GlassButton
                  size="sm"
                  variant="ghost"
                  disabled={savingPerms}
                  onClick={() => {
                    setRolePermDraft(state.rolePermissions);
                    setRolePermDirty(false);
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Vazgeç
                </GlassButton>
              )}
              <GlassButton
                size="sm"
                variant="primary"
                disabled={!hasUnsavedPerms || savingPerms}
                onClick={handleSaveRolePermissions}
              >
                <Save className="w-3.5 h-3.5" />
                {savingPerms ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
              </GlassButton>
            </div>
          </GlassCard>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {(['admin', 'teacher', 'staff'] as UserRole[]).map((r) => (
              <GlassCard key={r} className="min-w-0 space-y-3 overflow-hidden">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-glass)]">
                  <h4 className="text-sm font-extrabold truncate">{getRoleLabel(r)}</h4>
                  <GlassBadge variant="outline" className="shrink-0">
                    {(rolePermDraft[r] || []).length} Yetki
                  </GlassBadge>
                </div>
                <div className="space-y-3">
                  {ALL_PERMISSIONS.map((perm) => (
                    <LiquidGlassToggle
                      key={perm.key}
                      size="sm"
                      checked={(rolePermDraft[r] || []).includes(perm.key)}
                      onChange={() => toggleRolePerm(r, perm.key)}
                      label={perm.label}
                      description={perm.description}
                    />
                  ))}
                </div>
              </GlassCard>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: DUAL-SHIFT BELL SCHEDULE (MODÜL 1 — SABAHÇI 6-8 / ÖĞLECİ 5-7) */}
      {tab === 'bells' && (
        <GlassCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--accent-ink)]" />
                İkili Öğretim (Sabahçı / Öğleci) & Zil Saatleri
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Sabahçı (6-8. sınıflar, 07:50–13:30) ve Öğleci (5-7. sınıflar, 13:40–19:20) ayrı zil planı. Üst bar, Ders Programı, Nöbet ve Canlı TV Pano bu ayarı kullanır.
              </p>
            </div>
            <SegmentedRail
              size="sm"
              value={bellDraft.shiftMode}
              onChange={(m) => setBellDraft((prev) => ({ ...prev, shiftMode: m }))}
              items={[
                { id: 'dual', label: 'İkili Öğretim' },
                { id: 'single', label: 'Tekli Öğretim' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Sabahçı Etiketi</label>
              <input
                type="text"
                value={bellDraft.morningLabel}
                onChange={(e) => setBellDraft((p) => ({ ...p, morningLabel: e.target.value }))}
                className={inputClass}
              />
            </div>
            {bellDraft.shiftMode === 'dual' && (
              <div>
                <label className={labelClass}>Öğleci Etiketi</label>
                <input
                  type="text"
                  value={bellDraft.afternoonLabel}
                  onChange={(e) => setBellDraft((p) => ({ ...p, afternoonLabel: e.target.value }))}
                  className={inputClass}
                />
              </div>
            )}
            <div>
              <label className={labelClass}>LGS Sınav Tarihi (TV Pano Geri Sayımı)</label>
              <TurkishDateInput
                value={bellDraft.lgsDate || '2027-06-06'}
                onChange={(val) => setBellDraft((p) => ({ ...p, lgsDate: val }))}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-glass)]">
            {bellDraft.shiftMode === 'dual' ? (
              <SegmentedRail
                size="sm"
                value={bellShiftView}
                onChange={setBellShiftView}
                items={[
                  { id: 'morning', label: `Sabahçı (${bellDraft.morningSchedule.length} Ders)` },
                  { id: 'afternoon', label: `Öğleci (${bellDraft.afternoonSchedule.length} Ders)` },
                ]}
              />
            ) : (
              <span className="text-xs font-semibold text-[var(--text-secondary)]">Günlük Ders Dilimleri</span>
            )}
            <GlassButton
              size="sm"
              variant="secondary"
              onClick={() =>
                setActiveBellPeriods((prev) => [
                  ...prev,
                  {
                    period: prev.length + 1,
                    label: `${prev.length + 1}. Ders`,
                    start: bellShiftView === 'afternoon' ? '19:30' : '13:40',
                    end: bellShiftView === 'afternoon' ? '20:10' : '14:20',
                  },
                ])
              }
            >
              <Plus className="w-3.5 h-3.5" />
              Ders Saati Ekle
            </GlassButton>
          </div>

          <div className="space-y-2">
            {activeBellPeriods.map((b, idx) => (
              <div
                key={`${bellShiftView}-${idx}`}
                className="grid grid-cols-1 sm:grid-cols-[1.2fr_1fr_1fr_auto] gap-2.5 p-3 rounded-2xl glass-pill items-end"
              >
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                    Ders Adı
                  </label>
                  <input
                    type="text"
                    value={b.label}
                    onChange={(e) =>
                      setActiveBellPeriods((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                      )
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                    Başlangıç (24 Saat)
                  </label>
                  <TurkishTime24Input
                    compact
                    value={b.start}
                    ariaLabel={`${b.label} Başlangıç Saati`}
                    onChange={(next) =>
                      setActiveBellPeriods((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, start: next } : x))
                      )
                    }
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                    Bitiş (24 Saat)
                  </label>
                  <TurkishTime24Input
                    compact
                    value={b.end}
                    ariaLabel={`${b.label} Bitiş Saati`}
                    onChange={(next) =>
                      setActiveBellPeriods((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, end: next } : x))
                      )
                    }
                  />
                </div>
                <button
                  type="button"
                  aria-label={`${b.label} zil saatini sil`}
                  title="Zil Saatini Sil"
                  onClick={async () => {
                    const ok = await confirmAction({
                      title: 'Zil Saatini Sil',
                      message: `"${b.label}" (${b.start} - ${b.end}) zil kaydını silmek istediğinize emin misiniz?`,
                      confirmLabel: 'Sil',
                      danger: true,
                    });
                    if (ok) {
                      setActiveBellPeriods((prev) =>
                        prev
                          .filter((_, i) => i !== idx)
                          .map((item, nIdx) => ({ ...item, period: nIdx + 1 }))
                      );
                    }
                  }}
                  className="w-10 h-10 rounded-xl glass-pill text-[var(--text-secondary)] hover:bg-[var(--semantic-danger-bg)] hover:text-[var(--semantic-danger)] hover:border-[var(--semantic-danger-border)] flex items-center justify-center cursor-pointer transition-colors shrink-0 justify-self-end sm:justify-self-auto"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <GlassButton variant="primary" onClick={handleSaveBellSchedule}>
              <Save className="w-4 h-4" />
              İkili Öğretim & Zil Saatlerini Kaydet
            </GlassButton>
          </div>
        </GlassCard>
      )}

      {/* TAB 4: SQLITE STORAGE & AUDIT TRAIL (MODÜL 15) */}
      {tab === 'audit' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <GlassCard>
              <p className="text-[11px] font-semibold text-[var(--text-secondary)]">Veritabanı Motoru</p>
              <p className="text-sm font-extrabold mt-1 flex items-center gap-1.5">
                <Database className="w-4 h-4 text-[var(--accent-ink)]" />
                {storageStats?.engine || 'SQLite (WAL)'}
              </p>
            </GlassCard>
            <GlassCard>
              <p className="text-[11px] font-semibold text-[var(--text-secondary)]">Yazma Modu</p>
              <p className="text-sm font-extrabold mt-1 text-emerald-500">
                {storageStats?.journalMode || 'WAL'} • ACID Güvenli
              </p>
            </GlassCard>
            <GlassCard>
              <p className="text-[11px] font-semibold text-[var(--text-secondary)]">Veritabanı Boyutu</p>
              <p className="text-sm font-extrabold mt-1 tabular-nums">
                {storageStats ? `${(storageStats.sizeBytes / 1024).toFixed(1)} KB` : '—'}
              </p>
            </GlassCard>
            <GlassCard>
              <p className="text-[11px] font-semibold text-[var(--text-secondary)]">Toplam Denetim Kaydı</p>
              <p className="text-sm font-extrabold mt-1 tabular-nums">
                {storageStats?.auditLogCount ?? auditLogs.length} İşlem
              </p>
            </GlassCard>
          </div>

          <GlassCard className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <History className="w-4 h-4 text-[var(--accent-ink)]" />
                Kurumsal İşlem ve Denetim Kayıtları
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="İşlem veya kullanıcı ara..."
                  className={`${inputClass} !w-48 !py-2`}
                />
                <select
                  value={auditActionFilter}
                  onChange={(e) => setAuditActionFilter(e.target.value)}
                  className={`${inputClass} !w-40 !py-2`}
                >
                  <option value="all">Tüm İşlemler</option>
                  <option value="CREATE">Oluşturuldu</option>
                  <option value="UPDATE">Güncellendi</option>
                  <option value="DELETE">Silindi</option>
                  <option value="QR_VERIFY">QR Onayı</option>
                  <option value="MIGRATE">Veri Geçişi</option>
                </select>
                <GlassButton size="sm" variant="secondary" onClick={loadAuditLogs}>
                  <RefreshCw className={`w-3.5 h-3.5 ${auditLoading ? 'animate-spin' : ''}`} />
                  Yenile
                </GlassButton>
              </div>
            </div>

            {(() => {
              const ACTION_TR: Record<string, string> = {
                CREATE: 'Oluşturuldu',
                UPDATE: 'Güncellendi',
                DELETE: 'Silindi',
                QR_VERIFY: 'QR Onayı',
                MIGRATE: 'Veri Geçişi',
                LOGIN: 'Giriş',
              };
              const ENTITY_TR: Record<string, string> = {
                user: 'Personel',
                student: 'Öğrenci',
                announcement: 'Duyuru',
                poll: 'Anket',
                work_order: 'İş Emri',
                request: 'Talep',
                meeting: 'Toplantı',
                reservation: 'Rezervasyon',
                facility: 'Mekan',
                cleanliness: 'Temiz Sınıflar',
                library_book: 'Kütüphane Kitap',
                library_loan: 'Kitap Ödünç',
                pdr_referral: 'PDR Yönlendirme',
                pdr_session: 'PDR Görüşme',
                appointment: 'Veli Randevu',
                bep_plan: 'BEP Planı',
                committee: 'Kurul / Kulüp',
                ek_ders: 'Ek Ders',
                lgs_trial: 'LGS Deneme',
                bell_config: 'Zil Saatleri',
                system: 'Sistem',
              };
              const fmtAction = (a: string) => ACTION_TR[a] || a;
              const fmtEntity = (e: string) => ENTITY_TR[e] || e;
              const fmtDate = (ts: string) =>
                new Date(ts).toLocaleString('tr-TR', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false,
                });

              if (auditLogs.length === 0) {
                return (
                  <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
                    Henüz denetim kaydı bulunmuyor.
                  </p>
                );
              }

              return (
                <>
                  {/* Mobile Cards (< md) */}
                  <div className="space-y-2 md:hidden">
                    {auditLogs.map((log) => (
                      <div
                        key={`m-${log.id}`}
                        className="p-3 rounded-2xl glass-pill border border-[var(--border-glass)] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <GlassBadge
                              variant={
                                log.action === 'DELETE'
                                  ? 'danger'
                                  : log.action === 'CREATE'
                                  ? 'success'
                                  : log.action === 'QR_VERIFY'
                                  ? 'lime'
                                  : 'info'
                              }
                            >
                              {fmtAction(log.action)}
                            </GlassBadge>
                            <GlassBadge variant="outline">{fmtEntity(log.entityType)}</GlassBadge>
                          </div>
                          <span className="text-[10px] text-[var(--text-muted)] tabular-nums shrink-0">
                            {fmtDate(log.timestamp)}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-[var(--text-primary)]">{log.summary}</p>
                        <p className="text-[11px] text-[var(--text-secondary)]">İşlemi yapan: {log.actorName}</p>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table (md+) */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-glass)] text-left text-[var(--text-secondary)]">
                          <th className="py-2 pr-3">Tarih / Saat</th>
                          <th className="py-2 pr-3">Kullanıcı</th>
                          <th className="py-2 pr-3">İşlem</th>
                          <th className="py-2 pr-3">Modül</th>
                          <th className="py-2">Açıklama</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-glass)]">
                        {auditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-[var(--surface-hover)]">
                            <td className="py-2 pr-3 whitespace-nowrap tabular-nums text-[var(--text-secondary)]">
                              {fmtDate(log.timestamp)}
                            </td>
                            <td className="py-2 pr-3 font-semibold whitespace-nowrap">{log.actorName}</td>
                            <td className="py-2 pr-3">
                              <GlassBadge
                                variant={
                                  log.action === 'DELETE'
                                    ? 'danger'
                                    : log.action === 'CREATE'
                                    ? 'success'
                                    : log.action === 'QR_VERIFY'
                                    ? 'lime'
                                    : 'info'
                                }
                              >
                                {fmtAction(log.action)}
                              </GlassBadge>
                            </td>
                            <td className="py-2 pr-3 text-[var(--text-secondary)] whitespace-nowrap">
                              {fmtEntity(log.entityType)}
                            </td>
                            <td className="py-2">{log.summary}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}
          </GlassCard>
        </div>
      )}

      {/* TAB 5: PARENT PORTAL ACCESS CODES (MODÜL 16) */}
      {tab === 'parent_codes' && (
        <GlassCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[var(--accent-ink)]" />
                Veli Bilgilendirme Portalı Erişim Kodları (/veli)
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Şifre yükü olmadan velilerin yalnızca kendi çocuğunun sınav tarihleri, devamsızlık özeti, servis bilgisi ve öğretmen randevu saatlerini görmesini sağlar.
              </p>
            </div>
            <GlassButton
              size="sm"
              variant="secondary"
              onClick={() => window.open('/veli', '_blank', 'noopener,noreferrer')}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Veli Portalını Aç
            </GlassButton>
          </div>

          <div className="flex flex-wrap items-end gap-2.5 pt-2 border-t border-[var(--border-glass)]">
            <div className="min-w-[180px]">
              <label className={labelClass}>Şubeye Toplu Kod Üret</label>
              <select
                value={codeClassFilter}
                onChange={(e) => setCodeClassFilter(e.target.value)}
                className={inputClass}
              >
                <option value="">Şube seçin...</option>
                {studentClasses.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <GlassButton
              size="sm"
              variant="primary"
              disabled={!codeClassFilter}
              onClick={async () => {
                await runEcosystemAction(
                  () => apiClient.generateParentCodes({ className: codeClassFilter }),
                  {
                    title: 'Veli Kodları Hazır',
                    description: `${codeClassFilter} şubesi için veli erişim kodları oluşturuldu.`,
                  }
                );
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              Şube İçin Kod Üret
            </GlassButton>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {state.parentAccessCodes.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)] col-span-full py-4 text-center">
                Henüz veli erişim kodu oluşturulmadı. Öğrenci Listeleri’ne öğrenci ekledikten sonra yukarıdan şube seçerek tek tıkla kod üretin.
              </p>
            ) : (
              state.parentAccessCodes.map((pc) => (
                <div
                  key={pc.id}
                  className="p-3 rounded-2xl glass-pill flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">
                      {pc.studentName} <span className="text-[var(--text-muted)]">({pc.className})</span>
                    </p>
                    <p className="text-xs font-mono font-extrabold text-[var(--accent-ink)] mt-0.5">
                      {pc.code}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Kodu Kopyala"
                      onClick={() => {
                        navigator.clipboard?.writeText(pc.code);
                        notify('Kod Kopyalandı', `${pc.studentName}: ${pc.code}`, 'normal', 'success');
                      }}
                      className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer hover:bg-[var(--surface-hover)]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Kodu İptal Et"
                      onClick={() =>
                        runEcosystemAction(() => apiClient.deleteParentCode(pc.id), {
                          title: 'Kod İptal Edildi',
                        })
                      }
                      className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </GlassCard>
      )}

      {tab === 'calendar' && <AdminCalendarTab />}
      {tab === 'certificates' && <StaffCertificatesTab />}

      {/* CREATE USER MODAL */}
      <GlassModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Yeni Personel Hesabı Oluştur"
        subtitle="Personel kendi e-posta ve şifresiyle sisteme giriş yapabilir"
      >
        <form onSubmit={handleCreateUser} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Ad Soyad</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Örn: Elif Şahin"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Kurumsal E-Posta</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="elif.sahin@turgutozal.k12.tr"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Giriş Şifresi</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="En az 8 karakter (Büyük/küçük harf, rakam)"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Rol</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className={inputClass}
              >
                <option value="principal">Okul Müdürü</option>
                <option value="admin">Müdür Yardımcısı</option>
                <option value="teacher">Öğretmen</option>
                <option value="staff">Destek Personeli</option>
              </select>
            </div>
          </div>

          {role === 'staff' && (
            <div>
              <label className={labelClass}>Personel Türü</label>
              <select
                value={staffType}
                onChange={(e) => setStaffType(e.target.value as StaffType)}
                className={inputClass}
              >
                <option value="memur">Memur</option>
                <option value="hizmetli">Hizmetli</option>
                <option value="guvenlik">Güvenlik</option>
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Görev / Ünvan</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Örn: Sosyal Bilgiler Öğretmeni"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Branşlar (Birden fazla seçilebilir)</label>
              <input
                type="text"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="Örn: Sosyal Bilgiler, T.C. İnkılap Tarihi"
                className={inputClass}
              />
            </div>
          </div>

          {role !== 'staff' && (
            <div className="flex flex-wrap gap-1.5">
              {MEB_BRANCH_SUGGESTIONS.map((br) => {
                const selected = parseBranchList(branch).some(
                  (x) => x.toLocaleLowerCase('tr-TR') === br.toLocaleLowerCase('tr-TR')
                );
                return (
                  <button
                    key={`cr-${br}`}
                    type="button"
                    onClick={() => toggleBranchChip(br, branch, setBranch)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/10'
                        : 'glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {selected ? '✓ ' : '+ '}
                    {br}
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Oda / Birim</label>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="Örn: Öğretmenler Odası"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Vardiya (İsteğe Bağlı)</label>
              <input
                type="text"
                value={shift}
                onChange={(e) => setShift(e.target.value)}
                placeholder="Örn: 08:00 - 17:00"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Özel Sorumluluk Etiketleri (Virgülle ayırın)</label>
            <input
              type="text"
              value={customRespText}
              onChange={(e) => setCustomRespText(e.target.value)}
              placeholder="Örn: Sınav Koordinatörü, Kurs Sorumlusu"
              className={inputClass}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              İptal
            </GlassButton>
            <GlassButton type="submit" variant="primary">
              Personeli Kaydet
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* EDIT USER MODAL */}
      <GlassModal
        open={Boolean(editUser)}
        onClose={() => setEditUser(null)}
        title="Personel Bilgisi, Branşlar & Yetki Düzenle"
        subtitle={editUser ? `${editUser.name} (${editUser.email})` : ''}
      >
        {editUser && (
          <form onSubmit={handleSaveUserEdit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Ad Soyad</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className={inputClass}
                />
              </div>
              {!editUser.isSuperAdmin && (
                <div>
                  <label className={labelClass}>Görev Rolü</label>
                  <select
                    value={editRole}
                    onChange={(e) => {
                      const nextRole = e.target.value as UserRole;
                      setEditRole(nextRole);
                      if (nextRole === 'staff') {
                        setEditCanInvig(false);
                      }
                    }}
                    className={inputClass}
                  >
                    <option value="principal">Okul Müdürü</option>
                    <option value="admin">Müdür Yardımcısı</option>
                    <option value="teacher">Öğretmen</option>
                    <option value="staff">Destek Personeli</option>
                  </select>
                </div>
              )}
            </div>

            {editRole === 'staff' && (
              <div>
                <label className={labelClass}>Destek Personeli Türü</label>
                <select
                  value={editStaffType}
                  onChange={(e) => setEditStaffType(e.target.value as StaffType)}
                  className={inputClass}
                >
                  <option value="memur">Memur</option>
                  <option value="hizmetli">Hizmetli</option>
                  <option value="guvenlik">Güvenlik</option>
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Görev / Ünvan</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Branşlar (Çoklu Branş Destekli)</label>
                <input
                  type="text"
                  value={editBranch}
                  onChange={(e) => setEditBranch(e.target.value)}
                  placeholder="Örn: Sosyal Bilgiler, T.C. İnkılap Tarihi"
                  className={inputClass}
                />
              </div>
            </div>

            {editRole !== 'staff' && (
              <div className="flex flex-wrap gap-1.5">
                {MEB_BRANCH_SUGGESTIONS.map((br) => {
                  const selected = parseBranchList(editBranch).some(
                    (x) => x.toLocaleLowerCase('tr-TR') === br.toLocaleLowerCase('tr-TR')
                  );
                  return (
                    <button
                      key={`ed-${br}`}
                      type="button"
                      onClick={() => toggleBranchChip(br, editBranch, setEditBranch)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/10'
                          : 'glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {selected ? '✓ ' : '+ '}
                      {br}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelClass}>Oda / Birim</label>
                <input
                  type="text"
                  value={editRoom}
                  onChange={(e) => setEditRoom(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Vardiya (İsteğe Bağlı)</label>
                <input
                  type="text"
                  value={editShift}
                  onChange={(e) => setEditShift(e.target.value)}
                  placeholder="08:00 - 17:00"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Günlük Maks. Sınav</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={editMaxDaily}
                  onChange={(e) => setEditMaxDaily(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="p-3 rounded-2xl glass-pill space-y-3">
              <LiquidGlassToggle
                size="sm"
                checked={editCanInvig}
                onChange={setEditCanInvig}
                label="Sınav Gözetmenliği Havuzuna Dahil"
                description="Kapatıldığında otomatik gözetmen dağıtımından muaf tutulur"
              />
              {!editCanInvig && (
                <div>
                  <label className={labelClass}>Muafiyet Gerekçesi (İsteğe Bağlı)</label>
                  <input
                    type="text"
                    value={editExemptReason}
                    onChange={(e) => setEditExemptReason(e.target.value)}
                    placeholder="Örn: İdari görev / sağlık muafiyeti"
                    className={inputClass}
                  />
                </div>
              )}
              {!editUser.isSuperAdmin && (
                <LiquidGlassToggle
                  size="sm"
                  checked={editActive}
                  onChange={setEditActive}
                  label="Aktif Personel Hesabı"
                  description="Kapatıldığında personel sisteme giriş yapamaz"
                />
              )}
            </div>

            <div>
              <label className={labelClass}>Özel Sorumluluklar (Virgülle ayırın)</label>
              <input
                type="text"
                value={editResps}
                onChange={(e) => setEditResps(e.target.value)}
                placeholder="Örn: Sınav Koordinatörü, DYK Sorumlusu"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Yeni Şifre Belirle (Değişmeyecekse boş bırakın)</label>
              <input
                type="password"
                minLength={8}
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder="En az 8 karakter (Büyük/küçük harf, rakam)"
                className={inputClass}
              />
            </div>

            <div className="pt-2 border-t border-[var(--border-glass)] space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider">
                Kişiye Özel Ek Modül Yetkileri
              </p>
              {ALL_PERMISSIONS.map((perm) => (
                <LiquidGlassToggle
                  key={perm.key}
                  size="sm"
                  checked={editPerms.includes(perm.key)}
                  onChange={(checked) =>
                    setEditPerms((prev) =>
                      checked ? [...prev, perm.key] : prev.filter((x) => x !== perm.key)
                    )
                  }
                  label={perm.label}
                  description={perm.description}
                />
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <GlassButton type="button" variant="ghost" onClick={() => setEditUser(null)}>
                İptal
              </GlassButton>
              <GlassButton type="submit" variant="primary">
                Kaydet & Senkronize Et
              </GlassButton>
            </div>
          </form>
        )}
      </GlassModal>
    </div>
  );
};
