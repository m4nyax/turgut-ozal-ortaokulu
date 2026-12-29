import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Camera, CheckCircle2, Plus, Printer, QrCode, Trash2, Wrench, X } from 'lucide-react';
import { QrActionModal } from '@/components/qr/QrActionModal';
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
import { QrTokenKind, TaskCategory, TaskPriority, TaskStatus, WorkOrder } from '@/types';
import { formatRelativeTime } from '@/utils/format';
import { compressImageFile } from '@/utils/imageCompressor';
import { buildQrDeepLink, printQrPostersA4, QR_KIND_INSTRUCTIONS } from '@/utils/qrPrint';
import { hasPermission } from '@/utils/rbac';

const CATEGORIES: TaskCategory[] = [
  'Akıllı Tahta',
  'Elektrik/Aydınlatma',
  'Temizlik',
  'Sıra/Mobilya',
  'Diğer',
];

const DEFAULT_TASK_LOCATIONS = [
  '8-A Sınıfı / Akıllı Tahta',
  '8-B Sınıfı / Akıllı Tahta',
  '7-A Sınıfı / Akıllı Tahta',
  '6-A Sınıfı / Akıllı Tahta',
  'Fen Bilimleri Laboratuvarı',
  'Bilişim Teknolojileri Sınıfı',
  'Öğretmenler Odası',
  'Zemin Kat Koridor / Lavabo',
];

const STATUS_FILTERS: ('Tümü' | TaskStatus)[] = ['Tümü', 'Açık', 'Atandı', 'Sürüyor', 'Çözüldü'];

