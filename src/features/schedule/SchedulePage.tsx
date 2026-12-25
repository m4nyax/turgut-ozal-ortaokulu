import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  FileSpreadsheet,
  GraduationCap,
  MapPin,
  Plus,
  Printer,
  QrCode,
  Trash2,
  Upload,
  UserCheck,
  UserX,
} from 'lucide-react';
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
import { DayOfWeek, LessonSlot } from '@/types';
import { formatRelativeTime, getTodayTurkishDay } from '@/utils/format';
import { hasPermission } from '@/utils/rbac';

const DAYS: DayOfWeek[] = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];

export const SchedulePage: React.FC = () => {
  const {
    state,
    currentUser,
    createLesson,
    importLessons,
    deleteLesson,
    assignSubstitution,
    createDuty,
    deleteDuty,
    createDutyLog,
    createDykCourse,
    deleteDykCourse,
    notify,
  } = useApp();

  const [tab, setTab] = useState<'lessons' | 'duties' | 'dyk' | 'substitutions'>('lessons');
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(() => getTodayTurkishDay());
  const [teacherFilter, setTeacherFilter] = useState<string>('all');
  const [subModalLesson, setSubModalLesson] = useState<LessonSlot | null>(null);
  const [subNote, setSubNote] = useState('');

  // Create Lesson modal
  const [addLessonOpen, setAddLessonOpen] = useState(false);
  const [lDay, setLDay] = useState<DayOfWeek>('Pazartesi');
  const [lPeriod, setLPeriod] = useState('1');
  const [lTime, setLTime] = useState('08:30 - 09:10');
  const [lClass, setLClass] = useState('');
  const [lSubject, setLSubject] = useState('');
  const [lTeacher, setLTeacher] = useState('');
  const [lRoom, setLRoom] = useState('');

  // Bilsa / Progmatic CSV Import modal
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [replaceExisting, setReplaceExisting] = useState(false);

  // Create Duty modal & Duty End-of-Day Log modal
  const [addDutyOpen, setAddDutyOpen] = useState(false);
  const [dDay, setDDay] = useState<DayOfWeek>('Pazartesi');
  const [dLoc, setDLoc] = useState('');
  const [dTime, setDTime] = useState('08:00 - 15:30');
  const [dUser, setDUser] = useState('');
  const [dRole, setDRole] = useState('Nöbetçi Öğretmen');

  const [dutyLogOpen, setDutyLogOpen] = useState(false);
  const [logLocation, setLogLocation] = useState('');
  const [logStatus, setLogStatus] = useState<'ok' | 'issue'>('ok');
  const [logNote, setLogNote] = useState('');

  // QR Modal for Duty Check-in
  const [qrModal, setQrModal] = useState<{ open: boolean; label: string; targetId?: string }>({
    open: false,
    label: '',
  });

  // DYK modal
  const [dykOpen, setDykOpen] = useState(false);
  const [dykTitle, setDykTitle] = useState('');
  const [dykGrade, setDykGrade] = useState('8. Sınıf (LGS)');
  const [dykDay, setDykDay] = useState('Cumartesi');
  const [dykTime, setDykTime] = useState('09:00 - 10:30');
  const [dykRoom, setDykRoom] = useState('');
  const [dykTeacher, setDykTeacher] = useState('');

  if (!currentUser) return null;

  const canSchedule = hasPermission(currentUser, 'schedule_manage', state.rolePermissions);
  const canDuty = hasPermission(currentUser, 'duty_manage', state.rolePermissions);
  const canQr = hasPermission(currentUser, 'qr_manage', state.rolePermissions);

  const teachers = useMemo(
    () => state.users.filter((u) => u.active && (u.role === 'teacher' || u.role === 'admin' || u.role === 'principal')),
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

  const availableTeachers = useMemo(() => {
    if (!subModalLesson) return [];
    const busyIds = new Set(
      state.lessons
        .filter((l) => l.day === subModalLesson.day && l.period === subModalLesson.period)
        .flatMap((l) => [l.teacherId, l.substituteTeacherId].filter(Boolean) as string[])
    );
    return teachers.filter((t) => t.id !== subModalLesson.teacherId && !busyIds.has(t.id));
  }, [subModalLesson, state.lessons, teachers]);

  // Monthly Substitution / Ek Ders Summary
  const substitutionSummary = useMemo(() => {
    const subs = state.lessons.filter((l) => Boolean(l.substituteTeacherId));
    const counts: Record<string, { teacherName: string; count: number; details: string[] }> = {};
    subs.forEach((l) => {
      const tid = l.substituteTeacherId!;
      const tName = state.users.find((u) => u.id === tid)?.name || 'Öğretmen';
      if (!counts[tid]) counts[tid] = { teacherName: tName, count: 0, details: [] };
      counts[tid].count += 1;
      counts[tid].details.push(`${l.day} ${l.period}. Ders (${l.className} ${l.subject})`);
    });
    return Object.values(counts).sort((a, b) => b.count - a.count);
  }, [state.lessons, state.users]);

  const getUserName = (id?: string) => state.users.find((u) => u.id === id)?.name || '—';

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lClass.trim() || !lSubject.trim() || !lTeacher) return;
    await createLesson({
      day: lDay,
      period: Number(lPeriod) || 1,
      timeRange: lTime,
      className: lClass,
      subject: lSubject,
      teacherId: lTeacher,
      room: lRoom || '-',
    });
    setLClass('');
    setLSubject('');
    setLRoom('');
    setAddLessonOpen(false);
  };

  // Bilsa / Progmatic CSV parser: Gün;SaatNo;SaatAralığı;Şube;Ders;ÖğretmenAdı;Derslik
  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: Parameters<typeof importLessons>[0] = [];

    for (const line of lines) {
      if (line.toLowerCase().startsWith('gün') || line.toLowerCase().startsWith('gun')) continue;
      const cols = line.split(/[;,]/).map((c) => c.trim().replace(/^"|"$/g, ''));
      if (cols.length < 5) continue;
      const [dayRaw, periodRaw, timeRange, cls, subject, teacherName, room] = cols;
      const day = (DAYS.find((d) => d.toLowerCase() === dayRaw.toLowerCase()) || 'Pazartesi') as DayOfWeek;
      const matchedTeacher = state.users.find(
        (u) => teacherName && u.name.toLowerCase().includes(teacherName.toLowerCase())
      );
      parsed.push({
        day,
        period: Number(periodRaw) || 1,
        timeRange: timeRange || '08:30 - 09:10',
        className: cls,
        subject,
        teacherId: matchedTeacher?.id || teachers[0]?.id || currentUser.id,
        room: room || '-',
      });
    }

    if (parsed.length === 0) {
      notify('Geçerli satır bulunamadı', 'Format: Pazartesi;1;08:30 - 09:10;8-A;Matematik;Ad Soyad;201');
      return;
    }
    await importLessons(parsed, replaceExisting);
    setCsvText('');
    setImportOpen(false);
  };

  const exportSubstitutionsCsv = () => {
    const rows = [
      ['Öğretmen', 'Toplam İkame (Ek Ders) Saati', 'Detaylar'],
      ...substitutionSummary.map((s) => [s.teacherName, String(s.count), s.details.join(' | ')]),
    ];
    const csv = '\uFEFF' + rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Aylik_Ikame_Ek_Ders_Ozeti.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'lessons', label: 'Ders Programı' },
              { id: 'duties', label: 'Nöbet & Defter' },
              { id: 'dyk', label: `DYK / Etüt (${state.dykCourses.length})` },
              { id: 'substitutions', label: `Aylık İkame Özeti (${substitutionSummary.reduce((s, x) => s + x.count, 0)})` },
            ] as { id: typeof tab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                tab === t.id
                  ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00]'
                  : 'glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {tab === 'lessons' && canSchedule && (
            <>
              <GlassButton size="sm" variant="secondary" onClick={() => setImportOpen(true)}>
                <Upload className="w-3.5 h-3.5" /> Bilsa / CSV İçe Aktar
              </GlassButton>
              <GlassButton size="sm" variant="primary" onClick={() => setAddLessonOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> Ders Ekle
              </GlassButton>
            </>
          )}
          {tab === 'duties' && (
            <>
              <GlassButton size="sm" variant="secondary" onClick={() => setDutyLogOpen(true)}>
                <CheckCircle2 className="w-3.5 h-3.5" /> Gün Sonu Onayı
              </GlassButton>
              <GlassButton size="sm" variant="secondary" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" /> Haftalık PDF
              </GlassButton>
              {canDuty && (
                <GlassButton size="sm" variant="primary" onClick={() => setAddDutyOpen(true)}>
                  <Plus className="w-3.5 h-3.5" /> Nöbet Ekle
                </GlassButton>
              )}
            </>
          )}
          {tab === 'dyk' && canSchedule && (
            <GlassButton size="sm" variant="primary" onClick={() => setDykOpen(true)}>
              <Plus className="w-3.5 h-3.5" /> DYK Kursu Ekle
            </GlassButton>
          )}
          {tab === 'substitutions' && (
            <GlassButton size="sm" variant="primary" onClick={exportSubstitutionsCsv}>
              <FileSpreadsheet className="w-3.5 h-3.5" /> Excel / CSV Dışa Aktar
            </GlassButton>
          )}
        </div>
      </div>

      {/* Day Pills for Lessons & Duties */}
      {(tab === 'lessons' || tab === 'duties') && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {DAYS.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                  selectedDay === day
                    ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00]'
                    : 'glass-pill text-[var(--text-secondary)]'
                }`}
              >
                {day}
              </button>
            ))}
          </div>

          {tab === 'lessons' && (
            <select
              value={teacherFilter}
              onChange={(e) => setTeacherFilter(e.target.value)}
              className={`${inputClass} sm:w-64`}
            >
              <option value="all">Tüm Öğretmenler</option>
              <option value="mine">Sadece Benim Derslerim</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} {t.branch ? `(${t.branch})` : ''}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* TAB 1: LESSONS */}
      {tab === 'lessons' && (
        <>
          {dayLessons.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="w-5 h-5" />}
              title="Ders kaydı bulunamadı"
              description="Yetkili idareci 'Ders Ekle' veya 'Bilsa / CSV İçe Aktar' ile haftalık programı oluşturabilir."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {dayLessons.map((lesson) => {
                const sub = lesson.substituteTeacherId
                  ? state.users.find((u) => u.id === lesson.substituteTeacherId)
                  : null;
                return (
                  <GlassCard key={lesson.id} highlighted={Boolean(sub)}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-[#CCFF00] text-[#0A0A0A] font-extrabold text-sm flex items-center justify-center shrink-0">
                          {lesson.period}.
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold truncate">
                            {lesson.className} • {lesson.subject}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                            {lesson.timeRange} • Derslik {lesson.room}
                          </p>
                          <p className="text-xs font-medium mt-1">
                            Öğretmen:{' '}
                            <span className={sub ? 'line-through opacity-60' : 'font-bold'}>
                              {getUserName(lesson.teacherId)}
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

                      {canSchedule && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <GlassButton
                            size="sm"
                            variant={sub ? 'outline' : 'secondary'}
                            className="whitespace-nowrap"
                            onClick={() => {
                              setSubModalLesson(lesson);
                              setSubNote(lesson.substitutionNote || '');
                            }}
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            {sub ? 'Değiştir' : 'İkame Ata'}
                          </GlassButton>
                          <button
                            type="button"
                            onClick={() => deleteLesson(lesson.id)}
                            aria-label="Dersi Sil"
                            className="p-1.5 rounded-xl glass-pill hover:border-[#CCFF00] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 2: DUTIES & DUTY LOGS (WITH QR CHECK-IN + PRINTABLE WEEKLY PDF) */}
      {tab === 'duties' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {dayDuties.length === 0 ? (
              <div className="col-span-full">
                <EmptyState
                  icon={<MapPin className="w-5 h-5" />}
                  title="Nöbet kaydı yok"
                  description="Nöbet sorumlusu 'Nöbet Ekle' butonuyla kat, bahçe ve kapı nöbetlerini ekleyebilir."
                />
              </div>
            ) : (
              dayDuties.map((duty) => (
                <GlassCard key={duty.id} highlighted={duty.userId === currentUser.id}>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <GlassBadge variant={duty.userId === currentUser.id ? 'lime' : 'outline'}>
                      {duty.roleLabel}
                    </GlassBadge>
                    <span className="text-xs text-[var(--text-secondary)]">{duty.timeRange}</span>
                  </div>
                  <h4 className="text-sm font-bold">{duty.location}</h4>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    Görevli: <strong className="text-[var(--text-primary)]">{getUserName(duty.userId)}</strong>
                  </p>
                  <div className="no-print mt-3 pt-2.5 border-t border-[var(--border-glass)] flex items-center justify-between gap-2">
                    {canQr ? (
                      <GlassButton
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setQrModal({ open: true, label: `${duty.day} • ${duty.location}`, targetId: duty.id })
                        }
                      >
                        <QrCode className="w-3.5 h-3.5" /> QR Noktası
                      </GlassButton>
                    ) : (
                      <span />
                    )}
                    {canDuty && (
                      <button
                        type="button"
                        onClick={() => deleteDuty(duty.id)}
                        aria-label="Nöbeti Sil"
                        className="p-1.5 rounded-xl glass-pill cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </GlassCard>
              ))
            )}
          </div>

          {/* Nöbet Defteri Gün Sonu Onay Kayıtları */}
          <GlassCard>
            <h3 className="text-sm font-bold mb-3">Nöbet Defteri Gün Sonu Onayları</h3>
            {state.dutyLogs.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Henüz nöbet sonu onayı girilmedi. Nöbetçi öğretmenler “Gün Sonu Onayı” veya QR kod
                okutarak nöbet teslimini kaydedebilir.
              </p>
            ) : (
              <div className="space-y-2">
                {state.dutyLogs.map((log) => (
                  <div key={log.id} className="p-3 rounded-2xl glass-pill flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                        <GlassBadge variant={log.status === 'Sorunsuz Tamamlandı' ? 'lime' : 'inverted'}>
                          {log.status}
                        </GlassBadge>
                        {log.qrVerified && <GlassBadge variant="outline">QR Onaylı</GlassBadge>}
                        <span className="font-bold">{log.location}</span>
                      </div>
                      <p className="text-[var(--text-secondary)]">
                        {log.userName} {log.note ? `— ${log.note}` : ''}
                      </p>
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {formatRelativeTime(log.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </div>
      )}

      {/* TAB 3: DYK / ETÜT */}
      {tab === 'dyk' && (
        <>
          {state.dykCourses.length === 0 ? (
            <EmptyState
              icon={<GraduationCap className="w-5 h-5" />}
              title="DYK / Etüt kursu eklenmedi"
              description="8. sınıf LGS hazırlık ve diğer DYK kurs programlarını buradan tanımlayıp senkronize edebilirsiniz."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {state.dykCourses.map((c) => (
                <GlassCard key={c.id}>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <GlassBadge variant="lime">{c.grade}</GlassBadge>
                    {canSchedule && (
                      <button
                        type="button"
                        onClick={() => deleteDykCourse(c.id)}
                        aria-label="DYK Sil"
                        className="p-1.5 rounded-xl glass-pill cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <h4 className="text-sm font-extrabold">{c.title}</h4>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    {c.day} • {c.timeRange} • Derslik {c.room}
                  </p>
                  <p className="text-xs font-semibold mt-1.5">Öğretmen: {getUserName(c.teacherId)}</p>
                </GlassCard>
              ))}
            </div>
          )}
        </>
      )}

      {/* TAB 4: MONTHLY SUBSTITUTION SUMMARY */}
      {tab === 'substitutions' && (
        <GlassCard>
          <h3 className="text-sm font-bold mb-3">Aylık Boş Ders İkame / Ek Ders Özeti</h3>
          {substitutionSummary.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              Henüz kayıtlı boş ders ikame ataması bulunmuyor.
            </p>
          ) : (
            <div className="space-y-2.5">
              {substitutionSummary.map((row, idx) => (
                <div key={idx} className="p-3.5 rounded-2xl glass-pill flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold">{row.teacherName}</p>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {row.details.join(' • ')}
                    </p>
                  </div>
                  <GlassBadge variant="lime">{row.count} Saat Ek Ders</GlassBadge>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      )}

      {/* ADD LESSON MODAL */}
      <GlassModal open={addLessonOpen} onClose={() => setAddLessonOpen(false)} title="Ders Programına Ders Ekle">
        <form onSubmit={handleAddLesson} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Gün</label>
              <select value={lDay} onChange={(e) => setLDay(e.target.value as DayOfWeek)} className={inputClass}>
                {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Ders Saati (1-8)</label>
              <input type="number" min={1} max={10} value={lPeriod} onChange={(e) => setLPeriod(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Saat Aralığı</label>
              <input type="text" value={lTime} onChange={(e) => setLTime(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Şube</label>
              <input type="text" required value={lClass} onChange={(e) => setLClass(e.target.value)} placeholder="8-A" className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Ders</label>
              <input type="text" required value={lSubject} onChange={(e) => setLSubject(e.target.value)} placeholder="Matematik" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Derslik</label>
              <input type="text" value={lRoom} onChange={(e) => setLRoom(e.target.value)} placeholder="201" className={inputClass} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Öğretmen</label>
            <select required value={lTeacher} onChange={(e) => setLTeacher(e.target.value)} className={inputClass}>
              <option value="">Öğretmen Seçin...</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setAddLessonOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary">Kaydet</GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* BILSA / PROGMATIC CSV IMPORT MODAL */}
      <GlassModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Bilsa / Progmatic CSV Toplu İçe Aktar"
        subtitle="Excel veya Bilsa çıktısını yapıştırın (Gün;SaatNo;SaatAralığı;Şube;Ders;Öğretmen;Derslik)"
      >
        <form onSubmit={handleCsvImport} className="space-y-3.5">
          <textarea
            rows={6}
            required
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={'Pazartesi;1;08:30 - 09:10;8-A;Türkçe;Ahmet Yılmaz;201\nPazartesi;2;09:20 - 10:00;7-B;Matematik;Ayşe Kaya;108'}
            className={inputClass}
          />
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={replaceExisting}
              onChange={(e) => setReplaceExisting(e.target.checked)}
            />
            <span>Mevcut ders programını temizleyip yerine bunu yaz</span>
          </label>
          <div className="flex justify-end gap-2">
            <GlassButton type="button" variant="ghost" onClick={() => setImportOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary">İçe Aktar</GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* ADD DUTY MODAL */}
      <GlassModal open={addDutyOpen} onClose={() => setAddDutyOpen(false)} title="Yeni Nöbet Noktası Ekle">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!dLoc.trim() || !dUser) return;
            await createDuty({ day: dDay, location: dLoc, timeRange: dTime, userId: dUser, roleLabel: dRole });
            setDLoc('');
            setAddDutyOpen(false);
          }}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Gün</label>
              <select value={dDay} onChange={(e) => setDDay(e.target.value as DayOfWeek)} className={inputClass}>
                {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Saat Aralığı</label>
              <input type="text" value={dTime} onChange={(e) => setDTime(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Nöbet Yeri</label>
            <input type="text" required value={dLoc} onChange={(e) => setDLoc(e.target.value)} placeholder="Örn: 1. Kat Koridor / Bahçe" className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Görevli Personel</label>
            <select required value={dUser} onChange={(e) => setDUser(e.target.value)} className={inputClass}>
              <option value="">Personel Seçin...</option>
              {state.users.filter((u) => u.active).map((u) => <option key={u.id} value={u.id}>{u.name} ({u.title})</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass}>Görev Etiketi</label>
            <input type="text" value={dRole} onChange={(e) => setDRole(e.target.value)} className={inputClass} />
          </div>
          <div className="flex justify-end gap-2">
            <GlassButton type="button" variant="ghost" onClick={() => setAddDutyOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary">Kaydet</GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* DUTY END-OF-DAY LOG MODAL */}
      <GlassModal open={dutyLogOpen} onClose={() => setDutyLogOpen(false)} title="Nöbet Defteri Gün Sonu Onayı">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!logLocation.trim()) return;
            await createDutyLog({ location: logLocation, status: logStatus, note: logNote });
            setLogLocation('');
            setLogNote('');
            setDutyLogOpen(false);
          }}
          className="space-y-3.5"
        >
          <div>
            <label className={labelClass}>Nöbet Yeri</label>
            <input type="text" required value={logLocation} onChange={(e) => setLogLocation(e.target.value)} placeholder="Örn: Zemin Kat / Bahçe" className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Durum</label>
            <select value={logStatus} onChange={(e) => setLogStatus(e.target.value as 'ok' | 'issue')} className={inputClass}>
              <option value="ok">Nöbet Sorunsuz Tamamlandı</option>
              <option value="issue">Olay / Eksik Bildirimi Var</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Not (Opsiyonel)</label>
            <textarea rows={3} value={logNote} onChange={(e) => setLogNote(e.target.value)} placeholder="Varsa olay veya eksik notu..." className={inputClass} />
          </div>
          <div className="flex justify-end gap-2">
            <GlassButton type="button" variant="ghost" onClick={() => setDutyLogOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary">Deftere İşle</GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* ADD DYK COURSE MODAL */}
      <GlassModal open={dykOpen} onClose={() => setDykOpen(false)} title="Yeni DYK / Etüt Kursu">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!dykTitle.trim() || !dykTeacher) return;
            await createDykCourse({
              title: dykTitle,
              grade: dykGrade,
              day: dykDay,
              timeRange: dykTime,
              room: dykRoom || '-',
              teacherId: dykTeacher,
            });
            setDykTitle('');
            setDykRoom('');
            setDykOpen(false);
          }}
          className="space-y-3.5"
        >
          <div>
            <label className={labelClass}>Kurs Adı</label>
            <input type="text" required value={dykTitle} onChange={(e) => setDykTitle(e.target.value)} placeholder="Örn: LGS Matematik Destekleme" className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Sınıf Düzeyi</label>
              <input type="text" value={dykGrade} onChange={(e) => setDykGrade(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Gün</label>
              <input type="text" value={dykDay} onChange={(e) => setDykDay(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Saat</label>
              <input type="text" value={dykTime} onChange={(e) => setDykTime(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Derslik</label>
              <input type="text" value={dykRoom} onChange={(e) => setDykRoom(e.target.value)} placeholder="201" className={inputClass} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Öğretmen</label>
            <select required value={dykTeacher} onChange={(e) => setDykTeacher(e.target.value)} className={inputClass}>
              <option value="">Öğretmen Seçin...</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <GlassButton type="button" variant="ghost" onClick={() => setDykOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary">Kaydet</GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* SUBSTITUTION MODAL */}
      <GlassModal
        open={Boolean(subModalLesson)}
        onClose={() => setSubModalLesson(null)}
        title="Boş Ders / İkame Öğretmen Ata"
        subtitle={subModalLesson ? `${subModalLesson.day} • ${subModalLesson.period}. Ders • ${subModalLesson.className} ${subModalLesson.subject}` : ''}
      >
        {subModalLesson && (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>İkame Nedeni / Not</label>
              <input type="text" value={subNote} onChange={(e) => setSubNote(e.target.value)} placeholder="Örn: Raporlu / Seminer" className={inputClass} />
            </div>
            {subModalLesson.substituteTeacherId && (
              <div className="flex items-center justify-between p-3 rounded-2xl glass-pill border-[#CCFF00]">
                <span className="text-xs font-bold">Mevcut: {getUserName(subModalLesson.substituteTeacherId)}</span>
                <GlassButton size="sm" variant="outline" onClick={async () => { await assignSubstitution(subModalLesson.id, undefined); setSubModalLesson(null); }}>
                  <UserX className="w-3.5 h-3.5" /> Kaldır
                </GlassButton>
              </div>
            )}
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {availableTeachers.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2 p-3 rounded-2xl glass-pill">
                  <div>
                    <p className="text-xs font-bold">{t.name}</p>
                    <p className="text-[11px] text-[var(--text-secondary)]">{t.branch || t.title}</p>
                  </div>
                  <GlassButton size="sm" variant="primary" onClick={async () => { await assignSubstitution(subModalLesson.id, t.id, subNote); setSubModalLesson(null); }}>
                    Tek Tıkla Ata
                  </GlassButton>
                </div>
              ))}
            </div>
          </div>
        )}
      </GlassModal>

      {/* QR DUTY CHECK-IN MODAL */}
      <QrActionModal
        open={qrModal.open}
        onClose={() => setQrModal({ open: false, label: '' })}
        initialMode="generate"
        kind="duty_checkin"
        targetId={qrModal.targetId}
        defaultLabel={qrModal.label}
      />
    </div>
  );
};
