import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  HeartHandshake,
  Plus,
  Save,
  Trash2,
  UtensilsCrossed,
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
import { TurkishDateInput } from '@/components/ui/TurkishDateTimeInputs';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import { BepPlanRecord, DayOfWeek, PreschoolMenuDay } from '@/types';

const DAYS: DayOfWeek[] = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];

function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export const SpecialEdPage: React.FC = () => {
  const { state, currentUser, runEcosystemAction, confirmAction } = useApp();
  const [tab, setTab] = useState<'bep' | 'preschool_pickup' | 'menu'>('bep');

  // BEP Plan modal
  const [bepOpen, setBepOpen] = useState(false);
  const [bepStudentId, setBepStudentId] = useState('');
  const [bepHours, setBepHours] = useState('4');
  const [bepTeacherId, setBepTeacherId] = useState('');
  const [bepScheduleText, setBepScheduleText] = useState('');
  const [bepNextMeeting, setBepNextMeeting] = useState(() => todayIso());
  const [bepGoals, setBepGoals] = useState('');

  // Preschool Pickup modal
  const [pickupOpen, setPickupOpen] = useState(false);
  const [pkStudentName, setPkStudentName] = useState('');
  const [pkClass, setPkClass] = useState('Anasınıfı-A');
  const [pkGuardians, setPkGuardians] = useState('');
  const [pkNote, setPkNote] = useState('');

  // Menu draft
  const [menuDraft, setMenuDraft] = useState<PreschoolMenuDay[]>(() =>
    DAYS.map(
      (day) =>
        state.preschoolMenus.find((m) => m.day === day) || {
          day,
          breakfast: '',
          lunch: '',
          snack: '',
          allergenNote: '',
        }
    )
  );

  useEffect(() => {
    if (state.preschoolMenus.length > 0) {
      setMenuDraft(
        DAYS.map(
          (day) =>
            state.preschoolMenus.find((m) => m.day === day) || {
              day,
              breakfast: '',
              lunch: '',
              snack: '',
              allergenNote: '',
            }
        )
      );
    }
  }, [state.preschoolMenus]);

  if (!currentUser) return null;

  const isAcademic =
    currentUser.role === 'principal' ||
    currentUser.role === 'admin' ||
    currentUser.role === 'teacher';
  const teachers = state.users.filter((u) => u.active && (u.role === 'teacher' || u.role === 'admin'));
  const today = todayIso();

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<HeartHandshake className="w-5 h-5" />}
        title="Anasınıfı & Özel Eğitim"
        subtitle="BEP / Destek Eğitim Odası takibi, 3 şubeli Anasınıfı güvenli veli teslim listesi ve haftalık beslenme menüsü."
        actions={
          <>
            {tab === 'bep' && isAcademic && (
              <GlassButton
                size="sm"
                variant="primary"
                onClick={() => {
                  setBepStudentId(state.students[0]?.id || '');
                  setBepOpen(true);
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                Yeni BEP / Destek Planı
              </GlassButton>
            )}
            {tab === 'preschool_pickup' && isAcademic && (
              <GlassButton size="sm" variant="primary" onClick={() => setPickupOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                Anasınıfı Öğrencisi Ekle
              </GlassButton>
            )}
          </>
        }
      />

      <SegmentedRail
        value={tab}
        onChange={setTab}
        items={[
          ...(isAcademic
            ? [{ id: 'bep' as const, label: 'Özel Eğitim & BEP / Destek Odası', badge: state.bepPlans.length }]
            : []),
          { id: 'preschool_pickup', label: 'Anasınıfı Veli Teslim (3 Şube)', badge: state.preschoolPickups.length },
          { id: 'menu', label: 'Yemekhane Menüsü' },
        ]}
      />

      {/* TAB 1: BEP & DESTEK EĞİTİM ODASI */}
      {tab === 'bep' && isAcademic && (
        <div className="space-y-3">
          {state.bepPlans.length === 0 ? (
            <EmptyState
              illustration="students"
              title="Henüz BEP / Destek Eğitim planı yok"
              description="Özel eğitim ve kaynaştırma öğrencileri için BEP toplantı tarihlerini ve Destek Eğitim Odası haftalık ders saatlerini buradan takip edebilirsiniz."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {state.bepPlans.map((plan) => (
                <GlassCard key={plan.id} className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-extrabold">{plan.studentName}</h4>
                        <GlassBadge variant="outline">
                          {plan.className} • #{plan.studentNo}
                        </GlassBadge>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-1">
                        Destek Eğitim Odası: <strong>{plan.supportRoomHours} saat/hafta</strong>
                        {plan.supportTeacherName ? ` • Öğretmen: ${plan.supportTeacherName}` : ''}
                      </p>
                    </div>
                    <GlassBadge
                      variant={
                        plan.status === 'Aktif'
                          ? 'success'
                          : plan.status === 'Gözden Geçirilecek'
                          ? 'warning'
                          : 'default'
                      }
                    >
                      {plan.status}
                    </GlassBadge>
                  </div>

                  {plan.supportScheduleText && (
                    <p className="text-xs p-2.5 rounded-xl glass-pill">
                      <strong>Destek Programı:</strong> {plan.supportScheduleText}
                    </p>
                  )}
                  {plan.goalsSummary && (
                    <p className="text-xs text-[var(--text-secondary)]">{plan.goalsSummary}</p>
                  )}

                  <div className="pt-2.5 border-t border-[var(--border-glass)] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--text-muted)]">
                      Sonraki BEP Toplantısı: <strong>{plan.nextMeetingDate || 'Planlanmadı'}</strong>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={plan.status}
                        onChange={(e) =>
                          runEcosystemAction(
                            () =>
                              apiClient.updateBepPlan(plan.id, {
                                status: e.target.value as BepPlanRecord['status'],
                              }),
                            { title: 'BEP Durumu Güncellendi' }
                          )
                        }
                        className={`${inputClass} !py-1 !text-xs !w-auto`}
                      >
                        <option value="Aktif">Aktif</option>
                        <option value="Gözden Geçirilecek">Gözden Geçirilecek</option>
                        <option value="Tamamlandı">Tamamlandı</option>
                      </select>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirmAction({
                            title: 'BEP Kaydını Sil',
                            message: `${plan.studentName} BEP kaydı silinsin mi?`,
                            confirmLabel: 'Sil',
                            danger: true,
                          });
                          if (ok) {
                            await runEcosystemAction(() => apiClient.deleteBepPlan(plan.id), {
                              title: 'BEP Kaydı Silindi',
                            });
                          }
                        }}
                        className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ANASINIFI VELİ TESLİM LİSTESİ (3 ŞUBE — GÜVENLİK ENTEGRELİ) */}
      {tab === 'preschool_pickup' && (
        <div className="space-y-3">
          {state.preschoolPickups.length === 0 ? (
            <EmptyState
              illustration="students"
              title="Anasınıfı teslim listesi boş"
              description="Anasınıfı-A, B ve C şubelerindeki öğrencilerin yetkili veli listesini ekleyip günlük teslim takibini Güvenlik ile ortak yürütebilirsiniz."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {state.preschoolPickups.map((rec) => {
                const handedToday = rec.handedOverDate === today;
                return (
                  <GlassCard key={rec.id} highlighted={handedToday} className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <GlassBadge variant="outline">{rec.className}</GlassBadge>
                        <h4 className="text-sm font-extrabold mt-1">{rec.studentName}</h4>
                      </div>
                      <GlassBadge variant={handedToday ? 'success' : 'warning'}>
                        {handedToday ? `Teslim Edildi (${rec.handedOverTime})` : 'Okulda'}
                      </GlassBadge>
                    </div>

                    <div className="text-xs text-[var(--text-secondary)]">
                      <span className="font-semibold text-[var(--text-primary)]">Yetkili Veliler: </span>
                      {rec.authorizedGuardians.join(', ')}
                    </div>
                    {rec.note && <p className="text-[11px] text-[var(--text-muted)]">{rec.note}</p>}

                    {handedToday && (
                      <p className="text-[11px] text-[var(--semantic-success)] font-semibold">
                        Teslim Alan: {rec.handedOverTo} • Onay: {rec.handedOverByName}
                      </p>
                    )}

                    <div className="pt-2 border-t border-[var(--border-glass)] flex items-center justify-between gap-2">
                      <GlassButton
                        size="sm"
                        variant={handedToday ? 'secondary' : 'primary'}
                        onClick={() =>
                          runEcosystemAction(
                            () =>
                              apiClient.handoverPreschoolPickup(
                                rec.id,
                                rec.authorizedGuardians[0] || 'Yetkili Veli'
                              ),
                            {
                              title: 'Öğrenci Veliye Teslim Edildi',
                              description: `${rec.studentName} teslim kaydı işlendi.`,
                            }
                          )
                        }
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {handedToday ? 'Teslimi Güncelle' : 'Veliye Teslim Et'}
                      </GlassButton>
                      {isAcademic && (
                        <button
                          type="button"
                          onClick={() =>
                            runEcosystemAction(() => apiClient.deletePreschoolPickup(rec.id), {
                              title: 'Kayıt Silindi',
                            })
                          }
                          className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: YEMEKHANE HAFTALIK MENÜSÜ */}
      {tab === 'menu' && (
        <GlassCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                <UtensilsCrossed className="w-4 h-4 text-[var(--accent-ink)]" />
                Anasınıfı & Okul Yemekhanesi Haftalık Menüsü
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Kaydedilen menü Veli Portalı (/veli) üzerinden velilerle de otomatik paylaşılır.
              </p>
            </div>
            {isAcademic && (
              <GlassButton
                size="sm"
                variant="primary"
                onClick={() =>
                  runEcosystemAction(() => apiClient.updatePreschoolMenu(menuDraft), {
                    title: 'Yemekhane Menüsü Kaydedildi',
                  })
                }
              >
                <Save className="w-3.5 h-3.5" />
                Menüyü Kaydet
              </GlassButton>
            )}
          </div>

          <div className="space-y-2.5">
            {menuDraft.map((row, idx) => (
              <div
                key={row.day}
                className="p-3 rounded-2xl glass-pill grid grid-cols-1 md:grid-cols-4 gap-2.5 items-end"
              >
                <div>
                  <span className="text-xs font-extrabold text-[var(--accent-ink)] block mb-1">{row.day}</span>
                  <input
                    disabled={!isAcademic}
                    value={row.breakfast}
                    onChange={(e) =>
                      setMenuDraft((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, breakfast: e.target.value } : x))
                      )
                    }
                    placeholder="Kahvaltı"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    Öğle Yemeği
                  </label>
                  <input
                    disabled={!isAcademic}
                    value={row.lunch}
                    onChange={(e) =>
                      setMenuDraft((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, lunch: e.target.value } : x))
                      )
                    }
                    placeholder="Çorba, Ana Yemek, Salata"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    İkindi / Ara Öğün
                  </label>
                  <input
                    disabled={!isAcademic}
                    value={row.snack}
                    onChange={(e) =>
                      setMenuDraft((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, snack: e.target.value } : x))
                      )
                    }
                    placeholder="Meyve / Süt / Kek"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                    Alerjen Notu
                  </label>
                  <input
                    disabled={!isAcademic}
                    value={row.allergenNote || ''}
                    onChange={(e) =>
                      setMenuDraft((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, allergenNote: e.target.value } : x))
                      )
                    }
                    placeholder="Örn: Süt, yumurta"
                    className={inputClass}
                  />
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {/* CREATE BEP MODAL */}
      <GlassModal open={bepOpen} onClose={() => setBepOpen(false)} title="Yeni BEP / Destek Eğitim Planı">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!bepStudentId) return;
            await runEcosystemAction(
              () =>
                apiClient.createBepPlan({
                  studentId: bepStudentId,
                  supportRoomHours: Number(bepHours) || 0,
                  supportTeacherId: bepTeacherId || undefined,
                  supportScheduleText: bepScheduleText.trim(),
                  nextMeetingDate: bepNextMeeting,
                  goalsSummary: bepGoals.trim(),
                }),
              { title: 'BEP Planı Kaydedildi' }
            );
            setBepScheduleText('');
            setBepGoals('');
            setBepOpen(false);
          }}
          className="space-y-3"
        >
          <div>
            <label className={labelClass}>Öğrenci</label>
            <select required value={bepStudentId} onChange={(e) => setBepStudentId(e.target.value)} className={inputClass}>
              <option value="">Öğrenci seçin...</option>
              {state.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.className} • #{s.studentNo} {s.fullName}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Haftalık Destek Odası Saati</label>
              <input type="number" min={0} max={20} value={bepHours} onChange={(e) => setBepHours(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Destek Öğretmeni</label>
              <select value={bepTeacherId} onChange={(e) => setBepTeacherId(e.target.value)} className={inputClass}>
                <option value="">Seçiniz (İsteğe bağlı)</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Destek Eğitim Saatleri</label>
              <input
                value={bepScheduleText}
                onChange={(e) => setBepScheduleText(e.target.value)}
                placeholder="Örn: Salı 3-4. Ders, Perşembe 2. Ders"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Sonraki BEP Toplantı Tarihi</label>
              <TurkishDateInput value={bepNextMeeting} onChange={setBepNextMeeting} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Kısa Hedefler & Uyarlama Notu</label>
            <textarea
              rows={3}
              value={bepGoals}
              onChange={(e) => setBepGoals(e.target.value)}
              placeholder="Sınav ek süresi, okuma-yazma destek hedefleri..."
              className={inputClass}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setBepOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary" disabled={!bepStudentId}>Kaydet</GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* CREATE PRESCHOOL PICKUP MODAL */}
      <GlassModal open={pickupOpen} onClose={() => setPickupOpen(false)} title="Anasınıfı Veli Teslim Kaydı">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!pkStudentName.trim()) return;
            await runEcosystemAction(
              () =>
                apiClient.createPreschoolPickup({
                  studentName: pkStudentName.trim(),
                  className: pkClass,
                  authorizedGuardians: pkGuardians
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                  note: pkNote.trim() || undefined,
                }),
              { title: 'Anasınıfı Öğrencisi Eklendi' }
            );
            setPkStudentName('');
            setPkGuardians('');
            setPkNote('');
            setPickupOpen(false);
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Öğrenci Adı Soyadı</label>
              <input required value={pkStudentName} onChange={(e) => setPkStudentName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Anasınıfı Şubesi</label>
              <select value={pkClass} onChange={(e) => setPkClass(e.target.value)} className={inputClass}>
                <option value="Anasınıfı-A">Anasınıfı-A</option>
                <option value="Anasınıfı-B">Anasınıfı-B</option>
                <option value="Anasınıfı-C">Anasınıfı-C</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Teslim Almaya Yetkili Kişiler (Virgülle)</label>
            <input
              required
              value={pkGuardians}
              onChange={(e) => setPkGuardians(e.target.value)}
              placeholder="Örn: Anne (Fatma Y.), Baba (Ali Y.), Dede (Hasan Y.)"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Özel / Sağlık Notu</label>
            <input value={pkNote} onChange={(e) => setPkNote(e.target.value)} placeholder="Örn: Fıstık alerjisi" className={inputClass} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setPickupOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary">Kaydet</GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  );
};
