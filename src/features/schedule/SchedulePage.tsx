import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileSpreadsheet,
  GraduationCap,
  LayoutGrid,
  List,
  MapPin,
  Plus,
  Printer,
  QrCode,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  Wand2,
} from 'lucide-react';
import { QrActionModal } from '@/components/qr/QrActionModal';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassModal,
  SegmentedRail,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { AutoSubstitutePanel, ShiftHandoverPanel } from '@/features/schedule/ScheduleProWidgets';
import { ScheduleStudioTab } from '@/features/schedule/ScheduleStudioTab';
import { AttendanceModal, AttendanceModalTarget } from '@/features/students/AttendanceModal';
import { StudentQuickSlipModal } from '@/features/students/StudentQuickSlipModal';
import { DayOfWeek, LessonSlot, ShiftKind } from '@/types';
import { formatRelativeTime, getTodayTurkishDay } from '@/utils/format';
import { buildQrDeepLink, printQrPostersA4, QR_KIND_INSTRUCTIONS } from '@/utils/qrPrint';
import { hasPermission } from '@/utils/rbac';

const DAYS: DayOfWeek[] = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];
const DEFAULT_DUTY_ZONES = [
  'Zemin Kat Koridor',
  '1. Kat Koridor',
  '2. Kat Koridor',
  'Ön Bahçe & Ana Kapı',
  'Arka Bahçe',
  'Kantin / Yemekhane',
];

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
    ensureQrTokensBatch,
    confirmAction,
    notify,
  } = useApp();

  const [tab, setTab] = useState<'lessons' | 'studio' | 'duties' | 'dyk' | 'substitutions'>('lessons');
  const [studioDirty, setStudioDirty] = useState(false);
  const [lessonLayout, setLessonLayout] = useState<'daily' | 'matrix'>('daily');
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(() => getTodayTurkishDay());
  const [shiftFilter, setShiftFilter] = useState<'all' | ShiftKind>('all');
  const [teacherFilter, setTeacherFilter] = useState<string>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);

  const handleTabSwitch = async (next: 'lessons' | 'studio' | 'duties' | 'dyk' | 'substitutions') => {
    if (next === tab) return;
    if (tab === 'studio' && studioDirty) {
      const ok = await confirmAction({
        title: 'Kaydedilmemiş Program Değişiklikleri',
        message: 'Program Stüdyosu içinde henüz yayınlanmamış değişiklikleriniz var. Sekmeden ayrılırsanız bu taslak kaybolacaktır. Yine de ayrılmak istiyor musunuz?',
        confirmLabel: 'Kaydetmeden Ayrıl',
        danger: true,
      });
      if (!ok) return;
      setStudioDirty(false);
    }
    setTab(next);
  };
  const [attendanceTarget, setAttendanceTarget] = useState<AttendanceModalTarget | null>(null);
  const [slipModalOpen, setSlipModalOpen] = useState(false);
  const [subModalLesson, setSubModalLesson] = useState<LessonSlot | null>(null);
  const [subNote, setSubNote] = useState('');

  // Create Lesson modal
  const [addLessonOpen, setAddLessonOpen] = useState(false);
  const [lDay, setLDay] = useState<DayOfWeek>('Pazartesi');
  const [lShift, setLShift] = useState<ShiftKind>('morning');
  const [lPeriod, setLPeriod] = useState('1');
  const [lTime, setLTime] = useState('07:50 - 08:30');
  const [lClass, setLClass] = useState('');
  const [lSubject, setLSubject] = useState('');
  const [lTeacher, setLTeacher] = useState('');
  const [lRoom, setLRoom] = useState('');

  // Bilsa / Progmatic CSV & Excel Import modal
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [replaceExisting, setReplaceExisting] = useState(false);

  // Create Duty modal & Duty End-of-Day Log modal
  const [addDutyOpen, setAddDutyOpen] = useState(false);
  const [dDay, setDDay] = useState<DayOfWeek>('Pazartesi');
  const [dShift, setDShift] = useState<ShiftKind>('morning');
  const [dLoc, setDLoc] = useState('');
  const [dTime, setDTime] = useState('07:40 - 13:40');
  const [dUser, setDUser] = useState('');
  const [dRole, setDRole] = useState('Nöbetçi Öğretmen');

  const [dutyLogOpen, setDutyLogOpen] = useState(false);
  const [logLocation, setLogLocation] = useState('');
  const [logStatus, setLogStatus] = useState<'ok' | 'issue'>('ok');
  const [logNote, setLogNote] = useState('');

  // QR Modal for Duty Check-in (Generate wall poster OR Verify teacher scan)
  const [qrModal, setQrModal] = useState<{
    open: boolean;
    mode?: 'generate' | 'verify';
    label: string;
    locationName?: string;
    targetId?: string;
    persistent?: boolean;
  }>({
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

  const teachers = useMemo(
    () =>
      state.users.filter(
        (u) => u.active && (u.role === 'teacher' || u.role === 'admin' || u.role === 'principal')
      ),
    [state.users]
  );

  const uniqueClasses = useMemo(
    () =>
      Array.from(new Set(state.lessons.map((l) => l.className).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'tr-TR')
      ),
    [state.lessons]
  );

  const filteredAllLessons = useMemo(() => {
    if (!currentUser) return [];
    return state.lessons.filter((l) => {
      const lSh = l.shift || (/^[57]/.test(l.className || '') && state.bellConfig.shiftMode === 'dual' ? 'afternoon' : 'morning');
      if (shiftFilter !== 'all' && lSh !== shiftFilter) return false;
      if (classFilter !== 'all' && l.className !== classFilter) return false;
      if (teacherFilter === 'mine') {
        return l.teacherId === currentUser.id || l.substituteTeacherId === currentUser.id;
      }
      if (teacherFilter !== 'all') {
        return l.teacherId === teacherFilter || l.substituteTeacherId === teacherFilter;
      }
      return true;
    });
  }, [state.lessons, state.bellConfig.shiftMode, shiftFilter, classFilter, teacherFilter, currentUser]);

  const dayLessons = useMemo(
    () =>
      filteredAllLessons
        .filter((l) => l.day === selectedDay)
        .sort((a, b) => a.period - b.period),
    [filteredAllLessons, selectedDay]
  );

  const dayDuties = useMemo(
    () =>
      state.duties.filter(
        (d) =>
          d.day === selectedDay &&
          (shiftFilter === 'all' || (d.shift || 'morning') === shiftFilter)
      ),
    [state.duties, selectedDay, shiftFilter]
  );

  const availableTeachers = useMemo(() => {
    if (!subModalLesson) return [];
    const busyIds = new Set(
      state.lessons
        .filter(
          (l) =>
            l.day === subModalLesson.day &&
            l.period === subModalLesson.period &&
            (l.shift || 'morning') === (subModalLesson.shift || 'morning')
        )
        .flatMap((l) => [l.teacherId, l.substituteTeacherId].filter(Boolean) as string[])
    );
    return teachers.filter((t) => t.id !== subModalLesson.teacherId && !busyIds.has(t.id));
  }, [subModalLesson, state.lessons, teachers]);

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

  const periodsList = useMemo(() => {
    if (shiftFilter === 'afternoon' && state.bellConfig.shiftMode === 'dual' && state.bellConfig.afternoonSchedule.length > 0) {
      return state.bellConfig.afternoonSchedule;
    }
    if (state.bellConfig.morningSchedule.length > 0) return state.bellConfig.morningSchedule;
    if (state.bellSchedule.length > 0) return state.bellSchedule;
    return Array.from({ length: 7 }, (_, i) => ({
      period: i + 1,
      label: `${i + 1}. Ders`,
      start: '07:50',
      end: '08:30',
    }));
  }, [shiftFilter, state.bellConfig, state.bellSchedule]);

  if (!currentUser) return null;

  const canSchedule = hasPermission(currentUser, 'schedule_manage', state.rolePermissions);
  const canDuty = hasPermission(currentUser, 'duty_manage', state.rolePermissions);
  const canQr = hasPermission(currentUser, 'qr_manage', state.rolePermissions);
  const getUserName = (id?: string) => state.users.find((u) => u.id === id)?.name || '—';

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lClass.trim() || !lSubject.trim() || !lTeacher) return;
    await createLesson({
      day: lDay,
      shift: lShift,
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

  const parseAndImportText = async (rawText: string) => {
    const lines = rawText
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: Parameters<typeof importLessons>[0] = [];
    const unmatchedTeachers = new Set<string>();
    let invalidDayCount = 0;

    for (const line of lines) {
      if (line.toLowerCase().startsWith('gün') || line.toLowerCase().startsWith('gun')) continue;
      const cols = line.split(/[\t;,]/).map((c) => c.trim().replace(/^"|"$/g, ''));
      if (cols.length < 5) continue;
      const [dayRaw, periodRaw, timeRange, cls, subject, teacherName, room] = cols;
      const normDay = dayRaw.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ç/g, 'c');
      const matchedDay = DAYS.find((d) => {
        const nd = d.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ç/g, 'c');
        return nd === normDay || nd.startsWith(normDay.slice(0, 3));
      });
      if (!matchedDay) {
        invalidDayCount++;
        continue;
      }
      const matchedTeacher = state.users.find(
        (u) =>
          teacherName &&
          u.name.toLocaleLowerCase('tr-TR').includes(teacherName.toLocaleLowerCase('tr-TR'))
      );
      if (!matchedTeacher && teacherName) {
        unmatchedTeachers.add(teacherName);
      }
      parsed.push({
        day: matchedDay,
        period: Number(periodRaw) || 1,
        timeRange: timeRange || '08:30 - 09:10',
        className: cls,
        subject,
        teacherId: matchedTeacher?.id || teachers[0]?.id || currentUser.id,
        room: room || '-',
      });
    }

    if (parsed.length === 0) {
      notify(
        'Geçerli satır bulunamadı',
        'Format: Pazartesi;1;08:30 - 09:10;8-A;Matematik;Ad Soyad;201',
        'normal',
        'warning'
      );
      return;
    }
    await importLessons(parsed, replaceExisting);
    if (unmatchedTeachers.size > 0 || invalidDayCount > 0) {
      const details: string[] = [];
      if (unmatchedTeachers.size > 0) {
        details.push(
          `Eşleşmeyen öğretmen (${unmatchedTeachers.size}): ${Array.from(unmatchedTeachers)
            .slice(0, 3)
            .join(', ')}`
        );
      }
      if (invalidDayCount > 0) details.push(`${invalidDayCount} satır geçersiz gün nedeniyle atlandı`);
      notify('Aktarım Tamamlandı (Uyarı)', details.join(' • '), 'normal', 'warning');
    }
    setCsvText('');
    setImportOpen(false);
  };

  const handleExcelFile = async (file?: File) => {
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.csv') || file.name.toLowerCase().endsWith('.txt')) {
      setCsvText(await file.text());
      return;
    }
    try {
      const ExcelJS = (await import('exceljs')).default;
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(await file.arrayBuffer());
      const ws = wb.worksheets[0];
      if (!ws) return;
      const lines: string[] = [];
      ws.eachRow((row) => {
        const vals = (Array.isArray(row.values) ? row.values.slice(1) : []).map((v) =>
          String(v ?? '').trim()
        );
        if (vals.filter(Boolean).length >= 5) lines.push(vals.join(';'));
      });
      setCsvText(lines.join('\n'));
    } catch {
      notify('Excel okunamadı', 'Geçerli bir .xlsx veya .csv seçin.', 'normal', 'danger');
    }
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

  const isAcademic =
    currentUser.role === 'principal' ||
    currentUser.role === 'admin' ||
    currentUser.role === 'teacher';
  const activeFilterCount =
    (classFilter !== 'all' ? 1 : 0) + (teacherFilter !== 'all' ? 1 : 0);

  return (
    <div className="space-y-4">
      {/* Mode Switcher — Clean 2-row responsive stack so tabs and action buttons NEVER collide */}
      <div className="no-print flex flex-col gap-2.5">
        <div className="w-full min-w-0">
          <SegmentedRail
            value={tab}
            onChange={(v) => void handleTabSwitch(v)}
            fadeRight={false}
            className="flex-wrap sm:flex-nowrap"
            items={[
              { id: 'lessons', label: 'Ders Programı', badge: state.lessons.length },
              ...(canSchedule
                ? [{ id: 'studio' as const, label: 'Program Stüdyosu' }]
                : []),
              { id: 'duties', label: 'Nöbet & Defter', badge: state.duties.length },
              { id: 'dyk', label: 'DYK / Etüt', badge: state.dykCourses.length },
              {
                id: 'substitutions',
                label: 'Aylık İkame Özeti',
                badge: substitutionSummary.reduce((s, x) => s + x.count, 0),
              },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {state.bellConfig.shiftMode === 'dual' && (tab === 'lessons' || tab === 'duties') && (
            <SegmentedRail
              size="sm"
              value={shiftFilter}
              onChange={setShiftFilter}
              items={[
                { id: 'all', label: 'Tümü' },
                { id: 'morning', label: 'Sabahçı (6-8)' },
                { id: 'afternoon', label: 'Öğleci (5-7)' },
              ]}
            />
          )}
          {tab === 'lessons' && (
            <>
              <div className="inline-flex p-0.5 rounded-2xl glass-pill">
                <button
                  type="button"
                  onClick={() => setLessonLayout('daily')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    lessonLayout === 'daily'
                      ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <List className="w-3.5 h-3.5" /> Günlük
                </button>
                <button
                  type="button"
                  onClick={() => setLessonLayout('matrix')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    lessonLayout === 'matrix'
                      ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" /> Haftalık Tablo
                </button>
              </div>

              {/* Compact Filtrele Trigger Button */}
              <GlassButton
                size="sm"
                variant={filterPanelOpen || activeFilterCount > 0 ? 'primary' : 'secondary'}
                onClick={() => setFilterPanelOpen((v) => !v)}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filtrele</span>
                {activeFilterCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[var(--accent-contrast-muted)] text-[10px] font-extrabold tabular-nums">
                    {activeFilterCount}
                  </span>
                )}
              </GlassButton>
            </>
          )}
          {tab === 'lessons' && canSchedule && (
            <>
              <GlassButton size="sm" variant="secondary" onClick={() => setTab('studio')}>
                <Wand2 className="w-3.5 h-3.5 text-[var(--accent-ink)]" /> Stüdyo
              </GlassButton>
              <GlassButton size="sm" variant="secondary" onClick={() => setImportOpen(true)}>
                <Upload className="w-3.5 h-3.5" /> Excel Aktar
              </GlassButton>
              <GlassButton size="sm" variant="primary" onClick={() => setAddLessonOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> Ders Ekle
              </GlassButton>
            </>
          )}
          {tab === 'duties' && (
            <>
              {isAcademic && (
                <GlassButton
                  size="sm"
                  variant="secondary"
                  onClick={() => setSlipModalOpen(true)}
                >
                  <Clock className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                  Geç Kağıdı / Revir Fişi
                </GlassButton>
              )}
              <GlassButton
                size="sm"
                variant="secondary"
                onClick={() =>
                  setQrModal({
                    open: true,
                    mode: 'verify',
                    label: 'Nöbet Bölgesi QR Okut',
                  })
                }
              >
                <QrCode className="w-3.5 h-3.5" /> Nöbet QR Okut
              </GlassButton>
              {canQr && (
                <GlassButton
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    const zones = Array.from(
                      new Set([
                        ...state.duties.map((d) => d.location.trim()).filter(Boolean),
                        ...DEFAULT_DUTY_ZONES,
                      ])
                    );
                    const tokens = await ensureQrTokensBatch(
                      zones.map((z) => ({
                        kind: 'duty_checkin' as const,
                        locationName: z,
                        persistent: true,
                        label: `Nöbet Bölgesi: ${z}`,
                      }))
                    );
                    await printQrPostersA4(
                      tokens.map((t) => ({
                        code: t.code,
                        url: buildQrDeepLink(t.code),
                        badge: 'SABİT NÖBET KONTROL NOKTASI',
                        title: t.locationName || t.label,
                        subtitle: 'Nöbetçi Öğretmen Dijital İmza & Kontrol Panosu',
                        instruction: QR_KIND_INSTRUCTIONS.duty_checkin,
                      })),
                      { cardsPerPage: 2 }
                    );
                  }}
                >
                  <Printer className="w-3.5 h-3.5" /> Bölge QR Posterleri
                </GlassButton>
              )}
              <GlassButton size="sm" variant="secondary" onClick={() => setDutyLogOpen(true)}>
                <CheckCircle2 className="w-3.5 h-3.5" /> Gün Sonu Onayı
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
              <Plus className="w-3.5 h-3.5" /> Kurs Ekle
            </GlassButton>
          )}
          {tab === 'substitutions' && (
            <GlassButton size="sm" variant="primary" onClick={exportSubstitutionsCsv}>
              <FileSpreadsheet className="w-3.5 h-3.5" /> Tabloyu İndir
            </GlassButton>
          )}
        </div>
      </div>

      {/* DRAG-AND-DROP SCHEDULE STUDIO TAB */}
      {tab === 'studio' && canSchedule && <ScheduleStudioTab onDirtyChange={setStudioDirty} />}

      {/* Compact Day Rail + Collapsible Filtrele Panel */}
      {(tab === 'lessons' || tab === 'duties') && (
        <div className="no-print space-y-2.5">
          {(tab === 'duties' || lessonLayout === 'daily') && (
            <SegmentedRail
              value={selectedDay}
              onChange={setSelectedDay}
              items={DAYS.map((d) => ({ id: d, label: d }))}
            />
          )}

          {tab === 'lessons' && (filterPanelOpen || activeFilterCount > 0) && (
            <GlassCard className="p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1">
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  aria-label="Şubeye Göre Filtrele"
                  className={inputClass}
                >
                  <option value="all">Tüm Şubeler ({uniqueClasses.length})</option>
                  {uniqueClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls} Şubesi
                    </option>
                  ))}
                </select>

                <select
                  value={teacherFilter}
                  onChange={(e) => setTeacherFilter(e.target.value)}
                  aria-label="Öğretmene Göre Filtrele"
                  className={inputClass}
                >
                  <option value="all">Tüm Öğretmenler</option>
                  <option value="mine">Sadece Benim Derslerim</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              {activeFilterCount > 0 && (
                <GlassButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setClassFilter('all');
                    setTeacherFilter('all');
                  }}
                >
                  Filtreyi Temizle
                </GlassButton>
              )}
            </GlassCard>
          )}
        </div>
      )}

      {/* TAB 1: LESSONS (DAILY CARDS OR 5-DAY WEEKLY MATRIX) */}
      {tab === 'lessons' && (
        <>
          {state.lessons.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="w-5 h-5" />}
              title="Ders kaydı bulunamadı"
              description={
                canSchedule
                  ? "“Program Stüdyosu” sekmesinden sürükle-bırak ile veya “Excel Aktar” butonuyla haftalık ders programını oluşturabilirsiniz."
                  : 'İdare haftalık ders programını yayınladığında dersleriniz burada görünecektir.'
              }
              action={
                canSchedule ? (
                  <GlassButton variant="primary" onClick={() => setTab('studio')}>
                    <Wand2 className="w-4 h-4" />
                    Sürükle-Bırak Program Stüdyosunu Aç
                  </GlassButton>
                ) : undefined
              }
            />
          ) : lessonLayout === 'matrix' ? (
            <GlassCard className="!p-0 overflow-hidden">
              <div className="w-full overflow-x-auto touch-scroll-x">
                <table className="w-full table-fixed border-collapse text-xs min-w-[680px]">
                  <thead>
                    <tr className="bg-[var(--surface-subtle)]">
                      <th className="p-2.5 border-b border-r border-[var(--border-glass)] text-left w-[96px]">
                        Ders Saati
                      </th>
                      {DAYS.map((day) => (
                        <th
                          key={day}
                          className="p-2.5 border-b border-r last:border-r-0 border-[var(--border-glass)] text-center font-bold"
                        >
                          {day}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {periodsList.map((bp) => (
                      <tr key={bp.period} className="border-b last:border-b-0 border-[var(--border-glass)]">
                        <td className="p-2 border-r border-[var(--border-glass)] bg-[var(--surface-subtle)]/40 tabular-nums">
                          <p className="font-bold">{bp.label}</p>
                          <p className="text-[10px] text-[var(--text-muted)]">
                            {bp.start} - {bp.end}
                          </p>
                        </td>
                        {DAYS.map((day) => {
                          const cellLessons = filteredAllLessons.filter(
                            (l) => l.day === day && l.period === bp.period
                          );
                          return (
                            <td
                              key={day}
                              className="p-1.5 border-r last:border-r-0 border-[var(--border-glass)] align-top space-y-1.5"
                            >
                              {cellLessons.map((les) => {
                                const sub = les.substituteTeacherId
                                  ? state.users.find((u) => u.id === les.substituteTeacherId)
                                  : null;
                                return (
                                  <div
                                    key={les.id}
                                    onClick={() => {
                                      if (canSchedule) {
                                        setSubModalLesson(les);
                                        setSubNote(les.substitutionNote || '');
                                      }
                                    }}
                                    className={`p-2 rounded-xl border text-[11px] ${
                                      sub
                                        ? 'bg-[var(--semantic-warning-bg)] border-[var(--semantic-warning-border)]'
                                        : 'glass-pill'
                                    } ${canSchedule ? 'cursor-pointer hover:border-[var(--border-strong)]' : ''}`}
                                  >
                                    <div className="font-extrabold truncate">
                                      {les.className} • {les.subject}
                                    </div>
                                    <div className="text-[10px] text-[var(--text-secondary)] truncate">
                                      {sub ? `İkame: ${sub.name}` : getUserName(les.teacherId)}
                                      {les.room && les.room !== '-' ? ` (${les.room})` : ''}
                                    </div>
                                  </div>
                                );
                              })}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          ) : dayLessons.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="w-5 h-5" />}
              title={`${selectedDay} günü için ders bulunamadı`}
              description="Filtreyi değiştirebilir veya Haftalık Tablo görünümüne geçebilirsiniz."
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
                        <div className="w-10 h-10 rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] font-extrabold text-sm tabular-nums flex items-center justify-center shrink-0">
                          {lesson.period}.
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold truncate">
                            {lesson.className} • {lesson.subject}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums">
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
                              <GlassBadge variant="warning">İKAME: {sub.name}</GlassBadge>
                              {lesson.substitutionNote && (
                                <span className="text-[11px] text-[var(--text-secondary)]">
                                  {lesson.substitutionNote}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                        {isAcademic && (
                          <GlassButton
                            size="sm"
                            variant="secondary"
                            className="whitespace-nowrap"
                            onClick={() =>
                              setAttendanceTarget({
                                className: lesson.className,
                                subject: lesson.subject,
                                day: lesson.day,
                                period: lesson.period,
                                kind: 'lesson',
                                sourceId: lesson.id,
                              })
                            }
                          >
                            <ClipboardCheck className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                            Yoklama
                          </GlassButton>
                        )}
                        {canSchedule && (
                          <>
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
                              {sub ? 'Değiştir' : 'İkame'}
                            </GlassButton>
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await confirmAction({
                                  title: 'Dersi Sil',
                                  message: `${lesson.className} ${lesson.subject} dersini silmek istiyor musunuz?`,
                                  confirmLabel: 'Sil',
                                  danger: true,
                                });
                                if (ok) deleteLesson(lesson.id);
                              }}
                              aria-label="Dersi Sil"
                              className="w-9 h-9 rounded-xl glass-pill flex items-center justify-center hover:text-[var(--semantic-danger)] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 2: DUTIES */}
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
                    <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                      {duty.timeRange}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold">{duty.location}</h4>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    Görevli: <strong className="text-[var(--text-primary)]">{getUserName(duty.userId)}</strong>
                  </p>
                  <div className="no-print mt-3 pt-2.5 border-t border-[var(--border-glass)] flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {canQr && (
                        <GlassButton
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            setQrModal({
                              open: true,
                              mode: 'generate',
                              locationName: duty.location,
                              persistent: true,
                              label: `Nöbet Bölgesi: ${duty.location}`,
                            })
                          }
                        >
                          <QrCode className="w-3.5 h-3.5" /> Bölge QR
                        </GlassButton>
                      )}
                      {duty.userId === currentUser.id && (
                        <GlassButton
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            setQrModal({
                              open: true,
                              mode: 'verify',
                              targetId: duty.id,
                              locationName: duty.location,
                              label: `${duty.day} • ${duty.location}`,
                            })
                          }
                        >
                          <QrCode className="w-3.5 h-3.5" /> QR Okut
                        </GlassButton>
                      )}
                    </div>
                    {canDuty && (
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirmAction({
                            title: 'Nöbeti Sil',
                            message: `${duty.day} ${duty.location} nöbet kaydını silmek istiyor musunuz?`,
                            confirmLabel: 'Sil',
                            danger: true,
                          });
                          if (ok) deleteDuty(duty.id);
                        }}
                        aria-label="Nöbeti Sil"
                        className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center hover:text-[var(--semantic-danger)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </GlassCard>
              ))
            )}
          </div>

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
                  <div
                    key={log.id}
                    className="p-3 rounded-2xl glass-pill flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                        <GlassBadge
                          variant={log.status === 'Sorunsuz Tamamlandı' ? 'success' : 'warning'}
                        >
                          {log.status}
                        </GlassBadge>
                        {log.qrVerified && <GlassBadge variant="info">QR Onaylı</GlassBadge>}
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

          <ShiftHandoverPanel />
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
              {state.dykCourses.map((c) => {
                const dykClassMatch = c.room && /^[5678]-[A-Z]/i.test(c.room) ? c.room : `${c.grade[0] || '8'}-A`;
                return (
                <GlassCard key={c.id} className="flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <GlassBadge variant="lime">{c.grade}</GlassBadge>
                      {canSchedule && (
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirmAction({
                              title: 'Kursu Sil',
                              message: `${c.title} kursunu silmek istiyor musunuz?`,
                              confirmLabel: 'Sil',
                              danger: true,
                            });
                            if (ok) deleteDykCourse(c.id);
                          }}
                          aria-label="Kursu Sil"
                          className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center hover:text-[var(--semantic-danger)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <h4 className="text-sm font-extrabold">{c.title}</h4>
                    <p className="text-xs text-[var(--text-secondary)] mt-1 tabular-nums">
                      {c.day} • {c.timeRange} • Derslik {c.room}
                    </p>
                    <p className="text-xs font-semibold mt-1.5">Öğretmen: {getUserName(c.teacherId)}</p>
                  </div>

                  {isAcademic && (
                    <div className="pt-2.5 border-t border-[var(--border-glass)] flex justify-end">
                      <GlassButton
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setAttendanceTarget({
                            className: dykClassMatch,
                            subject: c.title,
                            day: c.day,
                            period: 1,
                            kind: 'dyk',
                            sourceId: c.id,
                          })
                        }
                      >
                        <ClipboardCheck className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                        Etüt Yoklaması Al
                      </GlassButton>
                    </div>
                  )}
                </GlassCard>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 4: MONTHLY SUBSTITUTION SUMMARY & #11 AUTO-SUBSTITUTE SUGGESTER */}
      {tab === 'substitutions' && (
        <div className="space-y-4">
          {canSchedule && <AutoSubstitutePanel />}

          <GlassCard>
            <h3 className="text-sm font-bold mb-3">Aylık Boş Ders İkame / Ek Ders Özeti</h3>
            {substitutionSummary.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Henüz kayıtlı boş ders ikame ataması bulunmuyor.
              </p>
            ) : (
              <div className="space-y-2.5">
                {substitutionSummary.map((row, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl glass-pill flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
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
        </div>
      )}

      {/* ADD LESSON MODAL */}
      <GlassModal open={addLessonOpen} onClose={() => setAddLessonOpen(false)} title="Ders Programına Ders Ekle">
        <form onSubmit={handleAddLesson} className="space-y-3.5">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Gün</label>
              <select value={lDay} onChange={(e) => setLDay(e.target.value as DayOfWeek)} className={inputClass}>
                {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Devre</label>
              <select
                value={lShift}
                onChange={(e) => {
                  const s = e.target.value as ShiftKind;
                  setLShift(s);
                  const sched = s === 'afternoon' ? state.bellConfig.afternoonSchedule : state.bellConfig.morningSchedule;
                  const b = sched.find((x) => x.period === Number(lPeriod)) || sched[0];
                  if (b) setLTime(`${b.start} - ${b.end}`);
                }}
                className={inputClass}
              >
                <option value="morning">Sabahçı (6-8)</option>
                <option value="afternoon">Öğleci (5-7)</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Ders Saati</label>
              <input
                type="number"
                min={1}
                max={10}
                value={lPeriod}
                onChange={(e) => {
                  setLPeriod(e.target.value);
                  const sched = lShift === 'afternoon' ? state.bellConfig.afternoonSchedule : state.bellConfig.morningSchedule;
                  const b = sched.find((x) => x.period === Number(e.target.value));
                  if (b) setLTime(`${b.start} - ${b.end}`);
                }}
                className={inputClass}
              />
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

      {/* BILSA / EXCEL / CSV IMPORT MODAL */}
      <GlassModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Bilsa / e-Okul Excel & CSV Toplu İçe Aktar"
        subtitle="Excel (.xlsx) dosyası seçin veya tabloyu yapıştırın (Gün;SaatNo;SaatAralığı;Şube;Ders;Öğretmen;Derslik)"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            parseAndImportText(csvText);
          }}
          className="space-y-3.5"
        >
          <label className="block border border-dashed border-[var(--border-strong)] rounded-2xl p-3.5 text-center cursor-pointer hover:bg-[var(--surface-hover)]">
            <Upload className="w-5 h-5 mx-auto text-[var(--text-secondary)] mb-1" />
            <span className="text-xs font-bold block">Excel (.xlsx) veya CSV Dosyası Yükle</span>
            <input
              type="file"
              accept=".xlsx,.csv,.txt"
              className="hidden"
              onChange={(e) => handleExcelFile(e.target.files?.[0])}
            />
          </label>
          <textarea
            rows={5}
            required
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={'Pazartesi;1;07:50 - 08:30;8-A;Türkçe;Ahmet Yılmaz;201\nPazartesi;2;14:30 - 15:10;7-B;Matematik;Ayşe Kaya;108'}
            className={`${inputClass} font-mono`}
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
            await createDuty({ day: dDay, shift: dShift, location: dLoc, timeRange: dTime, userId: dUser, roleLabel: dRole });
            setDLoc('');
            setAddDutyOpen(false);
          }}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Gün</label>
              <select value={dDay} onChange={(e) => setDDay(e.target.value as DayOfWeek)} className={inputClass}>
                {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Devre</label>
              <select
                value={dShift}
                onChange={(e) => {
                  const s = e.target.value as ShiftKind;
                  setDShift(s);
                  setDTime(s === 'afternoon' ? '13:30 - 19:30' : '07:40 - 13:40');
                }}
                className={inputClass}
              >
                <option value="morning">Sabahçı</option>
                <option value="afternoon">Öğleci</option>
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
        subtitle={
          subModalLesson
            ? `${subModalLesson.day} • ${subModalLesson.period}. Ders • ${subModalLesson.className} ${subModalLesson.subject}`
            : ''
        }
      >
        {subModalLesson && (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>İkame Nedeni / Not</label>
              <input
                type="text"
                value={subNote}
                onChange={(e) => setSubNote(e.target.value)}
                placeholder="Örn: Raporlu / Seminer"
                className={inputClass}
              />
            </div>
            {subModalLesson.substituteTeacherId && (
              <div className="flex items-center justify-between p-3 rounded-2xl glass-pill">
                <span className="text-xs font-bold">
                  Mevcut: {getUserName(subModalLesson.substituteTeacherId)}
                </span>
                <GlassButton
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    await assignSubstitution(subModalLesson.id, undefined);
                    setSubModalLesson(null);
                  }}
                >
                  <UserX className="w-3.5 h-3.5" /> Kaldır
                </GlassButton>
              </div>
            )}
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {availableTeachers.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-2xl glass-pill"
                >
                  <div>
                    <p className="text-xs font-bold">{t.name}</p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {t.branch || t.title}
                    </p>
                  </div>
                  <GlassButton
                    size="sm"
                    variant="primary"
                    onClick={async () => {
                      await assignSubstitution(subModalLesson.id, t.id, subNote);
                      setSubModalLesson(null);
                    }}
                  >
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
        initialMode={qrModal.mode || 'generate'}
        kind="duty_checkin"
        targetId={qrModal.targetId}
        locationName={qrModal.locationName}
        persistent={qrModal.persistent}
        defaultLabel={qrModal.label}
      />

      <AttendanceModal
        open={Boolean(attendanceTarget)}
        onClose={() => setAttendanceTarget(null)}
        target={attendanceTarget}
      />

      <StudentQuickSlipModal
        open={slipModalOpen}
        onClose={() => setSlipModalOpen(false)}
      />
    </div>
  );
};
