import React, { useState } from 'react';
import { Clock, Plus, ShieldCheck, UserCog, UserPlus } from 'lucide-react';
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassModal,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { LiquidGlassToggle } from '@/components/ui/LiquidGlassToggle';
import { useApp } from '@/context/AppContext';
import { BellPeriod, PermissionKey, StaffType, User, UserRole } from '@/types';
import { ALL_PERMISSIONS, getRoleLabel, hasPermission } from '@/utils/rbac';

export const AdminManagementPage: React.FC = () => {
  const {
    state,
    currentUser,
    createUser,
    updateUser,
    updateRolePermissions,
    updateBellSchedule,
  } = useApp();

  const [tab, setTab] = useState<'users' | 'roles' | 'bells'>('users');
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

  // Edit user extra perms & responsibilities
  const [editPerms, setEditPerms] = useState<PermissionKey[]>([]);
  const [editResps, setEditResps] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('teacher');
  const [editTitle, setEditTitle] = useState('');
  const [editShift, setEditShift] = useState('');
  const [editRoom, setEditRoom] = useState('');
  const [editPassword, setEditPassword] = useState('');

  // Bell schedule local editor
  const [bells, setBells] = useState<BellPeriod[]>(() => state.bellSchedule);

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

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !password.trim()) return;
    await createUser({
      name,
      email,
      password,
      role,
      staffType: role === 'staff' ? staffType : undefined,
      title: title.trim() || getRoleLabel(role, staffType),
      branch: branch.trim() || undefined,
      shift: shift.trim() || undefined,
      room: room.trim() || undefined,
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
    setEditPerms(u.extraPermissions || []);
    setEditResps((u.customResponsibilities || []).join(', '));
    setEditRole(u.role);
    setEditTitle(u.title);
    setEditShift(u.shift || '');
    setEditRoom(u.room || '');
    setEditPassword('');
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    await updateUser(editUser.id, {
      role: editUser.isSuperAdmin ? editUser.role : editRole,
      title: editTitle,
      shift: editShift || undefined,
      room: editRoom || undefined,
      extraPermissions: editPerms,
      customResponsibilities: editResps
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      password: editPassword.trim() || undefined,
    });
    setEditUser(null);
  };

  const toggleRolePerm = async (targetRole: UserRole, perm: PermissionKey) => {
    const current = state.rolePermissions[targetRole] || [];
    const next = current.includes(perm)
      ? current.filter((p) => p !== perm)
      : [...current, perm];
    await updateRolePermissions({
      ...state.rolePermissions,
      [targetRole]: next,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl glass-pill">
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              tab === 'users' ? 'bg-[#CCFF00] text-[#0A0A0A]' : 'text-[var(--text-secondary)]'
            }`}
          >
            Personel & Sorumluluklar ({state.users.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('roles')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              tab === 'roles' ? 'bg-[#CCFF00] text-[#0A0A0A]' : 'text-[var(--text-secondary)]'
            }`}
          >
            Rol Yetki Matrisi
          </button>
          <button
            type="button"
            onClick={() => {
              setBells(state.bellSchedule);
              setTab('bells');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              tab === 'bells' ? 'bg-[#CCFF00] text-[#0A0A0A]' : 'text-[var(--text-secondary)]'
            }`}
          >
            Zil Saatleri
          </button>
        </div>

        {tab === 'users' && (
          <GlassButton variant="primary" onClick={() => setCreateOpen(true)}>
            <UserPlus className="w-4 h-4" />
            Yeni Personel Ekle
          </GlassButton>
        )}
      </div>

      {/* TAB 1: USERS */}
      {tab === 'users' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {state.users.map((u) => (
            <GlassCard key={u.id} highlighted={u.isSuperAdmin}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-[#CCFF00] text-[#0A0A0A] font-extrabold text-xs flex items-center justify-center shrink-0">
                    {u.avatarInitials}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold truncate">{u.name}</h4>
                    <p className="text-xs text-[var(--text-secondary)] truncate">{u.email}</p>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">{u.title}</p>
                  </div>
                </div>
                <GlassBadge variant={u.isSuperAdmin ? 'lime' : 'outline'}>
                  {getRoleLabel(u.role, u.staffType)}
                </GlassBadge>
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
                      <GlassBadge key={p} variant="default">
                        +{meta?.label || p}
                      </GlassBadge>
                    );
                  })}
                </div>
              ) : null}

              <div className="mt-4 pt-3 border-t border-[var(--border-glass)] flex items-center justify-between gap-2">
                <span className="text-[11px] text-[var(--text-muted)]">
                  {u.active ? 'Aktif Hesap' : 'Pasif'}
                </span>
                <GlassButton size="sm" variant="secondary" onClick={() => openEditModal(u)}>
                  <UserCog className="w-3.5 h-3.5" />
                  Yetki & Sorumluluk Ata
                </GlassButton>
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      {/* TAB 2: ROLE PERMISSION MATRIX */}
      {tab === 'roles' && (
        <div className="space-y-4">
          <GlassCard>
            <div className="flex items-center gap-2 mb-1">
              <ShieldCheck className="w-4 h-4 text-[var(--accent-ink)]" />
              <h3 className="text-sm font-bold">Dinamik Rol Yetki Matrisi</h3>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Burada yaptığınız değişiklikler tüm bağlı cihazlarda anında senkronize olur. Okul
              Müdürü her zaman tam yetkiye sahiptir; Veli (`parent`) rolü Faz 1 kapsamında kapalıdır.
            </p>
          </GlassCard>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {(['admin', 'teacher', 'staff'] as UserRole[]).map((r) => (
              <GlassCard key={r} className="space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[var(--border-glass)]">
                  <h4 className="text-sm font-extrabold">{getRoleLabel(r)}</h4>
                  <GlassBadge variant="outline">
                    {(state.rolePermissions[r] || []).length} Yetki
                  </GlassBadge>
                </div>
                <div className="space-y-3">
                  {ALL_PERMISSIONS.map((perm) => (
                    <LiquidGlassToggle
                      key={perm.key}
                      size="sm"
                      checked={(state.rolePermissions[r] || []).includes(perm.key)}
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

      {/* TAB 3: BELL SCHEDULE */}
      {tab === 'bells' && (
        <GlassCard className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--accent-ink)]" />
                Okul Zil Saatleri (Canlı Geri Sayım Şeridi)
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Üst bardaki canlı ders/teneffüs göstergesi bu saatlere göre çalışır.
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
                className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-3 rounded-2xl glass-pill items-center"
              >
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
                <input
                  type="time"
                  value={b.start}
                  onChange={(e) =>
                    setBells((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, start: e.target.value } : x))
                    )
                  }
                  className={inputClass}
                />
                <input
                  type="time"
                  value={b.end}
                  onChange={(e) =>
                    setBells((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, end: e.target.value } : x))
                    )
                  }
                  className={inputClass}
                />
                <GlassButton
                  size="sm"
                  variant="outline"
                  onClick={() => setBells((prev) => prev.filter((_, i) => i !== idx))}
                >
                  Sil
                </GlassButton>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <GlassButton variant="primary" onClick={() => updateBellSchedule(bells)}>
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
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="En az 4 karakter"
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
              <label className={labelClass}>Ünvan</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Örn: Matematik Öğretmeni"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Branş (Opsiyonel)</label>
              <input
                type="text"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="Örn: Matematik"
                className={inputClass}
              />
            </div>
          </div>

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
              <label className={labelClass}>Vardiya (Opsiyonel)</label>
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
              placeholder="Örn: Sınav Koordinatörü, DYK Sorumlusu"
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

      {/* EDIT USER PERMISSIONS & RESPONSIBILITIES MODAL */}
      <GlassModal
        open={Boolean(editUser)}
        onClose={() => setEditUser(null)}
        title="Yetki & Sorumluluk Atama"
        subtitle={editUser ? `${editUser.name} (${editUser.email})` : ''}
      >
        {editUser && (
          <form onSubmit={handleSaveUserEdit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {!editUser.isSuperAdmin && (
                <div>
                  <label className={labelClass}>Rol</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    className={inputClass}
                  >
                    <option value="principal">Okul Müdürü</option>
                    <option value="admin">Müdür Yardımcısı</option>
                    <option value="teacher">Öğretmen</option>
                    <option value="staff">Destek Personeli</option>
                  </select>
                </div>
              )}
              <div>
                <label className={labelClass}>Ünvan</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                <label className={labelClass}>Vardiya</label>
                <input
                  type="text"
                  value={editShift}
                  onChange={(e) => setEditShift(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>Özel Sorumluluklar (Virgülle ayırın)</label>
              <input
                type="text"
                value={editResps}
                onChange={(e) => setEditResps(e.target.value)}
                placeholder="Örn: Ders Programı Sorumlusu, Sınav Komisyonu"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Yeni Şifre (Değiştirmek istemiyorsanız boş bırakın)</label>
              <input
                type="password"
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder="••••••••"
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
