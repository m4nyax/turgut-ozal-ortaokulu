import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Plus, RotateCcw, Save, Search, ShieldCheck, Trash2, UserCog, UserPlus } from 'lucide-react';
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassModal,
  SegmentedRail,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { LiquidGlassToggle } from '@/components/ui/LiquidGlassToggle';
import { TurkishTime24Input } from '@/components/ui/TurkishDateTimeInputs';
import { useApp } from '@/context/AppContext';
import { BellPeriod, PermissionKey, RolePermissionMatrix, StaffType, User, UserRole } from '@/types';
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
    updateBellSchedule,
    confirmAction,
    notify,
  } = useApp();

  const [tab, setTab] = useState<'users' | 'roles' | 'bells'>('users');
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

  // Bell schedule local editor
  const [bells, setBells] = useState<BellPeriod[]>(() => state.bellSchedule);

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
    for (let i = 0; i < bells.length; i++) {
      const s = toMin(bells[i].start);
      const e = toMin(bells[i].end);
      if (s < 0 || e < 0 || s >= e) {
        notify(
          'Geçersiz zil saati',
          `"${bells[i].label}" için başlangıç saati bitiş saatinden önce olmalıdır.`,
          'normal',
          'warning'
        );
        return;
      }
      if (i > 0 && s < toMin(bells[i - 1].end)) {
        notify(
          'Zil saati çakışıyor',
          `"${bells[i].label}" (${bells[i].start}) önceki dersin bitişinden (${bells[i - 1].end}) önce başlayamaz.`,
          'normal',
          'warning'
        );
        return;
      }
    }
    await updateBellSchedule(bells);
  };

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SegmentedRail
          value={tab}
          onChange={(next) => {
            if (next === 'bells') setBells(state.bellSchedule);
            if (next === 'roles' && !hasUnsavedPerms) setRolePermDraft(state.rolePermissions);
            setTab(next);
          }}
          items={[
            { id: 'users', label: 'Personel & Sorumluluklar', badge: state.users.length },
            {
              id: 'roles',
              label: 'Rol Yetki Matrisi',
              badge: hasUnsavedPerms ? 'Kaydedilmedi' : undefined,
            },
            { id: 'bells', label: 'Zil Saatleri', badge: state.bellSchedule.length },
          ]}
        />

        {tab === 'users' && (
          <GlassButton size="sm" variant="primary" onClick={() => setCreateOpen(true)} className="shrink-0">
            <UserPlus className="w-4 h-4" />
            Yeni Personel Ekle
          </GlassButton>
        )}
      </div>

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

      {/* TAB 3: BELL SCHEDULE (24h Turkish SS:DD + Compact Confirmed Delete Icon) */}
      {tab === 'bells' && (
        <GlassCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--accent-ink)]" />
                Okul Zil Saatleri (24 Saat • Canlı Geri Sayım & Sınav Seansları)
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Üst bardaki canlı ders/teneffüs göstergesi ve Sınav Panosu seansları bu 24 saatlik dilimleri baz alır.
              </p>
            </div>
            <GlassButton
              size="sm"
              variant="secondary"
              onClick={() =>
                setBells((prev) => [
                  ...prev,
                  {
                    period: prev.length + 1,
                    label: `${prev.length + 1}. Ders`,
                    start: '15:00',
                    end: '15:40',
                  },
                ])
              }
            >
              <Plus className="w-3.5 h-3.5" />
              Ders Saati Ekle
            </GlassButton>
          </div>

          <div className="space-y-2">
            {bells.map((b, idx) => (
              <div
                key={idx}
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
                      setBells((prev) =>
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
                      setBells((prev) =>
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
                      setBells((prev) =>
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
                      setBells((prev) =>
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
              Zil Saatlerini Kaydet & Senkronize Et
            </GlassButton>
          </div>
        </GlassCard>
      )}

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
