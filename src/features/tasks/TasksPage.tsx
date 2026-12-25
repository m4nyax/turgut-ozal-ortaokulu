import React, { useMemo, useState } from 'react';
import { Camera, CheckCircle2, Plus, QrCode, Wrench } from 'lucide-react';
import { QrActionModal } from '@/components/qr/QrActionModal';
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
import { TaskCategory, TaskPriority, TaskStatus, WorkOrder } from '@/types';
import { formatRelativeTime } from '@/utils/format';
import { hasPermission } from '@/utils/rbac';

const CATEGORIES: TaskCategory[] = [
  'Akıllı Tahta',
  'Elektrik/Aydınlatma',
  'Temizlik',
  'Sıra/Mobilya',
  'Diğer',
];

const STATUS_FILTERS: ('Tümü' | TaskStatus)[] = ['Tümü', 'Açık', 'Atandı', 'Sürüyor', 'Çözüldü'];

export const TasksPage: React.FC = () => {
  const { state, currentUser, createWorkOrder, updateWorkOrder } = useApp();
  const [statusFilter, setStatusFilter] = useState<'Tümü' | TaskStatus>('Tümü');
  const [createOpen, setCreateOpen] = useState(false);
  const [closeModalOrder, setCloseModalOrder] = useState<WorkOrder | null>(null);
  const [closingNote, setClosingNote] = useState('');
  const [qrOrder, setQrOrder] = useState<{ open: boolean; id?: string; label: string }>({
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

  if (!currentUser) return null;

  const canAssign = hasPermission(currentUser, 'tasks_assign', state.rolePermissions);
  const supportStaff = useMemo(
    () => state.users.filter((u) => u.role === 'staff'),
    [state.users]
  );

  const filtered = useMemo(() => {
    return state.workOrders.filter((wo) => {
      if (statusFilter !== 'Tümü' && wo.status !== statusFilter) return false;
      return true;
    });
  }, [state.workOrders, statusFilter]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !location.trim()) return;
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
  };

  const handleResolveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!closeModalOrder) return;
    updateWorkOrder(closeModalOrder.id, {
      status: 'Çözüldü',
      closingNote: closingNote.trim() || `${currentUser.name} tarafından çözüldü.`,
    });
    setCloseModalOrder(null);
    setClosingNote('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00]'
                  : 'glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <GlassButton variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4" />
          Yeni İş Emri Aç
        </GlassButton>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Wrench className="w-5 h-5" />}
          title="İş emri bulunamadı"
          description="Bu durumda kayıtlı bir arıza veya bakım iş emri bulunmuyor."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((wo) => {
            const canUpdateStatus =
              canAssign || wo.assignedToId === currentUser.id || currentUser.role === 'staff';
            return (
              <GlassCard
                key={wo.id}
                highlighted={wo.priority === 'Acil' && wo.status !== 'Çözüldü'}
                className="flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <GlassBadge variant={wo.priority === 'Acil' ? 'lime' : 'outline'}>
                        {wo.priority}
                      </GlassBadge>
                      <GlassBadge variant={wo.status === 'Çözüldü' ? 'default' : 'inverted'}>
                        {wo.status}
                      </GlassBadge>
                      <GlassBadge variant="default">{wo.category}</GlassBadge>
                      {wo.qrVerified && <GlassBadge variant="lime">QR Onaylı</GlassBadge>}
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {formatRelativeTime(wo.updatedAt)}
                    </span>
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
                      className="mt-3 w-full max-h-40 object-cover rounded-xl border border-[var(--border-glass)]"
                    />
                  )}

                  {wo.closingNote && (
                    <div className="mt-3 p-2.5 rounded-xl glass-pill text-xs flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#CCFF00] shrink-0 mt-0.5" />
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

                  {/* Management Staff Assignment */}
                  {canAssign && wo.status !== 'Çözüldü' && (
                    <div className="flex items-center gap-2">
                      <select
                        value={wo.assignedToId || ''}
                        onChange={(e) => {
                          const staff = supportStaff.find((s) => s.id === e.target.value);
                          if (!staff) return;
                          updateWorkOrder(wo.id, {
                            assignedToId: staff.id,
                            assignedToName: staff.name,
                            status: wo.status === 'Açık' ? 'Atandı' : wo.status,
                          });
                        }}
                        className={`${inputClass} py-1.5 text-xs`}
                      >
                        <option value="">Personel Ata...</option>
                        {supportStaff.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.title})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Status Step Actions */}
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
                          setQrOrder({ open: true, id: wo.id, label: `İş Emri: ${wo.title}` })
                        }
                      >
                        <QrCode className="w-3.5 h-3.5" /> QR Kapat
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
            <label className={labelClass}>Fotoğraf Önizleme (Opsiyonel)</label>
            <label className="flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-[var(--border-strong)] hover:border-[#CCFF00] cursor-pointer text-xs text-[var(--text-secondary)]">
              <Camera className="w-4 h-4" />
              <span>{photoDataUrl ? 'Fotoğrafı Değiştir' : 'Cihazdan Fotoğraf Seç'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </label>
            {photoDataUrl && (
              <img
                src={photoDataUrl}
                alt="Önizleme"
                className="mt-2 w-full max-h-36 object-cover rounded-xl border border-[var(--border-glass)]"
              />
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              İptal
            </GlassButton>
            <GlassButton type="submit" variant="primary">
              İş Emrini Oluştur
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
            <GlassButton type="submit" variant="primary">
              Çözüldü Onayla
            </GlassButton>
          </div>
        </form>
      </GlassModal>
      <QrActionModal
        open={qrOrder.open}
        onClose={() => setQrOrder({ open: false, label: '' })}
        initialMode="generate"
        kind="task_close"
        targetId={qrOrder.id}
        defaultLabel={qrOrder.label}
      />
    </div>
  );
};
