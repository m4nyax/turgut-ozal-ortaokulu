import React, { useState } from 'react';
import { BarChart2, Lock, Plus, Trash2, Unlock } from 'lucide-react';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassModal,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import { AnnouncementAudience } from '@/types';
import { hasPermission } from '@/utils/rbac';

export const PollsTab: React.FC = () => {
  const { state, currentUser, runEcosystemAction } = useApp();
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [audience, setAudience] = useState<AnnouncementAudience>('all');
  const [anonymous, setAnonymous] = useState(false);
  const [optionsText, setOptionsText] = useState('Evet, katılıyorum\nHayır, farklı gün olsun');

  if (!currentUser) return null;

  const canCreate =
    hasPermission(currentUser, 'announcements_create', state.rolePermissions) ||
    currentUser.role === 'principal' ||
    currentUser.role === 'admin';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-[var(--accent-ink)]" />
            Okul İçi Hızlı Anket & Oylamalar
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Öğretmenler kurulu, gezi/etkinlik tercihleri ve hızlı kurum içi kararlar için canlı oylama.
          </p>
        </div>
        {canCreate && (
          <GlassButton size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            Yeni Anket Aç
          </GlassButton>
        )}
      </div>

      {state.polls.length === 0 ? (
        <EmptyState
          icon={<BarChart2 className="w-5 h-5" />}
          title="Aktif anket / oylama bulunmuyor"
          description="İdare veya duyuru yetkili personel yeni bir hızlı oylama başlatabilir."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {state.polls.map((poll) => {
            const totalVotes = poll.options.reduce((s, o) => s + o.voterIds.length, 0);
            const canManagePoll =
              poll.authorId === currentUser.id ||
              currentUser.role === 'principal' ||
              currentUser.role === 'admin';
            return (
              <GlassCard key={poll.id} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <GlassBadge variant={poll.closed ? 'default' : 'lime'}>
                        {poll.closed ? 'Kapalı' : 'Oylama Açık'}
                      </GlassBadge>
                      {poll.anonymous && <GlassBadge variant="outline">Anonim</GlassBadge>}
                      <GlassBadge variant="info">{totalVotes} Oy</GlassBadge>
                    </div>
                    <h4 className="text-sm font-extrabold mt-1.5">{poll.title}</h4>
                    {poll.description && (
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">{poll.description}</p>
                    )}
                    <p className="text-[11px] text-[var(--text-muted)] mt-1">
                      Başlatan: {poll.authorName}
                    </p>
                  </div>
                  {canManagePoll && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title={poll.closed ? 'Oylamayı Aç' : 'Oylamayı Kapat'}
                        onClick={() => runEcosystemAction(() => apiClient.toggleClosePoll(poll.id))}
                        className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer"
                      >
                        {poll.closed ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        title="Anketi Sil"
                        onClick={() =>
                          runEcosystemAction(() => apiClient.deletePoll(poll.id), { title: 'Anket Silindi' })
                        }
                        className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  {poll.options.map((opt) => {
                    const voted = opt.voterIds.includes(currentUser.id);
                    const pct = totalVotes > 0 ? Math.round((opt.voterIds.length / totalVotes) * 100) : 0;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={poll.closed}
                        onClick={() =>
                          runEcosystemAction(() => apiClient.votePoll(poll.id, opt.id), {
                            title: 'Oyunuz Kaydedildi',
                          })
                        }
                        className={`relative w-full overflow-hidden p-3 rounded-2xl border text-left transition-all ${
                          poll.closed ? 'cursor-default opacity-85' : 'cursor-pointer active:scale-[0.99]'
                        } ${
                          voted
                            ? 'border-[var(--accent-color)] bg-[var(--accent-soft)]'
                            : 'glass-pill border-[var(--border-glass)]'
                        }`}
                      >
                        <div
                          className="absolute inset-y-0 left-0 bg-[var(--accent-color)] opacity-15 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative flex items-center justify-between gap-2 text-xs">
                          <span className={voted ? 'font-extrabold' : 'font-semibold'}>
                            {voted ? '✓ ' : ''}
                            {opt.text}
                          </span>
                          <span className="font-bold tabular-nums shrink-0">
                            %{pct} ({opt.voterIds.length})
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      <GlassModal open={createOpen} onClose={() => setCreateOpen(false)} title="Yeni Okul Anketi / Oylama">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const opts = optionsText
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean);
            if (!title.trim() || opts.length < 2) return;
            await runEcosystemAction(
              () =>
                apiClient.createPoll({
                  title: title.trim(),
                  description: desc.trim() || undefined,
                  audience,
                  anonymous,
                  options: opts,
                }),
              { title: 'Anket Yayınlandı' }
            );
            setTitle('');
            setDesc('');
            setCreateOpen(false);
          }}
          className="space-y-3"
        >
          <div>
            <label className={labelClass}>Anket Sorusu / Başlık</label>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Örn: 2. Dönem Veli Toplantısı Günü Tercihi" className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Kısa Açıklama</label>
            <input value={desc} onChange={(e) => setDesc(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Hedef Kitle</label>
            <select value={audience} onChange={(e) => setAudience(e.target.value as AnnouncementAudience)} className={inputClass}>
              <option value="all">Tüm Okul Personeli</option>
              <option value="teachers">Sadece Öğretmenler</option>
              <option value="admin">Sadece İdare</option>
              <option value="staff">Destek Personeli</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Seçenekler (Her satıra 1 seçenek)</label>
            <textarea rows={4} required value={optionsText} onChange={(e) => setOptionsText(e.target.value)} className={inputClass} />
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
            <span>Anonim oylama (kim hangi seçeneğe oy verdi gizlensin)</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setCreateOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary">Yayınla</GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  );
};
