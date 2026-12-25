import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, MessageSquare, Search, Users } from 'lucide-react';
import { EmptyState, GlassBadge, GlassButton, GlassCard, inputClass } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { UserRole } from '@/types';
import { getRoleLabel } from '@/utils/rbac';

export const DirectoryPage: React.FC = () => {
  const { state, currentUser, openDirectChannel } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');

  if (!currentUser) return null;

  const filtered = useMemo(() => {
    return state.users
      .filter((u) => u.role !== 'parent' && u.active)
      .filter((u) => {
        if (roleFilter === 'admin') return u.role === 'principal' || u.role === 'admin';
        if (roleFilter !== 'all') return u.role === roleFilter;
        return true;
      })
      .filter((u) => {
        if (!query.trim()) return true;
        const q = query.toLowerCase();
        return (
          u.name.toLowerCase().includes(q) ||
          u.title.toLowerCase().includes(q) ||
          (u.branch && u.branch.toLowerCase().includes(q)) ||
          (u.room && u.room.toLowerCase().includes(q))
        );
      });
  }, [state.users, query, roleFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="İsim, ünvan, branş veya oda ara..."
            className={`${inputClass} pl-10`}
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'Tümü' },
              { id: 'admin', label: 'İdare' },
              { id: 'teacher', label: 'Öğretmenler' },
              { id: 'staff', label: 'Destek Personeli' },
            ] as { id: 'all' | UserRole; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setRoleFilter(f.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-all ${
                roleFilter === f.id
                  ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00]'
                  : 'glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <p className="text-[11px] text-[var(--text-muted)]">
        KVKK ve kişisel gizlilik gereği kişisel telefon numaraları görüntülenmez; kurum içi resmi
        mesajlaşma kanalı kullanılır.
      </p>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="Personel bulunamadı"
          description="Arama filtrenizi değiştirerek tekrar deneyin."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filtered.map((person) => {
            const isSelf = person.id === currentUser.id;
            return (
              <GlassCard key={person.id} className="flex flex-col justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#CCFF00] text-[#0A0A0A] font-extrabold text-xs flex items-center justify-center shrink-0">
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
                      {person.branch && <GlassBadge variant="default">{person.branch}</GlassBadge>}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-glass)] flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[var(--text-secondary)] inline-flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3 shrink-0" />
                    {person.room || 'Kampüs'}
                  </span>
                  {!isSelf && (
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