export const TasksPage: React.FC = () => {
  const {
    state,
    currentUser,
    createWorkOrder,
    updateWorkOrder,
    deleteWorkOrder,
    ensureQrTokensBatch,
    confirmAction,
    notify,
  } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState<'Tümü' | TaskStatus>('Tümü');
  const [createOpen, setCreateOpen] = useState(false);
  const [closeModalOrder, setCloseModalOrder] = useState<WorkOrder | null>(null);
  const [closingNote, setClosingNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [qrOrder, setQrOrder] = useState<{
    open: boolean;
    id?: string;
    locationName?: string;
    persistent?: boolean;
    kind?: QrTokenKind;
    mode?: 'generate' | 'verify';
    label: string;
  }>({
    open: false,
    label: '',
  });

  // Form states
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TaskCategory>('Akıllı Tahta');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Normal');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [compressing, setCompressing] = useState(false);

  // Auto-open pre-filled Fault Report modal when scanned from a Classroom/Smartboard QR label!
  useEffect(() => {
    const loc = searchParams.get('reportLocation');
    if (loc) {
      setLocation(loc);
      if (loc.toLocaleLowerCase('tr-TR').includes('tahta')) {
        setCategory('Akıllı Tahta');
      }
      setCreateOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('reportLocation');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const supportStaff = useMemo(
    () => state.users.filter((u) => u.active && u.role === 'staff'),
    [state.users]
  );

  const filtered = useMemo(() => {
    return state.workOrders.filter((wo) => {
      if (statusFilter !== 'Tümü' && wo.status !== statusFilter) return false;
      return true;
    });
  }, [state.workOrders, statusFilter]);

  if (!currentUser) return null;

  const canAssign = hasPermission(currentUser, 'tasks_assign', state.rolePermissions);
  const canQr = hasPermission(currentUser, 'qr_manage', state.rolePermissions) || canAssign;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file, 1200, 0.76);
      setPhotoDataUrl(compressed);
    } catch {
      notify('Fotoğraf işlenemedi', 'Lütfen başka bir görsel deneyin.', 'normal', 'warning');
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !location.trim() || submitting) return;
    setSubmitting(true);
    try {
      await createWorkOrder({
        title: title.trim(),
        category,
        location: location.trim(),
        description: description.trim() || 'Detay eklenmedi.',
        priority,
        photoDataUrl,
      });
      setTitle('');
      setLocation('');
      setDescription('');
      setPriority('Normal');
      setPhotoDataUrl(undefined);
      setCreateOpen(false);
    } catch {
      // toast handled by AppContext
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closeModalOrder || submitting) return;
    setSubmitting(true);
    try {
      await updateWorkOrder(closeModalOrder.id, {
        status: 'Çözüldü',
        closingNote: closingNote.trim() || `${currentUser.name} tarafından çözüldü.`,
      });
      setCloseModalOrder(null);
      setClosingNote('');
    } catch {
      // toast handled by AppContext
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrintLocationLabels = async () => {
    const derivedRooms = [
      ...state.examPanel.rooms.map((r) => `${r.name} / Akıllı Tahta`),
      ...Array.from(new Set(state.lessons.map((l) => l.room).filter(Boolean))).map(
        (r) => `${r} Dersliği`
      ),
    ];
    const locations = Array.from(
      new Set([...(derivedRooms.length > 0 ? derivedRooms : []), ...DEFAULT_TASK_LOCATIONS])
    ).slice(0, 24);

    const tokens = await ensureQrTokensBatch(
      locations.map((loc) => ({
        kind: 'task_report_location' as const,
        locationName: loc,
        persistent: true,
        label: loc,
      }))
    );
    const opened = await printQrPostersA4(
      tokens.map((t) => ({
        code: t.code,
        url: buildQrDeepLink(t.code),
        badge: 'HIZLI ARIZA & SAHA ONARIM ETİKETİ',
        title: t.locationName || t.label,
        subtitle: 'Derslik / Akıllı Tahta / Donanım QR Etiketi',
        instruction: QR_KIND_INSTRUCTIONS.task_report_location,
      })),
      { cardsPerPage: 4 }
    );
    if (!opened) {
      notify(
        'Yazdırma penceresi engellendi',
        'Tarayıcı açılır pencere (pop-up) iznini açıp tekrar deneyin.',
        'normal',
        'warning'
      );
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Wrench className="w-5 h-5" />}
        title="Arıza & Bakım İş Emirleri"
        subtitle="Derslik, akıllı tahta ve bina arızalarını fotoğrafla bildirin; QR etiketiyle sahada kapatın."
        badge={
          <GlassBadge variant={state.workOrders.some((w) => w.status !== 'Çözüldü') ? 'warning' : 'success'}>
            {state.workOrders.filter((w) => w.status !== 'Çözüldü').length} Açık
          </GlassBadge>
        }
        actions={
          <>
            <GlassButton
              size="sm"
              variant="secondary"
              onClick={() =>
                setQrOrder({
                  open: true,
                  mode: 'verify',
                  kind: 'task_close',
                  label: 'Saha İş Emri / Mekan QR Okut',
                })
              }
            >
              <QrCode className="w-3.5 h-3.5" />
              Saha QR Okut
            </GlassButton>
            {canQr && (
              <GlassButton size="sm" variant="secondary" onClick={handlePrintLocationLabels}>
                <Printer className="w-3.5 h-3.5" />
                Derslik QR Etiketleri
              </GlassButton>
            )}
            <GlassButton size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" />
              Yeni İş Emri Aç
            </GlassButton>
          </>
        }
      />

      <SegmentedRail
        value={statusFilter}
        onChange={setStatusFilter}
        items={STATUS_FILTERS.map((st) => ({ id: st, label: st }))}
      />

      {filtered.length === 0 ? (
        <EmptyState
          illustration="campus"
          title="İş emri bulunamadı"
          description="Bu durumda kayıtlı bir arıza veya bakım iş emri bulunmuyor."
          action={
            <GlassButton size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" />
              Yeni İş Emri Aç
            </GlassButton>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((wo) => {
            const canUpdateStatus =
              canAssign || wo.assignedToId === currentUser.id || currentUser.role === 'staff';
            const canDelete = canAssign || wo.createdById === currentUser.id;
            const prioVariant =
              wo.priority === 'Acil' ? 'danger' : wo.priority === 'Yüksek' ? 'warning' : 'outline';

            return (
              <GlassCard
                key={wo.id}
                className={`flex flex-col justify-between gap-3 ${
                  wo.priority === 'Acil' && wo.status !== 'Çözüldü'
                    ? 'border-l-4 border-l-[var(--semantic-danger)]'
                    : ''
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <GlassBadge variant={prioVariant}>{wo.priority}</GlassBadge>
                      <GlassBadge variant={wo.status === 'Çözüldü' ? 'success' : 'info'}>
                        {wo.status}
                      </GlassBadge>
                      <GlassBadge variant="default">{wo.category}</GlassBadge>
                      {wo.qrVerified && <GlassBadge variant="lime">QR Onaylı</GlassBadge>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {formatRelativeTime(wo.updatedAt)}
                      </span>
                      {canDelete && (
                        <button
                          type="button"
                          aria-label="İş Emrini Sil"
                          onClick={async () => {
                            const ok = await confirmAction({
                              title: 'İş Emrini Sil',
                              message: `"${wo.title}" iş emrini silmek istiyor musunuz?`,
                              confirmLabel: 'Sil',
                              danger: true,
                            });
                            if (ok) deleteWorkOrder(wo.id);
                          }}
                          className="p-1 rounded-lg hover:bg-[var(--semantic-danger-bg)] text-[var(--text-muted)] hover:text-[var(--semantic-danger)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <h3 className="text-sm font-bold text-[var(--text-primary)]">{wo.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    Konum: <span className="font-semibold text-[var(--text-primary)]">{wo.location}</span>
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                    {wo.description}
                  </p>

                  {wo.photoDataUrl && (
                    <img
                      src={wo.photoDataUrl}
                      alt="İş emri fotoğrafı"
                      loading="lazy"
                      className="mt-3 w-full max-h-44 object-cover rounded-xl border border-[var(--border-glass)]"
                    />
                  )}

                  {wo.closingNote && (
                    <div className="mt-3 p-2.5 rounded-xl bg-[var(--semantic-success-bg)] border border-[var(--semantic-success-border)] text-xs flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[var(--semantic-success)] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[var(--text-primary)]">Kapanış Notu:</strong>{' '}
                        {wo.closingNote}
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[var(--border-glass)] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                    <span>Bildiren: {wo.createdByName}</span>
                    <span>
                      Sorumlu:{' '}
                      <strong className="text-[var(--text-primary)]">
                        {wo.assignedToName || 'Atanmadı'}
                      </strong>
                    </span>
                  </div>

                  {canAssign && wo.status !== 'Çözüldü' && (
                    <select
                      value={wo.assignedToId || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) {
                          updateWorkOrder(wo.id, {
                            assignedToId: '',
                            assignedToName: '',
                            status: 'Açık',
                          });
                          return;
                        }
                        const staff = supportStaff.find((s) => s.id === val);
                        if (!staff) return;
                        updateWorkOrder(wo.id, {
                          assignedToId: staff.id,
                          assignedToName: staff.name,
                          status: wo.status === 'Açık' ? 'Atandı' : wo.status,
                        });
                      }}
                      className={inputClass}
                    >
                      <option value="">Atanmadı (Destek Personeli Seç)...</option>
                      {supportStaff.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.title})
                        </option>
                      ))}
                    </select>
                  )}

                  {canUpdateStatus && wo.status !== 'Çözüldü' && (
                    <div className="flex flex-wrap gap-2">
                      {wo.status !== 'Sürüyor' && (
                        <GlassButton
                          size="sm"
                          variant="secondary"
                          onClick={() => updateWorkOrder(wo.id, { status: 'Sürüyor' })}
                        >
                          Sürüyor Yap
                        </GlassButton>
                      )}
                      <GlassButton
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setQrOrder({
                            open: true,
                            id: wo.id,
                            kind: 'task_close',
                            mode: currentUser.role === 'staff' ? 'verify' : 'generate',
                            label: `İş Emri: ${wo.title} (${wo.location})`,
                          })
                        }
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        {currentUser.role === 'staff' ? 'QR Okut Kapat' : 'İş Emri QR'}
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          setCloseModalOrder(wo);
                          setClosingNote('');
                        }}
                      >
                        Çözüldü Kapat
                      </GlassButton>
                    </div>
                  )}
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* Create Work Order Modal */}
      <GlassModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Yeni Arıza / Bakım İş Emri"
        subtitle="İdare ve destek birimine saniyeler içinde iletin"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className={labelClass}>Kısa Başlık</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn: 7-B Akıllı Tahta HDMI Temassızlığı"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className={inputClass}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Öncelik</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className={inputClass}
              >
                <option value="Normal">Normal</option>
                <option value="Yüksek">Yüksek</option>
                <option value="Acil">Acil</option>
              </select>
            </div>
          </div>

          <div>
            <label className={labelClass}>Konum</label>
            <input
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Örn: Zemin Kat, 7-B Sınıfı, Arka Bahçe"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Açıklama</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Sorunu kısaca tarif edin..."
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Fotoğraf Ekle (Otomatik Sıkıştırılır)</label>
            <label className="flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-[var(--border-strong)] hover:bg-[var(--surface-hover)] cursor-pointer text-xs text-[var(--text-secondary)]">
              <Camera className="w-4 h-4" />
              <span>
                {compressing
                  ? 'Fotoğraf optimize ediliyor...'
                  : photoDataUrl
                  ? 'Fotoğrafı Değiştir'
                  : 'Kameradan Çek veya Galeriden Seç'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </label>
            {photoDataUrl && (
              <div className="relative mt-2">
                <img
                  src={photoDataUrl}
                  alt="Önizleme"
                  className="w-full max-h-36 object-cover rounded-xl border border-[var(--border-glass)]"
                />
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl(undefined)}
                  aria-label="Fotoğrafı Kaldır"
                  className="absolute top-2 right-2 w-8 h-8 rounded-xl bg-black/70 text-white flex items-center justify-center hover:bg-[#FF3B30] cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              İptal
            </GlassButton>
            <GlassButton type="submit" variant="primary" disabled={compressing || submitting}>
              {submitting ? 'Kaydediliyor...' : 'İş Emrini Oluştur'}
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* Closing Note Modal */}
      <GlassModal
        open={Boolean(closeModalOrder)}
        onClose={() => setCloseModalOrder(null)}
        title="İş Emrini Çözüldü Olarak Kapat"
        subtitle={closeModalOrder?.title}
      >
        <form onSubmit={handleResolveSubmit} className="space-y-4">
          <div>
            <label className={labelClass}>Kapanış Notu</label>
            <textarea
              rows={3}
              value={closingNote}
              onChange={(e) => setClosingNote(e.target.value)}
              placeholder="Yapılan işlemi kısaca belirtin..."
              className={inputClass}
            />
          </div>
          <div className="flex justify-end gap-2">
            <GlassButton type="button" variant="ghost" onClick={() => setCloseModalOrder(null)}>
              İptal
            </GlassButton>
            <GlassButton type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Kapatılıyor...' : 'Çözüldü Onayla'}
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      <QrActionModal
        open={qrOrder.open}
        onClose={() => setQrOrder({ open: false, label: '' })}
        initialMode={qrOrder.mode || 'generate'}
        kind={qrOrder.kind || 'task_close'}
        targetId={qrOrder.id}
        locationName={qrOrder.locationName}
        persistent={qrOrder.persistent}
        defaultLabel={qrOrder.label}
      />
    </div>
  );
};
