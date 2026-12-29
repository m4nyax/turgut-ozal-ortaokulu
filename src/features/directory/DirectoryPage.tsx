import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, MessageSquare, Search, Users } from 'lucide-react';
import { EmptyState, GlassBadge, GlassButton, GlassCard, PageHeader, SegmentedRail, inputClass } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { UserRole } from '@/types';
import { getRoleLabel, getUserBranches } from '@/utils/rbac';

export const DirectoryPage: React.FC = () => {
  const { state, currentUser, openDirectChannel } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [branchFilter, setBranchFilter] = useState<string>('all');

  const allBranches = useMemo(() => {
    const set = new Set<string>();
    state.users
      .filter((u) => u.active && u.role !== 'parent')
      .forEach((u) => getUserBranches(u).forEach((b) => set.add(b)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'tr-TR'));
  }, [state.users]);

  const filtered = useMemo(() => {
    return state.users
      .filter((u) => u.role !== 'parent' && u.active)
      .filter((u) => {
        if (roleFilter === 'admin') return u.role === 'principal' || u.role === 'admin';
        if (roleFilter !== 'all') return u.role === roleFilter;
        return true;
      })
      .filter((u) => {
        if (branchFilter === 'all') return true;
        return getUserBranches(u).some(
          (b) => b.toLocaleLowerCase('tr-TR') === branchFilter.toLocaleLowerCase('tr-TR')
        );
      })
      .filter((u) => {
        if (!query.trim()) return true;
        const q = query.toLocaleLowerCase('tr-TR');
        const branches = getUserBranches(u);
        return (
          u.name.toLocaleLowerCase('tr-TR').includes(q) ||
          u.title.toLocaleLowerCase('tr-TR').includes(q) ||
          branches.some((b) => b.toLocaleLowerCase('tr-TR').includes(q)) ||
          (u.room && u.room.toLocaleLowerCase('tr-TR').includes(q))
        );
      });
  }, [state.users, query, roleFilter, branchFilter]);

  if (!currentUser) return null;

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Users className="w-5 h-5" />}
        title="Okul İçi Personel Rehberi"
        subtitle="İdare, öğretmen ve destek personelini branş veya oda bilgisine göre arayın, tek tıkla mesaj başlatın."
        badge={
          <GlassBadge variant="outline">
            {state.users.filter((u) => u.role !== 'parent' && u.active).length} Personel
          </GlassBadge>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="İsim, görev, branş veya oda ara..."
            className={`${inputClass} pl-10`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SegmentedRail<'all' | UserRole>
            value={roleFilter}
            onChange={(next) => {
              setRoleFilter(next);
              setBranchFilter('all');
            }}
            items={[
              {
                id: 'all',
                label: 'Tümü',
                badge: state.users.filter((u) => u.role !== 'parent' && u.active).length,
              },
              { id: 'admin', label: 'İdare' },
              { id: 'teacher', label: 'Öğretmenler' },
              { id: 'staff', label: 'Destek Personeli' },
            ]}
          />
          {allBranches.length > 0 && (
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              aria-label="Branşa Göre Filtrele"
              className={`${inputClass} !w-auto text-xs`}
            >
              <option value="all">Tüm Branşlar</option>
              {allBranches.map((br) => (
                <option key={br} value={br}>
                  {br}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <p className="text-[11px] text-[var(--text-muted)]">
        KVKK ve kişisel gizlilik gereği kişisel telefon numaraları görüntülenmez; okul içi mesajlaşma kullanılır.
      </p>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="Personel bulunamadı"
          description="Arama veya branş filtrenizi değiştirerek tekrar deneyin."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filtered.map((person) => {
            const isSelf = person.id === currentUser.id;
            const branches = getUserBranches(person);
            return (
              <GlassCard key={person.id} className="flex flex-col justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] font-extrabold text-xs flex items-center justify-center shrink-0">
                    {person.avatarInitials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-bold truncate">{person.name}</h4>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                      {person.title}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <GlassBadge variant="outline">
                        {getRoleLabel(person.role, person.staffType)}
                      </GlassBadge>
                      {branches.map((br) => (
                        <GlassBadge key={br} variant="default">
                          {br}
                        </GlassBadge>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-glass)] flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[var(--text-secondary)] inline-flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3 shrink-0" />
                    {person.room || 'Okul Binası'}
                  </span>
                  {isSelf ? (
                    <span className="px-2.5 py-0.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)] text-[11px] font-bold">
                      Siz
                    </span>
                  ) : (
                    <GlassButton
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        const channelId = await openDirectChannel(person);
                        navigate(`/messages?channel=${channelId}`);
                      }}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Mesaj
                    </GlassButton>
                  )}
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
