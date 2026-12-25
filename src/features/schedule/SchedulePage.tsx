import React, { useMemo, useState } from 'react';
import { CalendarDays, MapPin, UserCheck, UserX } from 'lucide-react';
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
import { DayOfWeek, LessonSlot } from '@/types';
import { getTodayTurkishDay } from '@/utils/format';
import { canAssignSubstitution } from '@/utils/rbac';

const DAYS: DayOfWeek[] = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];

export const SchedulePage: React.FC = () => {
  const { state, currentUser, assignSubstitution } = useApp();
  const [tab, setTab] = useState<'lessons' | 'duties'>('lessons');
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(() => getTodayTurkishDay());
  const [teacherFilter, setTeacherFilter] = useState<string>('all');
  const [subModalLesson, setSubModalLesson] = useState<LessonSlot | null>(null);
  const [subNote, setSubNote] = useState('');

  if (!currentUser) return null;

  const canSub = canAssignSubstitution(currentUser);
  const teachers = useMemo(
    () => state.users.filter((u) => u.role === 'teacher'),
    [state.users]
  );

  const dayLessons = useMemo(() => {
    return state.lessons
      .filter((l) => l.day === selectedDay)
      .filter((l) => {
        if (teacherFilter === 'mine') {
          return l.teacherId === currentUser.id || l.substituteTeacherId === currentUser.id;
        }
        if (teacherFilter !== 'all') {
          return l.teacherId === teacherFilter || l.substituteTeacherId === teacherFilter;
        }
        return true;
      })
      .sort((a, b) => a.period - b.period);
  }, [state.lessons, selectedDay, teacherFilter, currentUser.id]);

  const dayDuties = useMemo(
    () => state.duties.filter((d) => d.day === selectedDay),
    [state.duties, selectedDay]
  );

  // Available teachers for a given lesson (not teaching in same day & period)
  const availableTeachers = useMemo(() => {
    if (!subModalLesson) return [];
    const busyIds = new Set(
      state.lessons
        .filter((l) => l.day === subModalLesson.day && l.period === subModalLesson.period)
        .flatMap((l) => [l.teacherId, l.substituteTeacherId].filter(Boolean) as string[])
    );
    return teachers.filter((t) => t.id !== subModalLesson.teacherId && !busyIds.has(t.id));
  }, [subModalLesson, state.lessons, teachers]);

  const getUserName = (id?: string) => state.users.find((u) => u.id === id)?.name || '—';

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl glass-pill self-start">
          <button
            type="button"
            onClick={() => setTab('lessons')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              tab === 'lessons'
                ? 'bg-[#CCFF00] text-[#0A0A0A]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Ders Programı & İkame
          </button>
          <button
            type="button"
            onClick={() => setTab('duties')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              tab === 'duties'
                ? 'bg-[#CCFF00] text-[#0A0A0A]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Nöbet Çizelgesi
          </button>
        </div>

        {tab === 'lessons' && (
          <select
            value={teacherFilter}
            onChange={(e) => setTeacherFilter(e.target.value)}
            className={`${inputClass} sm:w-64`}
          >
            <option value="all">Tüm Öğretmenler</option>
            {currentUser.role === 'teacher' && (
              <option value="mine">Sadece Benim Derslerim</option>
            )}
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.branch})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Day Pills */}
      <div className="flex flex-wrap gap-2">
        {DAYS.map((day) => {
          const active = selectedDay === day;
          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                active
                  ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00]'
                  : 'glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>

      {/* LESSONS VIEW */}
      {tab === 'lessons' && (
        <>
          {dayLessons.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="w-5 h-5" />}
              title="Ders kaydı bulunamadı"
              description="Seçilen gün ve öğretmen filtresi için tanımlı ders saati yok."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {dayLessons.map((lesson) => {
                const teacher = state.users.find((u) => u.id === lesson.teacherId);
                const sub = lesson.substituteTeacherId
                  ? state.users.find((u) => u.id === lesson.substituteTeacherId)
                  : null;
                const isMySub = lesson.substituteTeacherId === currentUser.id;

                return (
                  <GlassCard key={lesson.id} highlighted={Boolean(sub) || isMySub}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-[#CCFF00] text-[#0A0A0A] font-extrabold text-sm flex items-center justify-center shrink-0">
                          {lesson.period}.
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-extrabold">{lesson.className}</span>
                            <span className="text-xs text-[var(--text-secondary)]">•</span>
                            <span className="text-sm font-semibold truncate">{lesson.subject}</span>
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                            {lesson.timeRange} • Derslik {lesson.room}
                          </p>
                          <p className="text-xs font-medium mt-1.5">
                            Asıl Öğretmen:{' '}
                            <span className={sub ? 'line-through opacity-60' : 'font-bold'}>
                              {teacher?.name}
                            </span>
                          </p>
                          {sub && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <GlassBadge variant="lime">İKAME: {sub.name}</GlassBadge>
                              {lesson.substitutionNote && (
                                <span className="text-[11px] text-[var(--text-secondary)]">
                                  {lesson.substitutionNote}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {canSub && (
                        <GlassButton
                          size="sm"
                          variant={sub ? 'outline' : 'secondary'}
                          className="shrink-0 whitespace-nowrap"
                          onClick={() => {
                            setSubModalLesson(lesson);
                            setSubNote(lesson.substitutionNote || '');
                          }}
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          {sub ? 'Değiştir' : 'İkame Ata'}
                        </GlassButton>
                      )}
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* DUTIES VIEW */}
      {tab === 'duties' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {dayDuties.length === 0 ? (
            <div className="col-span-full">
              <EmptyState
                icon={<MapPin className="w-5 h-5" />}
                title="Nöbet kaydı yok"
                description="Bu gün için nöbet listesi boş."
              />
            </div>
          ) : (
            dayDuties.map((duty) => {
              const isMine = duty.userId === currentUser.id;
              return (
                <GlassCard key={duty.id} highlighted={isMine}>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <GlassBadge variant={isMine ? 'lime' : 'outline'}>
                      {isMine ? 'Benim Nöbetim' : duty.roleLabel}
                    </GlassBadge>
                    <span className="text-xs text-[var(--text-secondary)]">{duty.timeRange}</span>
                  </div>
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">{duty.location}</h4>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    Görevli: <span className="font-semibold text-[var(--text-primary)]">{getUserName(duty.userId)}</span>
                  </p>
                </GlassCard>
              );
            })
          )}
        </div>
      )}

      {/* SUBSTITUTION MODAL (1-CLICK ASSIGN) */}
      <GlassModal
        open={Boolean(subModalLesson)}
        onClose={() => setSubModalLesson(null)}
        title="Boş Ders / İkame Öğretmen Ata"
        subtitle={
          subModalLesson
            ? `${subModalLesson.day} • ${subModalLesson.period}. Ders • ${subModalLesson.className} ${subModalLesson.subject}`
            : ''
        }
      >
        {subModalLesson && (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>İkame Nedeni / Not (Opsiyonel)</label>
              <input
                type="text"
                value={subNote}
                onChange={(e) => setSubNote(e.target.value)}
                placeholder="Örn: Raporlu / İlçe toplantısı"
                className={inputClass}
              />
            </div>

            {subModalLesson.substituteTeacherId && (
              <div className="flex items-center justify-between p-3 rounded-2xl glass-pill border-[#CCFF00]">
                <div className="text-xs">
                  <span className="text-[var(--text-secondary)]">Mevcut İkame: </span>
                  <span className="font-bold">{getUserName(subModalLesson.substituteTeacherId)}</span>
                </div>
                <GlassButton
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    assignSubstitution(subModalLesson.id, undefined);
                    setSubModalLesson(null);
                  }}
                >
                  <UserX className="w-3.5 h-3.5" />
                  Kaldır
                </GlassButton>
              </div>
            )}

            <div>
              <p className="text-xs font-bold mb-2">
                Bu Ders Saatinde Müsait Öğretmenler ({availableTeachers.length})
              </p>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {availableTeachers.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-2xl glass-pill"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{t.name}</p>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">
                        {t.branch}
                      </p>
                    </div>
                    <GlassButton
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        assignSubstitution(subModalLesson.id, t.id, subNote);
                        setSubModalLesson(null);
                      }}
                    >
                      Tek Tıkla Ata
                    </GlassButton>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </GlassModal>
    </div>
  );
};
