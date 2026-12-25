import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCheck,
  Eye,
  Megaphone,
  Paperclip,
  Plus,
  Search,
} from 'lucide-react';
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
import { Announcement, AnnouncementAudience, AnnouncementPriority } from '@/types';
import { formatRelativeTime } from '@/utils/format';
import { canCreateAnnouncement, isAnnouncementVisibleToUser, isManagement } from '@/utils/rbac';

type FilterTab = 'all' | 'urgent' | 'admin' | 'teachers' | 'staff' | 'department';

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'urgent', label: 'Acil' },
  { id: 'admin', label: 'İdare' },
  { id: 'teachers', label: 'Öğretmenler' },
  { id: 'staff', label: 'Personel' },
  { id: 'department', label: 'Zümre' },
];

const AUDIENCE_LABELS: Record<AnnouncementAudience, string> = {
  all: 'Tüm Okul',
  admin: 'İdare',
  teachers: 'Öğretmenler',
  staff: 'Destek Personeli',
  department: 'Zümre',
};

export const AnnouncementsPage: React.FC = () => {
  const { state, currentUser, createAnnouncement, markAnnouncementRead } = useApp();
  const [filter, setFilter] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [receiptTarget, setReceiptTarget] = useState<Announcement | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<AnnouncementPriority>('normal');
  const [audience, setAudience] = useState<AnnouncementAudience>('all');
  const [departmentName, setDepartmentName] = useState('');
  const [attachmentName, setAttachmentName] = useState('');

  if (!currentUser) return null;

  const canCreate = canCreateAnnouncement(currentUser);
  const mgmt = isManagement(currentUser.role);

  const filtered = useMemo(() => {
    return state.announcements.filter((a) => {
      if (!isAnnouncementVisibleToUser(a.audience, currentUser, a.targetUserIds)) return false;
      if (filter === 'urgent' && a.priority !== 'urgent') return false;
      if (filter !== 'all' && filter !== 'urgent' && a.audience !== filter) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          a.title.toLowerCase().includes(q) ||
          a.content.toLowerCase().includes(q) ||
          a.authorName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [state.announcements, currentUser, filter, query]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    createAnnouncement({
      title: title.trim(),
      content: content.trim(),
      priority,
      audience,
      departmentName: audience === 'department' ? departmentName.trim() || 'Genel Zümre' : undefined,
      attachmentName: attachmentName.trim() || undefined,
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorTitle: currentUser.title,
    });
    setTitle('');
    setContent('');
    setPriority('normal');
    setAudience('all');
    setDepartmentName('');
    setAttachmentName('');
    setCreateOpen(false);
  };

  const receiptUsers = useMemo(() => {
    if (!receiptTarget) return { read: [], unread: [] };
    const targets = state.users.filter((u) => receiptTarget.targetUserIds.includes(u.id));
    return {
      read: targets.filter((u) => receiptTarget.readBy.includes(u.id)),
      unread: targets.filter((u) => !receiptTarget.readBy.includes(u.id)),
    };
  }, [receiptTarget, state.users]);

  return (
    <div className="space-y-4">
      {/* Top Bar: Search + Create */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Duyuru başlığı veya içerik ara..."
            className={`${inputClass} pl-10`}
          />
        </div>
        {canCreate && (
          <GlassButton variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" />
            Yeni Duyuru Yayınla
          </GlassButton>
        )}
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                active
                  ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00]'
                  : 'glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Announcements List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="w-5 h-5" />}
          title="Duyuru bulunamadı"
          description="Seçili filtre veya arama kriterine uygun duyuru yok."
        />
      ) : (
        <div className="space-y-3.5">
          {filtered.map((ann) => {
            const isRead = ann.readBy.includes(currentUser.id);
            const totalTarget = Math.max(1, ann.targetUserIds.length);
            const readCount = ann.readBy.filter((id) => ann.targetUserIds.includes(id)).length;
            const pct = Math.round((readCount / totalTarget) * 100);

            return (
              <GlassCard key={ann.id} highlighted={ann.priority === 'urgent'}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ann.priority === 'urgent' && (
                      <GlassBadge variant="lime">ACİL DUYURU</GlassBadge>
                    )}
                    <GlassBadge variant="outline">
                      {ann.departmentName || AUDIENCE_LABELS[ann.audience]}
                    </GlassBadge>
                    {isRead ? (
                      <GlassBadge variant="default">
                        <CheckCheck className="w-3 h-3" /> Okundu
                      </GlassBadge>
                    ) : (
                      <GlassBadge variant="inverted">Onay Bekliyor</GlassBadge>
                    )}
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {formatRelativeTime(ann.createdAt)}
                  </span>
                </div>

                <h3 className="text-base font-bold text-[var(--text-primary)]">{ann.title}</h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-2 leading-relaxed whitespace-pre-line">
                  {ann.content}
                </p>

                {ann.attachmentName && (
                  <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs font-medium">
                    <Paperclip className="w-3.5 h-3.5 text-[#CCFF00]" />
                    <span>{ann.attachmentName}</span>
                  </div>
                )}

                <div className="mt-4 pt-3.5 border-t border-[var(--border-glass)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">{ann.authorName}</span>{' '}
                    • {ann.authorTitle}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!isRead && (
                      <GlassButton
                        size="sm"
                        variant="primary"
                        onClick={() => markAnnouncementRead(ann.id)}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Okudum, Anladım
                      </GlassButton>
                    )}

                    {mgmt && (
                      <button
                        type="button"
                        onClick={() => setReceiptTarget(ann)}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl glass-pill hover:border-[#CCFF00] text-xs font-semibold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#CCFF00]" />
                        <span>
                          %{pct} Okundu ({readCount}/{totalTarget})
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Read Progress Bar for Management */}
                {mgmt && (
                  <button
                    type="button"
                    onClick={() => setReceiptTarget(ann)}
                    className="mt-3 w-full text-left group cursor-pointer"
                    title="Okuyanlar / Okumayanlar detayını aç"
                  >
                    <div className="h-1.5 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#CCFF00] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* Create Announcement Modal */}
      <GlassModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Yeni Duyuru Yayınla"
        subtitle="Hedef kitleye anlık bildirim ve okundu takibi başlatılır"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className={labelClass}>Duyuru Başlığı</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn: Haftalık Nöbet Değişikliği"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Öncelik</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as AnnouncementPriority)}
                className={inputClass}
              >
                <option value="normal">Normal</option>
                <option value="urgent">Acil</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Hedef Kitle</label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as AnnouncementAudience)}
                className={inputClass}
              >
                <option value="all">Tüm Okul</option>
                <option value="admin">Sadece İdare</option>
                <option value="teachers">Öğretmenler</option>
                <option value="staff">Destek Personeli</option>
                <option value="department">Zümre</option>
              </select>
            </div>
          </div>

          {audience === 'department' && (
            <div>
              <label className={labelClass}>Zümre Adı</label>
              <input
                type="text"
                value={departmentName}
                onChange={(e) => setDepartmentName(e.target.value)}
                placeholder="Örn: Sayısal Zümre / Türkçe Zümresi"
                className={inputClass}
              />
            </div>
          )}

          <div>
            <label className={labelClass}>İçerik</label>
            <textarea
              required
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Duyuru detaylarını yazın..."
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Dosya / Ek Adı (Opsiyonel)</label>
            <input
              type="text"
              value={attachmentName}
              onChange={(e) => setAttachmentName(e.target.value)}
              placeholder="Örn: Toplanti_Gundemi.pdf"
              className={inputClass}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              İptal
            </GlassButton>
            <GlassButton type="submit" variant="primary">
              Yayınla
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* Read Receipts Detail Modal */}
      <GlassModal
        open={Boolean(receiptTarget)}
        onClose={() => setReceiptTarget(null)}
        title="Okundu Takibi Detayı"
        subtitle={receiptTarget?.title}
      >
        <div className="space-y-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-2 flex items-center justify-between">
              <span>Okuyanlar</span>
              <GlassBadge variant="lime">{receiptUsers.read.length}</GlassBadge>
            </p>
            <div className="space-y-1.5 max-h-44 overflow-y-auto">
              {receiptUsers.read.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between px-3 py-2 rounded-xl glass-pill text-xs"
                >
                  <span className="font-semibold">{u.name}</span>
                  <span className="text-[var(--text-secondary)]">{u.title}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-2 flex items-center justify-between">
              <span>Henüz Okumayanlar</span>
              <GlassBadge variant="outline">{receiptUsers.unread.length}</GlassBadge>
            </p>
            {receiptUsers.unread.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)] p-3 rounded-xl glass-pill">
                Hedef kitledeki herkes bu duyuruyu okudu.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {receiptUsers.unread.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl glass-pill text-xs"
                  >
                    <span className="font-semibold">{u.name}</span>
                    <span className="text-[var(--text-secondary)]">{u.title}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </GlassModal>
    </div>
  );
};
