import React, { useMemo, useState } from 'react';
import {
  Award,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Printer,
  QrCode,
  Sparkles,
  Star,
  Trash2,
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
import { TurkishDateInput } from '@/components/ui/TurkishDateTimeInputs';
import { CleanClassPodium } from '@/components/ui/VisualKit';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import { FacilityKind, ShiftKind } from '@/types';
import { printOfficialSchoolDocument } from '@/utils/officialDocsPrint';
import { hasPermission } from '@/utils/rbac';

const DEFAULT_CLEANING_ZONES = [
  'Zemin Kat Koridor & Giriş',
  '1. Kat Koridor & Derslikler',
  '2. Kat Koridor & Derslikler',
  'Öğrenci Tuvaletleri (Zemin / 1. / 2. Kat)',
  'Yemekhane & Kantin Çevresi',
  'Çok Amaçlı Salon & Kütüphane',
  'Okul Bahçesi & Spor Alanı',
];

const FACILITY_KIND_LABELS: Record<FacilityKind, string> = {
  lab: 'Fen Laboratuvarı',
  computer: 'Bilişim Sınıfı',
  workshop: 'Atölye',
  hall: 'Çok Amaçlı Salon',
  library: 'Kütüphane',
  playroom: 'Oyun Odası',
  other: 'Diğer Mekan',
};

function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export const CampusPage: React.FC = () => {
  const { state, currentUser, runEcosystemAction, confirmAction } = useApp();
  const [tab, setTab] = useState<'reservations' | 'cleanliness' | 'cleaning'>('reservations');

  // Shared Date & Shift
  const [selectedDate, setSelectedDate] = useState(() => todayIso());
  const [selectedShift, setSelectedShift] = useState<ShiftKind>('morning');

  // Reservation modal
  const [resvModalOpen, setResvModalOpen] = useState(false);
  const [resvFacilityId, setResvFacilityId] = useState('');
  const [resvPeriod, setResvPeriod] = useState('1');
  const [resvClass, setResvClass] = useState('');
  const [resvPurpose, setResvPurpose] = useState('');
  const [resvTechNote, setResvTechNote] = useState('');
  const [resvCreateWo, setResvCreateWo] = useState(false);

  // Add Facility modal
  const [facModalOpen, setFacModalOpen] = useState(false);
  const [facName, setFacName] = useState('');
  const [facKind, setFacKind] = useState<FacilityKind>('lab');
  const [facFloor, setFacFloor] = useState('1. Kat');
  const [facCap, setFacCap] = useState('30');
  const [facFeatures, setFacFeatures] = useState('Etkileşimli Tahta');

  // QR modal
  const [qrModal, setQrModal] = useState<{
    open: boolean;
    targetId?: string;
    locationName?: string;
    label: string;
    mode?: 'generate' | 'verify';
  }>({ open: false, label: '' });

  // Cleanliness score form
  const [clClass, setClClass] = useState('');
  const [clDesk, setClDesk] = useState(5);
  const [clBoard, setClBoard] = useState(5);
  const [clRecycle, setClRecycle] = useState(5);
  const [clNote, setClNote] = useState('');

  const knownClasses = useMemo(() => {
    const s = new Set<string>();
    state.students.forEach((st) => st.className && s.add(st.className));
    state.lessons.forEach((l) => l.className && s.add(l.className));
    state.cleanlinessScores.forEach((c) => c.className && s.add(c.className));
    if (s.size === 0) {
      ['5-A', '5-B', '6-A', '6-B', '7-A', '7-B', '8-A', '8-B'].forEach((c) => s.add(c));
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'tr-TR'));
  }, [state.students, state.lessons, state.cleanlinessScores]);

  const activeBells = useMemo(() => {
    return selectedShift === 'afternoon' && state.bellConfig.shiftMode === 'dual'
      ? state.bellConfig.afternoonSchedule
      : state.bellConfig.morningSchedule;
  }, [selectedShift, state.bellConfig]);

  const dayReservations = useMemo(
    () =>
      state.reservations.filter(
        (r) => r.date === selectedDate && r.shift === selectedShift
      ),
    [state.reservations, selectedDate, selectedShift]
  );

  const cleanlinessLeaderboard = useMemo(() => {
    const build = (sh: ShiftKind) => {
      const map = new Map<string, { sum: number; count: number }>();
      for (const sc of state.cleanlinessScores) {
        if (sc.shift !== sh) continue;
        const cur = map.get(sc.className) || { sum: 0, count: 0 };
        cur.sum += sc.averageScore;
        cur.count += 1;
        map.set(sc.className, cur);
      }
      return Array.from(map.entries())
        .map(([className, v]) => ({
          className,
          avg: Number((v.sum / v.count).toFixed(2)),
          count: v.count,
        }))
        .sort((a, b) => b.avg - a.avg || b.count - a.count)
        .slice(0, 6);
    };
    return { morning: build('morning'), afternoon: build('afternoon') };
  }, [state.cleanlinessScores]);

  if (!currentUser) return null;

  const isAcademic =
    currentUser.role === 'principal' ||
    currentUser.role === 'admin' ||
    currentUser.role === 'teacher';
  const canManageFacilities =
    hasPermission(currentUser, 'schedule_manage', state.rolePermissions) ||
    hasPermission(currentUser, 'staff_manage', state.rolePermissions);

  const handleCreateReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resvFacilityId) return;
    await runEcosystemAction(
      () =>
        apiClient.createReservation({
          facilityId: resvFacilityId,
          date: selectedDate,
          shift: selectedShift,
          period: Number(resvPeriod) || 1,
          className: resvClass.trim() || 'Genel',
          purpose: resvPurpose.trim() || 'Ders / Etkinlik',
          techRequestNote: resvTechNote.trim() || undefined,
          createWorkOrder: resvCreateWo,
        }),
      { title: 'Rezervasyon Oluşturuldu', description: 'Seçilen mekan saat dilimine kaydedildi.' }
    );
    setResvModalOpen(false);
    setResvPurpose('');
    setResvTechNote('');
    setResvCreateWo(false);
  };

  const handleSaveCleanliness = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetClass = clClass || knownClasses[0];
    if (!targetClass) return;
    await runEcosystemAction(
      () =>
        apiClient.saveCleanlinessScore({
          date: selectedDate,
          shift: selectedShift,
          className: targetClass,
          deskOrder: clDesk,
          boardFloor: clBoard,
          recycling: clRecycle,
          note: clNote.trim() || undefined,
        }),
      { title: 'Temiz Sınıflar Puanı Kaydedildi', description: `${targetClass} değerlendirmesi işlendi.` }
    );
    setClNote('');
  };

  const StarPicker = ({
    label,
    value,
    onChange,
  }: {
    label: string;
    value: number;
    onChange: (n: number) => void;
  }) => (
    <div className="p-3 rounded-2xl glass-pill flex items-center justify-between gap-2">
      <span className="text-xs font-semibold">{label}</span>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-transform active:scale-90"
            aria-label={`${label}: ${n} yıldız`}
          >
            <Star
              className={`w-5 h-5 ${
                n <= value ? 'fill-amber-400 text-amber-400' : 'text-[var(--text-muted)]'
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Building2 className="w-5 h-5" />}
        title="Mekan & Temiz Sınıflar"
        subtitle="Ortak alanların çakışmasız saatlik rezervasyonu, haftalık temiz sınıf podyumu ve günlük hijyen takibi."
        badge={
          <GlassBadge variant="lime">
            {selectedShift === 'afternoon' ? 'Öğleci Devre' : 'Sabahçı Devre'}
          </GlassBadge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-40">
              <TurkishDateInput value={selectedDate} onChange={setSelectedDate} />
            </div>
            <SegmentedRail
              size="sm"
              fadeRight={false}
              value={selectedShift}
              onChange={setSelectedShift}
              items={[
                { id: 'morning', label: 'Sabahçı' },
                { id: 'afternoon', label: 'Öğleci' },
              ]}
            />
          </div>
        }
      />

      <SegmentedRail
        value={tab}
        onChange={setTab}
        items={[
          { id: 'reservations', label: 'Mekan & Lab Rezervasyon', badge: dayReservations.length },
          { id: 'cleanliness', label: 'Temiz Sınıflar Projesi', badge: state.cleanlinessScores.length },
          { id: 'cleaning', label: 'Günlük Temizlik Kontrolü' },
        ]}
      />

      {/* TAB 1: MODÜL 2 — ORTAK MEKAN & LABORATUVAR REZERVASYONU */}
      {tab === 'reservations' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[var(--accent-ink)]" />
                Turgut Özal Ortaokulu Ortak Mekanlar ({state.facilities.length})
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Fen Laboratuvarları, Bilişim Sınıfı, Teknoloji Atölyesi, Çok Amaçlı Salon ve Kütüphane çakışmasız saatlik rezervasyon.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {canManageFacilities && (
                <GlassButton size="sm" variant="secondary" onClick={() => setFacModalOpen(true)}>
                  <Plus className="w-3.5 h-3.5" />
                  Mekan Ekle
                </GlassButton>
              )}
              {isAcademic && (
                <GlassButton
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    setResvFacilityId(state.facilities[0]?.id || '');
                    setResvModalOpen(true);
                  }}
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  Rezervasyon Yap
                </GlassButton>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {state.facilities.map((fac) => {
              const facResvs = dayReservations
                .filter((r) => r.facilityId === fac.id)
                .sort((a, b) => a.period - b.period);
              return (
                <GlassCard key={fac.id} className="flex flex-col justify-between gap-3">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <GlassBadge variant="outline">{FACILITY_KIND_LABELS[fac.kind]}</GlassBadge>
                        <h3 className="text-sm font-extrabold mt-1">{fac.name}</h3>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {fac.floor} • {fac.capacity} Kişilik
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          title="Mekan Kapı QR Etiketi"
                          onClick={() =>
                            setQrModal({
                              open: true,
                              locationName: fac.name,
                              label: `Mekan Kapı QR: ${fac.name}`,
                              mode: canManageFacilities ? 'generate' : 'verify',
                            })
                          }
                          className="w-9 h-9 rounded-xl glass-pill flex items-center justify-center cursor-pointer hover:bg-[var(--surface-hover)]"
                        >
                          <QrCode className="w-4 h-4 text-[var(--accent-ink)]" />
                        </button>
                        {canManageFacilities && (
                          <button
                            type="button"
                            title="Mekanı Sil"
                            onClick={async () => {
                              const ok = await confirmAction({
                                title: 'Mekanı Sil',
                                message: `"${fac.name}" mekanını silmek istediğinize emin misiniz?`,
                                confirmLabel: 'Sil',
                                danger: true,
                              });
                              if (ok) {
                                await runEcosystemAction(() => apiClient.deleteFacility(fac.id), {
                                  title: 'Mekan Silindi',
                                });
                              }
                            }}
                            className="w-9 h-9 rounded-xl glass-pill flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {fac.features.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {fac.features.map((f) => (
                          <span
                            key={f}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full glass-pill text-[var(--text-secondary)]"
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="space-y-1.5 pt-2 border-t border-[var(--border-glass)]">
                      {facResvs.length === 0 ? (
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Bu tarih ve devrede tüm saatler müsait.
                        </p>
                      ) : (
                        facResvs.map((r) => (
                          <div
                            key={r.id}
                            className="p-2.5 rounded-xl glass-pill flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <GlassBadge variant="lime">{r.period}. Ders</GlassBadge>
                                <span className="font-bold">{r.className}</span>
                                {r.qrVerified && (
                                  <GlassBadge variant="success">QR Onaylı</GlassBadge>
                                )}
                              </div>
                              <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                                {r.teacherName} • {r.purpose}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                title="Rezervasyon QR Onayı"
                                onClick={() =>
                                  setQrModal({
                                    open: true,
                                    targetId: r.id,
                                    locationName: r.facilityName,
                                    label: `${r.facilityName} (${r.className} • ${r.period}. Ders)`,
                                    mode: 'generate',
                                  })
                                }
                                className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                              </button>
                              {(r.teacherId === currentUser.id || canManageFacilities) && (
                                <button
                                  type="button"
                                  title="İptal Et"
                                  onClick={() =>
                                    runEcosystemAction(() => apiClient.deleteReservation(r.id), {
                                      title: 'Rezervasyon İptal Edildi',
                                    })
                                  }
                                  className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {isAcademic && (
                    <GlassButton
                      size="sm"
                      variant="secondary"
                      className="w-full"
                      onClick={() => {
                        setResvFacilityId(fac.id);
                        setResvModalOpen(true);
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Bu Mekanı Rezerve Et
                    </GlassButton>
                  )}
                </GlassCard>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: MODÜL 3 — "TEMİZ SINIFLAR" PROJESİ & YILDIZ SINIF PANOSU */}
      {tab === 'cleanliness' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {isAcademic && (
            <GlassCard className="lg:col-span-5 space-y-3.5">
              <div>
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--accent-ink)]" />
                  10 Saniyede “Temiz Sınıflar” Puanlaması
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Gün sonu (Sabahçı 13:25 • Öğleci 19:15) sınıf düzenini 3 kriterle hızlıca değerlendirin.
                </p>
              </div>
              <form onSubmit={handleSaveCleanliness} className="space-y-3">
                <div>
                  <label className={labelClass}>Değerlendirilen Şube</label>
                  <select
                    value={clClass || knownClasses[0] || ''}
                    onChange={(e) => setClClass(e.target.value)}
                    className={inputClass}
                  >
                    {knownClasses.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <StarPicker label="Sıra & Masa Düzeni" value={clDesk} onChange={setClDesk} />
                <StarPicker label="Tahta & Zemin Temizliği" value={clBoard} onChange={setClBoard} />
                <StarPicker label="Geri Dönüşüm & Çöp Kutusu" value={clRecycle} onChange={setClRecycle} />

                <div>
                  <label className={labelClass}>Kısa Not (İsteğe Bağlı)</label>
                  <input
                    type="text"
                    value={clNote}
                    onChange={(e) => setClNote(e.target.value)}
                    placeholder="Örn: Öğrenciler 3 dakikada pırıl pırıl bıraktı."
                    className={inputClass}
                  />
                </div>

                <GlassButton type="submit" variant="primary" className="w-full">
                  <Award className="w-4 h-4" />
                  Puanı Kaydet ({((clDesk + clBoard + clRecycle) / 3).toFixed(1)} / 5.0)
                </GlassButton>
              </form>
            </GlassCard>
          )}

          <div className={`${isAcademic ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4`}>
            {/* Visual 1st / 2nd / 3rd Place Podiums */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <CleanClassPodium
                title="Sabahçı Podyumu (6-8)"
                shift="sabahci"
                entries={cleanlinessLeaderboard.morning.map((r) => ({
                  className: r.className,
                  avgScore: r.avg,
                  count: r.count,
                }))}
              />
              <CleanClassPodium
                title="Öğleci Podyumu (5-7)"
                shift="ogleci"
                entries={cleanlinessLeaderboard.afternoon.map((r) => ({
                  className: r.className,
                  avgScore: r.avg,
                  count: r.count,
                }))}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {(
                [
                  ['Sabahçı Yıldız Sınıflar (6-8)', cleanlinessLeaderboard.morning],
                  ['Öğleci Yıldız Sınıflar (5-7)', cleanlinessLeaderboard.afternoon],
                ] as const
              ).map(([title, rows]) => (
                <GlassCard key={title} className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-extrabold flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-amber-400" />
                      {title}
                    </h4>
                    {rows[0] && (
                      <button
                        type="button"
                        title="Haftanın Temiz Sınıfı Sertifikası Yazdır"
                        onClick={() =>
                          printOfficialSchoolDocument({
                            kind: 'basari_sertifikasi',
                            title: 'HAFTANIN EN TEMİZ SINIFI BELGESİ',
                            dateTr: new Date().toLocaleDateString('tr-TR'),
                            subjectText: 'Temiz Sınıflar Projesi',
                            personName: `${rows[0].className} Sınıfı`,
                            personClassOrTitle: `Ortalama Puan: ${rows[0].avg} / 5.00`,
                            bodyText:
                              'Okulumuz "Temiz Sınıflar" projesi kapsamında göstermiş olduğunuz örnek sınıf düzeni, hijyen bilinci ve çevre duyarlılığından dolayı sizleri tebrik ederiz.',
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl glass-pill text-[11px] font-bold cursor-pointer hover:bg-[var(--surface-hover)]"
                      >
                        <Printer className="w-3 h-3" />
                        Sertifika
                      </button>
                    )}
                  </div>
                  {rows.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">Henüz puanlama girilmedi.</p>
                  ) : (
                    <div className="space-y-2">
                      {rows.map((r, idx) => (
                        <div
                          key={r.className}
                          className="p-2.5 rounded-2xl glass-pill flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center ${
                                idx === 0
                                  ? 'bg-amber-400 text-black'
                                  : 'bg-[var(--surface-hover)] text-[var(--text-primary)]'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <span className="text-xs font-bold">{r.className}</span>
                            <span className="text-[10px] text-[var(--text-muted)]">({r.count} gün)</span>
                          </div>
                          <GlassBadge variant={idx === 0 ? 'lime' : 'outline'}>
                            ★ {r.avg.toFixed(2)}
                          </GlassBadge>
                        </div>
                      ))}
                    </div>
                  )}
                </GlassCard>
              ))}
            </div>

            <GlassCard className="space-y-2.5">
              <h4 className="text-sm font-bold">Son Değerlendirmeler</h4>
              {state.cleanlinessScores.length === 0 ? (
                <EmptyState
                  illustration="campus"
                  title="Henüz değerlendirme yok"
                  description="İlk sınıf puanlamasını soldaki karttan 10 saniyede girebilirsiniz."
                />
              ) : (
                <div className="space-y-2">
                  {state.cleanlinessScores.slice(0, 10).map((sc) => (
                    <div
                      key={sc.id}
                      className="p-3 rounded-2xl glass-pill flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-extrabold">{sc.className}</span>{' '}
                        <span className="text-[var(--text-secondary)]">
                          • {sc.date} ({sc.shift === 'afternoon' ? 'Öğleci' : 'Sabahçı'}) • {sc.scorerName}
                        </span>
                        {sc.note && <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{sc.note}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        <GlassBadge variant="lime">★ {sc.averageScore.toFixed(2)}</GlassBadge>
                        {(sc.scorerId === currentUser.id || canManageFacilities) && (
                          <button
                            type="button"
                            onClick={() =>
                              runEcosystemAction(() => apiClient.deleteCleanlinessScore(sc.id), {
                                title: 'Puan Silindi',
                              })
                            }
                            className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </div>
        </div>
      )}

      {/* TAB 3: GÜNLÜK TEMİZLİK KONTROL LİSTESİ (DESTEK PERSONELİ / HİZMETLİ) */}
      {tab === 'cleaning' && (
        <GlassCard className="space-y-3">
          <div>
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-[var(--accent-ink)]" />
              Günlük Kat & Alan Temizlik Kontrol Listesi ({selectedDate} •{' '}
              {selectedShift === 'afternoon' ? 'Öğleci' : 'Sabahçı'})
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Destek personeli ve idare, temizliği tamamlanan kat ve ortak alanları tek dokunuşla işaretler.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {DEFAULT_CLEANING_ZONES.map((zone) => {
              const rec = state.cleaningChecks.find(
                (c) => c.date === selectedDate && c.shift === selectedShift && c.zone === zone
              );
              const done = Boolean(rec?.completed);
              return (
                <button
                  key={zone}
                  type="button"
                  onClick={() =>
                    runEcosystemAction(
                      () =>
                        apiClient.saveCleaningCheck({
                          date: selectedDate,
                          shift: selectedShift,
                          zone,
                          completed: !done,
                        }),
                      { title: !done ? `${zone} Tamamlandı` : `${zone} Bekliyor` }
                    )
                  }
                  className={`p-3.5 rounded-2xl text-left flex items-center justify-between gap-3 cursor-pointer border transition-all active:scale-[0.98] ${
                    done
                      ? 'bg-[var(--semantic-success-bg)] border-[var(--semantic-success-border)]'
                      : 'glass-pill hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold">{zone}</p>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      {done && rec?.completedByName
                        ? `${rec.completedByName} • ${new Date(rec.completedAt || '').toLocaleTimeString('tr-TR', {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: false,
                          })}`
                        : 'Temizlik kontrolü bekliyor'}
                    </p>
                  </div>
                  <CheckCircle2
                    className={`w-5 h-5 shrink-0 ${
                      done ? 'text-[var(--semantic-success)]' : 'text-[var(--text-muted)]'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </GlassCard>
      )}

      {/* CREATE RESERVATION MODAL */}
      <GlassModal
        open={resvModalOpen}
        onClose={() => setResvModalOpen(false)}
        title="Ortak Mekan Rezervasyonu"
        subtitle={`${selectedDate} • ${selectedShift === 'afternoon' ? 'Öğleci' : 'Sabahçı'} Devresi`}
      >
        <form onSubmit={handleCreateReservation} className="space-y-3.5">
          <div>
            <label className={labelClass}>Mekan / Laboratuvar</label>
            <select
              required
              value={resvFacilityId}
              onChange={(e) => setResvFacilityId(e.target.value)}
              className={inputClass}
            >
              {state.facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.floor})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Ders Saati</label>
              <select value={resvPeriod} onChange={(e) => setResvPeriod(e.target.value)} className={inputClass}>
                {activeBells.map((b) => (
                  <option key={b.period} value={b.period}>
                    {b.label} ({b.start} - {b.end})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Şube / Grup</label>
              <input
                type="text"
                required
                value={resvClass}
                onChange={(e) => setResvClass(e.target.value)}
                placeholder="Örn: 8-A veya TÜBİTAK Ekibi"
                className={inputClass}
              />
            </div>
          </div>
          <div>
            <label className={labelClass}>Kullanım Amacı</label>
            <input
              type="text"
              required
              value={resvPurpose}
              onChange={(e) => setResvPurpose(e.target.value)}
              placeholder="Örn: Fen deneyi, kodlama dersi, seminer"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Teknik Hazırlık Notu (Projeksiyon / Ses — İsteğe Bağlı)</label>
            <input
              type="text"
              value={resvTechNote}
              onChange={(e) => setResvTechNote(e.target.value)}
              placeholder="Örn: Mikrofon ve projeksiyon hazır olsun"
              className={inputClass}
            />
          </div>
          {resvTechNote.trim() && (
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={resvCreateWo}
                onChange={(e) => setResvCreateWo(e.target.checked)}
              />
              <span>Teknik hazırlık için otomatik İş Emri oluştur</span>
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setResvModalOpen(false)}>
              İptal
            </GlassButton>
            <GlassButton type="submit" variant="primary">
              Rezerve Et
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* ADD FACILITY MODAL */}
      <GlassModal open={facModalOpen} onClose={() => setFacModalOpen(false)} title="Yeni Ortak Mekan Ekle">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!facName.trim()) return;
            await runEcosystemAction(
              () =>
                apiClient.createFacility({
                  name: facName.trim(),
                  kind: facKind,
                  floor: facFloor.trim(),
                  capacity: Number(facCap) || 30,
                  features: facFeatures
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                }),
              { title: 'Yeni Mekan Eklendi' }
            );
            setFacName('');
            setFacModalOpen(false);
          }}
          className="space-y-3"
        >
          <div>
            <label className={labelClass}>Mekan Adı</label>
            <input
              type="text"
              required
              value={facName}
              onChange={(e) => setFacName(e.target.value)}
              placeholder="Örn: Robotik Kodlama Atölyesi"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className={labelClass}>Tür</label>
              <select
                value={facKind}
                onChange={(e) => setFacKind(e.target.value as FacilityKind)}
                className={inputClass}
              >
                {Object.entries(FACILITY_KIND_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Kat</label>
              <input value={facFloor} onChange={(e) => setFacFloor(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Kapasite</label>
              <input type="number" value={facCap} onChange={(e) => setFacCap(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Özellikler (Virgülle)</label>
            <input value={facFeatures} onChange={(e) => setFacFeatures(e.target.value)} className={inputClass} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setFacModalOpen(false)}>
              İptal
            </GlassButton>
            <GlassButton type="submit" variant="primary">
              Ekle
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      <QrActionModal
        open={qrModal.open}
        onClose={() => setQrModal({ open: false, label: '' })}
        initialMode={qrModal.mode || 'generate'}
        kind="facility_checkin"
        targetId={qrModal.targetId}
        locationName={qrModal.locationName}
        persistent={!qrModal.targetId}
        defaultLabel={qrModal.label}
      />
    </div>
  );
};
