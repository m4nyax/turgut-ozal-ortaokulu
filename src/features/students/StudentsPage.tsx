import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  GraduationCap,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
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
import { LiquidGlassToggle } from '@/components/ui/LiquidGlassToggle';
import { useApp } from '@/context/AppContext';
import { StudentOperationalLogType, StudentRecord } from '@/types';
import { getTodayTurkishDay, getTurkeyTodayIso } from '@/utils/format';
import { hasPermission } from '@/utils/rbac';
import { AttendanceModal, AttendanceModalTarget } from '@/features/students/AttendanceModal';
import { DutyStudentsAndBusesTab, LgsAnalysisTab } from '@/features/students/LgsAndDismissalTabs';
import { AbsenceWarningLettersTab, HealthAndKvkkTab } from '@/features/students/StudentProTabs';
import { StudentQuickSlipModal } from '@/features/students/StudentQuickSlipModal';

const LOG_LABELS: Record<StudentOperationalLogType, { label: string; variant: 'warning' | 'danger' | 'info' | 'lime' }> = {
  late_slip: { label: 'Geç Kağıdı', variant: 'warning' },
  infirmary: { label: 'Revir Sevk', variant: 'danger' },
  early_leave: { label: 'Veli İzniyle Çıkış', variant: 'info' },
  guidance_referral: { label: 'Rehberlik', variant: 'lime' },
};

