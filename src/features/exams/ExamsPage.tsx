import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Download,
  FileSpreadsheet,
  Lock,
  Plus,
  Printer,
  Sparkles,
  Trash2,
  Unlock,
  UserCheck,
  Users,
} from 'lucide-react';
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
import { ExamPanelState, ExamSlot } from '@/types';
import {
  autoScheduleExams,
  detectExamConflicts,
  distributeInvigilatorsFairly,
  findBackupInvigilators,
} from '@/utils/examScheduler';
import { hasPermission } from '@/utils/rbac';

const DEFAULT_EXAM_TIMES = ['09:00', '10:30', '13:30', '15:00'];

export const ExamsPage: React.FC = () => {
  const { state, currentUser, saveExamPanel, notify } = useApp();
  const [tab, setTab] = useState<'studio' | 'definitions' | 'invigilators' | 'print' | 'tracking'>('studio');

  // Definitions quick forms
  const [className, setClassName] = useState('');
  const [classGrade, setClassGrade] = useState('8. Sınıf');
  const [classSize, setClassSize] = useState('28');

  const [roomName, setRoomName] = useState('');
  const [roomCap, setRoomCap] = useState('20');
  const [roomRows, setRoomRows] = useState('5');
  const [roomCols, setRoomCols] = useState('4');
  const [roomFloor, setRoomFloor] = useState('1. Kat');

  const [courseName, setCourseName] = useState('');
  const [courseClasses, setCourseClasses] = useState<string[]>([]);
  const [courseGroup, setCourseGroup] = useState('');
  const [courseDuration, setCourseDuration] = useState('40');

  // Auto-scheduler dates
  const [dateListText, setDateListText] = useState('2027-01-04, 2027-01-05, 2027-01-06, 2027-01-07, 2027-01-08');
  const [backupSlot, setBackupSlot] = useState<ExamSlot | null>(null);
  const [printMode, setPrintMode] = useState<'schedule' | 'attendance' | 'envelopes' | 'seating' | 'assignment'>('schedule');
  const [selectedPrintSlotId, setSelectedPrintSlotId] = useState<string>('');

  if (!currentUser) return null;

  const canManage = hasPermission(currentUser, 'exams_manage', state.rolePermissions);
  const panel = state.examPanel;
  const teachers = useMemo(
    () => state.users.filter((u) => u.active && (u.role === 'teacher' || u.role === 'admin')),
    [state.users]
  );

  if (!canManage) {
    return (
      <GlassCard>
        <p className="text-sm font-bold">Sınav Panosu Erişimi Kapalı</p>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          Sınav Panosu yalnızca Okul Müdürü, Müdür Yardımcıları ve Sınav Panosu yetkisi verilen
          sorumlu personele açıktır.
        </p>
      </GlassCard>
    );
  }

  const conflicts = useMemo(() => detectExamConflicts(panel), [panel]);

  const invigilatorLoads = useMemo(() => {
    const map: Record<string, number> = {};
    teachers.forEach((t) => (map[t.id] = 0));
    panel.slots.forEach((s) => {
      s.invigilatorIds.forEach((id) => {
        if (map[id] !== undefined) map[id] += 1;
      });
    });
    return map;
  }, [panel.slots, teachers]);

  const maxLoad = Math.max(1, ...Object.values(invigilatorLoads));

  const persist = async (next: ExamPanelState, msg?: string) => {
    await saveExamPanel(next, msg);
  };

  // === DEFINITION HANDLERS ===
  const addClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim()) return;
    await persist(
      {
        ...panel,
        classes: [
          ...panel.classes,
          {
            id: `ec-${Date.now()}`,
            name: className.trim(),
            grade: classGrade,
            studentCount: Number(classSize) || 25,
          },
        ],
      },
      `Şube eklendi: ${className.trim()}`
    );
    setClassName('');
  };

  const addRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim()) return;
    await persist(
      {
        ...panel,
        rooms: [
          ...panel.rooms,
          {
            id: `er-${Date.now()}`,
            name: roomName.trim(),
            examCapacity: Number(roomCap) || 20,
            rows: Number(roomRows) || 5,
            cols: Number(roomCols) || 4,
            floor: roomFloor,
          },
        ],
      },
      `Sınav salonu eklendi: ${roomName.trim()}`
    );
    setRoomName('');
  };

  const addCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseName.trim() || courseClasses.length === 0) return;
    const totalStudents = panel.classes
      .filter((c) => courseClasses.includes(c.id))
      .reduce((sum, c) => sum + c.studentCount, 0);
    await persist(
      {
        ...panel,
        courses: [
          ...panel.courses,
          {
            id: `ek-${Date.now()}`,
            name: courseName.trim(),
            classIds: courseClasses,
            commonGroup: courseGroup.trim() || undefined,
            durationMin: Number(courseDuration) || 40,
            studentCount: totalStudents,
          },
        ],
      },
      `Sınav dersi eklendi: ${courseName.trim()}`
    );
    setCourseName('');
    setCourseClasses([]);
    setCourseGroup('');
  };

  // === AUTO SCHEDULER & FAIR INVIGILATOR DISTRIBUTION ===
  const runAutoSchedule = async () => {
    const dates = dateListText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (dates.length === 0 || panel.courses.length === 0 || panel.rooms.length === 0) {
      notify('Eksik tanım', 'Önce Tanımlar sekmesinden şube, salon ve sınav dersi ekleyin.');
      return;
    }
    const { slots, unscheduled } = autoScheduleExams(panel, dates, DEFAULT_EXAM_TIMES);
    await persist(
      { ...panel, slots },
      `Otomatik dağıtım tamamlandı (${slots.length} oturum${
        unscheduled.length ? `, ${unscheduled.length} yerleşmedi` : ''
      })`
    );
  };

  const runFairInvigilators = async () => {
    if (teachers.length === 0) {
      notify('Öğretmen bulunamadı', 'Önce Yetki & Personel bölümünden öğretmen ekleyin.');
      return;
    }
    const nextSlots = distributeInvigilatorsFairly(panel, teachers);
    await persist({ ...panel, slots: nextSlots }, 'Adil gözetmen dağıtımı tamamlandı');
  };

  const togglePin = async (slotId: string) => {
    const nextSlots = panel.slots.map((s) => (s.id === slotId ? { ...s, pinned: !s.pinned } : s));
    await persist({ ...panel, slots: nextSlots });
  };

  const deleteSlot = async (slotId: string) => {
    await persist({ ...panel, slots: panel.slots.filter((s) => s.id !== slotId) });
  };

  const updateTracking = async (slotId: string, trackingStatus: ExamSlot['trackingStatus']) => {
    const nextSlots = panel.slots.map((s) =>
      s.id === slotId ? { ...s, trackingStatus } : s
    );
    await persist({ ...panel, slots: nextSlots }, `Evrak durumu: ${trackingStatus}`);
  };

  const exportCsv = () => {
    const rows = [
      ['Tarih', 'Saat', 'Ders', 'Şubeler', 'Salonlar', 'Gözetmenler', 'Durum'],
      ...panel.slots.map((s) => {
        const c = panel.courses.find((x) => x.id === s.courseId);
        const cls = (c?.classIds || [])
          .map((id) => panel.classes.find((x) => x.id === id)?.name)
          .filter(Boolean)
          .join(' + ');
        const rms = s.roomIds
          .map((id) => panel.rooms.find((x) => x.id === id)?.name)
          .filter(Boolean)
          .join(' / ');
        const invs = s.invigilatorIds
          .map((id) => state.users.find((x) => x.id === id)?.name)
          .filter(Boolean)
          .join(' / ');
        return [s.date, s.time, c?.name || '', cls, rms, invs, s.trackingStatus];
      }),
    ];
    const csv = '\uFEFF' + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Turgut_Ozal_Sinav_Takvimi.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyWhatsAppAnnouncement = () => {
    const lines = [
      `📢 *TURGUT ÖZAL ORTAOKULU — ${panel.termName}*`,
      '',
      ...panel.slots.map((s) => {
        const c = panel.courses.find((x) => x.id === s.courseId);
        const cls = (c?.classIds || [])
          .map((id) => panel.classes.find((x) => x.id === id)?.name)
          .filter(Boolean)
          .join(', ');
        const rms = s.roomIds
          .map((id) => panel.rooms.find((x) => x.id === id)?.name)
          .filter(Boolean)
          .join(', ');
        const invs = s.invigilatorIds
          .map((id) => state.users.find((x) => x.id === id)?.name)
          .filter(Boolean)
          .join(', ');
        return `• ${s.date} ${s.time} | ${cls} - ${c?.name || ''} | Salon: ${rms} | Gözetmen: ${invs || 'Atanmadı'}`;
      }),
    ].join('\n');
    navigator.clipboard.writeText(lines);
    notify('WhatsApp / Duyuru metni kopyalandı');
  };

  const activePrintSlot =
    panel.slots.find((s) => s.id === selectedPrintSlotId) || panel.slots[0] || null;

  return (
    <div className="space-y-4">
      {/* Header & Term Bar */}
      <GlassCard className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <GlassBadge variant="lime">Biga MYO Motoru • Tam Senkron</GlassBadge>
            <GlassBadge variant="outline">{panel.slots.length} Oturum</GlassBadge>
            {conflicts.length > 0 && (
              <GlassBadge variant="inverted">{conflicts.length} Çakışma</GlassBadge>
            )}
          </div>
          <input
            type="text"
            value={panel.termName}
            onChange={(e) => persist({ ...panel, termName: e.target.value })}
            aria-label="Sınav Dönem Adı"
            className="w-full bg-transparent text-base font-extrabold focus:outline-none border-b border-transparent focus:border-[#CCFF00]"
          />
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <GlassButton size="sm" variant="primary" onClick={runAutoSchedule}>
            <Sparkles className="w-3.5 h-3.5" />
            Otomatik Dağıt
          </GlassButton>
          <GlassButton size="sm" variant="secondary" onClick={runFairInvigilators}>
            <Users className="w-3.5 h-3.5" />
            Adil Gözetmen Dağıt
          </GlassButton>
        </div>
      </GlassCard>

      {/* Navigation Tabs */}
      <div className="no-print flex flex-wrap gap-1.5">
        {(
          [
            { id: 'studio', label: 'Sınav Stüdyosu' },
            { id: 'definitions', label: `Tanımlar (${panel.classes.length}/${panel.rooms.length}/${panel.courses.length})` },
            { id: 'invigilators', label: 'Gözetmen & Yükler' },
            { id: 'print', label: 'A4 Baskı & Evraklar' },
            { id: 'tracking', label: 'Evrak Takibi' },
          ] as { id: typeof tab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-all ${
              tab === t.id
                ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00]'
                : 'glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: STUDIO */}
      {tab === 'studio' && (
        <div className="space-y-4">
          <GlassCard className="space-y-2">
            <label className={labelClass}>Sınav Haftası Tarihleri (Virgülle ayırın • YYYY-AA-GG)</label>
            <input
              type="text"
              value={dateListText}
              onChange={(e) => setDateListText(e.target.value)}
              className={inputClass}
            />
          </GlassCard>

          {conflicts.length > 0 && (
            <GlassCard highlighted className="border-2 border-[#CCFF00]">
              <p className="text-xs font-extrabold flex items-center gap-1.5 mb-1.5">
                <AlertTriangle className="w-4 h-4" /> Çakışma Uyarıları ({conflicts.length})
              </p>
              <ul className="text-xs space-y-1 list-disc list-inside">
                {conflicts.map((c, i) => (
                  <li key={i}>{c.message}</li>
                ))}
              </ul>
            </GlassCard>
          )}

          {panel.slots.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="w-5 h-5" />}
              title="Henüz sınav oturumu planlanmadı"
              description="Tanımlar sekmesinden şubeleri, salonları ve sınav derslerini ekleyin; ardından 'Otomatik Dağıt' ile çakışmasız takvimi tek tıkla oluşturun."
              action={
                <GlassButton variant="primary" onClick={() => setTab('definitions')}>
                  Tanımlara Git
                </GlassButton>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {panel.slots.map((slot) => {
                const course = panel.courses.find((c) => c.id === slot.courseId);
                const classes = (course?.classIds || [])
                  .map((id) => panel.classes.find((c) => c.id === id)?.name)
                  .filter(Boolean);
                const rooms = slot.roomIds
                  .map((id) => panel.rooms.find((r) => r.id === id)?.name)
                  .filter(Boolean);
                const invs = slot.invigilatorIds
                  .map((id) => state.users.find((u) => u.id === id)?.name)
                  .filter(Boolean);

                return (
                  <GlassCard key={slot.id} highlighted={slot.pinned || slot.revised}>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <GlassBadge variant="lime">
                          {slot.date} • {slot.time}
                        </GlassBadge>
                        {slot.pinned && <GlassBadge variant="inverted">KİLİTLİ</GlassBadge>}
                        {slot.revised && <GlassBadge variant="outline">DEĞİŞTİ</GlassBadge>}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => togglePin(slot.id)}
                          aria-label={slot.pinned ? 'Kilidi Aç' : 'Kilitle'}
                          className="p-1.5 rounded-xl glass-pill hover:border-[#CCFF00] cursor-pointer"
                        >
                          {slot.pinned ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSlot(slot.id)}
                          aria-label="Oturumu Sil"
                          className="p-1.5 rounded-xl glass-pill hover:border-[#CCFF00] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <h4 className="text-sm font-extrabold">
                      {course?.name || 'Sınav'} ({classes.join(', ')})
                    </h4>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">
                      Salonlar ({rooms.length}): <strong className="text-[var(--text-primary)]">{rooms.join(' / ')}</strong>
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      Gözetmenler:{' '}
                      <strong className="text-[var(--text-primary)]">
                        {invs.length > 0 ? invs.join(', ') : 'Atanmadı'}
                      </strong>
                    </p>
                  </GlassCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DEFINITIONS */}
      {tab === 'definitions' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Classes */}
          <GlassCard className="space-y-3">
            <h3 className="text-sm font-bold">1. Şubeler ({panel.classes.length})</h3>
            <form onSubmit={addClass} className="space-y-2">
              <input
                type="text"
                required
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="Şube Adı (Örn: 8-A)"
                className={inputClass}
              />
              <div className="grid grid-cols-2 gap-2">
                <select value={classGrade} onChange={(e) => setClassGrade(e.target.value)} className={inputClass}>
                  <option value="5. Sınıf">5. Sınıf</option>
                  <option value="6. Sınıf">6. Sınıf</option>
                  <option value="7. Sınıf">7. Sınıf</option>
                  <option value="8. Sınıf">8. Sınıf</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={classSize}
                  onChange={(e) => setClassSize(e.target.value)}
                  placeholder="Mevcut"
                  className={inputClass}
                />
              </div>
              <GlassButton type="submit" size="sm" variant="primary" className="w-full">
                <Plus className="w-3.5 h-3.5" /> Şube Ekle
              </GlassButton>
            </form>
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {panel.classes.map((c) => (
                <div key={c.id} className="flex items-center justify-between px-3 py-2 rounded-xl glass-pill text-xs">
                  <span>
                    <strong>{c.name}</strong> • {c.grade} ({c.studentCount} öğr.)
                  </span>
                  <button
                    type="button"
                    aria-label="Şube Sil"
                    onClick={() => persist({ ...panel, classes: panel.classes.filter((x) => x.id !== c.id) })}
                    className="cursor-pointer opacity-70 hover:opacity-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </GlassCard>

          {/* Rooms */}
          <GlassCard className="space-y-3">
            <h3 className="text-sm font-bold">2. Sınav Salonları ({panel.rooms.length})</h3>
            <form onSubmit={addRoom} className="space-y-2">
              <input
                type="text"
                required
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="Salon Adı (Örn: Salon 101)"
                className={inputClass}
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={1}
                  value={roomCap}
                  onChange={(e) => setRoomCap(e.target.value)}
                  placeholder="Kapasite"
                  className={inputClass}
                />
                <input
                  type="number"
                  min={1}
                  value={roomRows}
                  onChange={(e) => setRoomRows(e.target.value)}
                  placeholder="Satır"
                  className={inputClass}
                />
                <input
                  type="number"
                  min={1}
                  value={roomCols}
                  onChange={(e) => setRoomCols(e.target.value)}
                  placeholder="Sütun"
                  className={inputClass}
                />
              </div>
              <input
                type="text"
                value={roomFloor}
                onChange={(e) => setRoomFloor(e.target.value)}
                placeholder="Kat (Örn: 1. Kat)"
                className={inputClass}
              />
              <GlassButton type="submit" size="sm" variant="primary" className="w-full">
                <Plus className="w-3.5 h-3.5" /> Salon Ekle
              </GlassButton>
            </form>
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {panel.rooms.map((r) => (
                <div key={r.id} className="flex items-center justify-between px-3 py-2 rounded-xl glass-pill text-xs">
                  <span>
                    <strong>{r.name}</strong> • Kap: {r.examCapacity} ({r.rows}×{r.cols})
                  </span>
                  <button
                    type="button"
                    aria-label="Salon Sil"
                    onClick={() => persist({ ...panel, rooms: panel.rooms.filter((x) => x.id !== r.id) })}
                    className="cursor-pointer opacity-70 hover:opacity-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </GlassCard>

          {/* Courses / Ortak Sınavlar */}
          <GlassCard className="space-y-3">
            <h3 className="text-sm font-bold">3. Sınav Dersleri ({panel.courses.length})</h3>
            <form onSubmit={addCourse} className="space-y-2">
              <input
                type="text"
                required
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                placeholder="Ders Adı (Örn: Matematik Ortak)"
                className={inputClass}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={courseGroup}
                  onChange={(e) => setCourseGroup(e.target.value)}
                  placeholder="Ortak Grup (Ops.)"
                  className={inputClass}
                />
                <input
                  type="number"
                  min={20}
                  value={courseDuration}
                  onChange={(e) => setCourseDuration(e.target.value)}
                  placeholder="Süre (dk)"
                  className={inputClass}
                />
              </div>
              <div>
                <p className="text-[11px] text-[var(--text-secondary)] mb-1">Girecek Şubeleri Seçin:</p>
                <div className="flex flex-wrap gap-1">
                  {panel.classes.map((c) => {
                    const sel = courseClasses.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() =>
                          setCourseClasses((prev) =>
                            sel ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                          sel ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00]' : 'glass-pill'
                        }`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <GlassButton type="submit" size="sm" variant="primary" className="w-full">
                <Plus className="w-3.5 h-3.5" /> Sınav Dersi Ekle
              </GlassButton>
            </form>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {panel.courses.map((k) => (
                <div key={k.id} className="flex items-center justify-between px-3 py-2 rounded-xl glass-pill text-xs">
                  <span>
                    <strong>{k.name}</strong> ({k.studentCount} öğr • {k.durationMin} dk)
                  </span>
                  <button
                    type="button"
                    aria-label="Sınav Dersi Sil"
                    onClick={() => persist({ ...panel, courses: panel.courses.filter((x) => x.id !== k.id) })}
                    className="cursor-pointer opacity-70 hover:opacity-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      )}

      {/* TAB 3: INVIGILATORS & LOAD BARS */}
      {tab === 'invigilators' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <GlassCard className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Gözetmen Yük Dağılımı</h3>
              <GlassButton size="sm" variant="primary" onClick={runFairInvigilators}>
                Adil Dağıt
              </GlassButton>
            </div>
            {teachers.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Henüz öğretmen tanımlanmadı. Yetki & Personel sekmesinden öğretmen ekleyin.
              </p>
            ) : (
              <div className="space-y-2.5">
                {teachers.map((t) => {
                  const load = invigilatorLoads[t.id] || 0;
                  const pct = Math.round((load / maxLoad) * 100);
                  return (
                    <div key={t.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold truncate">{t.name}</span>
                        <span className="font-bold">{load} görev</span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                        <div className="h-full bg-[#CCFF00] rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>

          <GlassCard className="lg:col-span-7 space-y-3">
            <h3 className="text-sm font-bold">Oturum Bazlı Gözetmenler & Yedek Bulucu</h3>
            {panel.slots.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">Planlanmış oturum yok.</p>
            ) : (
              <div className="space-y-2.5">
                {panel.slots.map((s) => {
                  const c = panel.courses.find((x) => x.id === s.courseId);
                  const invNames = s.invigilatorIds
                    .map((id) => state.users.find((u) => u.id === id)?.name)
                    .filter(Boolean);
                  return (
                    <div key={s.id} className="p-3 rounded-2xl glass-pill flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold">
                          {s.date} {s.time} • {c?.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          Gözetmenler: {invNames.join(', ') || 'Atanmadı'}
                        </p>
                      </div>
                      <GlassButton size="sm" variant="secondary" onClick={() => setBackupSlot(s)}>
                        <UserCheck className="w-3.5 h-3.5" />
                        Yedek Bul
                      </GlassButton>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>
        </div>
      )}

      {/* TAB 4: PRINT STUDIO & DOCUMENTS */}
      {tab === 'print' && (
        <div className="space-y-4">
          <GlassCard className="no-print flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'schedule', label: 'A4 Sınav Takvimi' },
                  { id: 'attendance', label: 'Yoklama Tutanağı' },
                  { id: 'envelopes', label: 'Zarf Etiketleri' },
                  { id: 'seating', label: 'Oturma Krokisi' },
                  { id: 'assignment', label: 'Görevlendirme Yazısı' },
                ] as { id: typeof printMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPrintMode(m.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                    printMode === m.id ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00]' : 'glass-pill'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <GlassButton size="sm" variant="secondary" onClick={copyWhatsAppAnnouncement}>
                <Copy className="w-3.5 h-3.5" /> WhatsApp Metni
              </GlassButton>
              <GlassButton size="sm" variant="secondary" onClick={exportCsv}>
                <FileSpreadsheet className="w-3.5 h-3.5" /> Excel / CSV
              </GlassButton>
              <GlassButton size="sm" variant="primary" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" /> A4 PDF Yazdır
              </GlassButton>
            </div>
          </GlassCard>

          {panel.slots.length > 0 && printMode !== 'schedule' && (
            <div className="no-print">
              <select
                value={activePrintSlot?.id || ''}
                onChange={(e) => setSelectedPrintSlotId(e.target.value)}
                className={`${inputClass} max-w-md`}
              >
                {panel.slots.map((s) => {
                  const c = panel.courses.find((x) => x.id === s.courseId);
                  return (
                    <option key={s.id} value={s.id}>
                      {s.date} {s.time} — {c?.name}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {/* Printable A4 Sheet Preview */}
          <GlassCard className="p-6 space-y-4">
            <div className="text-center border-b border-[var(--border-strong)] pb-3">
              <p className="text-xs font-bold tracking-widest uppercase">
                T.C. PURSAKLAR KAYMAKAMLIĞI • TURGUT ÖZAL ORTAOKULU MÜDÜRLÜĞÜ
              </p>
              <h2 className="text-base font-extrabold mt-1">{panel.termName}</h2>
            </div>

            {printMode === 'schedule' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border-strong)]">
                      <th className="py-2 pr-3">Tarih / Saat</th>
                      <th className="py-2 pr-3">Sınav Dersi</th>
                      <th className="py-2 pr-3">Şubeler</th>
                      <th className="py-2 pr-3">Salonlar</th>
                      <th className="py-2">Gözetmenler</th>
                    </tr>
                  </thead>
                  <tbody>
                    {panel.slots.map((s) => {
                      const c = panel.courses.find((x) => x.id === s.courseId);
                      return (
                        <tr key={s.id} className="border-b border-[var(--border-glass)]">
                          <td className="py-2 pr-3 font-semibold">{s.date} • {s.time}</td>
                          <td className="py-2 pr-3 font-bold">{c?.name}</td>
                          <td className="py-2 pr-3">
                            {(c?.classIds || []).map((id) => panel.classes.find((x) => x.id === id)?.name).join(', ')}
                          </td>
                          <td className="py-2 pr-3">
                            {s.roomIds.map((id) => panel.rooms.find((x) => x.id === id)?.name).join(', ')}
                          </td>
                          <td className="py-2">
                            {s.invigilatorIds.map((id) => state.users.find((x) => x.id === id)?.name).join(', ') || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {printMode === 'seating' && activePrintSlot && (
              <div className="space-y-4">
                {activePrintSlot.roomIds.map((rid) => {
                  const room = panel.rooms.find((r) => r.id === rid);
                  if (!room) return null;
                  const seats = Array.from({ length: room.rows * room.cols }, (_, i) => i + 1);
                  return (
                    <div key={rid} className="space-y-2">
                      <p className="text-xs font-bold">
                        Oturma Krokisi — {room.name} ({room.rows}×{room.cols} • Kapasite: {room.examCapacity})
                      </p>
                      <div
                        className="grid gap-1.5"
                        style={{ gridTemplateColumns: `repeat(${room.cols}, minmax(0, 1fr))` }}
                      >
                        {seats.map((num) => (
                          <div
                            key={num}
                            className="p-2 rounded-lg border border-[var(--border-strong)] text-center text-[11px] font-bold"
                          >
                            Sıra {num}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {printMode === 'envelopes' && activePrintSlot && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {activePrintSlot.roomIds.map((rid, idx) => {
                  const room = panel.rooms.find((r) => r.id === rid);
                  const course = panel.courses.find((c) => c.id === activePrintSlot.courseId);
                  const inv = state.users.find((u) => u.id === activePrintSlot.invigilatorIds[idx]);
                  return (
                    <div key={rid} className="p-4 rounded-2xl border-2 border-[var(--border-strong)] space-y-1.5 text-xs">
                      <p className="font-extrabold uppercase">SINAV EVRAK ZARFI ETİKETİ</p>
                      <p><strong>Ders:</strong> {course?.name}</p>
                      <p><strong>Tarih / Saat:</strong> {activePrintSlot.date} • {activePrintSlot.time}</p>
                      <p><strong>Salon:</strong> {room?.name} (Kapasite: {room?.examCapacity})</p>
                      <p><strong>Gözetmen:</strong> {inv?.name || 'Atanmadı'}</p>
                      <p className="pt-2 text-[11px] text-[var(--text-secondary)]">Teslim Alan İmza: ____________</p>
                    </div>
                  );
                })}
              </div>
            )}

            {printMode === 'attendance' && activePrintSlot && (
              <div className="space-y-3 text-xs">
                <p className="font-bold">
                  SINAV YOKLAMA TUTANAĞI — {panel.courses.find((c) => c.id === activePrintSlot.courseId)?.name} ({activePrintSlot.date} {activePrintSlot.time})
                </p>
                <p className="text-[var(--text-secondary)]">
                  KVKK gereği öğrenci kimlik verisi sistemde saklanmaz; boş sıra listesi baskı sonrası salon gözetmeni tarafından doldurulur.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {Array.from({ length: 12 }, (_, i) => (
                    <div key={i} className="p-2 border border-[var(--border-glass)] rounded-lg flex justify-between">
                      <span>{i + 1}. Öğrenci No / Ad Soyad:</span>
                      <span>İmza: ______</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {printMode === 'assignment' && activePrintSlot && (
              <div className="space-y-3 text-xs leading-relaxed">
                <p className="font-bold">GÖREVLENDİRME YAZISI</p>
                <p>
                  Sayın{' '}
                  <strong>
                    {activePrintSlot.invigilatorIds
                      .map((id) => state.users.find((u) => u.id === id)?.name)
                      .filter(Boolean)
                      .join(', ') || 'Gözetmen Öğretmen'}
                  </strong>
                  ,
                </p>
                <p>
                  {panel.termName} kapsamında <strong>{activePrintSlot.date}</strong> tarihinde saat{' '}
                  <strong>{activePrintSlot.time}</strong> itibarıyla yapılacak olan{' '}
                  <strong>{panel.courses.find((c) => c.id === activePrintSlot.courseId)?.name}</strong>{' '}
                  sınavında gözetmen olarak görevlendirilmiş bulunmaktasınız. Sınavdan 15 dakika önce
                  idareden sınav evrak zarfını teslim almanız rica olunur.
                </p>
                <div className="pt-6 text-right font-bold">Okul Müdürü</div>
              </div>
            )}
          </GlassCard>
        </div>
      )}

      {/* TAB 5: EVRAK & TESLİM TAKİBİ */}
      {tab === 'tracking' && (
        <div className="space-y-3">
          {panel.slots.length === 0 ? (
            <EmptyState
              icon={<Download className="w-5 h-5" />}
              title="Takip edilecek sınav oturumu yok"
              description="Sınav Stüdyosu üzerinden oturum oluşturduğunuzda evrak teslim akışı burada görünür."
            />
          ) : (
            panel.slots.map((s) => {
              const c = panel.courses.find((x) => x.id === s.courseId);
              const statuses: ExamSlot['trackingStatus'][] = [
                'Planlandı',
                'Zarf Basıldı',
                'Gözetmene Teslim',
                'İdareye Teslim',
              ];
              return (
                <GlassCard key={s.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold">{c?.name} • {s.date} {s.time}</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Mevcut Durum: <strong className="text-[var(--text-primary)]">{s.trackingStatus}</strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {statuses.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updateTracking(s.id, st)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer ${
                          s.trackingStatus === st
                            ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00]'
                            : 'glass-pill text-[var(--text-secondary)]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </GlassCard>
              );
            })
          )}
        </div>
      )}

      {/* BACKUP INVIGILATOR MODAL */}
      <GlassModal
        open={Boolean(backupSlot)}
        onClose={() => setBackupSlot(null)}
        title="Yedek Gözetmen Bulucu"
        subtitle={backupSlot ? `${backupSlot.date} • ${backupSlot.time} için müsait öğretmenler` : ''}
      >
        {backupSlot && (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {findBackupInvigilators(panel, backupSlot, teachers).map((t) => (
              <div key={t.id} className="flex items-center justify-between p-3 rounded-2xl glass-pill">
                <div>
                  <p className="text-xs font-bold">{t.name}</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Mevcut yük: {invigilatorLoads[t.id] || 0} görev
                  </p>
                </div>
                <GlassButton
                  size="sm"
                  variant="primary"
                  onClick={async () => {
                    const nextSlots = panel.slots.map((s) =>
                      s.id === backupSlot.id
                        ? { ...s, invigilatorIds: [...s.invigilatorIds.slice(0, Math.max(0, s.roomIds.length - 1)), t.id] }
                        : s
                    );
                    await persist({ ...panel, slots: nextSlots }, `Yedek gözetmen atandı: ${t.name}`);
                    setBackupSlot(null);
                  }}
                >
                  Ata
                </GlassButton>
              </div>
            ))}
          </div>
        )}
      </GlassModal>
    </div>
  );
};
