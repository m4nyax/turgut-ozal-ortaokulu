import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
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
import { PrintQueueTab } from '@/features/requests/PrintQueueTab';
import { apiClient } from '@/services/apiClient';
import { RequestStatus, RequestType, SchoolRequest, SubstitutionSuggestionSlot } from '@/types';
import { formatRelativeTime } from '@/utils/format';
import {
  AttachmentPayload,
  downloadAttachmentSafely,
  openAttachmentSafely,
  readAttachmentFile,
} from '@/utils/imageCompressor';
import { OfficialDocPayload, printOfficialSchoolDocument } from '@/utils/officialDocsPrint';
import { hasPermission } from '@/utils/rbac';

const REQUEST_TYPES: RequestType[] = [
  'İzin / Rapor Ön Bildirimi',
  'Fotokopi / Baskı',
  'Malzeme Talebi',
  'Görevlendirme Dilekçesi',
];

export const RequestsPage: React.FC = () => {
  const {
    state,
    currentUser,
    createRequest,
    resubmitRequest,
    deleteRequest,
    updateRequestStatus,
    runEcosystemAction,
    confirmAction,
    notify,
  } = useApp();
  const [pageView, setPageView] = useState<'requests' | 'print_queue' | 'templates'>('requests');
  const [filter, setFilter] = useState<'all' | 'mine' | 'pending'>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState<SchoolRequest | null>(null);
  const [reviewTarget, setReviewTarget] = useState<SchoolRequest | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Module 9: Leave -> Auto Substitution modal state
  const [autoSubReq, setAutoSubReq] = useState<SchoolRequest | null>(null);
  const [autoSubSlots, setAutoSubSlots] = useState<SubstitutionSuggestionSlot[]>([]);
  const [autoSubPicks, setAutoSubPicks] = useState<Record<string, string>>({});
  const [autoSubLoading, setAutoSubLoading] = useState(false);

  // Module 14: Official A4 Document Generator state
  const [docKind, setDocKind] = useState<OfficialDocPayload['kind']>('teblig_tebellug');
  const [docTitle, setDocTitle] = useState('TEBLİĞ - TEBELLÜĞ ÇİZELGESİ');
  const [docSubject, setDocSubject] = useState('2026-2027 Eğitim-Öğretim Yılı Resmî Yazı Tebliği');
  const [docPerson, setDocPerson] = useState('');
  const [docClassOrTitle, setDocClassOrTitle] = useState('');
  const [docBody, setDocBody] = useState(
    'Okulumuz personelinin aşağıda belirtilen tarih itibarıyla ilgili resmî duyuru/yazıyı okuyup tebellüğ ettiğine dair imza çizelgesidir.'
  );
  const [qrDelivery, setQrDelivery] = useState<{
    open: boolean;
    id?: string;
    mode?: 'generate' | 'verify';
    label: string;
  }>({
    open: false,
    label: '',
  });

  const [type, setType] = useState<RequestType>('İzin / Rapor Ön Bildirimi');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dateRange, setDateRange] = useState('');
  const [quantity, setQuantity] = useState('');
  const [attachment, setAttachment] = useState<AttachmentPayload | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  const canReview = currentUser
    ? hasPermission(currentUser, 'requests_review', state.rolePermissions)
    : false;

  const visibleRequests = useMemo(() => {
    if (!currentUser) return [];
    return state.requests.filter((r) => {
      if (!canReview && r.requesterId !== currentUser.id) return false;
      if (filter === 'mine') return r.requesterId === currentUser.id;
      if (filter === 'pending') return r.status === 'Bekliyor' || r.status === 'İnceleniyor';
      return true;
    });
  }, [state.requests, canReview, currentUser, filter]);

  if (!currentUser) return null;

  const resetForm = () => {
    setEditingRequest(null);
    setType('İzin / Rapor Ön Bildirimi');
    setTitle('');
    setDescription('');
    setDateRange('');
    setQuantity('');
    setAttachment(null);
  };

  const openCreateModal = () => {
    resetForm();
    setCreateOpen(true);
  };

  const openEditModal = (req: SchoolRequest) => {
    setEditingRequest(req);
    setType(req.type);
    setTitle(req.title);
    setDescription(req.description);
    setDateRange(req.dateRange || '');
    setQuantity(req.quantity || '');
    setAttachment(
      req.attachmentDataUrl && req.attachmentName
        ? {
            name: req.attachmentName,
            dataUrl: req.attachmentDataUrl,
            mime: req.attachmentMime || 'application/octet-stream',
          }
        : null
    );
    setCreateOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const payload = await readAttachmentFile(file);
      setAttachment(payload);
    } catch (err) {
      notify(
        'Belge eklenemedi',
        err instanceof Error ? err.message : 'Dosya okunamadı.',
        'normal',
        'warning'
      );
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const handleCreateOrResubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || submitting) return;
    setSubmitting(true);
    try {
      if (editingRequest) {
        await resubmitRequest(editingRequest.id, {
          title: title.trim(),
          description: description.trim(),
          dateRange: dateRange.trim() || undefined,
          quantity: quantity.trim() || undefined,
          attachmentName: attachment?.name || undefined,
          attachmentDataUrl: attachment?.dataUrl || undefined,
          attachmentMime: attachment?.mime || undefined,
        });
      } else {
        await createRequest({
          type,
          title: title.trim(),
          description: description.trim(),
          dateRange: dateRange.trim() || undefined,
          quantity: quantity.trim() || undefined,
          attachmentName: attachment?.name || undefined,
          attachmentDataUrl: attachment?.dataUrl || undefined,
          attachmentMime: attachment?.mime || undefined,
        });
      }
      resetForm();
      setCreateOpen(false);
    } catch {
      // toast handled by AppContext
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (status: RequestStatus) => {
    if (!reviewTarget || decisionBusy) return;
    if (status === 'Reddedildi') {
      const ok = await confirmAction({
        title: 'Talebi Reddet',
        message: `"${reviewTarget.title}" talebini reddetmek istediğinize emin misiniz?`,
        confirmLabel: 'Reddet',
        danger: true,
      });
      if (!ok) return;
    }
    setDecisionBusy(true);
    try {
      await updateRequestStatus(reviewTarget.id, status, reviewNote.trim() || undefined);
      setReviewTarget(null);
      setReviewNote('');
    } catch {
      // toast handled by AppContext
    } finally {
      setDecisionBusy(false);
    }
  };

  const statusBadgeVariant = (st: RequestStatus) => {
    if (st === 'Onaylandı' || st === 'Tamamlandı') return 'success';
    if (st === 'Reddedildi') return 'danger';
    if (st === 'Bekliyor' || st === 'Revize') return 'warning';
    return 'info';
  };

  const openAutoSubModal = async (reqItem: SchoolRequest) => {
    setAutoSubReq(reqItem);
    setAutoSubLoading(true);
    setAutoSubSlots([]);
    setAutoSubPicks({});
    try {
      const res = await apiClient.getSubstitutionSuggestions(reqItem.id);
      setAutoSubSlots(res.suggestions);
      const initialPicks: Record<string, string> = {};
      for (const sl of res.suggestions) {
        if (sl.currentSubstituteId) {
          initialPicks[sl.lessonId] = sl.currentSubstituteId;
        } else if (sl.candidates[0]) {
          initialPicks[sl.lessonId] = sl.candidates[0].teacherId;
        }
      }
      setAutoSubPicks(initialPicks);
    } catch (err) {
      notify('İkame önerisi alınamadı', err instanceof Error ? err.message : 'Hata oluştu', 'normal', 'warning');
    } finally {
      setAutoSubLoading(false);
    }
  };

  const applyDocPreset = (kind: OfficialDocPayload['kind']) => {
    setDocKind(kind);
    if (kind === 'teblig_tebellug') {
      setDocTitle('TEBLİĞ - TEBELLÜĞ ÇİZELGESİ');
      setDocSubject('Resmî Yazı / Duyuru Tebliği');
      setDocBody('Okulumuz personelinin ilgili resmî yazıyı okuyup tebellüğ ettiğine dair imza çizelgesidir.');
    } else if (kind === 'gec_gelme_tutanagi') {
      setDocTitle('ÖĞRENCİ GEÇ GELME / DEVAMSIZLIK TUTANAĞI');
      setDocSubject('Öğrenci Geç Kalma Bilgilendirme Tutanağı');
      setDocBody('Yukarıda kimliği belirtilen öğrencimiz ders başlangıç saatinden sonra okula gelmiş olup tarafımızca tutanak altına alınmıştır.');
    } else if (kind === 'veli_gezi_izni') {
      setDocTitle('VELİ GEZİ VE ETKİNLİK İZİN DİLEKÇESİ');
      setDocSubject('Okul Gezisi / Sosyal Etkinlik Veli Onayı');
      setDocBody('Okulunuz tarafından düzenlenecek eğitsel gezi/etkinliğe velisi bulunduğum öğrencimin katılmasına muvafakat ediyorum.');
    } else if (kind === 'gorevlendirme_yazisi') {
      setDocTitle('KURUM İÇİ GÖREVLENDİRME YAZISI');
      setDocSubject('Kurum İçi Görevlendirme');
      setDocBody('Okulumuzun eğitim-öğretim ve sosyal etkinlik faaliyetleri kapsamında aşağıda belirtilen görev tarafınıza tevdi edilmiştir. Bilgilerinizi ve gereğini rica ederim.');
    } else {
      setDocTitle('BAŞARI VE TEŞEKKÜR BELGESİ');
      setDocSubject('Temiz Sınıflar / Üstün Gayret Takdiri');
      setDocBody('Okulumuzda göstermiş olduğunuz örnek davranış, düzen ve üstün başarıdan dolayı sizi tebrik eder, başarılarınızın devamını dileriz.');
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<FileText className="w-5 h-5" />}
        title="Talep, Fotokopi & Resmî Belgeler"
        subtitle="İzin/rapor bildirimleri, akıllı boş ders ikamesi, yazılı fotokopi kuyruğu ve hazır A4 belgeler."
        badge={
          <GlassBadge variant="outline">
            {visibleRequests.length} Talep
          </GlassBadge>
        }
        actions={
          pageView === 'requests' ? (
            <GlassButton size="sm" variant="primary" onClick={openCreateModal}>
              <Plus className="w-4 h-4" />
              Yeni Talep Oluştur
            </GlassButton>
          ) : undefined
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SegmentedRail
          value={pageView}
          onChange={setPageView}
          items={[
            { id: 'requests', label: 'Talep & Evrak Akışı', badge: visibleRequests.length },
            {
              id: 'print_queue',
              label: 'Fotokopi Kuyruğu & Stok',
              badge: state.printJobs.filter((j) => j.status !== 'Teslim Edildi').length || undefined,
            },
            { id: 'templates', label: 'Hazır Resmî Belge / PDF' },
          ]}
        />
        {pageView === 'requests' && canReview && (
          <SegmentedRail
            size="sm"
            value={filter}
            onChange={setFilter}
            items={[
              { id: 'all', label: 'Tümü' },
              { id: 'pending', label: 'Bekleyen' },
              { id: 'mine', label: 'Benim' },
            ]}
          />
        )}
      </div>

      {/* #17: FOTOKOPİ KUYRUĞU & KAĞIT/TONER STOK */}
      {pageView === 'print_queue' && <PrintQueueTab />}

      {/* MODÜL 14: HAZIR RESMÎ BELGE & TUTANAK A4 PDF ÜRETİCİSİ */}
      {pageView === 'templates' && (
        <GlassCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Printer className="w-4 h-4 text-[var(--accent-ink)]" />
                Turgut Özal Ortaokulu (725531) — Hazır A4 Resmî Belge & Tutanak Üreticisi
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Antetli, kurum kodlu ve personel/öğrenci bilgileriyle otomatik dolan A4 çıktıları tek tıkla yazdırın veya PDF olarak kaydedin.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['teblig_tebellug', 'Tebliğ-Tebellüğ Çizelgesi'],
                ['gec_gelme_tutanagi', 'Geç Gelme Tutanağı'],
                ['veli_gezi_izni', 'Veli Gezi İzin Dilekçesi'],
                ['gorevlendirme_yazisi', 'Görevlendirme Üst Yazısı'],
                ['basari_sertifikasi', 'Başarı / Temiz Sınıf Sertifikası'],
              ] as const
            ).map(([k, lbl]) => (
              <GlassButton
                key={k}
                size="sm"
                variant={docKind === k ? 'primary' : 'secondary'}
                onClick={() => applyDocPreset(k)}
              >
                {lbl}
              </GlassButton>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Belge Başlığı</label>
              <input value={docTitle} onChange={(e) => setDocTitle(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Konu</label>
              <input value={docSubject} onChange={(e) => setDocSubject(e.target.value)} className={inputClass} />
            </div>
            {docKind !== 'teblig_tebellug' && (
              <>
                <div>
                  <label className={labelClass}>İlgili Kişi / Öğrenci / Sınıf</label>
                  <input
                    value={docPerson}
                    onChange={(e) => setDocPerson(e.target.value)}
                    placeholder="Örn: 8-A Sınıfı veya öğrenci/öğretmen adı"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Şube / Ünvan</label>
                  <input
                    value={docClassOrTitle}
                    onChange={(e) => setDocClassOrTitle(e.target.value)}
                    placeholder="Örn: 8-A • No: 214 veya Matematik Öğretmeni"
                    className={inputClass}
                  />
                </div>
              </>
            )}
          </div>

          <div>
            <label className={labelClass}>Belge Metni</label>
            <textarea
              rows={4}
              value={docBody}
              onChange={(e) => setDocBody(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="flex justify-end">
            <GlassButton
              variant="primary"
              onClick={() => {
                const principal = state.users.find((u) => u.role === 'principal' && u.active)?.name;
                printOfficialSchoolDocument({
                  kind: docKind,
                  title: docTitle,
                  dateTr: new Date().toLocaleDateString('tr-TR'),
                  subjectText: docSubject,
                  bodyText: docBody,
                  personName: docPerson,
                  personClassOrTitle: docClassOrTitle,
                  staffRows: state.users
                    .filter((u) => u.active && u.role !== 'parent')
                    .map((u) => ({ name: u.name, title: u.title })),
                  principalName: principal,
                });
              }}
            >
              <Printer className="w-4 h-4" />
              A4 Önizle & Yazdır / PDF Kaydet
            </GlassButton>
          </div>
        </GlassCard>
      )}

      {pageView === 'requests' && (visibleRequests.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-5 h-5" />}
          title="Talep kaydı yok"
          description="Yeni bir izin ön bildirimi, fotokopi, malzeme veya görevlendirme talebi oluşturabilirsiniz."
        />
      ) : (
        <div className="space-y-3.5">
          {visibleRequests.map((req) => {
            const isOwner = req.requesterId === currentUser.id;
            const canResubmit = isOwner && (req.status === 'Revize' || req.status === 'Bekliyor');
            const canDelete =
              (isOwner && (req.status === 'Bekliyor' || req.status === 'Revize')) ||
              currentUser.role === 'principal';

            return (
              <GlassCard key={req.id} highlighted={req.status === 'Bekliyor' && canReview}>
                <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <GlassBadge variant={statusBadgeVariant(req.status)}>{req.status}</GlassBadge>
                    <GlassBadge variant="default">{req.type}</GlassBadge>
                    {req.qrVerified && (
                      <GlassBadge variant="lime">
                        QR Teslim{req.qrDeliveredBy ? ` (${req.qrDeliveredBy})` : ''}
                      </GlassBadge>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {formatRelativeTime(req.createdAt)}
                    </span>
                    {canDelete && (
                      <button
                        type="button"
                        aria-label="Talebi İptal Et / Sil"
                        title="Talebi İptal Et / Sil"
                        onClick={async () => {
                          const ok = await confirmAction({
                            title: 'Talebi Sil',
                            message: `"${req.title}" talebini kalıcı olarak silmek istediğinize emin misiniz?`,
                            confirmLabel: 'Sil',
                            danger: true,
                          });
                          if (ok) await deleteRequest(req.id);
                        }}
                        className="p-1.5 rounded-lg hover:bg-[var(--semantic-danger-bg)] text-[var(--text-muted)] hover:text-[var(--semantic-danger)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                  {req.title}
                </h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                  {req.description}
                </p>

                <div className="mt-2.5 flex flex-wrap gap-2 text-xs text-[var(--text-secondary)]">
                  <span>
                    Talep Eden: <strong className="text-[var(--text-primary)]">{req.requesterName}</strong>
                  </span>
                  {req.dateRange && <span>• Tarih/Saat: {req.dateRange}</span>}
                  {req.quantity && <span>• Miktar: {req.quantity}</span>}
                </div>

                {(req.attachmentName || req.attachmentDataUrl) && (
                  <div className="mt-3 space-y-2">
                    {req.attachmentDataUrl && req.attachmentMime?.startsWith('image/') && (
                      <button
                        type="button"
                        onClick={() =>
                          openAttachmentSafely(
                            req.attachmentDataUrl!,
                            req.attachmentName || 'talep-belgesi.jpg',
                            req.attachmentMime
                          )
                        }
                        className="block w-fit cursor-pointer text-left"
                        title="Görseli yeni sekmede aç"
                      >
                        <img
                          src={req.attachmentDataUrl}
                          alt={req.attachmentName || 'Talep eki'}
                          className="max-h-40 rounded-2xl border border-[var(--border-glass)] object-contain"
                        />
                      </button>
                    )}
                    {req.attachmentDataUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          downloadAttachmentSafely(
                            req.attachmentDataUrl!,
                            req.attachmentName || 'talep-belgesi',
                            req.attachmentMime
                          )
                        }
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl glass-pill hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
                      >
                        <Paperclip className="w-3.5 h-3.5 text-[var(--semantic-info)] shrink-0" />
                        <span className="truncate max-w-[240px]">{req.attachmentName || 'Ek Belge'}</span>
                        <Download className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" />
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs font-medium">
                        <Paperclip className="w-3.5 h-3.5 text-[var(--semantic-info)]" />
                        <span>{req.attachmentName}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-4 pt-3.5 border-t border-[var(--border-glass)]">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                    Durum Zaman Çizelgesi
                  </p>
                  <div className="space-y-2">
                    {req.timeline.map((step, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs">
                        {idx === req.timeline.length - 1 ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[var(--semantic-success)] shrink-0 mt-0.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {step.status}
                          </span>
                          <span className="text-[var(--text-secondary)]">
                            {' '}
                            — {step.actorName}
                            {step.note ? `: ${step.note}` : ''}
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)] ml-1.5">
                            ({formatRelativeTime(step.timestamp)})
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {req.status !== 'Tamamlandı' && req.status !== 'Reddedildi' && (
                  <div className="mt-4 pt-3 border-t border-[var(--border-glass)] flex flex-wrap items-center justify-end gap-2">
                    {canResubmit && (
                      <GlassButton
                        size="sm"
                        variant={req.status === 'Revize' ? 'primary' : 'outline'}
                        onClick={() => openEditModal(req)}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        {req.status === 'Revize' ? 'Düzelt ve Yeniden Gönder' : 'Düzenle'}
                      </GlassButton>
                    )}
                    {(req.status === 'Onaylandı' ||
                      canReview ||
                      (currentUser.role === 'staff' && currentUser.staffType === 'memur')) && (
                      <GlassButton
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setQrDelivery({
                            open: true,
                            id: req.id,
                            mode:
                              canReview || (currentUser.role === 'staff' && currentUser.staffType === 'memur')
                                ? 'generate'
                                : 'verify',
                            label: `Evrak / Malzeme Teslimi: ${req.title}`,
                          })
                        }
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        {canReview || (currentUser.role === 'staff' && currentUser.staffType === 'memur')
                          ? 'QR Teslim Kodu'
                          : 'QR ile Teslim Al'}
                      </GlassButton>
                    )}
                    {canReview && req.type === 'İzin / Rapor Ön Bildirimi' && (
                      <GlassButton
                        size="sm"
                        variant="secondary"
                        onClick={() => void openAutoSubModal(req)}
                      >
                        <Wand2 className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                        Boş Ders İkamesi Öner
                      </GlassButton>
                    )}
                    {canReview && (
                      <GlassButton
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          setReviewTarget(req);
                          setReviewNote(req.reviewerNote || '');
                        }}
                      >
                        İncele / Sonuçlandır
                      </GlassButton>
                    )}
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      ))}

      {/* Create / Resubmit Request Modal */}
      <GlassModal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          resetForm();
        }}
        title={editingRequest ? 'Talebi Düzelt ve Yeniden Gönder' : 'Yeni Talep / Evrak Akışı'}
        subtitle={
          editingRequest
            ? 'Güncellenen talep tekrar idare onay sırasına alınır'
            : 'İdareye resmi olarak iletilir ve durum takibi yapılır'
        }
      >
        <form onSubmit={handleCreateOrResubmit} className="space-y-4">
          {!editingRequest && (
            <div>
              <label className={labelClass}>Talep Türü</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as RequestType)}
                className={inputClass}
              >
                {REQUEST_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className={labelClass}>Başlık</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn: 6. Sınıflar Çalışma Kağıdı Çoğaltımı"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Tarih / Saat (İsteğe Bağlı)</label>
              <input
                type="text"
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                placeholder="Örn: Cuma 13:00 - 15:00"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Adet / Miktar (İsteğe Bağlı)</label>
              <input
                type="text"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="Örn: 80 Adet"
                className={inputClass}
              />
            </div>
          </div>
          <div>
            <label className={labelClass}>Açıklama</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Talep detayını yazın..."
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Belge / Fotokopi Dosyası Ekle (İsteğe Bağlı)</label>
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
                    aria-label="Ek Belgeyi Kaldır"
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
                    ? 'Belge hazırlanıyor...'
                    : 'Belge / Fotokopi Dosyası Seç (PDF, Word, Excel, Görsel — maks. 3.5 MB)'}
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
            <GlassButton
              type="button"
              variant="ghost"
              onClick={() => {
                setCreateOpen(false);
                resetForm();
              }}
            >
              İptal
            </GlassButton>
            <GlassButton type="submit" variant="primary" disabled={uploadingFile || submitting}>
              {submitting
                ? 'Gönderiliyor...'
                : editingRequest
                ? 'Güncelle ve Gönder'
                : 'Talebi Gönder'}
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* Review Request Modal */}
      <GlassModal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title="Talebi Sonuçlandır"
        subtitle={reviewTarget?.title}
      >
        <div className="space-y-4">
          <div>
            <label className={labelClass}>İdare Açıklama Notu</label>
            <textarea
              rows={3}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder="Onay, revize veya ret açıklamasını yazın..."
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <GlassButton
              variant="secondary"
              disabled={decisionBusy}
              onClick={() => handleDecision('İnceleniyor')}
            >
              İnceleniyor
            </GlassButton>
            <GlassButton
              variant="outline"
              disabled={decisionBusy}
              onClick={() => handleDecision('Revize')}
            >
              Revize İste
            </GlassButton>
            <GlassButton
              variant="danger"
              disabled={decisionBusy}
              onClick={() => handleDecision('Reddedildi')}
            >
              Reddet
            </GlassButton>
            <GlassButton
              variant="primary"
              disabled={decisionBusy}
              onClick={() => handleDecision('Onaylandı')}
            >
              Onayla
            </GlassButton>
          </div>
          <GlassButton
            variant="secondary"
            className="w-full"
            disabled={decisionBusy}
            onClick={() => handleDecision('Tamamlandı')}
          >
            Tamamlandı Olarak Kapat
          </GlassButton>
        </div>
      </GlassModal>

      {/* MODÜL 9: İZİN/RAPOR -> OTOMATİK BOŞ DERS (İKAME) ÖNERİ MOTORU */}
      <GlassModal
        open={Boolean(autoSubReq)}
        onClose={() => setAutoSubReq(null)}
        title="Otomatik Boş Ders (İkame) Öneri Motoru"
        subtitle={
          autoSubReq
            ? `${autoSubReq.requesterName} • ${autoSubReq.dateRange || 'İzin / Rapor'} — Aynı saatte boş ve aynı branş öncelikli öğretmenler`
            : ''
        }
        size="lg"
      >
        {autoSubLoading ? (
          <p className="text-xs text-[var(--text-secondary)] py-6 text-center">
            Etkilenen dersler ve boş öğretmenler analiz ediliyor...
          </p>
        ) : autoSubSlots.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)] py-6 text-center">
            Bu öğretmenin ilgili gün/programda kayıtlı ders saati bulunamadı.
          </p>
        ) : (
          <div className="space-y-3">
            {autoSubSlots.map((sl) => (
              <div
                key={sl.lessonId}
                className="p-3 rounded-2xl glass-pill flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <GlassBadge variant="lime">
                      {sl.day} • {sl.period}. Ders
                    </GlassBadge>
                    <GlassBadge variant="outline">
                      {sl.shift === 'afternoon' ? 'Öğleci' : 'Sabahçı'}
                    </GlassBadge>
                    <span className="text-xs font-bold">
                      {sl.className} — {sl.subject}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                    {sl.timeRange} • Derslik {sl.room}
                  </p>
                </div>
                <div className="min-w-[220px]">
                  <select
                    value={autoSubPicks[sl.lessonId] || ''}
                    onChange={(e) =>
                      setAutoSubPicks((prev) => ({ ...prev, [sl.lessonId]: e.target.value }))
                    }
                    className={inputClass}
                  >
                    <option value="">İkame atama (boş bırak)</option>
                    {sl.candidates.map((c) => (
                      <option key={c.teacherId} value={c.teacherId}>
                        {c.sameBranch ? '★ ' : ''}
                        {c.teacherName} ({c.dailyLoad} ders/gün)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}

            <div className="flex justify-end gap-2 pt-2">
              <GlassButton variant="ghost" onClick={() => setAutoSubReq(null)}>
                Kapat
              </GlassButton>
              <GlassButton
                variant="primary"
                onClick={async () => {
                  if (!autoSubReq) return;
                  const assignments = Object.entries(autoSubPicks)
                    .filter(([, tid]) => Boolean(tid))
                    .map(([lessonId, substituteTeacherId]) => ({ lessonId, substituteTeacherId }));
                  if (assignments.length === 0) {
                    notify('Seçim yapılmadı', 'En az bir ders için öğretmen seçin.', 'normal', 'warning');
                    return;
                  }
                  await runEcosystemAction(
                    () => apiClient.applyAutoSubstitutions(autoSubReq.id, assignments),
                    {
                      title: 'İkameler Atandı & Bildirildi',
                      description: `${assignments.length} boş derse ikame öğretmen atandı ve anlık bildirim gönderildi.`,
                    }
                  );
                  setAutoSubReq(null);
                }}
              >
                <Wand2 className="w-4 h-4" />
                Seçili İkameleri 1 Tıkla Ata & Bildir
              </GlassButton>
            </div>
          </div>
        )}
      </GlassModal>

      <QrActionModal
        open={qrDelivery.open}
        onClose={() => setQrDelivery({ open: false, label: '' })}
        initialMode={qrDelivery.mode || 'generate'}
        kind="request_delivery"
        targetId={qrDelivery.id}
        defaultLabel={qrDelivery.label}
      />
    </div>
  );
};