export const StudentsPage: React.FC = () => {
  const {
    state,
    currentUser,
    upsertStudents,
    updateStudent,
    deleteStudent,
    clearClassStudents,
    deleteStudentLog,
    confirmAction,
    notify,
  } = useApp();

  const [tab, setTab] = useState<
    'roster' | 'attendance' | 'slips' | 'absence_letters' | 'health_kvkk' | 'lgs' | 'duty_bus'
  >('roster');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [query, setQuery] = useState('');

  // Add / Edit single student modal
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [stuNo, setStuNo] = useState('');
  const [stuName, setStuName] = useState('');
  const [stuClass, setStuClass] = useState('8-A');
  const [stuGender, setStuGender] = useState<'' | 'K' | 'E'>('');
  const [stuFrontRow, setStuFrontRow] = useState(false);
  const [stuSpecialNote, setStuSpecialNote] = useState('');
  const [stuParentNote, setStuParentNote] = useState('');

  // Bulk Excel / Paste Import modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkDefaultClass, setBulkDefaultClass] = useState('8-A');
  const [bulkText, setBulkText] = useState('');

  // Integrated Quick Attendance & Quick Slip modals
  const [attendanceTarget, setAttendanceTarget] = useState<AttendanceModalTarget | null>(null);
  const [slipModalOpen, setSlipModalOpen] = useState(false);
  const [slipPreselected, setSlipPreselected] = useState<StudentRecord | null>(null);

  const canManageRoster = Boolean(
    currentUser &&
      (hasPermission(currentUser, 'schedule_manage', state.rolePermissions) ||
        hasPermission(currentUser, 'exams_manage', state.rolePermissions))
  );

  const allClasses = useMemo(() => {
    const set = new Set<string>();
    (state.students || []).forEach((s) => set.add(s.className));
    (state.examPanel.classes || []).forEach((c) => set.add(c.name));
    (state.scheduleStudio?.classes || []).forEach((c) => set.add(c.name));
    (state.lessons || []).forEach((l) => set.add(l.className));
    return Array.from(set)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'tr-TR', { numeric: true }));
  }, [state.students, state.examPanel.classes, state.scheduleStudio?.classes, state.lessons]);

  const filteredStudents = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    return (state.students || [])
      .filter((s) => {
        if (selectedClass !== 'all' && s.className !== selectedClass) return false;
        if (!q) return true;
        return (
          s.fullName.toLocaleLowerCase('tr-TR').includes(q) ||
          s.studentNo.toLocaleLowerCase('tr-TR').includes(q) ||
          s.className.toLocaleLowerCase('tr-TR').includes(q)
        );
      })
      .sort((a, b) =>
        a.className !== b.className
          ? a.className.localeCompare(b.className, 'tr-TR', { numeric: true })
          : a.studentNo.localeCompare(b.studentNo, 'tr-TR', { numeric: true })
      );
  }, [state.students, selectedClass, query]);

  const todayIso = getTurkeyTodayIso();
  const todayAttendance = useMemo(
    () => (state.attendanceRecords || []).filter((a) => a.date === todayIso),
    [state.attendanceRecords, todayIso]
  );
  const todayLogs = useMemo(
    () => (state.studentLogs || []).filter((l) => l.date === todayIso),
    [state.studentLogs, todayIso]
  );

  if (!currentUser) return null;

  if (currentUser.role === 'staff' || currentUser.role === 'parent') {
    return (
      <GlassCard>
        <p className="text-sm font-bold">KVKK Korumalı Akademik Alan</p>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          Sınıf öğrenci listeleri KVKK gereği yalnızca Okul Müdürü, Müdür Yardımcıları ve
          Öğretmenler tarafından görüntülenebilir.
        </p>
      </GlassCard>
    );
  }

  const openAddModal = () => {
    setEditingStudent(null);
    setStuNo('');
    setStuName('');
    setStuClass(selectedClass !== 'all' ? selectedClass : allClasses[0] || '8-A');
    setStuGender('');
    setStuFrontRow(false);
    setStuSpecialNote('');
    setStuParentNote('');
    setStudentModalOpen(true);
  };

  const openEditModal = (stu: StudentRecord) => {
    setEditingStudent(stu);
    setStuNo(stu.studentNo);
    setStuName(stu.fullName);
    setStuClass(stu.className);
    setStuGender(stu.gender || '');
    setStuFrontRow(Boolean(stu.frontRowPreferred));
    setStuSpecialNote(stu.specialNeedsNote || '');
    setStuParentNote(stu.parentContactNote || '');
    setStudentModalOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stuNo.trim() || !stuName.trim() || !stuClass.trim()) return;
    if (/\b\d{11}\b/.test(stuNo) || /\b\d{11}\b/.test(stuName)) {
      notify(
        'KVKK Koruması',
        '11 haneli T.C. kimlik numarası girilmemelidir. Yalnızca Okul Numarası kullanın.',
        'normal',
        'warning'
      );
      return;
    }

    if (editingStudent) {
      await updateStudent(editingStudent.id, {
        studentNo: stuNo.trim(),
        fullName: stuName.trim(),
        className: stuClass.trim().toLocaleUpperCase('tr-TR'),
        gender: stuGender || undefined,
        frontRowPreferred: stuFrontRow,
        specialNeedsNote: stuSpecialNote.trim(),
        parentContactNote: stuParentNote.trim(),
      });
      notify('Öğrenci bilgisi güncellendi', stuName.trim(), 'normal', 'success');
    } else {
      await upsertStudents([
        {
          studentNo: stuNo.trim(),
          fullName: stuName.trim(),
          className: stuClass.trim().toLocaleUpperCase('tr-TR'),
          gender: stuGender || undefined,
          frontRowPreferred: stuFrontRow,
          specialNeedsNote: stuSpecialNote.trim() || undefined,
          parentContactNote: stuParentNote.trim() || undefined,
        },
      ]);
      notify('Öğrenci listeye eklendi', `${stuName.trim()} (${stuClass.toLocaleUpperCase('tr-TR')})`, 'normal', 'success');
    }
    setStudentModalOpen(false);
  };

  const parseAndImportBulk = async (rawText: string) => {
    const lines = rawText
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const items: Parameters<typeof upsertStudents>[0] = [];
    let skippedNoClass = 0;
    lines.forEach((line, idx) => {
      const cols = line
        .split(/[\t;|,]/)
        .map((c) => c.replace(/^"|"$/g, '').trim())
        .filter((c) => !/^\d{11}$/.test(c)); // Strip any accidental 11-digit T.C. column automatically!
      if (cols.length < 2) return;
      if (idx === 0 && /numara|no|şube|sube|ad\s*soyad|öğrenci/i.test(line)) return;

      // Supports either: [Şube, Okul No, Ad Soyad] OR [Okul No, Ad Soyad, Şube?]
      if (/^[5678]\s*[-/]?\s*[A-Za-zÇĞİÖŞÜçğıöşü]$/.test(cols[0]) && cols.length >= 3) {
        const normCls = cols[0].replace(/\s+/g, '').replace('/', '-').toLocaleUpperCase('tr-TR');
        const clsFormatted = normCls.includes('-') ? normCls : `${normCls[0]}-${normCls.slice(1)}`;
        items.push({
          className: clsFormatted,
          studentNo: cols[1],
          fullName: cols[2],
        });
      } else {
        const maybeCls = (cols[2] && /^[5678]/.test(cols[2]) ? cols[2] : bulkDefaultClass).trim();
        const normCls = maybeCls.replace(/\s+/g, '').replace('/', '-').toLocaleUpperCase('tr-TR');
        if (!normCls || normCls.length < 2) {
          skippedNoClass++;
          return;
        }
        const clsFormatted = normCls.includes('-') ? normCls : `${normCls[0]}-${normCls.slice(1)}`;
        items.push({
          studentNo: cols[0],
          fullName: cols[1],
          className: clsFormatted,
        });
      }
    });

    if (items.length === 0 && skippedNoClass > 0) {
      notify(
        'Varsayılan Şube Belirtin',
        'Satırlarda şube sütunu yoksa üstteki Varsayılan Şube alanını (örn. 8-A) doldurmalısınız.',
        'normal',
        'warning'
      );
      return;
    }

    if (items.length === 0) {
      notify(
        'Geçerli satır bulunamadı',
        'Örnek biçim: 142 [Tab veya ;] Ahmet Yılmaz',
        'normal',
        'warning'
      );
      return;
    }

    const res = await upsertStudents(items);
    setBulkText('');
    setBulkOpen(false);
    notify(
      'Sınıf Listesi Aktarıldı',
      `+${res.added} yeni öğrenci eklendi, ${res.updated} kayıt güncellendi.`,
      'normal',
      'success'
    );
  };

  const handleBulkExcelUpload = async (file?: File) => {
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.txt') || file.name.toLowerCase().endsWith('.csv')) {
      await parseAndImportBulk(await file.text());
      return;
    }
    try {
      const ExcelJS = (await import('exceljs')).default;
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(await file.arrayBuffer());
      const ws = wb.worksheets[0];
      if (!ws) return;
      const rows: string[] = [];
      ws.eachRow((row) => {
        const vals = (Array.isArray(row.values) ? row.values.slice(1) : []).map((v) =>
          String(v ?? '').trim()
        );
        if (vals.filter(Boolean).length >= 2) rows.push(vals.join('\t'));
      });
      await parseAndImportBulk(rows.join('\n'));
    } catch {
      notify('Excel dosyası okunamadı', 'Lütfen standart .xlsx tablosu seçin.', 'normal', 'danger');
    }
  };

  const handleExportClassExcel = async () => {
    if (filteredStudents.length === 0) return;
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Öğrenci Listesi');
    const hdr = ws.addRow(['Şube', 'Okul No', 'Ad Soyad', 'Ön Sıra / Destek', 'Not']);
    hdr.font = { bold: true };
    filteredStudents.forEach((s) => {
      ws.addRow([
        s.className,
        s.studentNo,
        s.fullName,
        s.frontRowPreferred ? 'Evet' : '',
        s.specialNeedsNote || '',
      ]);
    });
    ws.columns = [{ width: 10 }, { width: 12 }, { width: 28 }, { width: 16 }, { width: 32 }];
    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Turgut_Ozal_Ogrenci_Listesi_${selectedClass === 'all' ? 'Tumu' : selectedClass}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Top KPI & Ecosystem Integration Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
        <GlassCard>
          <p className="text-xs text-[var(--text-secondary)]">Kayıtlı Öğrenci</p>
          <p className="text-2xl sm:text-3xl font-extrabold mt-1">{state.students.length}</p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{allClasses.length} şube aktif</p>
        </GlassCard>
        <GlassCard>
          <p className="text-xs text-[var(--text-secondary)]">Bugün Alınan Yoklama</p>
          <p className="text-2xl sm:text-3xl font-extrabold mt-1">{todayAttendance.length}</p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
            Toplam {todayAttendance.reduce((acc, r) => acc + r.absentStudentIds.length, 0)} devamsız kaydı
          </p>
        </GlassCard>
        <GlassCard>
          <p className="text-xs text-[var(--text-secondary)]">Bugün Öğrenci Fişi</p>
          <p className="text-2xl sm:text-3xl font-extrabold mt-1">{todayLogs.length}</p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Geç kağıdı, revir & izin</p>
        </GlassCard>
        <GlassCard>
          <p className="text-xs text-[var(--text-secondary)]">Kelebek Sınav Uyumu</p>
          <p className="text-lg sm:text-xl font-extrabold mt-1.5 text-[var(--accent-ink)]">
            Otomatik Aktif
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Sıfır T.C. • KVKK Uyumlu</p>
        </GlassCard>
      </div>

      {/* Action Bar — Two-row responsive stack so tabs and action buttons never collide */}
      <div className="flex flex-col gap-2.5">
        <div className="w-full min-w-0">
          <SegmentedRail
            value={tab}
            onChange={setTab}
            fadeRight={false}
            className="flex-wrap sm:flex-nowrap"
            items={[
              { id: 'roster', label: 'Sınıf Listeleri', badge: state.students.length },
              { id: 'attendance', label: 'Yoklama Özeti', badge: todayAttendance.length || undefined },
              { id: 'slips', label: 'Geç Kağıdı & Revir', badge: todayLogs.length || undefined },
              {
                id: 'absence_letters',
                label: '5/10/15 Gün Mektup',
                badge: state.absenceLetters.length || undefined,
              },
              {
                id: 'health_kvkk',
                label: 'Sağlık & KVKK',
                badge: state.students.filter((s) => Boolean(s.healthAlert)).length || undefined,
              },
              { id: 'lgs', label: 'LGS & Deneme Analizi', badge: state.lgsTrials.length || undefined },
              { id: 'duty_bus', label: 'Nöbetçi Öğrenci & Servis', badge: state.schoolBuses.length || undefined },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <GlassButton
            size="sm"
            variant="secondary"
            onClick={() => {
              setSlipPreselected(null);
              setSlipModalOpen(true);
            }}
          >
            <Clock className="w-3.5 h-3.5" />
            Geç Kağıdı / Revir Fişi
          </GlassButton>

          {canManageRoster && (
            <>
              <GlassButton
                size="sm"
                variant="secondary"
                onClick={() => {
                  setBulkDefaultClass(selectedClass !== 'all' ? selectedClass : allClasses[0] || '8-A');
                  setBulkOpen(true);
                }}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Excel / Toplu Ekle
              </GlassButton>
              <GlassButton size="sm" variant="primary" onClick={openAddModal}>
                <UserPlus className="w-3.5 h-3.5" />
                Öğrenci Ekle
              </GlassButton>
            </>
          )}
        </div>
      </div>

      {tab === 'roster' && (
        <div className="space-y-3.5">
          {/* Class Filter Rail + Search */}
          <GlassCard className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Öğrenci adı, okul numarası veya şube ara..."
                  className={`${inputClass} pl-10`}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedClass !== 'all' && (
                  <GlassButton
                    size="sm"
                    variant="primary"
                    onClick={() =>
                      setAttendanceTarget({
                        className: selectedClass,
                        subject: 'Hızlı Sınıf Yoklaması',
                        day: getTodayTurkishDay(),
                        period: 0,
                        kind: 'lesson',
                        sourceId: `quick-roster-${selectedClass}`,
                      })
                    }
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    {selectedClass} Hızlı Yoklama Al
                  </GlassButton>
                )}

                {filteredStudents.length > 0 && (
                  <GlassButton size="sm" variant="outline" onClick={handleExportClassExcel}>
                    <Download className="w-3.5 h-3.5" />
                    Excel İndir
                  </GlassButton>
                )}

                {canManageRoster && selectedClass !== 'all' && filteredStudents.length > 0 && (
                  <GlassButton
                    size="sm"
                    variant="danger"
                    onClick={async () => {
                      const ok = await confirmAction({
                        title: `${selectedClass} Şube Listesini Temizle`,
                        message: `${selectedClass} şubesindeki tüm öğrenci kayıtları silinecek. Onaylıyor musunuz?`,
                        confirmLabel: 'Şubeyi Temizle',
                        danger: true,
                      });
                      if (ok) await clearClassStudents(selectedClass);
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Şubeyi Temizle
                  </GlassButton>
                )}
              </div>
            </div>

            {allClasses.length > 0 && (
              <div className="pill-rail pill-rail-fade pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedClass('all')}
                  className={`shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-2xl text-xs font-semibold border cursor-pointer ${
                    selectedClass === 'all'
                      ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/15'
                      : 'glass-pill text-[var(--text-secondary)]'
                  }`}
                >
                  Tüm Şubeler ({state.students.length})
                </button>
                {allClasses.map((cls) => {
                  const cnt = state.students.filter((s) => s.className === cls).length;
                  const active = selectedClass === cls;
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setSelectedClass(cls)}
                      className={`shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-2xl text-xs font-semibold border cursor-pointer ${
                        active
                          ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/15'
                          : 'glass-pill text-[var(--text-secondary)]'
                      }`}
                    >
                      {cls} ({cnt})
                    </button>
                  );
                })}
              </div>
            )}
          </GlassCard>

          {filteredStudents.length === 0 ? (
            <EmptyState
              icon={<GraduationCap className="w-5 h-5" />}
              title="Henüz öğrenci listesi bulunmuyor"
              description={
                canManageRoster
                  ? 'Excel tablosundan kopyala-yapıştır yaparak veya .xlsx yükleyerek saniyeler içinde sınıf öğrenci listelerini oluşturabilirsiniz. Eklenen listeler Kelebek Sınav Oturma Düzeni, 10 Saniyede Ders Yoklaması ve ŞÖK Toplantı ekranlarına otomatik bağlanır.'
                  : 'Müdür veya Müdür Yardımcısı sınıf öğrenci listelerini yüklediğinde burada görüntülenecektir.'
              }
              action={
                canManageRoster ? (
                  <GlassButton variant="primary" onClick={() => setBulkOpen(true)}>
                    <Upload className="w-4 h-4" />
                    Excel veya Listeden Toplu Öğrenci Yükle
                  </GlassButton>
                ) : undefined
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredStudents.map((stu) => (
                <GlassCard key={stu.id} className="flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-ink)] border border-[var(--accent-border)] font-extrabold text-xs flex items-center justify-center tabular-nums shrink-0">
                        {stu.studentNo}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-[var(--text-primary)] truncate">
                          {stu.fullName}
                        </h4>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <GlassBadge variant="lime">{stu.className}</GlassBadge>
                          {stu.frontRowPreferred && (
                            <GlassBadge variant="info">Ön Sıra Önceliği</GlassBadge>
                          )}
                          {stu.healthAlert?.condition && (
                            <GlassBadge variant="danger">Sağlık: {stu.healthAlert.condition}</GlassBadge>
                          )}
                          {stu.mediaConsent === 'denied' && (
                            <GlassBadge variant="warning">Fotoğraf İzni Yok</GlassBadge>
                          )}
                        </div>
                        {stu.specialNeedsNote && (
                          <p className="text-[11px] text-[var(--text-secondary)] mt-1.5 line-clamp-2">
                            Not: {stu.specialNeedsNote}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-[var(--border-glass)] flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSlipPreselected(stu);
                        setSlipModalOpen(true);
                      }}
                      className="text-[11px] font-semibold text-[var(--accent-ink)] hover:underline cursor-pointer"
                    >
                      + Geç Kağıdı / Sevk
                    </button>

                    {canManageRoster && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(stu)}
                          aria-label="Öğrenciyi Düzenle"
                          className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirmAction({
                              title: 'Öğrenciyi Sil',
                              message: `${stu.fullName} (${stu.className}) kaydı silinsin mi?`,
                              confirmLabel: 'Sil',
                              danger: true,
                            });
                            if (ok) await deleteStudent(stu.id);
                          }}
                          aria-label="Öğrenciyi Sil"
                          className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--semantic-danger)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'attendance' && (
        <div className="space-y-3">
          {(state.attendanceRecords || []).length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="w-5 h-5" />}
              title="Henüz ders veya kurs yoklaması alınmadı"
              description="Ders Programı kartlarından veya şube seçerek 10 saniyede yoklama aldığınızda anlık devamsızlık özeti burada listelenir."
            />
          ) : (
            (state.attendanceRecords || []).slice(0, 40).map((rec) => {
              const absentNames = rec.absentStudentIds
                .map((id) => state.students.find((s) => s.id === id))
                .filter((x): x is StudentRecord => Boolean(x));
              const lateNames = rec.lateStudentIds
                .map((id) => state.students.find((s) => s.id === id))
                .filter((x): x is StudentRecord => Boolean(x));

              return (
                <GlassCard key={rec.id} className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <GlassBadge variant="lime">{rec.className}</GlassBadge>
                      <GlassBadge variant="outline">
                        {rec.date} • {rec.period}. Ders
                      </GlassBadge>
                      <span className="text-xs font-bold">{rec.subject}</span>
                    </div>
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      Öğretmen: {rec.teacherName}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    <GlassBadge variant={rec.absentStudentIds.length > 0 ? 'danger' : 'success'}>
                      {rec.absentStudentIds.length === 0
                        ? 'Tam Kadro Var'
                        : `${rec.absentStudentIds.length} Yok`}
                    </GlassBadge>
                    {rec.lateStudentIds.length > 0 && (
                      <GlassBadge variant="warning">{rec.lateStudentIds.length} Geç</GlassBadge>
                    )}
                    {rec.excusedStudentIds.length > 0 && (
                      <GlassBadge variant="info">{rec.excusedStudentIds.length} İzinli</GlassBadge>
                    )}
                  </div>

                  {absentNames.length > 0 && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      <strong>Gelmeyenler:</strong>{' '}
                      {absentNames.map((s) => `${s.fullName} (#${s.studentNo})`).join(', ')}
                    </p>
                  )}
                  {lateNames.length > 0 && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      <strong>Geç Kalanlar:</strong>{' '}
                      {lateNames.map((s) => `${s.fullName} (#${s.studentNo})`).join(', ')}
                    </p>
                  )}
                  {rec.note && (
                    <p className="text-[11px] text-[var(--text-muted)]">Not: {rec.note}</p>
                  )}
                </GlassCard>
              );
            })
          )}
        </div>
      )}

      {tab === 'slips' && (
        <div className="space-y-3">
          {(state.studentLogs || []).length === 0 ? (
            <EmptyState
              icon={<Clock className="w-5 h-5" />}
              title="Henüz öğrenci işlem fişi yok"
              description="Nöbetçi öğretmen veya idare tarafından oluşturulan geç kağıdı, revir sevki ve veli izinli çıkış fişleri burada takip edilir."
              action={
                <GlassButton
                  variant="primary"
                  onClick={() => {
                    setSlipPreselected(null);
                    setSlipModalOpen(true);
                  }}
                >
                  <Plus className="w-4 h-4" />
                  İlk İşlem Fişini Oluştur
                </GlassButton>
              }
            />
          ) : (
            (state.studentLogs || []).slice(0, 50).map((log) => {
              const meta = LOG_LABELS[log.type] || LOG_LABELS.late_slip;
              return (
                <GlassCard
                  key={log.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <GlassBadge variant={meta.variant}>{meta.label}</GlassBadge>
                      <GlassBadge variant="outline">{log.className}</GlassBadge>
                      <span className="text-xs font-bold">
                        #{log.studentNo} — {log.studentName}
                      </span>
                    </div>
                    {log.note && (
                      <p className="text-xs text-[var(--text-secondary)]">{log.note}</p>
                    )}
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Kaydeden: {log.recordedByName} • {log.date} Saat {log.time}
                    </p>
                  </div>

                  {canManageRoster && (
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirmAction({
                          title: 'İşlem Fişini Sil',
                          message: `${log.studentName} için oluşturulan kayıt silinsin mi?`,
                          confirmLabel: 'Sil',
                          danger: true,
                        });
                        if (ok) await deleteStudentLog(log.id);
                      }}
                      className="self-end sm:self-center w-9 h-9 rounded-2xl glass-pill flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--semantic-danger)] cursor-pointer shrink-0"
                      aria-label="Fişi Sil"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </GlassCard>
              );
            })
          )}
        </div>
      )}

      {tab === 'absence_letters' && <AbsenceWarningLettersTab />}
      {tab === 'health_kvkk' && <HealthAndKvkkTab selectedClass={selectedClass} />}
      {tab === 'lgs' && <LgsAnalysisTab />}
      {tab === 'duty_bus' && <DutyStudentsAndBusesTab />}

      {/* ADD / EDIT SINGLE STUDENT MODAL */}
      <GlassModal
        open={studentModalOpen}
        onClose={() => setStudentModalOpen(false)}
        title={editingStudent ? 'Öğrenci Kaydını Düzenle' : 'Sınıfa Öğrenci Ekle'}
        subtitle="KVKK gereği T.C. kimlik numarası girilmez; yalnızca okul numarası kullanılır"
      >
        <form onSubmit={handleSaveStudent} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Şube</label>
              <input
                type="text"
                required
                value={stuClass}
                onChange={(e) => setStuClass(e.target.value)}
                placeholder="Örn: 8-A"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Okul Numarası</label>
              <input
                type="text"
                required
                value={stuNo}
                onChange={(e) => setStuNo(e.target.value)}
                placeholder="Örn: 142"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className={labelClass}>Öğrenci Adı Soyadı</label>
              <input
                type="text"
                required
                value={stuName}
                onChange={(e) => setStuName(e.target.value)}
                placeholder="Örn: Zeynep Kaya"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Cinsiyet (İsteğe Bağlı)</label>
              <select
                value={stuGender}
                onChange={(e) => setStuGender(e.target.value as '' | 'K' | 'E')}
                className={inputClass}
              >
                <option value="">Belirtilmedi</option>
                <option value="K">Kız</option>
                <option value="E">Erkek</option>
              </select>
            </div>
          </div>

          <div className="p-3 rounded-2xl glass-pill">
            <LiquidGlassToggle
              size="sm"
              checked={stuFrontRow}
              onChange={setStuFrontRow}
              label="Kelebek Sınavlarda Ön Sıra Önceliği"
              description="Görme/işitme veya özel destek gereksinimi olan öğrenciyi sınav salonunda ön sıralara yerleştirir"
            />
          </div>

          <div>
            <label className={labelClass}>Rehberlik / Öğretmen Bilgi Notu (İsteğe Bağlı)</label>
            <input
              type="text"
              value={stuSpecialNote}
              onChange={(e) => setStuSpecialNote(e.target.value)}
              placeholder="Örn: Destek eğitim odası öğrencisi / Gözlük kullanıyor..."
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Veli İletişim Notu (İsteğe Bağlı)</label>
            <input
              type="text"
              value={stuParentNote}
              onChange={(e) => setStuParentNote(e.target.value)}
              placeholder="Örn: Velisi Mehmet Bey (Acil durumda idareden ulaşılır)"
              className={inputClass}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setStudentModalOpen(false)}>
              Vazgeç
            </GlassButton>
            <GlassButton type="submit" variant="primary">
              {editingStudent ? 'Güncelle' : 'Öğrenciyi Kaydet'}
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* BULK EXCEL / PASTE IMPORT MODAL */}
      <GlassModal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Excel veya e-Okul Tablosundan Toplu Sınıf Listesi Yükle"
        subtitle="11 haneli T.C. numaraları sistem tarafından otomatik temizlenir ve kaydedilmez"
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-2xl glass-pill flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
            <Shield className="w-4 h-4 text-[var(--accent-ink)] shrink-0 mt-0.5" />
            <p>
              Excel listenizden <strong>Okul No</strong> ve <strong>Ad Soyad</strong> sütunlarını
              kopyalayıp aşağıya yapıştırabilir veya doğrudan <strong>.xlsx</strong> dosyanızı
              seçebilirsiniz.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className={labelClass}>Varsayılan Şube (Satırda şube yazmıyorsa)</label>
              <input
                type="text"
                value={bulkDefaultClass}
                onChange={(e) => setBulkDefaultClass(e.target.value)}
                placeholder="Örn: 8-A"
                className={inputClass}
              />
            </div>

            <label className="min-h-[44px] px-4 py-2 rounded-2xl glass-pill hover:bg-[var(--surface-hover)] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
              <FileSpreadsheet className="w-4 h-4 text-[var(--accent-ink)]" />
              <span>Excel (.xlsx) Dosyası Seç</span>
              <input
                type="file"
                accept=".xlsx,.csv,.txt"
                className="hidden"
                onChange={(e) => {
                  void handleBulkExcelUpload(e.target.files?.[0]);
                  e.currentTarget.value = '';
                }}
              />
            </label>
          </div>

          <div>
            <label className={labelClass}>
              Veya Tablodan Kopyalayıp Yapıştırın (Her satıra bir öğrenci)
            </label>
            <textarea
              rows={7}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'101\tAhmet Yılmaz\n104\tZeynep Kaya\n8-B\t215\tEmirhan Demir'}
              className={inputClass}
            />
          </div>

          <div className="flex justify-end gap-2">
            <GlassButton variant="ghost" onClick={() => setBulkOpen(false)}>
              Vazgeç
            </GlassButton>
            <GlassButton
              variant="primary"
              disabled={!bulkText.trim()}
              onClick={() => parseAndImportBulk(bulkText)}
            >
              <Sparkles className="w-4 h-4" />
              Listeyi Aktar ve Kaydet
            </GlassButton>
          </div>
        </div>
      </GlassModal>

      <AttendanceModal
        open={Boolean(attendanceTarget)}
        onClose={() => setAttendanceTarget(null)}
        target={attendanceTarget}
      />

      <StudentQuickSlipModal
        open={slipModalOpen}
        onClose={() => setSlipModalOpen(false)}
        preselectedStudent={slipPreselected}
      />
    </div>
  );
};
