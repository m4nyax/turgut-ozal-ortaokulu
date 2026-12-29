import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  Sparkles,
  Trash2,
  UserCheck,
  Wrench,
} from 'lucide-react';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import { DayOfWeek, ShiftKind } from '@/types';
import { formatRelativeTime, getTodayTurkishDay, getTurkeyTodayIso } from '@/utils/format';

const DAYS: DayOfWeek[] = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];

// ============================================================================
// #11: İZİN / RAPOR -> TEK TIKLA OTOMATİK BOŞ DERS İKAME ÖNERİSİ
// ============================================================================
export const AutoSubstitutePanel: React.FC = () => {
  const { state, runEcosystemAction } = useApp();
  const [absentTeacherId, setAbsentTeacherId] = useState('');
  const [day, setDay] = useState<DayOfWeek>(() => getTodayTurkishDay());
  const [busyLessonId, setBusyLessonId] = useState<string | null>(null);

  const teachers = useMemo(
    () =>
      state.users
        .filter((u) => u.active && (u.role === 'teacher' || u.role === 'admin'))
        .sort((a, b) => a.name.localeCompare(b.name, 'tr-TR')),
    [state.users]
  );

  // Count how many substitutions each teacher already holds (fairness metric)
  const subLoadMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of state.lessons) {
      if (l.substituteTeacherId) {
        map.set(l.substituteTeacherId, (map.get(l.substituteTeacherId) || 0) + 1);
      }
    }
    return map;
  }, [state.lessons]);

  const targetLessons = useMemo(() => {
    if (!absentTeacherId) return [];
    return state.lessons
      .filter((l) => l.teacherId === absentTeacherId && l.day === day)
      .sort((a, b) => a.period - b.period);
  }, [state.lessons, absentTeacherId, day]);

  const getSuggestedTeachers = (lesson: (typeof state.lessons)[number]) => {
    const busyTeacherIds = new Set(
      state.lessons
        .filter(
          (l) =>
            l.day === lesson.day &&
            l.period === lesson.period &&
            (l.shift || 'morning') === (lesson.shift || 'morning')
        )
        .flatMap((l) => [l.teacherId, l.substituteTeacherId].filter(Boolean) as string[])
    );

    const subjNorm = lesson.subject.toLocaleLowerCase('tr-TR');

    return teachers
      .filter((t) => t.id !== absentTeacherId && !busyTeacherIds.has(t.id))
      .map((t) => {
        const branches = (t.branches?.length ? t.branches : t.branch ? [t.branch] : []).map((b) =>
          b.toLocaleLowerCase('tr-TR')
        );
        const sameBranch = branches.some((b) => subjNorm.includes(b) || b.includes(subjNorm));
        const subCount = subLoadMap.get(t.id) || 0;
        const score = (sameBranch ? 100 : 0) - subCount * 10;
        return { teacher: t, sameBranch, subCount, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  };

  return (
    <GlassCard className="space-y-3.5">
      <div>
        <h3 className="text-sm font-extrabold flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[var(--accent-ink)]" />
          İzin / Rapor → Tek Tıkla Akıllı Boş Ders İkame Önerisi
        </h3>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
          Gelmeyen öğretmeni ve günü seçin; o saatte dersi olmayan öğretmenler branş uyumu ve adil ek ders yüküne göre otomatik sıralanır.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>İzinli / Raporlu Öğretmen</label>
          <select
            value={absentTeacherId}
            onChange={(e) => setAbsentTeacherId(e.target.value)}
            className={inputClass}
          >
            <option value="">Öğretmen seçin...</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} {t.branch ? `(${t.branch})` : ''}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Gün</label>
          <select value={day} onChange={(e) => setDay(e.target.value as DayOfWeek)} className={inputClass}>
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {absentTeacherId && targetLessons.length === 0 ? (
        <p className="text-xs text-[var(--text-secondary)] glass-pill p-3 rounded-2xl">
          Seçili öğretmenin {day} günü kayıtlı dersi bulunmuyor.
        </p>
      ) : (
        <div className="space-y-2.5">
          {targetLessons.map((lesson) => {
            const suggestions = getSuggestedTeachers(lesson);
            const currentSub = lesson.substituteTeacherId
              ? state.users.find((u) => u.id === lesson.substituteTeacherId)
              : null;
            return (
              <div key={lesson.id} className="p-3 rounded-2xl glass-pill space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <GlassBadge variant="lime">{lesson.period}. Ders</GlassBadge>
                    <span className="text-xs font-extrabold">
                      {lesson.className} • {lesson.subject}
                    </span>
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      ({lesson.timeRange})
                    </span>
                  </div>
                  {currentSub && (
                    <GlassBadge variant="success">
                      <UserCheck className="w-3 h-3" /> İkame: {currentSub.name}
                    </GlassBadge>
                  )}
                </div>

                {suggestions.length === 0 ? (
                  <p className="text-[11px] text-amber-500">
                    Bu saatte tamamen boş uygun öğretmen bulunamadı.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {suggestions.map(({ teacher, sameBranch, subCount }) => (
                      <GlassButton
                        key={teacher.id}
                        size="sm"
                        variant={sameBranch ? 'primary' : 'secondary'}
                        disabled={busyLessonId === lesson.id}
                        onClick={async () => {
                          setBusyLessonId(lesson.id);
                          try {
                            await runEcosystemAction(
                              () =>
                                apiClient.autoAssignSubstitute({
                                  lessonId: lesson.id,
                                  substituteTeacherId: teacher.id,
                                  note: `Otomatik öneri ile atandı (${sameBranch ? 'Aynı branş' : 'En düşük ek ders yükü'})`,
                                }),
                              {
                                title: `${teacher.name} İkame Atandı`,
                                description: `${lesson.className} (${lesson.period}. Ders) için öğretmene bildirim gönderildi.`,
                              }
                            );
                          } finally {
                            setBusyLessonId(null);
                          }
                        }}
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        {teacher.name}
                        {sameBranch ? ' ★ Branş' : ` (${subCount} ikame)`}
                      </GlassButton>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </GlassCard>
  );
};

// ============================================================================
// #15: SABAHÇI -> ÖĞLECİ NÖBET DEVİR-TESLİM & GÜNLÜK VUKUAT NOTU
// ============================================================================
export const ShiftHandoverPanel: React.FC = () => {
  const { state, runEcosystemAction } = useApp();
  const [fromShift, setFromShift] = useState<ShiftKind>('morning');
  const [location, setLocation] = useState('Zemin Kat Koridor');
  const [priority, setPriority] = useState<'Normal' | 'Önemli'>('Normal');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    setSaving(true);
    try {
      await runEcosystemAction(
        () =>
          apiClient.createShiftHandover({
            date: getTurkeyTodayIso(),
            fromShift,
            location: location.trim() || 'Genel',
            priority,
            note: note.trim(),
          }),
        { title: 'Nöbet Devir Notu Kaydedildi' }
      );
      setNote('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <GlassCard className="space-y-3.5">
      <div>
        <h3 className="text-sm font-extrabold flex items-center gap-2">
          <ArrowRightLeft className="w-4 h-4 text-[var(--accent-ink)]" />
          Sabahçı → Öğleci Nöbet Devir-Teslim & Vukuat Notu
        </h3>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
          Devre değişiminde kırılan ekipman, lavabo/kapı sorunu veya takip edilmesi gereken durumu sonraki nöbetçi öğretmene devredin; gerekirse tek tıkla İş Emrine çevirin.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
        <div className="md:col-span-2">
          <label className={labelClass}>Devreden Devre</label>
          <select
            value={fromShift}
            onChange={(e) => setFromShift(e.target.value as ShiftKind)}
            className={inputClass}
          >
            <option value="morning">Sabahçı → Öğleci</option>
            <option value="afternoon">Öğleci → Ertesi Gün</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <label className={labelClass}>Nöbet Bölgesi</label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Örn. 2. Kat Koridor"
            className={inputClass}
          />
        </div>
        <div className="md:col-span-2">
          <label className={labelClass}>Öncelik</label>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as 'Normal' | 'Önemli')}
            className={inputClass}
          >
            <option value="Normal">Normal</option>
            <option value="Önemli">Önemli / Acil</option>
          </select>
        </div>
        <div className="md:col-span-5 flex gap-2">
          <input
            type="text"
            required
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Devir notu (örn. 7-B kapı kolu gevşemiş, kontrol edilmeli)..."
            className={inputClass}
          />
          <GlassButton type="submit" variant="primary" disabled={saving}>
            Kaydet
          </GlassButton>
        </div>
      </form>

      {state.shiftHandovers.length === 0 ? (
        <EmptyState
          icon={<ArrowRightLeft className="w-6 h-6" />}
          title="Henüz nöbet devir notu yok"
          description="Sabahçı ve öğleci nöbetçiler arasındaki devir teslim kayıtları burada listelenir."
        />
      ) : (
        <div className="space-y-2">
          {state.shiftHandovers.slice(0, 12).map((h) => (
            <div
              key={h.id}
              className={`p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                h.priority === 'Önemli'
                  ? 'border-amber-500/40 bg-amber-500/8'
                  : 'glass-pill border-[var(--border-glass)]'
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <GlassBadge variant={h.fromShift === 'morning' ? 'info' : 'lime'}>
                    {h.fromShift === 'morning' ? 'Sabahçı → Öğleci' : 'Öğleci → Ertesi Gün'}
                  </GlassBadge>
                  <GlassBadge variant={h.priority === 'Önemli' ? 'warning' : 'default'}>
                    {h.location}
                  </GlassBadge>
                  {h.acknowledgedByName && (
                    <GlassBadge variant="success">Teslim Alan: {h.acknowledgedByName}</GlassBadge>
                  )}
                  {h.convertedWorkOrderId && (
                    <GlassBadge variant="info">İş Emrine Dönüştürüldü</GlassBadge>
                  )}
                </div>
                <p className="text-xs font-semibold">{h.note}</p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {h.authorName} • {formatRelativeTime(h.createdAt)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {!h.acknowledgedByName && (
                  <GlassButton
                    size="sm"
                    variant="primary"
                    onClick={() =>
                      runEcosystemAction(() => apiClient.acknowledgeShiftHandover(h.id), {
                        title: 'Devir Notu Teslim Alındı',
                      })
                    }
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Teslim Aldım
                  </GlassButton>
                )}
                {!h.convertedWorkOrderId && (
                  <GlassButton
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      runEcosystemAction(() => apiClient.convertHandoverToWorkOrder(h.id), {
                        title: 'Arıza & İş Emrine Dönüştürüldü',
                      })
                    }
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    İş Emri Aç
                  </GlassButton>
                )}
                <GlassButton
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    runEcosystemAction(() => apiClient.deleteShiftHandover(h.id), {
                      title: 'Devir Notu Silindi',
                    })
                  }
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </GlassButton>
              </div>
            </div>
          ))}
        </div>
      )}
    </GlassCard>
  );
};
