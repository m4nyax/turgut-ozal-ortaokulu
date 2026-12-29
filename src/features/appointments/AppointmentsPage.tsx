import React, { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, DoorOpen, Plus, Save, Trash2 } from 'lucide-react';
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
import { TurkishDateInput, TurkishTime24Input } from '@/components/ui/TurkishDateTimeInputs';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import { DayOfWeek, ParentAppointmentStatus } from '@/types';

const DAYS: DayOfWeek[] = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];

function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export const AppointmentsPage: React.FC = () => {
  const { state, currentUser, runEcosystemAction } = useApp();
  const [tab, setTab] = useState<'list' | 'office_hours'>('list');

  // Create appointment modal
  const [createOpen, setCreateOpen] = useState(false);
  const [aTeacherId, setATeacherId] = useState('');
  const [aParentName, setAParentName] = useState('');
  const [aParentPhone, setAParentPhone] = useState('');
  const [aStudentName, setAStudentName] = useState('');
  const [aClassName, setAClassName] = useState('');
  const [aDate, setADate] = useState(() => todayIso());
  const [aTime, setATime] = useState('10:00');
  const [aTopic, setATopic] = useState('Öğrenci Gelişim Görüşmesi');

  // Teacher Office Hours editor
  const [ohSlots, setOhSlots] = useState<{ day: DayOfWeek; timeRange: string; location: string }[]>(() =>
    currentUser
      ? state.teacherOfficeHours
          .filter((h) => h.teacherId === currentUser.id)
          .map((h) => ({ day: h.day, timeRange: h.timeRange, location: h.location }))
      : []
  );

  const teachers = useMemo(
    () =>
      state.users.filter(
        (u) => u.active && (u.role === 'teacher' || u.role === 'admin' || u.role === 'principal')
      ),
    [state.users]
  );

  if (!currentUser) return null;

  const isAcademic =
    currentUser.role === 'principal' ||
    currentUser.role === 'admin' ||
    currentUser.role === 'teacher';
  const today = todayIso();

  const statusTone = (st: ParentAppointmentStatus) => {
    if (st === 'Tamamlandı' || st === 'Onaylandı') return 'success';
    if (st === 'Kapıda') return 'lime';
    if (st === 'İptal') return 'danger';
    return 'warning';
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<CalendarClock className="w-5 h-5" />}
        title="Veli Randevu Takvimi"
        subtitle="MEB uyumlu veli görüşme saatleri, tek tık onay ve Ana Kapı Güvenlik ekranıyla anlık ziyaretçi senkronizasyonu."
        badge={
          <GlassBadge variant="lime">
            {state.parentAppointments.filter((a) => a.date === today).length} Bugün
          </GlassBadge>
        }
        actions={
          <GlassButton
            size="sm"
            variant="primary"
            onClick={() => {
              setATeacherId(currentUser.id);
              setCreateOpen(true);
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            Yeni Veli Randevusu
          </GlassButton>
        }
      />

      <SegmentedRail
        value={tab}
        onChange={setTab}
        items={[
          { id: 'list', label: 'Veli Randevuları', badge: state.parentAppointments.length },
          { id: 'office_hours', label: 'Haftalık Görüşme Saatlerim' },
        ]}
      />

      {tab === 'list' && (
        <div className="space-y-3">
          {state.parentAppointments.length === 0 ? (
            <EmptyState
              illustration="calendar"
              title="Henüz veli randevusu yok"
              description="Oluşturulan randevular gününde Ana Kapı Güvenlik ekranında 'Bugün Beklenen Veliler' olarak otomatik görünür."
            />
          ) : (
            state.parentAppointments.map((apt) => {
              const isToday = apt.date === today;
              return (
                <GlassCard key={apt.id} highlighted={isToday && apt.status !== 'Tamamlandı'} className="space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <GlassBadge variant={statusTone(apt.status)}>{apt.status}</GlassBadge>
                        {isToday && <GlassBadge variant="info">BUGÜN</GlassBadge>}
                        <span className="text-sm font-extrabold">{apt.parentName}</span>
                        <span className="text-xs text-[var(--text-secondary)]">
                          ({apt.studentName} {apt.className ? `• ${apt.className}` : ''})
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-1">
                        Öğretmen: <strong>{apt.teacherName}</strong> • {apt.date} saat <strong>{apt.time}</strong> • Konu: {apt.topic}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {apt.status === 'Bekliyor' && (
                        <GlassButton
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            runEcosystemAction(
                              () => apiClient.updateParentAppointment(apt.id, { status: 'Onaylandı' }),
                              { title: 'Randevu Onaylandı' }
                            )
                          }
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Onayla
                        </GlassButton>
                      )}
                      {(apt.status === 'Onaylandı' || apt.status === 'Bekliyor') && (
                        <GlassButton
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            runEcosystemAction(
                              () =>
                                apiClient.updateParentAppointment(apt.id, {
                                  status: 'Kapıda',
                                  createVisitor: true,
                                }),
                              {
                                title: 'Veli Kapı Girişi İşlendi',
                                description: 'Ziyaretçi defterine eklendi ve öğretmene bildirim gönderildi.',
                              }
                            )
                          }
                        >
                          <DoorOpen className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                          Kapıda / Giriş Yap
                        </GlassButton>
                      )}
                      {apt.status === 'Kapıda' && (
                        <GlassButton
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            runEcosystemAction(
                              () => apiClient.updateParentAppointment(apt.id, { status: 'Tamamlandı' }),
                              { title: 'Görüşme Tamamlandı' }
                            )
                          }
                        >
                          Tamamlandı
                        </GlassButton>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          runEcosystemAction(() => apiClient.deleteParentAppointment(apt.id), {
                            title: 'Randevu Silindi',
                          })
                        }
                        className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </GlassCard>
              );
            })
          )}
        </div>
      )}

      {tab === 'office_hours' && (
        <GlassCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold">Haftalık Veli Görüşme Saatlerim (MEB Randevu Sistemi)</h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Tanımladığınız boş saatler Veli Portalı (/veli) üzerinden randevu almak isteyen velilere görünür.
              </p>
            </div>
            {isAcademic && (
              <GlassButton
                size="sm"
                variant="secondary"
                onClick={() =>
                  setOhSlots((prev) => [
                    ...prev,
                    { day: 'Çarşamba', timeRange: '10:20 - 11:00', location: 'Veli Görüşme Odası' },
                  ])
                }
              >
                <Plus className="w-3.5 h-3.5" />
                Saat Dilimi Ekle
              </GlassButton>
            )}
          </div>

          <div className="space-y-2.5">
            {ohSlots.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)] py-3">
                Henüz haftalık görüşme saati eklemediniz.
              </p>
            ) : (
              ohSlots.map((sl, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-2xl glass-pill grid grid-cols-1 sm:grid-cols-[1fr_1fr_1.4fr_auto] gap-2.5 items-end"
                >
                  <div>
                    <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">Gün</label>
                    <select
                      value={sl.day}
                      onChange={(e) =>
                        setOhSlots((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, day: e.target.value as DayOfWeek } : x))
                        )
                      }
                      className={inputClass}
                    >
                      {DAYS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                      Saat Aralığı
                    </label>
                    <input
                      value={sl.timeRange}
                      onChange={(e) =>
                        setOhSlots((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, timeRange: e.target.value } : x))
                        )
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[var(--text-secondary)] block mb-1">
                      Görüşme Yeri
                    </label>
                    <input
                      value={sl.location}
                      onChange={(e) =>
                        setOhSlots((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, location: e.target.value } : x))
                        )
                      }
                      className={inputClass}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setOhSlots((prev) => prev.filter((_, i) => i !== idx))}
                    className="w-10 h-10 rounded-xl glass-pill flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          {isAcademic && (
            <div className="flex justify-end">
              <GlassButton
                variant="primary"
                onClick={() =>
                  runEcosystemAction(() => apiClient.saveOfficeHours(ohSlots), {
                    title: 'Görüşme Saatleri Kaydedildi',
                  })
                }
              >
                <Save className="w-4 h-4" />
                Görüşme Saatlerimi Kaydet
              </GlassButton>
            </div>
          )}
        </GlassCard>
      )}

      <GlassModal open={createOpen} onClose={() => setCreateOpen(false)} title="Yeni Veli Görüşme Randevusu">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!aParentName.trim() || !aStudentName.trim()) return;
            await runEcosystemAction(
              () =>
                apiClient.createParentAppointment({
                  teacherId: aTeacherId || currentUser.id,
                  parentName: aParentName.trim(),
                  parentPhone: aParentPhone.trim() || undefined,
                  studentName: aStudentName.trim(),
                  className: aClassName.trim(),
                  date: aDate,
                  time: aTime,
                  topic: aTopic.trim(),
                }),
              { title: 'Veli Randevusu Kaydedildi' }
            );
            setAParentName('');
            setAStudentName('');
            setCreateOpen(false);
          }}
          className="space-y-3"
        >
          <div>
            <label className={labelClass}>Görüşülecek Öğretmen</label>
            <select value={aTeacherId} onChange={(e) => setATeacherId(e.target.value)} className={inputClass}>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.title})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Veli Adı Soyadı</label>
              <input required value={aParentName} onChange={(e) => setAParentName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Telefon (İsteğe Bağlı)</label>
              <input value={aParentPhone} onChange={(e) => setAParentPhone(e.target.value)} placeholder="05xx..." className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Öğrenci Adı</label>
              <input required value={aStudentName} onChange={(e) => setAStudentName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Şube</label>
              <input value={aClassName} onChange={(e) => setAClassName(e.target.value)} placeholder="8-A" className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Tarih</label>
              <TurkishDateInput value={aDate} onChange={setADate} />
            </div>
            <div>
              <label className={labelClass}>Saat (24 Saat)</label>
              <TurkishTime24Input value={aTime} onChange={setATime} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Görüşme Konusu</label>
            <input value={aTopic} onChange={(e) => setATopic(e.target.value)} className={inputClass} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setCreateOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary">Randevu Oluştur</GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  );
};
