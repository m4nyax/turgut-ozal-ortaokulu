import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCheck,
  Download,
  Eye,
  FileSignature,
  Megaphone,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassModal,
  PageHeader,
  SegmentedRail,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import { Announcement, AnnouncementAudience, AnnouncementPriority } from '@/types';
import { formatRelativeTime } from '@/utils/format';
import {
  AttachmentPayload,
  downloadAttachmentSafely,
  openAttachmentSafely,
  readAttachmentFile,
} from '@/utils/imageCompressor';
import { printOfficialSchoolDocument } from '@/utils/officialDocsPrint';
import { PollsTab } from '@/features/announcements/PollsTab';
import { hasPermission, isAnnouncementVisibleToUser } from '@/utils/rbac';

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
  const {
    state,
    currentUser,
    createAnnouncement,
    updateAnnouncement,
    markAnnouncementRead,
    deleteAnnouncement,
    runEcosystemAction,
    confirmAction,
    notify,
  } = useApp();
  const [section, setSection] = useState<'announcements' | 'polls'>('announcements');
  const [filter, setFilter] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [receiptTargetId, setReceiptTargetId] = useState<string | null>(null);

  // Create form states
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<AnnouncementPriority>('normal');
  const [audience, setAudience] = useState<AnnouncementAudience>('all');
  const [departmentName, setDepartmentName] = useState('');
  const [requiresSignature, setRequiresSignature] = useState(false);
  const [attachment, setAttachment] = useState<AttachmentPayload | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Edit modal states
  const [editTarget, setEditTarget] = useState<Announcement | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editPriority, setEditPriority] = useState<AnnouncementPriority>('normal');
  const [editSaving, setEditSaving] = useState(false);

  const receiptTarget = useMemo(
    () => (receiptTargetId ? state.announcements.find((a) => a.id === receiptTargetId) || null : null),
    [receiptTargetId, state.announcements]
  );

  const filtered = useMemo(() => {
    if (!currentUser) return [];
    return state.announcements.filter((a) => {
      if (!isAnnouncementVisibleToUser(a.audience, currentUser, a.targetUserIds, a.departmentName)) {
        return false;
      }
      if (filter === 'urgent' && a.priority !== 'urgent') return false;
      if (filter !== 'all' && filter !== 'urgent' && a.audience !== filter) return false;
      if (query.trim()) {
        const q = query.toLocaleLowerCase('tr-TR');
        return (
          a.title.toLocaleLowerCase('tr-TR').includes(q) ||
          a.content.toLocaleLowerCase('tr-TR').includes(q) ||
          a.authorName.toLocaleLowerCase('tr-TR').includes(q)
        );
      }
      return true;
    });
  }, [state.announcements, currentUser, filter, query]);

  const receiptUsers = useMemo(() => {
    if (!receiptTarget) return { read: [], unread: [] };
    const targets = state.users.filter((u) => receiptTarget.targetUserIds.includes(u.id));
    return {
      read: targets.filter((u) => receiptTarget.readBy.includes(u.id)),
      unread: targets.filter((u) => !receiptTarget.readBy.includes(u.id)),
    };
  }, [receiptTarget, state.users]);

  if (!currentUser) return null;

  const canCreate = hasPermission(currentUser, 'announcements_create', state.rolePermissions);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const payload = await readAttachmentFile(file);
      setAttachment(payload);
    } catch (err) {
      notify(
        'Dosya eklenemedi',
        err instanceof Error ? err.message : 'Dosya okunamadı.',
        'normal',
        'warning'
      );
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || submitting) return;
    setSubmitting(true);
    try {
      await createAnnouncement({
        title: title.trim(),
        content: content.trim(),
        priority,
        audience,
        departmentName: audience === 'department' ? departmentName.trim() || 'Genel Zümre' : undefined,
        attachmentName: attachment?.name || undefined,
        attachmentDataUrl: attachment?.dataUrl || undefined,
        attachmentMime: attachment?.mime || undefined,
        requiresSignature,
      });
      setTitle('');
      setContent('');
      setPriority('normal');
      setAudience('all');
      setDepartmentName('');
      setRequiresSignature(false);
      setAttachment(null);
      setCreateOpen(false);
    } catch {
      // toast handled by AppContext
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (ann: Announcement) => {
    setEditTarget(ann);
    setEditTitle(ann.title);
    setEditContent(ann.content);
    setEditPriority(ann.priority);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || !editTitle.trim() || !editContent.trim() || editSaving) return;
    setEditSaving(true);
    try {
      await updateAnnouncement(editTarget.id, {
        title: editTitle.trim(),
        content: editContent.trim(),
        priority: editPriority,
      });
      setEditTarget(null);
    } catch {
      // toast handled by AppContext
    } finally {
      setEditSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Megaphone className="w-5 h-5" />}
        title="Duyurular & Hızlı Anketler"
        subtitle="Okul geneli duyurular, dijital imzalı Resmî Tebliğ-Tebellüğ çizelgeleri ve kurum içi oylamalar."
        badge={
          <GlassBadge variant="outline">
            {filtered.length} Duyuru
          </GlassBadge>
        }
        actions={
          section === 'announcements' && canCreate ? (
            <GlassButton size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" />
              Yeni Duyuru Yayınla
            </GlassButton>
          ) : undefined
        }
      />

      <SegmentedRail
        value={section}
        onChange={setSection}
        items={[
          { id: 'announcements', label: 'Duyurular', badge: filtered.length },
          { id: 'polls', label: 'Hızlı Anket & Oylama', badge: state.polls.filter((p) => !p.closed).length || undefined },
        ]}
      />

      {section === 'polls' ? (
        <PollsTab />
      ) : (
        <>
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
            <SegmentedRail size="sm" value={filter} onChange={setFilter} items={FILTER_TABS} />
          </div>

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
              <GlassCard
                key={ann.id}
                className={
                  ann.priority === 'urgent' ? 'border-l-4 border-l-[var(--semantic-danger)]' : ''
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ann.priority === 'urgent' && (
                      <GlassBadge variant="danger">ACİL DUYURU</GlassBadge>
                    )}
                    <GlassBadge variant="outline">
                      {ann.departmentName || AUDIENCE_LABELS[ann.audience]}
                    </GlassBadge>
                    {isRead ? (
                      <GlassBadge variant="success">
                        <CheckCheck className="w-3 h-3" /> Okundu
                      </GlassBadge>
                    ) : (
                      <GlassBadge variant="warning">Onay Bekliyor</GlassBadge>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {formatRelativeTime(ann.createdAt)}
                    </span>
                    {canCreate && (
                      <>
                        <button
                          type="button"
                          aria-label="Duyuruyu Düzenle"
                          title="Düzenle"
                          onClick={() => openEditModal(ann)}
                          className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Duyuruyu Sil"
                          title="Sil"
                          onClick={async () => {
                            const ok = await confirmAction({
                              title: 'Duyuruyu Sil',
                              message: `"${ann.title}" duyurusunu silmek istediğinize emin misiniz?`,
                              confirmLabel: 'Sil',
                              danger: true,
                            });
                            if (ok) await deleteAnnouncement(ann.id);
                          }}
                          className="p-1.5 rounded-lg hover:bg-[var(--semantic-danger-bg)] text-[var(--text-muted)] hover:text-[var(--semantic-danger)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <h3 className="text-base font-bold text-[var(--text-primary)]">{ann.title}</h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-2 leading-relaxed whitespace-pre-line">
                  {ann.content}
                </p>

                {(ann.attachmentName || ann.attachmentDataUrl) && (
                  <div className="mt-3 space-y-2">
                    {ann.attachmentDataUrl && ann.attachmentMime?.startsWith('image/') && (
                      <button
                        type="button"
                        onClick={() =>
                          openAttachmentSafely(
                            ann.attachmentDataUrl!,
                            ann.attachmentName || 'duyuru-eki.jpg',
                            ann.attachmentMime
                          )
                        }
                        className="block w-fit cursor-pointer text-left"
                        title="Görseli yeni sekmede aç"
                      >
                        <img
                          src={ann.attachmentDataUrl}
                          alt={ann.attachmentName || 'Duyuru görseli'}
                          className="max-h-48 rounded-2xl border border-[var(--border-glass)] object-contain"
                        />
                      </button>
                    )}
                    {ann.attachmentDataUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          downloadAttachmentSafely(
                            ann.attachmentDataUrl!,
                            ann.attachmentName || 'duyuru-eki',
                            ann.attachmentMime
                          )
                        }
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl glass-pill hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
                      >
                        <Paperclip className="w-3.5 h-3.5 text-[var(--semantic-info)] shrink-0" />
                        <span className="truncate max-w-[240px]">{ann.attachmentName || 'Ek Dosya'}</span>
                        <Download className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" />
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs font-medium">
                        <Paperclip className="w-3.5 h-3.5 text-[var(--semantic-info)]" />
                        <span>{ann.attachmentName}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-4 pt-3.5 border-t border-[var(--border-glass)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">{ann.authorName}</span>{' '}
                    • {ann.authorTitle}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {ann.requiresSignature && !(ann.acknowledgedBy || []).some((x) => x.userId === currentUser.id) ? (
                      <GlassButton
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          runEcosystemAction(() => apiClient.acknowledgeAnnouncement(ann.id), {
                            title: 'Resmî Tebliğ Onaylandı',
                            description: 'Tarih ve saat damgalı dijital imzanız kaydedildi.',
                          })
                        }
                      >
                        <FileSignature className="w-3.5 h-3.5" />
                        Okudum, Tebellüğ Ettim
                      </GlassButton>
                    ) : ann.requiresSignature ? (
                      <GlassBadge variant="success">
                        <FileSignature className="w-3 h-3" /> Tebellüğ Edildi (
                        {(ann.acknowledgedBy || []).length}/{totalTarget})
                      </GlassBadge>
                    ) : (
                      !isRead && (
                        <GlassButton
                          size="sm"
                          variant="primary"
                          onClick={() => markAnnouncementRead(ann.id)}
                        >
                          <Check className="w-3.5 h-3.5" />
                          Okudum, Anladım
                        </GlassButton>
                      )
                    )}

                    {ann.requiresSignature && canCreate && (
                      <GlassButton
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          const principal =
                            state.users.find((u) => u.role === 'principal' && u.active)?.name ||
                            'Okul Müdürü';
                          const ackMap = new Map(
                            (ann.acknowledgedBy || []).map((a) => [a.userId, a.timestamp])
                          );
                          const rows = state.users
                            .filter((u) => ann.targetUserIds.includes(u.id))
                            .map((u) => {
                              const ts = ackMap.get(u.id);
                              return {
                                name: u.name,
                                title: u.branch || u.title,
                                signedAt: ts
                                  ? new Date(ts).toLocaleString('tr-TR', {
                                      day: '2-digit',
                                      month: '2-digit',
                                      year: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : undefined,
                              };
                            });
                          printOfficialSchoolDocument({
                            kind: 'teblig_tebellug',
                            title: 'RESMÎ TEBLİĞ - TEBELLÜĞ İMZA ÇİZELGESİ',
                            dateTr: new Date().toLocaleDateString('tr-TR'),
                            subjectText: ann.title,
                            bodyText: ann.content,
                            staffRows: rows,
                            principalName: principal,
                          });
                        }}
                      >
                        <Printer className="w-3.5 h-3.5" />
                        A4 İmza Çizelgesi
                      </GlassButton>
                    )}

                    {canCreate && (
                      <button
                        type="button"
                        onClick={() => setReceiptTargetId(ann.id)}
                        className="min-h-[36px] inline-flex items-center gap-2 px-3 py-1.5 rounded-xl glass-pill hover:bg-[var(--surface-hover)] text-xs font-semibold cursor-pointer tabular-nums"
                      >
                        <Eye className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                        <span>
                          %{pct} Okundu ({readCount}/{totalTarget})
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {canCreate && (
                  <button
                    type="button"
                    onClick={() => setReceiptTargetId(ann.id)}
                    className="mt-3 w-full text-left cursor-pointer"
                    title="Okuyanlar / Okumayanlar detayını aç"
                  >
                    <div className="h-1.5 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--accent-color)] transition-all duration-300"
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
        </>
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
                <option value="department">Zümre (Branşa Özel)</option>
              </select>
            </div>
          </div>

          {audience === 'department' && (
            <div>
              <label className={labelClass}>Zümre / Branş Adı</label>
              <input
                type="text"
                value={departmentName}
                onChange={(e) => setDepartmentName(e.target.value)}
                placeholder="Örn: Matematik / Türkçe"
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

          <label className="flex items-start gap-2.5 p-3 rounded-2xl glass-pill cursor-pointer">
            <input
              type="checkbox"
              checked={requiresSignature}
              onChange={(e) => setRequiresSignature(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[var(--accent-color)]"
            />
            <div>
              <p className="text-xs font-extrabold flex items-center gap-1.5">
                <FileSignature className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                Resmî Tebliğ – Tebellüğ (İmza Zorunlu)
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Personel tarih/saat damgalı “Okudum, Tebellüğ Ettim” onayı verir ve tek tıkla A4 İmza Çizelgesi çıkarılır.
              </p>
            </div>
          </label>

          <div>
            <label className={labelClass}>Ek Dosya / Belge / Fotoğraf (İsteğe Bağlı)</label>
            {attachment ? (
              <div className="p-3 rounded-2xl glass-pill space-y-2.5">
                {attachment.mime.startsWith('image/') && (
                  <img
                    src={attachment.dataUrl}
                    alt={attachment.name}
                    className="max-h-36 rounded-xl object-contain border border-[var(--border-glass)]"
                  />
                )}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 text-xs font-semibold">
                    <Paperclip className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" />
                    <span className="truncate">{attachment.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    aria-label="Ek Dosyayı Kaldır"
                    className="p-1.5 rounded-lg hover:bg-[var(--semantic-danger-bg)] text-[var(--text-secondary)] hover:text-[var(--semantic-danger)] cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 w-full min-h-[52px] px-4 py-3 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-[var(--accent-ink)] shrink-0" />
                <span>
                  {uploadingFile
                    ? 'Dosya hazırlanıyor...'
                    : 'Dosya Seç (PDF, Word, Excel veya Görsel — maks. 3.5 MB)'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.txt"
                  onChange={handleFileChange}
                  disabled={uploadingFile}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              İptal
            </GlassButton>
            <GlassButton type="submit" variant="primary" disabled={uploadingFile || submitting}>
              {submitting ? 'Yayınlanıyor...' : 'Yayınla'}
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* Edit Announcement Modal */}
      <GlassModal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Duyuruyu Düzenle"
        subtitle="Değişiklikler tüm cihazlarda anında güncellenir"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className={labelClass}>Duyuru Başlığı</label>
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Öncelik</label>
            <select
              value={editPriority}
              onChange={(e) => setEditPriority(e.target.value as AnnouncementPriority)}
              className={inputClass}
            >
              <option value="normal">Normal</option>
              <option value="urgent">Acil</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>İçerik</label>
            <textarea
              required
              rows={4}
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setEditTarget(null)}>
              Vazgeç
            </GlassButton>
            <GlassButton type="submit" variant="primary" disabled={editSaving}>
              {editSaving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* Read Receipts Detail Modal */}
      <GlassModal
        open={Boolean(receiptTarget)}
        onClose={() => setReceiptTargetId(null)}
        title="Okundu Takibi Detayı"
        subtitle={receiptTarget?.title}
      >
        <div className="space-y-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-2 flex items-center justify-between">
              <span>Okuyanlar</span>
              <GlassBadge variant="success">{receiptUsers.read.length}</GlassBadge>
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
              <GlassBadge variant="warning">{receiptUsers.unread.length}</GlassBadge>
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
