import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  ShieldOff,
} from 'lucide-react';
import { GlassBadge, GlassButton, GlassCard } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { ExamTrackingFlags } from '@/types';
import {
  computeInvigilatorLoads,
  formatTrFullDate,
  getActiveExamTerm,
  getTermSlots,
} from '@/utils/examScheduler';
import { SmartCalendarEvent, SmartCalendarModal } from '@/utils/calendarHelper';

const WEEKDAYS = [
  { dow: 1, short: 'Pzt', full: 'Pazartesi' },
  { dow: 2, short: 'Sal', full: 'Salı' },
  { dow: 3, short: 'Çar', full: 'Çarşamba' },
  { dow: 4, short: 'Per', full: 'Perşembe' },
  { dow: 5, short: 'Cum', full: 'Cuma' },
];

export const TeacherExamDutiesView: React.FC = () => {
  const { state, currentUser, updateExamAvailability, updateExamTracking, notify } = useApp();
  const [savingCell, setSavingCell] = useState<string | null>(null);
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);

  const panel = state.examPanel;
  const activeTerm = useMemo(
    () => getActiveExamTerm(panel, state.bellSchedule),
    [panel, state.bellSchedule]
  );

  const termSlots = useMemo(
    () =>
      getTermSlots(panel, activeTerm.id).sort((a, b) =>
        a.date !== b.date ? a.date.localeCompare(b.date) : a.time.localeCompare(b.time)
      ),
    [panel, activeTerm.id]
  );

  const myDuties = useMemo(() => {
    if (!currentUser) return [];
    return termSlots
      .map((slot) => {
        const course = panel.courses.find((c) => c.id === slot.courseId);
        if (!course) return null;
        const isInvigilator = (slot.invigilatorIds || []).includes(currentUser.id);
        const isOwner =
          course.ownerTeacherId === currentUser.id ||
          (course.teacherIds || []).includes(currentUser.id);
        if (!isInvigilator && !isOwner) return null;

        const myInvigRoomId = slot.invigilators?.find(
          (iv) => iv.teacherId === currentUser.id
        )?.roomId;
        const rooms = myInvigRoomId
          ? panel.rooms.filter((r) => r.id === myInvigRoomId)
          : slot.roomIds
              .map((rid) => panel.rooms.find((r) => r.id === rid))
              .filter((r): r is NonNullable<typeof r> => Boolean(r));

        const classNames = (course.classIds || [])
          .map((cid) => panel.classes.find((c) => c.id === cid)?.name)
          .filter(Boolean);

        return {
          slot,
          course,
          isInvigilator,
          isOwner,
          rooms,
          classNames,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [termSlots, panel, currentUser]);

  const myCalendarEvents = useMemo<SmartCalendarEvent[]>(
    () =>
      myDuties.map((d) => ({
        uid: d.slot.id,
        date: d.slot.date,
        startTime: d.slot.time,
        durationMin: d.slot.durationMin || d.course.durationMin || 40,
        title: `${d.isInvigilator ? '[Gözetmen] ' : '[Ders Sınavı] '}${d.course.name} (${d.classNames.join(', ')})`,
        location:
          d.rooms.map((r) => `${r.name} (${r.floor})`).join(', ') || 'Turgut Özal Ortaokulu',
        description: `${activeTerm.title} • Şubeler: ${d.classNames.join(', ')}`,
      })),
    [myDuties, activeTerm.title]
  );

  const myLoad = useMemo(() => {
    if (!currentUser) return null;
    const loads = computeInvigilatorLoads(termSlots, [currentUser]);
    return loads[currentUser.id] || null;
  }, [termSlots, currentUser]);

  if (!currentUser) return null;

  const myUnavailSet = new Set(panel.availability?.[currentUser.id] || []);
  const sessions =
    activeTerm.sessionTimes && activeTerm.sessionTimes.length > 0
      ? activeTerm.sessionTimes
      : ['08:30', '10:10', '11:50', '13:20'];
  const isLocked = Boolean(panel.docSettings?.availabilityLocked);

  const handleToggleAvailability = async (dow: number, session: string) => {
    if (isLocked) {
      notify(
        'Müsaitlik kilitli',
        'Sınav komisyonu müsaitlik bildirimlerini kilitlemiştir.',
        'normal',
        'warning'
      );
      return;
    }
    const key = `DOW:${dow}|${session}`;
    const next = new Set(myUnavailSet);
    if (next.has(key)) next.delete(key);
    else next.add(key);

    setSavingCell(key);
    try {
      await updateExamAvailability(Array.from(next));
    } finally {
      setSavingCell(null);
    }
  };

  const handleOpenSmartCalendar = () => {
    if (myDuties.length === 0) {
      notify('Görev bulunamadı', 'Takvime eklenecek sınav göreviniz bulunmuyor.', 'normal', 'warning');
      return;
    }
    setCalendarModalOpen(true);
  };

  const toggleCourseFlag = async (
    slotId: string,
    currentFlags: ExamTrackingFlags | undefined,
    field: 'questionsReady' | 'papersGraded' | 'eOkulEntered'
  ) => {
    const base: ExamTrackingFlags = currentFlags || {
      questionsReady: false,
      printedAndSealed: false,
      deliveredToInvigilator: false,
      papersGraded: false,
      eOkulEntered: false,
    };
    await updateExamTracking(slotId, {
      flagsPatch: { [field]: !base[field] },
    });
  };

  return (
    <div className="space-y-4">
      <SmartCalendarModal
        open={calendarModalOpen}
        onClose={() => setCalendarModalOpen(false)}
        title="Sınav Görevlerimi Takvime Ekle"
        events={myCalendarEvents}
      />

      {/* Personal Header */}
      <GlassCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            <GlassBadge variant={activeTerm.status === 'published' ? 'success' : 'warning'}>
              {activeTerm.status === 'published' ? 'Yayınlandı' : 'Taslak Aşamasında'}
            </GlassBadge>
            <GlassBadge variant="outline">{activeTerm.versionLabel}</GlassBadge>
            {currentUser.canInvigilate === false && (
              <GlassBadge variant="warning">
                <ShieldOff className="w-3 h-3" /> Gözetmenlikten Muaf
              </GlassBadge>
            )}
          </div>
          <h2 className="text-base sm:text-lg font-extrabold line-clamp-2 leading-snug">
            {activeTerm.title}
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Sayın <strong>{currentUser.name}</strong> — kişisel sınav gözetmenlikleriniz, ders yazılılarınız ve müsaitlik tercihleriniz.
          </p>
        </div>

        <GlassButton
          size="sm"
          variant="outline"
          onClick={handleOpenSmartCalendar}
          className="shrink-0"
        >
          <CalendarPlus className="w-4 h-4" />
          Takvime Ekle
        </GlassButton>
      </GlassCard>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
        <GlassCard>
          <p className="text-xs text-[var(--text-secondary)]">Toplam Sınav / Görev</p>
          <p className="text-2xl font-extrabold mt-1">{myDuties.length}</p>
        </GlassCard>
        <GlassCard>
          <p className="text-xs text-[var(--text-secondary)]">Gözetmenlik Yükü</p>
          <p className="text-2xl font-extrabold mt-1">{myLoad?.total ?? 0}</p>
        </GlassCard>
        <GlassCard>
          <p className="text-xs text-[var(--text-secondary)]">Sabah / Öğleden Sonra</p>
          <p className="text-2xl font-extrabold mt-1">
            {myLoad?.morning ?? 0} / {myLoad?.afternoon ?? 0}
          </p>
        </GlassCard>
        <GlassCard>
          <p className="text-xs text-[var(--text-secondary)]">Günlük Maks. Sınır</p>
          <p className="text-2xl font-extrabold mt-1">{currentUser.maxDailyExams || 2}</p>
        </GlassCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Personal Exam Duties List */}
        <GlassCard className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-glass)]">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[var(--accent-ink)]" />
              Sınav & Gözetmenlik Programım
            </h3>
            <span className="text-xs text-[var(--text-secondary)] tabular-nums">
              {myDuties.length} oturum
            </span>
          </div>

          {myDuties.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 mx-auto text-[var(--semantic-success)]" />
              <p className="text-xs font-semibold">
                Bu sınav döneminde üzerinize tanımlı gözetmenlik veya ders sınavı bulunmuyor.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {myDuties.map(({ slot, course, isInvigilator, isOwner, rooms, classNames }) => {
                const flags = slot.trackingFlags;
                return (
                  <div
                    key={slot.id}
                    className="p-3.5 rounded-2xl glass-pill space-y-2 border border-[var(--border-glass)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isInvigilator && <GlassBadge variant="lime">Gözetmen</GlassBadge>}
                        {isOwner && <GlassBadge variant="info">Ders Öğretmeni</GlassBadge>}
                        {course.deliveryMode === 'butterfly' && (
                          <GlassBadge variant="outline">Kelebek Sistemi</GlassBadge>
                        )}
                        {slot.revised && <GlassBadge variant="warning">GÜNCELLENDİ</GlassBadge>}
                      </div>
                      <GlassBadge variant="default">{slot.trackingStatus}</GlassBadge>
                    </div>

                    <div>
                      <h4 className="text-sm font-extrabold">
                        {course.name}{' '}
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">
                          ({classNames.join(', ')})
                        </span>
                      </h4>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)] mt-1 tabular-nums">
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)]">
                          <Clock className="w-3.5 h-3.5" />
                          {formatTrFullDate(slot.date)} • {slot.time} ({slot.durationMin || course.durationMin} dk)
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)] mt-1">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Görev Salonu:{' '}
                          <strong className="text-[var(--text-primary)]">
                            {rooms.map((r) => `${r.name} (${r.floor})`).join(' / ') || 'Henüz atanmadı'}
                          </strong>
                        </span>
                      </div>
                    </div>

                    {/* Quick Teacher Progress Checkboxes (Question Ready / Graded / e-Okul) */}
                    {isOwner && (
                      <div className="pt-2 border-t border-[var(--border-glass)] flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          Ders Durumu:
                        </span>
                        {(
                          [
                            { key: 'questionsReady', label: 'Soru Hazır' },
                            { key: 'papersGraded', label: 'Kağıtlar Okundu' },
                            { key: 'eOkulEntered', label: "e-Okul'a Girildi" },
                          ] as const
                        ).map((chk) => {
                          const checked = Boolean(flags?.[chk.key]);
                          return (
                            <button
                              key={chk.key}
                              type="button"
                              onClick={() => toggleCourseFlag(slot.id, flags, chk.key)}
                              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-[var(--semantic-success-bg)] text-[var(--semantic-success)] border-[var(--semantic-success-border)]'
                                  : 'glass-pill text-[var(--text-secondary)]'
                              }`}
                            >
                              {checked ? '✓ ' : '○ '}
                              {chk.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </GlassCard>

        {/* Interactive Availability Grid */}
        <GlassCard className="lg:col-span-5 space-y-3">
          {(() => {
            const isExempt = currentUser.canInvigilate === false;
            const gridDisabled = isLocked || isExempt;
            return (
              <>
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-glass)]">
                  <div>
                    <h3 className="text-sm font-bold">Gözetmenlik Müsaitlik Tercihim</h3>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {isExempt
                        ? 'Gözetmenlikten muaf olduğunuz için müsaitlik seçimi pasiftir.'
                        : 'Uygun olmadığınız saat dilimlerine dokunarak kapatın.'}
                    </p>
                  </div>
                  {isExempt ? (
                    <GlassBadge variant="warning">
                      <ShieldOff className="w-3 h-3" /> Muaf — Pasif
                    </GlassBadge>
                  ) : isLocked ? (
                    <GlassBadge variant="warning">
                      <Lock className="w-3 h-3" /> Kilitli
                    </GlassBadge>
                  ) : (
                    <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                      {savingCell ? 'Kaydediliyor...' : 'Anında kaydolur'}
                    </span>
                  )}
                </div>

                {isExempt && (
                  <div className="p-3 rounded-2xl bg-[var(--semantic-warning-bg)] border border-[var(--semantic-warning-border)] text-xs text-[var(--text-primary)] leading-relaxed">
                    <strong>Bilgilendirme:</strong> Hesabınız okul idaresi tarafından{' '}
                    <strong>Gözetmenlikten Muaf</strong> olarak tanımlandığı için otomatik sınav
                    gözetmenliği ataması yapılmaz. Bu nedenle aşağıdaki müsaitlik saatleri
                    değiştirilemez.
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr>
                        <th className="p-1.5 text-left text-[var(--text-secondary)] font-semibold">
                          Saat
                        </th>
                        {WEEKDAYS.map((w) => (
                          <th key={w.dow} className="p-1.5 text-center font-semibold">
                            {w.short}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sessions.map((sess) => (
                        <tr key={sess}>
                          <td className="p-1.5 font-mono font-bold tabular-nums text-[var(--text-secondary)]">
                            {sess}
                          </td>
                          {WEEKDAYS.map((w) => {
                            const key = `DOW:${w.dow}|${sess}`;
                            const closed = myUnavailSet.has(key);
                            return (
                              <td key={w.dow} className="p-1">
                                <button
                                  type="button"
                                  disabled={gridDisabled}
                                  onClick={() => {
                                    if (!gridDisabled) handleToggleAvailability(w.dow, sess);
                                  }}
                                  className={`w-full min-h-[38px] rounded-xl border text-[10px] font-bold transition-colors ${
                                    isExempt
                                      ? 'bg-[var(--surface-subtle)] text-[var(--text-muted)] border-[var(--border-glass)] opacity-60 cursor-not-allowed'
                                      : closed
                                      ? 'bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger)] border-[var(--semantic-danger-border)] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed'
                                      : 'bg-[var(--semantic-success-bg)] text-[var(--semantic-success)] border-[var(--semantic-success-border)] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed'
                                  }`}
                                >
                                  {isExempt ? 'Muaf' : closed ? 'Kapalı' : 'Müsait'}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()}
        </GlassCard>
      </div>
    </div>
  );
};
