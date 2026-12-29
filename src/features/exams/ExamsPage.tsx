import React, { useMemo, useState } from 'react';
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Lock,
  Move,
  Plus,
  Printer,
  QrCode,
  Redo2,
  RefreshCw,
  Send,
  ShieldOff,
  Shuffle,
  Sparkles,
  Trash2,
  Undo2,
  Unlock,
  Users,
} from 'lucide-react';
import { QrActionModal } from '@/components/qr/QrActionModal';
import { buildPublicExamLink, printQrPostersA4 } from '@/utils/qrPrint';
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
import { TurkishDateInput } from '@/components/ui/TurkishDateTimeInputs';
import { useApp } from '@/context/AppContext';
import { ExamPrintStudio } from '@/features/exams/ExamPrintStudio';
import { ExcelExamImportModal, ExamImportEntity } from '@/features/exams/ExcelExamImportModal';
import { MaarifOutcomeAnalysisTab, TermClosureTab } from '@/features/exams/ExamProTabs';
import { TeacherExamDutiesView } from '@/features/exams/TeacherExamDutiesView';
import {
  ExamCourse,
  ExamDeliveryMode,
  ExamKind,
  ExamPanelState,
  ExamSlot,
  ExamTerm,
  ExamTrackingFlags,
} from '@/types';
import {
  autoScheduleExams,
  computeInvigilatorLoads,
  distributeInvigilatorsFairly,
  evaluateSlotPlacement,
  findBackupInvigilatorsForRoom,
  formatTrShortDate,
  getActiveExamDates,
  getActiveExamTerm,
  getEffectiveRoomCapacity,
  getTermSlots,
  suggestSlotsForCourse,
  validateExamSchedule,
} from '@/utils/examScheduler';
import { hasPermission } from '@/utils/rbac';

type ManagerTab =
  | 'studio'
  | 'definitions'
  | 'invigilators'
  | 'print'
  | 'tracking'
  | 'maarif_outcomes'
  | 'term_closure'
  | 'my_duties';

type TeacherTab = 'my_duties' | 'school_calendar' | 'maarif_outcomes' | 'term_closure';

function DraggableCourseChip({
  course,
  classesLabel,
  onQuickPlace,
}: {
  course: ExamCourse;
  classesLabel: string;
  onQuickPlace: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `pool-${course.id}`,
    data: { courseId: course.id },
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`p-2.5 rounded-xl glass-pill border border-[var(--border-glass)] hover:border-[var(--border-strong)] select-none touch-pan-y cursor-grab active:cursor-grabbing transition-opacity ${
        isDragging ? 'opacity-40' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-extrabold truncate">{course.name}</p>
          <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
            {classesLabel} • {course.studentCount} öğr.
          </p>
        </div>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onQuickPlace();
          }}
          className="shrink-0 min-h-[32px] px-2.5 py-1 rounded-lg bg-[var(--accent-color)] text-[var(--accent-contrast)] text-[10px] font-bold cursor-pointer"
        >
          Yerleştir
        </button>
      </div>
      {course.deliveryMode === 'butterfly' && (
        <div className="mt-1.5">
          <GlassBadge variant="info">Kelebek</GlassBadge>
        </div>
      )}
    </div>
  );
}

function DraggableScheduledCard({
  slot,
  course,
  classesLabel,
  roomsLabel,
  invigilatorsLabel,
  status,
  onTogglePin,
  onOpenMove,
  onRemove,
}: {
  slot: ExamSlot;
  course?: ExamCourse;
  classesLabel: string;
  roomsLabel: string;
  invigilatorsLabel: string;
  status: 'green' | 'amber' | 'red';
  onTogglePin: () => void;
  onOpenMove: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `slot-${slot.id}`,
    data: { courseId: slot.courseId, slotId: slot.id },
    disabled: slot.pinned,
  });

  const dotColor =
    status === 'red'
      ? 'bg-[var(--semantic-danger)]'
      : status === 'amber'
      ? 'bg-[var(--semantic-warning)]'
      : 'bg-[var(--semantic-success)]';

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`p-2 rounded-xl border bg-[var(--bg-secondary)] transition-all select-none touch-pan-y ${
        slot.pinned
          ? 'border-[var(--accent-color)] cursor-default'
          : 'border-[var(--border-glass)] hover:border-[var(--border-strong)] cursor-grab active:cursor-grabbing'
      } ${isDragging ? 'opacity-35' : ''}`}
    >
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
          <span className="text-[11px] font-extrabold truncate">
            {course?.name || 'Sınav'}
          </span>
        </div>
        <div
          className="flex items-center gap-0.5 shrink-0"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onOpenMove}
            title="Taşı / Saat Değiştir"
            className="p-1 rounded hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] cursor-pointer"
          >
            <Move className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onTogglePin}
            title={slot.pinned ? 'Kilidi Aç' : 'Sabitle'}
            className="p-1 rounded hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] cursor-pointer"
          >
            {slot.pinned ? <Lock className="w-3 h-3 text-[var(--accent-ink)]" /> : <Unlock className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onClick={onRemove}
            title="Havuza Geri Al"
            className="p-1 rounded hover:bg-[var(--semantic-danger-bg)] text-[var(--text-secondary)] hover:text-[var(--semantic-danger)] cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="text-[10.5px] font-semibold text-[var(--text-primary)] truncate mt-0.5">
        {classesLabel}
        {course?.deliveryMode === 'butterfly' ? ' • Kelebek' : ''}
      </div>
      <div className="text-[10px] text-[var(--text-secondary)] truncate mt-0.5">
        {roomsLabel || 'Salon yok'}
      </div>
      <div className="text-[9.5px] text-[var(--text-muted)] truncate">
        {invigilatorsLabel || 'Gözetmen atanmadı'}
      </div>
      {slot.revised && (
        <span className="inline-block mt-1 px-1.5 py-0.2 rounded text-[9px] font-bold bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)]">
          DEĞİŞTİ
        </span>
      )}
    </div>
  );
}

function DroppableMatrixCell({
  date,
  session,
  evalTone,
  children,
}: {
  date: string;
  session: string;
  evalTone: 'green' | 'amber' | 'red' | null;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `cell|${date}|${session}`,
    data: { date, time: session },
  });

  let bg = 'bg-transparent';
  if (isOver && evalTone === 'green') {
    bg = 'bg-[var(--semantic-success-bg)] ring-2 ring-inset ring-[var(--semantic-success)]';
  } else if (isOver && evalTone === 'amber') {
    bg = 'bg-[var(--semantic-warning-bg)] ring-2 ring-inset ring-[var(--semantic-warning)]';
  } else if (isOver && evalTone === 'red') {
    bg = 'bg-[var(--semantic-danger-bg)] ring-2 ring-inset ring-[var(--semantic-danger)]';
  } else if (evalTone === 'green') {
    bg = 'bg-[var(--semantic-success-bg)]/40';
  } else if (evalTone === 'red') {
    bg = 'bg-[var(--semantic-danger-bg)]/25';
  }

  return (
    <td
      ref={setNodeRef}
      className={`p-1.5 align-top border border-[var(--border-glass)] min-w-[165px] h-[92px] transition-colors ${bg}`}
    >
      <div className="space-y-1.5">{children}</div>
    </td>
  );
}

const TRACK_COLUMNS: {
  key: keyof Pick<
    ExamTrackingFlags,
    | 'questionsReady'
    | 'printedAndSealed'
    | 'deliveredToInvigilator'
    | 'returnedToOffice'
    | 'papersGraded'
    | 'eOkulEntered'
  >;
  label: string;
}[] = [
  { key: 'questionsReady', label: '1. Soru Hazır' },
  { key: 'printedAndSealed', label: '2. Çoğaltıldı / Zarf' },
  { key: 'deliveredToInvigilator', label: '3. Gözetmene Teslim' },
  { key: 'returnedToOffice', label: '4. Zarf İade (İdare)' },
  { key: 'papersGraded', label: '5. Okundu' },
  { key: 'eOkulEntered', label: "6. e-Okul'a Girildi" },
];

export const ExamsPage: React.FC = () => {
  const {
    state,
    currentUser,
    saveExamPanel,
    updateExamTracking,
    publishExamTerm,
    syncExamsFromSchedule,
    updateUser,
    confirmAction,
    notify,
  } = useApp();

  const [managerTab, setManagerTab] = useState<ManagerTab>('studio');
  const [teacherTab, setTeacherTab] = useState<TeacherTab>('my_duties');
  const [classFilter, setClassFilter] = useState<string>('');

  // Undo / Redo history of slots
  const [undoStack, setUndoStack] = useState<ExamSlot[][]>([]);
  const [redoStack, setRedoStack] = useState<ExamSlot[][]>([]);

  // Drag & Mobile Quick-Placement state
  const [draggingCourseId, setDraggingCourseId] = useState<string | null>(null);
  const [draggingSlotId, setDraggingSlotId] = useState<string | undefined>(undefined);
  const [placeModalCourseId, setPlaceModalCourseId] = useState<string | null>(null);

  // Term configuration modal
  const [termModalOpen, setTermModalOpen] = useState(false);
  const [termTitleDraft, setTermTitleDraft] = useState('');
  const [termKindDraft, setTermKindDraft] = useState<ExamKind>('1. Ortak Yazılı');
  const [termSemDraft, setTermSemDraft] = useState<'1. Dönem' | '2. Dönem'>('1. Dönem');
  const [termStartDraft, setTermStartDraft] = useState('');
  const [termEndDraft, setTermEndDraft] = useState('');
  const [termSessionsDraft, setTermSessionsDraft] = useState('');
  const [termMaxDayDraft, setTermMaxDayDraft] = useState('2');
  const [isNewTermMode, setIsNewTermMode] = useState(false);

  // Definitions forms
  const [className, setClassName] = useState('');
  const [classGrade, setClassGrade] = useState('8. Sınıf');
  const [classSize, setClassSize] = useState('28');

  const [roomName, setRoomName] = useState('');
  const [roomRows, setRoomRows] = useState('5');
  const [roomCols, setRoomCols] = useState('4');
  const [roomFloor, setRoomFloor] = useState('1. Kat');

  const [courseName, setCourseName] = useState('');
  const [courseClasses, setCourseClasses] = useState<string[]>([]);
  const [courseDuration, setCourseDuration] = useState('40');
  const [courseDelivery, setCourseDelivery] = useState<ExamDeliveryMode>('standard');
  const [courseOwnerId, setCourseOwnerId] = useState('');

  // Excel import modal
  const [importEntity, setImportEntity] = useState<ExamImportEntity | null>(null);

  // Room-specific Invigilator Swap modal
  const [swapTarget, setSwapTarget] = useState<{
    slot: ExamSlot;
    roomId: string;
    currentTeacherId?: string;
  } | null>(null);

  // QR Envelope modal
  const [qrEnvelope, setQrEnvelope] = useState<{
    open: boolean;
    slotId?: string;
    label: string;
    mode?: 'generate' | 'verify';
  }>({
    open: false,
    label: '',
  });

  // MouseSensor (desktop) + TouchSensor (260ms press-and-hold) so mobile finger scrolling never gets hijacked!
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 260, tolerance: 8 } })
  );

  const panel = state.examPanel;
  const activeTerm = useMemo(
    () => getActiveExamTerm(panel, state.bellSchedule),
    [panel, state.bellSchedule]
  );

  const activeDates = useMemo(() => getActiveExamDates(activeTerm), [activeTerm]);
  const sessions = useMemo(
    () =>
      activeTerm.sessionTimes && activeTerm.sessionTimes.length > 0
        ? activeTerm.sessionTimes
        : ['08:30', '10:10', '11:50', '13:20'],
    [activeTerm.sessionTimes]
  );

  const teachers = useMemo(
    () =>
      state.users.filter(
        (u) => u.active && (u.role === 'teacher' || u.role === 'admin')
      ),
    [state.users]
  );

  const termSlots = useMemo(
    () => getTermSlots(panel, activeTerm.id),
    [panel, activeTerm.id]
  );

  const schedulerCtx = useMemo(
    () => ({
      panel,
      term: activeTerm,
      users: state.users,
      lessons: state.lessons,
      duties: state.duties,
      bells: state.bellSchedule,
    }),
    [panel, activeTerm, state.users, state.lessons, state.duties, state.bellSchedule]
  );

  const report = useMemo(() => validateExamSchedule(schedulerCtx), [schedulerCtx]);

  const invigilatorLoads = useMemo(
    () => computeInvigilatorLoads(termSlots, teachers),
    [termSlots, teachers]
  );

  const maxTeacherLoad = useMemo(
    () => Math.max(1, ...Object.values(invigilatorLoads).map((l) => l.total)),
    [invigilatorLoads]
  );

  // Live hover evaluations during desktop drag
  const dragCellTones = useMemo(() => {
    const map: Record<string, 'green' | 'amber' | 'red'> = {};
    if (!draggingCourseId) return map;
    for (const d of activeDates) {
      for (const s of sessions) {
        const res = evaluateSlotPlacement(
          schedulerCtx,
          draggingCourseId,
          d,
          s,
          draggingSlotId
        );
        map[`${d}|${s}`] = res.status;
      }
    }
    return map;
  }, [draggingCourseId, draggingSlotId, activeDates, sessions, schedulerCtx]);

  const placementSuggestions = useMemo(() => {
    if (!placeModalCourseId) return [];
    const existing = termSlots.find((s) => s.courseId === placeModalCourseId);
    return suggestSlotsForCourse(schedulerCtx, placeModalCourseId, 12, existing?.id);
  }, [placeModalCourseId, termSlots, schedulerCtx]);

  if (!currentUser) return null;

  const canManage = hasPermission(currentUser, 'exams_manage', state.rolePermissions);
  const canStaffManage = hasPermission(currentUser, 'staff_manage', state.rolePermissions);

  // ==========================================================================
  // TEACHER VIEW (Full access to personal duties, availability & school schedule)
  // ==========================================================================
  if (!canManage) {
    return (
      <div className="space-y-4">
        <SegmentedRail
          value={teacherTab}
          onChange={setTeacherTab}
          items={[
            { id: 'my_duties', label: 'Sınav Görevlerim & Müsaitlik' },
            { id: 'school_calendar', label: 'Okul Sınav Takvimi', badge: termSlots.length },
            {
              id: 'maarif_outcomes',
              label: 'Kazanım Analizi',
              badge: state.examOutcomeAnalyses.length || undefined,
            },
            {
              id: 'term_closure',
              label: 'Karne / e-Okul Kapanış',
              badge: state.termClosureChecks.filter((c) => c.teacherId === currentUser.id).length || undefined,
            },
          ]}
        />

        {teacherTab === 'maarif_outcomes' ? (
          <MaarifOutcomeAnalysisTab />
        ) : teacherTab === 'term_closure' ? (
          <TermClosureTab />
        ) : teacherTab === 'my_duties' ? (
          <TeacherExamDutiesView />
        ) : (
          <div className="space-y-3">
            <GlassCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold">{activeTerm.title}</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Okul genel sınav takvimi ({termSlots.length} oturum)
                </p>
              </div>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className={`${inputClass} sm:w-52`}
              >
                <option value="">Tüm Şubeler</option>
                {panel.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </GlassCard>

            {termSlots.length === 0 ? (
              <EmptyState
                icon={<Calendar className="w-5 h-5" />}
                title="Henüz yayınlanmış sınav takvimi bulunmuyor"
                description="Okul idaresi sınav oturumlarını planladığında burada listelenir."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {termSlots
                  .filter((s) => {
                    if (!classFilter) return true;
                    const c = panel.courses.find((x) => x.id === s.courseId);
                    return c?.classIds.includes(classFilter);
                  })
                  .sort((a, b) =>
                    a.date !== b.date ? a.date.localeCompare(b.date) : a.time.localeCompare(b.time)
                  )
                  .map((s) => {
                    const c = panel.courses.find((x) => x.id === s.courseId);
                    const cls = (c?.classIds || [])
                      .map((id) => panel.classes.find((x) => x.id === id)?.name)
                      .filter(Boolean)
                      .join(', ');
                    const rms = s.roomIds
                      .map((id) => panel.rooms.find((x) => x.id === id)?.name)
                      .filter(Boolean)
                      .join(' / ');
                    return (
                      <GlassCard key={s.id}>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <GlassBadge variant="lime">
                            {formatTrShortDate(s.date)} • {s.time}
                          </GlassBadge>
                          {s.revised && <GlassBadge variant="warning">GÜNCELLENDİ</GlassBadge>}
                        </div>
                        <h3 className="text-sm font-extrabold">
                          {c?.name} ({cls})
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)] mt-1">
                          Salonlar: <strong className="text-[var(--text-primary)]">{rms || '—'}</strong>
                        </p>
                      </GlassCard>
                    );
                  })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ==========================================================================
  // MANAGER / COORDINATOR EXAM STUDIO ACTIONS
  // ==========================================================================
  const persist = async (next: ExamPanelState, msg?: string, recordUndo = false) => {
    if (recordUndo) {
      setUndoStack((prev) => [...prev.slice(-19), panel.slots]);
      setRedoStack([]);
    }
    await saveExamPanel(next, msg);
  };

  const handleUndo = async () => {
    const prevSlots = undoStack[undoStack.length - 1];
    if (!prevSlots) return;
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, panel.slots]);
    await saveExamPanel({ ...panel, slots: prevSlots });
  };

  const handleRedo = async () => {
    const nextSlots = redoStack[redoStack.length - 1];
    if (!nextSlots) return;
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, panel.slots]);
    await saveExamPanel({ ...panel, slots: nextSlots });
  };

  const placeCourseIntoSlot = async (courseId: string, date: string, time: string) => {
    const existing = termSlots.find((s) => s.courseId === courseId);
    const ev = evaluateSlotPlacement(schedulerCtx, courseId, date, time, existing?.id);
    const course = panel.courses.find((c) => c.id === courseId);
    if (!course) return;

    if (ev.allocations.length === 0 && panel.rooms.length > 0) {
      notify(
        'Boş salon kalmadı',
        'Bu saat diliminde tüm sınav salonları dolu görünüyor.',
        'normal',
        'danger'
      );
      return;
    }

    const changed = Boolean(existing && (existing.date !== date || existing.time !== time));
    const newSlot: ExamSlot = {
      id: existing?.id || `es-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      termId: activeTerm.id,
      courseId,
      date,
      time,
      durationMin: course.durationMin || 40,
      roomIds: ev.allocations.map((a) => a.roomId),
      allocations: ev.allocations,
      invigilatorIds: changed ? [] : existing?.invigilatorIds || [],
      invigilators: changed ? [] : existing?.invigilators || [],
      pinned: existing?.pinned || false,
      revised: changed || existing?.revised,
      previousSnapshot:
        changed && existing ? { date: existing.date, time: existing.time } : existing?.previousSnapshot,
      trackingStatus: existing?.trackingStatus || 'Planlandı',
      trackingFlags: existing?.trackingFlags,
    };

    const otherSlots = panel.slots.filter((s) => s.id !== newSlot.id && !(s.courseId === courseId && (!s.termId || s.termId === activeTerm.id)));
    await persist(
      { ...panel, slots: [...otherSlots, newSlot] },
      `${course.name} → ${formatTrShortDate(date)} ${time}`,
      true
    );
    setPlaceModalCourseId(null);
  };

  const handleDragStart = (e: DragStartEvent) => {
    const data = e.active.data.current as { courseId?: string; slotId?: string } | undefined;
    if (data?.courseId) {
      setDraggingCourseId(data.courseId);
      setDraggingSlotId(data.slotId);
    }
  };

  const handleDragEnd = async (e: DragEndEvent) => {
    const courseId = draggingCourseId;
    setDraggingCourseId(null);
    setDraggingSlotId(undefined);
    if (!courseId || !e.over) return;
    const overData = e.over.data.current as { date?: string; time?: string } | undefined;
    if (overData?.date && overData?.time) {
      await placeCourseIntoSlot(courseId, overData.date, overData.time);
    }
  };

  const handleAutoSchedule = async () => {
    if (panel.courses.length === 0 || panel.rooms.length === 0) {
      notify(
        'Önce tanımları tamamlayın',
        'Tanımlar sekmesinden şube, salon ve ders ekleyin veya Ders Programından tek tıkla çekin.',
        'normal',
        'warning'
      );
      setManagerTab('definitions');
      return;
    }
    const { slots, unscheduled } = autoScheduleExams(schedulerCtx);
    await persist(
      { ...panel, slots },
      `Otomatik planlama tamamlandı (${
        unscheduled.length > 0 ? `${unscheduled.length} ders yerleşemedi` : 'Sıfır çakışma'
      })`,
      true
    );
  };

  const handleAutoInvigilators = async () => {
    if (teachers.filter((t) => t.canInvigilate !== false).length === 0) {
      notify(
        'Gözetmen öğretmen yok',
        'Yetki & Personel bölümünden öğretmen ekleyin veya muafiyetleri kontrol edin.',
        'normal',
        'warning'
      );
      return;
    }
    const nextSlots = distributeInvigilatorsFairly(schedulerCtx);
    await persist({ ...panel, slots: nextSlots }, 'Adil gözetmen dağıtımı tamamlandı', true);
  };

  const openTermEditor = (createNew: boolean) => {
    setIsNewTermMode(createNew);
    if (createNew) {
      setTermTitleDraft('2026-2027 • 1. Dönem 2. Ortak Yazılı Sınavları');
      setTermKindDraft('2. Ortak Yazılı');
      setTermSemDraft(activeTerm.semester);
      setTermStartDraft(activeTerm.startDate);
      setTermEndDraft(activeTerm.endDate);
      setTermSessionsDraft(sessions.join(', '));
      setTermMaxDayDraft('2');
    } else {
      setTermTitleDraft(activeTerm.title);
      setTermKindDraft(activeTerm.examKind);
      setTermSemDraft(activeTerm.semester);
      setTermStartDraft(activeTerm.startDate);
      setTermEndDraft(activeTerm.endDate);
      setTermSessionsDraft(sessions.join(', '));
      setTermMaxDayDraft(String(activeTerm.maxExamsPerDayPerClass || 2));
    }
    setTermModalOpen(true);
  };

  const handleSaveTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedSessions = termSessionsDraft
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^\d{2}:\d{2}$/.test(s));
    const finalSessions = parsedSessions.length > 0 ? parsedSessions : ['08:30', '10:10', '11:50', '13:20'];
    const existingTerms = panel.terms && panel.terms.length > 0 ? panel.terms : [activeTerm];

    if (isNewTermMode) {
      const newTerm: ExamTerm = {
        id: `eterm-${Date.now()}`,
        academicYear: '2026-2027',
        semester: termSemDraft,
        examKind: termKindDraft,
        title: termTitleDraft.trim() || `${termSemDraft} ${termKindDraft}`,
        startDate: termStartDraft,
        endDate: termEndDraft,
        excludedDates: [],
        sessionTimes: finalSessions,
        maxExamsPerDayPerClass: Number(termMaxDayDraft) || 2,
        minRestMinutes: 15,
        respectWeeklyLessons: true,
        respectDutyTeachers: true,
        status: 'draft',
        versionLabel: 'v1.0',
        publicCode: `TOO-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      };
      await persist(
        {
          ...panel,
          activeTermId: newTerm.id,
          termName: newTerm.title,
          terms: [newTerm, ...existingTerms],
        },
        `Yeni sınav dönemi oluşturuldu: ${newTerm.title}`
      );
    } else {
      const updatedTerms = existingTerms.map((t) =>
        t.id === activeTerm.id
          ? {
              ...t,
              title: termTitleDraft.trim() || t.title,
              semester: termSemDraft,
              examKind: termKindDraft,
              startDate: termStartDraft,
              endDate: termEndDraft,
              sessionTimes: finalSessions,
              maxExamsPerDayPerClass: Number(termMaxDayDraft) || 2,
            }
          : t
      );
      await persist(
        {
          ...panel,
          termName: termTitleDraft.trim() || activeTerm.title,
          terms: updatedTerms,
        },
        'Sınav dönemi ayarları güncellendi'
      );
    }
    setTermModalOpen(false);
  };

  // Definitions Handlers
  const handleAddClass = async (e: React.FormEvent) => {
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
            studentCount: Number(classSize) || 28,
          },
        ],
      },
      `Şube eklendi: ${className.trim()}`
    );
    setClassName('');
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim()) return;
    const rowsNum = Math.max(1, Number(roomRows) || 5);
    const colsNum = Math.max(1, Number(roomCols) || 4);
    const computedCap = rowsNum * colsNum;
    await persist(
      {
        ...panel,
        rooms: [
          ...panel.rooms,
          {
            id: `er-${Date.now()}`,
            code: roomName.trim().slice(0, 10).toUpperCase(),
            name: roomName.trim(),
            examCapacity: computedCap,
            rows: rowsNum,
            cols: colsNum,
            floor: roomFloor,
            active: true,
          },
        ],
      },
      `Sınav salonu eklendi: ${roomName.trim()}`
    );
    setRoomName('');
  };

  const handleAddCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseName.trim() || courseClasses.length === 0) {
      notify('Şube seçin', 'Sınava girecek en az bir şube seçmelisiniz.', 'normal', 'warning');
      return;
    }
    const totalStudents = panel.classes
      .filter((c) => courseClasses.includes(c.id))
      .reduce((sum, c) => sum + c.studentCount, 0);
    const firstCls = panel.classes.find((c) => c.id === courseClasses[0]);

    await persist(
      {
        ...panel,
        courses: [
          ...panel.courses,
          {
            id: `ek-${Date.now()}`,
            code: `${courseName.trim().slice(0, 3).toLocaleUpperCase('tr-TR')}-${(firstCls?.grade || '8')[0]}`,
            name: courseName.trim(),
            grade: firstCls?.grade || '8. Sınıf',
            classIds: courseClasses,
            commonGroup:
              courseClasses.length > 1
                ? `${firstCls?.grade || ''} - ${courseName.trim()}`.trim()
                : undefined,
            durationMin: Number(courseDuration) || 40,
            studentCount: totalStudents || 28,
            ownerTeacherId: courseOwnerId || undefined,
            teacherIds: courseOwnerId ? [courseOwnerId] : [],
            deliveryMode: courseDelivery,
          },
        ],
      },
      `Sınav dersi eklendi: ${courseName.trim()}`
    );
    setCourseName('');
    setCourseClasses([]);
  };

  // Room-Specific Invigilator Swap Handler (Fixes old overwrite bug!)
  const handleAssignRoomInvigilator = async (newTeacherId: string) => {
    if (!swapTarget) return;
    const { slot, roomId } = swapTarget;
    const baseInvigs =
      slot.invigilators && slot.invigilators.length > 0
        ? [...slot.invigilators]
        : slot.roomIds
            .map((rid, idx) =>
              slot.invigilatorIds[idx]
                ? { roomId: rid, teacherId: slot.invigilatorIds[idx], role: 'primary' as const }
                : null
            )
            .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const withoutRoom = baseInvigs.filter((iv) => iv.roomId !== roomId && iv.teacherId !== newTeacherId);
    const updatedInvigs = [...withoutRoom, { roomId, teacherId: newTeacherId, role: 'primary' as const }];

    // Align invigilatorIds strictly in slot.roomIds order
    const orderedIds = slot.roomIds
      .map((rid) => updatedInvigs.find((iv) => iv.roomId === rid)?.teacherId)
      .filter((id): id is string => Boolean(id));

    const nextSlots = panel.slots.map((s) =>
      s.id === slot.id
        ? { ...s, invigilators: updatedInvigs, invigilatorIds: orderedIds }
        : s
    );
    const tName = state.users.find((u) => u.id === newTeacherId)?.name || 'Öğretmen';
    await persist({ ...panel, slots: nextSlots }, `Gözetmen atandı: ${tName}`, true);
    setSwapTarget(null);
  };

  const publicScheduleUrl = `${window.location.origin}/p/${activeTerm.publicCode || 'AKTIF'}`;

  // 5-stage tracking completion percentage
  const totalTrackChecks = termSlots.length * TRACK_COLUMNS.length;
  const completedTrackChecks = termSlots.reduce((sum, s) => {
    const f = s.trackingFlags;
    if (!f) return sum;
    return sum + TRACK_COLUMNS.filter((c) => f[c.key]).length;
  }, 0);
  const trackPct =
    totalTrackChecks > 0 ? Math.round((completedTrackChecks / totalTrackChecks) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* TOP COMMAND HEADER */}
      <GlassCard className="no-print space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
              <GlassBadge variant={activeTerm.status === 'published' ? 'success' : 'warning'}>
                {activeTerm.status === 'published' ? 'YAYINDA' : 'TASLAK'} • {activeTerm.versionLabel}
              </GlassBadge>
              <GlassBadge
                variant={
                  termSlots.length === 0
                    ? 'default'
                    : report.criticalCount > 0
                    ? 'danger'
                    : report.warningCount > 0
                    ? 'warning'
                    : 'success'
                }
              >
                {termSlots.length === 0
                  ? 'Kalite: Hesaplanmadı (0/100)'
                  : `Kalite: ${report.qualityScore}/100`}
              </GlassBadge>
              <GlassBadge variant="outline">{termSlots.length} Oturum</GlassBadge>
              {report.criticalCount > 0 && (
                <GlassBadge variant="danger">{report.criticalCount} Kritik Çakışma</GlassBadge>
              )}
              {report.warningCount > 0 && (
                <GlassBadge variant="warning">{report.warningCount} Uyarı / Eksik</GlassBadge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {panel.terms && panel.terms.length > 1 ? (
                <select
                  value={activeTerm.id}
                  onChange={(e) => {
                    const picked = panel.terms?.find((t) => t.id === e.target.value);
                    if (picked) {
                      persist({ ...panel, activeTermId: picked.id, termName: picked.title });
                    }
                  }}
                  className={`${inputClass} !w-auto font-extrabold`}
                >
                  {panel.terms.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              ) : (
                <h2 className="text-base sm:text-lg font-extrabold line-clamp-2 leading-snug">
                  {activeTerm.title}
                </h2>
              )}

              <button
                type="button"
                onClick={() => openTermEditor(false)}
                className="px-2.5 py-1 rounded-lg glass-pill text-[11px] font-semibold hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                Tarih & Saat Ayarla
              </button>
              <button
                type="button"
                onClick={() => openTermEditor(true)}
                className="px-2.5 py-1 rounded-lg glass-pill text-[11px] font-semibold hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                + Yeni Dönem
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <GlassButton size="sm" variant="primary" onClick={handleAutoSchedule}>
              <Sparkles className="w-3.5 h-3.5" />
              Otomatik Dağıt
            </GlassButton>
            <GlassButton size="sm" variant="secondary" onClick={handleAutoInvigilators}>
              <Users className="w-3.5 h-3.5" />
              Adil Gözetmen
            </GlassButton>
            <GlassButton
              size="sm"
              variant="secondary"
              onClick={() => publishExamTerm(activeTerm.id)}
            >
              <Send className="w-3.5 h-3.5" />
              Yayınla
            </GlassButton>
          </div>
        </div>

        {/* Public Parent/Student Link Strip */}
        <div className="pt-2.5 border-t border-[var(--border-glass)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[var(--text-secondary)]">Veli & Öğrenci Açık Takvimi:</span>
            <code className="px-2 py-0.5 rounded bg-[var(--surface-subtle)] font-mono text-[11px] truncate">
              /p/{activeTerm.publicCode}
            </code>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const url = buildPublicExamLink(activeTerm.publicCode);
                void printQrPostersA4(
                  [
                    {
                      code: activeTerm.publicCode || 'AKTIF',
                      url,
                      badge: 'VELİ & ÖĞRENCİ DUYURU PANOSU',
                      title: activeTerm.title,
                      subtitle: 'Güncel Sınav Takvimi, Salon ve Sınav Kuralları',
                      instruction:
                        'Telefon kameranızı bu QR koda tutarak şubenize ait güncel sınav gün, saat ve salon bilgilerini şifresiz görüntüleyebilirsiniz.',
                    },
                  ],
                  {
                    cardsPerPage: 1,
                    governorateTitle: panel.docSettings?.governorateTitle,
                    schoolTitle: panel.docSettings?.schoolTitle,
                  }
                );
              }}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[var(--accent-color)] text-[var(--accent-contrast)] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Printer className="w-3 h-3" /> Pano QR Afişi Yazdır
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(publicScheduleUrl);
                  notify('Açık sınav takvimi bağlantısı kopyalandı', undefined, 'normal', 'success');
                } catch {
                  notify('Kopyalanamadı', publicScheduleUrl, 'normal', 'warning');
                }
              }}
              className="min-h-[34px] px-2.5 py-1 rounded-lg glass-pill text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--surface-hover)]"
            >
              <Copy className="w-3 h-3" /> Linki Kopyala
            </button>
            <a
              href={`/p/${activeTerm.publicCode}`}
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1 rounded-lg glass-pill text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-[var(--surface-hover)]"
            >
              <ExternalLink className="w-3 h-3" /> Önizle
            </a>
          </div>
        </div>
      </GlassCard>

      {/* SINGLE-ROW SCROLLABLE TABS */}
      <div className="no-print">
        <SegmentedRail
          value={managerTab}
          onChange={setManagerTab}
          items={[
            { id: 'studio', label: 'Sınav Stüdyosu', badge: termSlots.length },
            {
              id: 'definitions',
              label: 'Tanımlar & Senkron',
              badge: `${panel.classes.length}/${panel.rooms.length}/${panel.courses.length}`,
            },
            { id: 'invigilators', label: 'Gözetmen & Yükler' },
            { id: 'print', label: 'A4 Baskı & Kelebek' },
            { id: 'tracking', label: 'Evrak & e-Okul', badge: `%${trackPct}` },
            {
              id: 'maarif_outcomes',
              label: 'Kazanım Analizi',
              badge: state.examOutcomeAnalyses.length || undefined,
            },
            {
              id: 'term_closure',
              label: 'Karne Kapanış',
              badge: state.termClosureChecks.length || undefined,
            },
            { id: 'my_duties', label: 'Benim Görevlerim' },
          ]}
        />
      </div>

      {/* ====================================================================
          TAB 1: INTERACTIVE EXAM STUDIO (POOL + MATRIX + MOBILE QUICK PLACE)
          ==================================================================== */}
      {managerTab === 'studio' && (
        <div className="space-y-4">
          {report.issues.length > 0 && (
            <GlassCard className="border-l-4 border-l-[var(--semantic-warning)] space-y-2">
              <p className="text-xs font-extrabold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-[var(--semantic-warning)]" />
                Planlama Denetim Raporu ({report.criticalCount} Kritik, {report.warningCount} Uyarı)
              </p>
              <ul className="text-xs space-y-1 max-h-32 overflow-y-auto">
                {report.issues.map((iss, idx) => (
                  <li
                    key={idx}
                    className={
                      iss.severity === 'critical'
                        ? 'text-[var(--semantic-danger)] font-semibold'
                        : 'text-[var(--text-secondary)]'
                    }
                  >
                    • {iss.message}
                  </li>
                ))}
              </ul>
            </GlassCard>
          )}

          {panel.courses.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="w-5 h-5" />}
              title="Henüz sınav dersi tanımlanmadı"
              description="Tanımlar sekmesinden şube, derslik ve dersleri tek tıkla Haftalık Ders Programından çekebilir veya Excel'den aktarabilirsiniz."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  {state.lessons.length > 0 && (
                    <GlassButton variant="primary" onClick={() => syncExamsFromSchedule()}>
                      <RefreshCw className="w-4 h-4" />
                      Ders Programından Otomatik Çek
                    </GlassButton>
                  )}
                  <GlassButton variant="secondary" onClick={() => setManagerTab('definitions')}>
                    Tanımlara Git
                  </GlassButton>
                </div>
              }
            />
          ) : (
            <DndContext
              sensors={sensors}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Unscheduled Course Pool */}
                <GlassCard className="lg:col-span-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider">
                      Ders Havuzu ({report.unscheduledCourses.length})
                    </h3>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={undoStack.length === 0}
                        onClick={handleUndo}
                        title="Geri Al"
                        className="p-1.5 rounded-lg glass-pill disabled:opacity-40 cursor-pointer"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={redoStack.length === 0}
                        onClick={handleRedo}
                        title="İleri Al"
                        className="p-1.5 rounded-lg glass-pill disabled:opacity-40 cursor-pointer"
                      >
                        <Redo2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {report.unscheduledCourses.length === 0 ? (
                    <div className="py-6 text-center space-y-1.5">
                      <CheckCircle2 className="w-6 h-6 mx-auto text-[var(--semantic-success)]" />
                      <p className="text-xs font-semibold">Tüm dersler takvime yerleştirildi!</p>
                    </div>
                  ) : (
                    <div className="space-y-2 lg:max-h-[60dvh] lg:overflow-y-auto pr-0.5">
                      {report.unscheduledCourses.map((c) => {
                        const clsLabel = c.classIds
                          .map((id) => panel.classes.find((x) => x.id === id)?.name)
                          .filter(Boolean)
                          .join(', ');
                        return (
                          <DraggableCourseChip
                            key={c.id}
                            course={c}
                            classesLabel={clsLabel}
                            onQuickPlace={() => setPlaceModalCourseId(c.id)}
                          />
                        );
                      })}
                    </div>
                  )}
                </GlassCard>

                {/* Interactive Date x Session Matrix */}
                <GlassCard className="lg:col-span-9 p-3 sm:p-4 space-y-3 overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold">Gün × Seans Planlama Matrisi</span>
                      <span className="hidden sm:inline text-[var(--text-muted)]">
                        (Masaüstünde sürükleyin, telefonda “Yerleştir” / taşı simgesine dokunun)
                      </span>
                    </div>
                    <select
                      value={classFilter}
                      onChange={(e) => setClassFilter(e.target.value)}
                      className={`${inputClass} !w-auto !min-h-[36px] text-xs`}
                    >
                      <option value="">Tüm Şubeler</option>
                      {panel.classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          Sadece {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="touch-scroll-x rounded-xl border border-[var(--border-glass)]">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="bg-[var(--surface-subtle)]">
                          <th className="p-2.5 border border-[var(--border-glass)] text-left w-16 font-bold">
                            Saat
                          </th>
                          {activeDates.map((d) => (
                            <th
                              key={d}
                              className="p-2.5 border border-[var(--border-glass)] text-center font-bold whitespace-nowrap"
                            >
                              {formatTrShortDate(d)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {sessions.map((sess) => (
                          <tr key={sess}>
                            <td className="p-2 border border-[var(--border-glass)] font-mono font-bold tabular-nums text-center bg-[var(--surface-subtle)]/50">
                              {sess}
                            </td>
                            {activeDates.map((d) => {
                              const cellSlots = termSlots.filter((s) => {
                                if (s.date !== d || s.time !== sess) return false;
                                if (!classFilter) return true;
                                const c = panel.courses.find((x) => x.id === s.courseId);
                                return c?.classIds.includes(classFilter);
                              });
                              return (
                                <DroppableMatrixCell
                                  key={d}
                                  date={d}
                                  session={sess}
                                  evalTone={dragCellTones[`${d}|${sess}`] || null}
                                >
                                  {cellSlots.map((slot) => {
                                    const course = panel.courses.find(
                                      (c) => c.id === slot.courseId
                                    );
                                    const clsLabel = (course?.classIds || [])
                                      .map((id) => panel.classes.find((x) => x.id === id)?.name)
                                      .filter(Boolean)
                                      .join(', ');
                                    const rmLabel = slot.roomIds
                                      .map((id) => panel.rooms.find((x) => x.id === id)?.name)
                                      .filter(Boolean)
                                      .join(' / ');
                                    const invLabel = slot.invigilatorIds
                                      .map((id) => state.users.find((x) => x.id === id)?.name)
                                      .filter(Boolean)
                                      .join(', ');
                                    return (
                                      <DraggableScheduledCard
                                        key={slot.id}
                                        slot={slot}
                                        course={course}
                                        classesLabel={clsLabel}
                                        roomsLabel={rmLabel}
                                        invigilatorsLabel={invLabel}
                                        status={report.slotStatusMap[slot.id] || 'green'}
                                        onOpenMove={() => setPlaceModalCourseId(slot.courseId)}
                                        onTogglePin={() =>
                                          persist({
                                            ...panel,
                                            slots: panel.slots.map((x) =>
                                              x.id === slot.id ? { ...x, pinned: !x.pinned } : x
                                            ),
                                          })
                                        }
                                        onRemove={() =>
                                          persist(
                                            {
                                              ...panel,
                                              slots: panel.slots.filter((x) => x.id !== slot.id),
                                            },
                                            undefined,
                                            true
                                          )
                                        }
                                      />
                                    );
                                  })}
                                </DroppableMatrixCell>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </GlassCard>
              </div>
            </DndContext>
          )}
        </div>
      )}

      {/* ====================================================================
          TAB 2: DEFINITIONS & 1-CLICK ECOSYSTEM SYNC + EXCEL IMPORT
          ==================================================================== */}
      {managerTab === 'definitions' && (
        <div className="space-y-4">
          <GlassCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-[var(--accent-border)]">
            <div>
              <h3 className="text-sm font-extrabold">
                Haftalık Ders Programı ile Tek Tıkla Entegrasyon
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Okulun mevcut Haftalık Ders Programında ({state.lessons.length} ders kaydı) yer alan
                şube, derslik ve branş derslerini tek tıkla Sınav Panosuna aktarın.
              </p>
            </div>
            <GlassButton
              size="sm"
              variant="primary"
              onClick={() => syncExamsFromSchedule()}
              className="shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Ders Programından Çek
            </GlassButton>
          </GlassCard>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* 1. Classes */}
            <GlassCard className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">1. Şubeler ({panel.classes.length})</h3>
                <button
                  type="button"
                  onClick={() => setImportEntity('classes')}
                  className="px-2.5 py-1 rounded-lg glass-pill text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3 h-3" /> Excel
                </button>
              </div>
              <form onSubmit={handleAddClass} className="space-y-2.5">
                <div>
                  <label className={labelClass}>Şube Adı</label>
                  <input
                    type="text"
                    required
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    placeholder="Örn: 8-A"
                    className={inputClass}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelClass}>Sınıf Düzeyi</label>
                    <select
                      value={classGrade}
                      onChange={(e) => setClassGrade(e.target.value)}
                      className={inputClass}
                    >
                      <option value="5. Sınıf">5. Sınıf</option>
                      <option value="6. Sınıf">6. Sınıf</option>
                      <option value="7. Sınıf">7. Sınıf</option>
                      <option value="8. Sınıf">8. Sınıf</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Öğrenci Sayısı</label>
                    <input
                      type="number"
                      min={1}
                      value={classSize}
                      onChange={(e) => setClassSize(e.target.value)}
                      placeholder="Örn: 28"
                      className={inputClass}
                    />
                  </div>
                </div>
                <GlassButton type="submit" size="sm" variant="primary" className="w-full">
                  <Plus className="w-3.5 h-3.5" /> Şube Ekle
                </GlassButton>
              </form>
              <div className="space-y-1.5 lg:max-h-60 lg:overflow-y-auto">
                {panel.classes.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl glass-pill text-xs"
                  >
                    <span>
                      <strong>{c.name}</strong> • {c.grade} ({c.studentCount} öğr.)
                    </span>
                    <button
                      type="button"
                      aria-label="Şube Sil"
                      onClick={async () => {
                        const ok = await confirmAction({
                          title: 'Şubeyi Sil',
                          message: `${c.name} şubesini silmek istediğinize emin misiniz?`,
                          confirmLabel: 'Sil',
                          danger: true,
                        });
                        if (ok) {
                          const remainingClasses = panel.classes.filter((x) => x.id !== c.id);
                          const classCountMap = new Map(remainingClasses.map((x) => [x.id, x.studentCount]));
                          const cleanedCourses = panel.courses.map((co) => {
                            if (!co.classIds.includes(c.id)) return co;
                            const nextIds = co.classIds.filter((cid) => cid !== c.id);
                            const nextSum = nextIds.reduce((acc, cid) => acc + (classCountMap.get(cid) || 0), 0);
                            return { ...co, classIds: nextIds, studentCount: nextSum || co.studentCount };
                          });
                          persist({
                            ...panel,
                            classes: remainingClasses,
                            courses: cleanedCourses,
                          });
                        }
                      }}
                      className="p-1.5 rounded-lg hover:bg-[var(--semantic-danger-bg)] hover:text-[var(--semantic-danger)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </GlassCard>

            {/* 2. Exam Rooms */}
            <GlassCard className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">2. Sınav Salonları ({panel.rooms.length})</h3>
                <button
                  type="button"
                  onClick={() => setImportEntity('rooms')}
                  className="px-2.5 py-1 rounded-lg glass-pill text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3 h-3" /> Excel
                </button>
              </div>
              <form onSubmit={handleAddRoom} className="space-y-2.5">
                <div>
                  <label className={labelClass}>Salon Adı</label>
                  <input
                    type="text"
                    required
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="Örn: Derslik 201"
                    className={inputClass}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className={labelClass}>Satır (Sıra)</label>
                    <input
                      type="number"
                      min={1}
                      value={roomRows}
                      onChange={(e) => setRoomRows(e.target.value)}
                      placeholder="Örn: 5"
                      title="Satır (Sıra) Sayısı"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Sütun</label>
                    <input
                      type="number"
                      min={1}
                      value={roomCols}
                      onChange={(e) => setRoomCols(e.target.value)}
                      placeholder="Örn: 4"
                      title="Sütun Sayısı"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Kapasite</label>
                    <input
                      type="number"
                      readOnly
                      value={Math.max(1, Number(roomRows) || 1) * Math.max(1, Number(roomCols) || 1)}
                      placeholder="Satır × Sütun"
                      title="Satır × Sütun ile otomatik hesaplanır"
                      className={`${inputClass} opacity-80 cursor-not-allowed tabular-nums font-semibold`}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Bulunduğu Kat</label>
                  <select
                    value={roomFloor}
                    onChange={(e) => setRoomFloor(e.target.value)}
                    className={inputClass}
                  >
                    <option value="Zemin Kat">Zemin Kat</option>
                    <option value="1. Kat">1. Kat</option>
                    <option value="2. Kat">2. Kat</option>
                    <option value="3. Kat">3. Kat</option>
                  </select>
                </div>
                <GlassButton type="submit" size="sm" variant="primary" className="w-full">
                  <Plus className="w-3.5 h-3.5" /> Salon Ekle
                </GlassButton>
              </form>
              <div className="space-y-1.5 lg:max-h-60 lg:overflow-y-auto">
                {panel.rooms.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl glass-pill text-xs"
                  >
                    <span>
                      <strong>{r.name}</strong> • Kap: {getEffectiveRoomCapacity(r)} ({r.rows}×{r.cols})
                    </span>
                    <button
                      type="button"
                      aria-label="Salon Sil"
                      onClick={async () => {
                        const ok = await confirmAction({
                          title: 'Salonu Sil',
                          message: `${r.name} salonunu silmek istediğinize emin misiniz?`,
                          confirmLabel: 'Sil',
                          danger: true,
                        });
                        if (ok) {
                          const cleanedSlots = panel.slots.map((s) => {
                            if (!s.roomIds.includes(r.id)) return s;
                            const nextRoomIds = s.roomIds.filter((rid) => rid !== r.id);
                            const nextAllocs = (s.allocations || []).filter((a) => a.roomId !== r.id);
                            const nextInvigs = (s.invigilators || []).filter((iv) => iv.roomId !== r.id);
                            return {
                              ...s,
                              roomIds: nextRoomIds,
                              allocations: nextAllocs,
                              invigilators: nextInvigs,
                              invigilatorIds: nextInvigs.length > 0 ? nextInvigs.map((iv) => iv.teacherId) : s.invigilatorIds.slice(0, nextRoomIds.length),
                            };
                          });
                          persist({
                            ...panel,
                            rooms: panel.rooms.filter((x) => x.id !== r.id),
                            slots: cleanedSlots,
                          });
                        }
                      }}
                      className="p-1.5 rounded-lg hover:bg-[var(--semantic-danger-bg)] hover:text-[var(--semantic-danger)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </GlassCard>

            {/* 3. Exam Courses & Butterfly Toggle */}
            <GlassCard className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">3. Sınav Dersleri ({panel.courses.length})</h3>
                <button
                  type="button"
                  onClick={() => setImportEntity('courses')}
                  className="px-2.5 py-1 rounded-lg glass-pill text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3 h-3" /> Excel
                </button>
              </div>
              <form onSubmit={handleAddCourse} className="space-y-2.5">
                <div>
                  <label className={labelClass}>Ders Adı</label>
                  <input
                    type="text"
                    required
                    value={courseName}
                    onChange={(e) => setCourseName(e.target.value)}
                    placeholder="Örn: Matematik"
                    className={inputClass}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-7">
                    <label className={labelClass}>Oturma Düzeni</label>
                    <select
                      value={courseDelivery}
                      onChange={(e) => setCourseDelivery(e.target.value as ExamDeliveryMode)}
                      className={inputClass}
                    >
                      <option value="standard">Standart Salon</option>
                      <option value="butterfly">Kelebek Dağıtım</option>
                    </select>
                  </div>
                  <div className="sm:col-span-5">
                    <label className={labelClass}>Süre (dk)</label>
                    <input
                      type="number"
                      min={20}
                      value={courseDuration}
                      onChange={(e) => setCourseDuration(e.target.value)}
                      placeholder="Örn: 40"
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Ders Sorumlusu Öğretmen (İsteğe Bağlı)</label>
                  <select
                    value={courseOwnerId}
                    onChange={(e) => setCourseOwnerId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Seçiniz (İsteğe Bağlı)</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} {t.branch ? `(${t.branch})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <p className="text-[11px] text-[var(--text-secondary)] mb-1">
                    Sınava Girecek Şubeler (Ortak sınav için çoklu seçin):
                  </p>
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
                          className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            sel
                              ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/15'
                              : 'glass-pill text-[var(--text-secondary)]'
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

              <div className="space-y-1.5 lg:max-h-52 lg:overflow-y-auto">
                {panel.courses.map((k) => {
                  const clsNames = k.classIds
                    .map((id) => panel.classes.find((c) => c.id === id)?.name)
                    .filter(Boolean)
                    .join(', ');
                  const isBf = k.deliveryMode === 'butterfly';
                  return (
                    <div
                      key={k.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl glass-pill text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold truncate">
                          {k.name} ({clsNames})
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {k.studentCount} öğr. • {isBf ? 'Kelebek Sistemi' : 'Standart'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          title="Kelebek / Standart Değiştir"
                          onClick={() =>
                            persist({
                              ...panel,
                              courses: panel.courses.map((x) =>
                                x.id === k.id
                                  ? {
                                      ...x,
                                      deliveryMode: isBf ? 'standard' : 'butterfly',
                                    }
                                  : x
                              ),
                            })
                          }
                          className={`p-1.5 rounded-lg border cursor-pointer ${
                            isBf
                              ? 'bg-[var(--semantic-info-bg)] text-[var(--semantic-info)] border-[var(--semantic-info-border)]'
                              : 'glass-pill text-[var(--text-secondary)]'
                          }`}
                        >
                          <Shuffle className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Sınav Dersi Sil"
                          onClick={async () => {
                            const ok = await confirmAction({
                              title: 'Sınav Dersini Sil',
                              message: `${k.name} sınav dersini ve bağlı oturumlarını silmek istiyor musunuz?`,
                              confirmLabel: 'Sil',
                              danger: true,
                            });
                            if (ok) {
                              persist({
                                ...panel,
                                courses: panel.courses.filter((x) => x.id !== k.id),
                                slots: panel.slots.filter((s) => s.courseId !== k.id),
                              });
                            }
                          }}
                          className="p-1.5 rounded-lg hover:bg-[var(--semantic-danger-bg)] hover:text-[var(--semantic-danger)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </GlassCard>
          </div>
        </div>
      )}

      {/* ====================================================================
          TAB 3: INVIGILATOR FAIRNESS, EXEMPTIONS & ROOM-SPECIFIC SWAP
          ==================================================================== */}
      {managerTab === 'invigilators' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <GlassCard className="lg:col-span-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">Gözetmen Adalet & Yük Dağılımı</h3>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Sabah/öğleden sonra dengesi, nöbet ve ders çakışma korumalı
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    persist(
                      {
                        ...panel,
                        docSettings: {
                          ...(panel.docSettings || {
                            governorateTitle: 'T.C. PURSAKLAR KAYMAKAMLIĞI',
                            schoolTitle: 'Turgut Özal Ortaokulu Müdürlüğü',
                            defaultDocTheme: 'corporate',
                            rulesText: '',
                            signatories: [],
                            availabilityLocked: false,
                          }),
                          availabilityLocked: !panel.docSettings?.availabilityLocked,
                        },
                      },
                      panel.docSettings?.availabilityLocked
                        ? 'Öğretmen müsaitlik girişi açıldı'
                        : 'Öğretmen müsaitlik girişi kilitlendi'
                    )
                  }
                  className="px-2.5 py-1.5 rounded-xl glass-pill text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  {panel.docSettings?.availabilityLocked ? (
                    <>
                      <Lock className="w-3 h-3 text-[var(--semantic-warning)]" /> Müsaitlik Kilitli
                    </>
                  ) : (
                    <>
                      <Unlock className="w-3 h-3" /> Müsaitlik Açık
                    </>
                  )}
                </button>
                <GlassButton size="sm" variant="primary" onClick={handleAutoInvigilators}>
                  Adil Dağıt
                </GlassButton>
              </div>
            </div>

            {teachers.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)] py-4">
                Henüz öğretmen kaydı yok. Yetki & Personel sayfasından öğretmen ekleyin.
              </p>
            ) : (
              <div className="space-y-3">
                {teachers.map((t) => {
                  const load = invigilatorLoads[t.id];
                  const total = load?.total || 0;
                  const pct = Math.round((total / maxTeacherLoad) * 100);
                  const exempt = t.canInvigilate === false;

                  return (
                    <div key={t.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-bold truncate">{t.name}</span>
                          {exempt && (
                            <GlassBadge variant="warning">
                              <ShieldOff className="w-2.5 h-2.5" /> Muaf
                            </GlassBadge>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0 tabular-nums text-[11px]">
                          <span className="text-[var(--text-muted)]">
                            S:{load?.morning || 0} / Ö:{load?.afternoon || 0}
                          </span>
                          <strong className="text-xs">{total}</strong>
                          {canStaffManage && (
                            <button
                              type="button"
                              onClick={() =>
                                updateUser(t.id, { canInvigilate: exempt ? true : false })
                              }
                              className="px-1.5 py-0.5 rounded glass-pill text-[10px] cursor-pointer"
                            >
                              {exempt ? 'Dahil Et' : 'Muaf'}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: load?.exceededDailyLimit
                              ? 'var(--semantic-danger)'
                              : 'var(--accent-color)',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>

          <GlassCard className="lg:col-span-7 space-y-3">
            <h3 className="text-sm font-bold">Salon Bazlı Gözetmenler & Yedek / Takas</h3>
            {termSlots.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">Planlanmış sınav oturumu yok.</p>
            ) : (
              <div className="space-y-2 lg:max-h-[65dvh] lg:overflow-y-auto">
                {termSlots
                  .slice()
                  .sort((a, b) =>
                    a.date !== b.date ? a.date.localeCompare(b.date) : a.time.localeCompare(b.time)
                  )
                  .flatMap((slot) => {
                    const course = panel.courses.find((c) => c.id === slot.courseId);
                    return slot.roomIds.map((rid, idx) => {
                      const rm = panel.rooms.find((r) => r.id === rid);
                      const teacherId =
                        slot.invigilators?.find((iv) => iv.roomId === rid)?.teacherId ||
                        slot.invigilatorIds[idx];
                      const teacher = state.users.find((u) => u.id === teacherId);
                      return (
                        <div
                          key={`${slot.id}-${rid}`}
                          className="p-3 rounded-2xl glass-pill flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold truncate">
                              {formatTrShortDate(slot.date)} {slot.time} • {course?.name} —{' '}
                              <span className="text-[var(--semantic-info)]">{rm?.name || 'Salon'}</span>
                            </p>
                            <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                              Gözetmen:{' '}
                              <strong className="text-[var(--text-primary)]">
                                {teacher?.name || 'Henüz Atanmadı'}
                              </strong>
                            </p>
                          </div>
                          <GlassButton
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              setSwapTarget({
                                slot,
                                roomId: rid,
                                currentTeacherId: teacherId,
                              })
                            }
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                            {teacher ? 'Değiştir' : 'Gözetmen Seç'}
                          </GlassButton>
                        </div>
                      );
                    });
                  })}
              </div>
            )}
          </GlassCard>
        </div>
      )}

      {/* ====================================================================
          TAB 4: A4 PRINT & KELEBEK STUDIO
          ==================================================================== */}
      {managerTab === 'print' && (
        <ExamPrintStudio
          panel={panel}
          activeTerm={activeTerm}
          onSavePanel={(next, msg) => persist(next, msg)}
        />
      )}

      {/* ====================================================================
          TAB 5: 5-STAGE EVRAK & E-OKUL TRACKING + QR ENVELOPE
          ==================================================================== */}
      {managerTab === 'tracking' && (
        <div className="space-y-4">
          <GlassCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold">
                6 Aşamalı Sınav Evrakı, Çift Yönlü QR Zarf ve e-Okul Not Girişi Takibi
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Zarf üzerindeki QR kod 1. kez okutulduğunda gözetmene teslimi, sınav sonu 2. kez okutulduğunda idareye iadesi otomatik işlenir.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <GlassButton
                size="sm"
                variant="secondary"
                onClick={() =>
                  setQrEnvelope({
                    open: true,
                    mode: 'verify',
                    label: 'Sınav Zarfı Teslim / İade Tarama',
                  })
                }
              >
                <QrCode className="w-3.5 h-3.5" />
                Zarf QR Okut
              </GlassButton>
              <GlassBadge variant="lime" className="text-xs px-3 py-1 tabular-nums">
                Genel İlerleme: %{trackPct} ({completedTrackChecks}/{totalTrackChecks})
              </GlassBadge>
            </div>
          </GlassCard>

          {termSlots.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="w-5 h-5" />}
              title="Takip edilecek oturum yok"
              description="Sınav Stüdyosu üzerinden sınavları planladığınızda takip tablosu aktif olur."
            />
          ) : (
            <GlassCard className="!p-0 overflow-hidden">
              <div className="w-full overflow-x-auto touch-scroll-x">
                <table className="w-full min-w-[820px] text-left text-xs border-collapse">
                  <thead className="bg-[var(--surface-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                    <tr>
                      <th className="px-4 py-3 border-b border-[var(--border-glass)] whitespace-nowrap">
                        Sınav & Tarih
                      </th>
                      {TRACK_COLUMNS.map((col) => (
                        <th
                          key={col.key}
                          className="px-3 py-3 border-b border-[var(--border-glass)] text-center whitespace-nowrap"
                        >
                          {col.label}
                        </th>
                      ))}
                      <th className="px-4 py-3 border-b border-[var(--border-glass)] text-right whitespace-nowrap">
                        QR Zarf
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-glass)]">
                    {termSlots.map((slot) => {
                      const course = panel.courses.find((c) => c.id === slot.courseId);
                      const cls = (course?.classIds || [])
                        .map((id) => panel.classes.find((x) => x.id === id)?.name)
                        .filter(Boolean)
                        .join(', ');
                      const flags: ExamTrackingFlags = slot.trackingFlags || {
                        questionsReady: false,
                        printedAndSealed: false,
                        deliveredToInvigilator: false,
                        returnedToOffice: false,
                        papersGraded: false,
                        eOkulEntered: false,
                      };

                      return (
                        <tr key={slot.id} className="hover:bg-[var(--surface-subtle)]/50">
                          <td className="px-4 py-3">
                            <p className="font-bold">
                              {course?.name} ({cls})
                            </p>
                            <p className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                              {formatTrShortDate(slot.date)} • {slot.time}
                              {flags.qrVerifiedBy ? ` • Teslim QR: ${flags.qrVerifiedBy}` : ''}
                              {flags.qrReturnedBy ? ` • İade QR: ${flags.qrReturnedBy}` : ''}
                            </p>
                          </td>
                          {TRACK_COLUMNS.map((col) => (
                            <td key={col.key} className="px-3 py-3 text-center">
                              <input
                                type="checkbox"
                                checked={Boolean(flags[col.key])}
                                onChange={() =>
                                  updateExamTracking(slot.id, {
                                    flagsPatch: { [col.key]: !flags[col.key] },
                                  })
                                }
                                className="w-4 h-4 accent-[#059669] cursor-pointer"
                              />
                            </td>
                          ))}
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <GlassButton
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                setQrEnvelope({
                                  open: true,
                                  mode: 'generate',
                                  slotId: slot.id,
                                  label: `Sınav Zarfı: ${course?.name} (${cls})`,
                                })
                              }
                            >
                              <QrCode className="w-3.5 h-3.5" /> QR Zarf
                            </GlassButton>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          )}
        </div>
      )}

      {/* ====================================================================
          TAB 6: MANAGER'S OWN DUTIES
          ==================================================================== */}
      {managerTab === 'maarif_outcomes' && <MaarifOutcomeAnalysisTab />}
      {managerTab === 'term_closure' && <TermClosureTab />}
      {managerTab === 'my_duties' && <TeacherExamDutiesView />}

      {/* ====================================================================
          MODALS
          ==================================================================== */}

      {/* Mobile & Desktop 1-Tap Smart Slot Placement Modal */}
      <GlassModal
        open={Boolean(placeModalCourseId)}
        onClose={() => setPlaceModalCourseId(null)}
        title="Akıllı Saat Seçici & Yerleştirme"
        subtitle="Yeşil saatler sıfır çakışmalı en ideal oturumlardır; tek dokunuşla yerleştirin"
      >
        <div className="space-y-2 max-h-[60dvh] overflow-y-auto">
          {placementSuggestions.map((sug) => {
            const badgeVariant =
              sug.status === 'green' ? 'success' : sug.status === 'amber' ? 'warning' : 'danger';
            const roomNames = sug.allocations
              .map((a) => panel.rooms.find((r) => r.id === a.roomId)?.name)
              .filter(Boolean)
              .join(' / ');
            return (
              <div
                key={`${sug.date}|${sug.time}`}
                className="p-3 rounded-2xl glass-pill flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold tabular-nums">
                      {formatTrShortDate(sug.date)} • {sug.time}
                    </span>
                    <GlassBadge variant={badgeVariant}>
                      {sug.status === 'green'
                        ? 'Uygun'
                        : sug.status === 'amber'
                        ? 'Uyarı'
                        : 'Çakışmalı'}
                    </GlassBadge>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                    Önerilen Salon: {roomNames || 'Kapasite Yetersiz'}
                  </p>
                  {sug.reasons[0] && (
                    <p className="text-[10.5px] text-[var(--semantic-warning)] mt-0.5">
                      {sug.reasons[0]}
                    </p>
                  )}
                </div>
                <GlassButton
                  size="sm"
                  variant={sug.status === 'green' ? 'primary' : 'secondary'}
                  disabled={sug.allocations.length === 0 && panel.rooms.length > 0}
                  onClick={() =>
                    placeModalCourseId &&
                    placeCourseIntoSlot(placeModalCourseId, sug.date, sug.time)
                  }
                >
                  Seç
                </GlassButton>
              </div>
            );
          })}
        </div>
      </GlassModal>

      {/* Term Configuration Modal */}
      <GlassModal
        open={termModalOpen}
        onClose={() => setTermModalOpen(false)}
        title={isNewTermMode ? 'Yeni Sınav Dönemi Oluştur' : 'Sınav Dönemi Tarih & Saat Ayarları'}
      >
        <form onSubmit={handleSaveTerm} className="space-y-3.5">
          <div>
            <label className={labelClass}>Dönem Başlığı</label>
            <input
              type="text"
              required
              value={termTitleDraft}
              onChange={(e) => setTermTitleDraft(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Yarıyıl</label>
              <select
                value={termSemDraft}
                onChange={(e) => setTermSemDraft(e.target.value as '1. Dönem' | '2. Dönem')}
                className={inputClass}
              >
                <option value="1. Dönem">1. Dönem</option>
                <option value="2. Dönem">2. Dönem</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Sınav Türü</label>
              <select
                value={termKindDraft}
                onChange={(e) => setTermKindDraft(e.target.value as ExamKind)}
                className={inputClass}
              >
                <option value="1. Ortak Yazılı">1. Ortak Yazılı</option>
                <option value="2. Ortak Yazılı">2. Ortak Yazılı</option>
                <option value="LGS Deneme Sınavı">LGS Deneme Sınavı</option>
                <option value="Mazeret Sınavı">Mazeret Sınavı</option>
                <option value="Tarama / Kazanım">Tarama / Kazanım</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Başlangıç Tarihi (GG.AA.YYYY)</label>
              <TurkishDateInput
                required
                value={termStartDraft}
                onChange={setTermStartDraft}
                ariaLabel="Başlangıç Tarihi"
              />
            </div>
            <div>
              <label className={labelClass}>Bitiş Tarihi (GG.AA.YYYY)</label>
              <TurkishDateInput
                required
                value={termEndDraft}
                onChange={setTermEndDraft}
                ariaLabel="Bitiş Tarihi"
              />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">
                Günlük Sınav Seans Saatleri (SS:DD, virgülle)
              </label>
              {state.bellSchedule.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setTermSessionsDraft(
                      [0, 2, 4, 5]
                        .map((i) => state.bellSchedule[i]?.start)
                        .filter(Boolean)
                        .join(', ')
                    )
                  }
                  className="text-[11px] font-bold text-[var(--semantic-info)] hover:underline cursor-pointer"
                >
                  Okul Zil Saatlerinden Al
                </button>
              )}
            </div>
            <input
              type="text"
              value={termSessionsDraft}
              onChange={(e) => setTermSessionsDraft(e.target.value)}
              placeholder="08:30, 10:10, 11:50, 13:20"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>
              MEB Şube Başına Günlük Maksimum Yazılı Sayısı (Önerilen: 2)
            </label>
            <input
              type="number"
              min={1}
              max={5}
              value={termMaxDayDraft}
              onChange={(e) => setTermMaxDayDraft(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setTermModalOpen(false)}>
              İptal
            </GlassButton>
            <GlassButton type="submit" variant="primary">
              Kaydet
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* Room-Specific Invigilator Backup & Swap Modal */}
      <GlassModal
        open={Boolean(swapTarget)}
        onClose={() => setSwapTarget(null)}
        title="Salon Gözetmeni Seç / Değiştir"
        subtitle={
          swapTarget
            ? `${formatTrShortDate(swapTarget.slot.date)} ${swapTarget.slot.time} • ${
                panel.rooms.find((r) => r.id === swapTarget.roomId)?.name || 'Salon'
              }`
            : ''
        }
      >
        {swapTarget && (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {findBackupInvigilatorsForRoom(schedulerCtx, swapTarget.slot, teachers).map((cand) => (
              <div
                key={cand.teacher.id}
                className="p-3 rounded-2xl glass-pill flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">
                    {cand.teacher.name}{' '}
                    {cand.teacher.branch ? `(${cand.teacher.branch})` : ''}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    <span>Mevcut Yük: {cand.load} görev</span>
                    {cand.dutyWarning && (
                      <GlassBadge variant="warning">Nöbet: {cand.dutyWarning}</GlassBadge>
                    )}
                    {cand.lessonWarning && (
                      <GlassBadge variant="info">Ders: {cand.lessonWarning}</GlassBadge>
                    )}
                  </div>
                </div>
                <GlassButton
                  size="sm"
                  variant="primary"
                  onClick={() => handleAssignRoomInvigilator(cand.teacher.id)}
                >
                  Ata
                </GlassButton>
              </div>
            ))}
            {findBackupInvigilatorsForRoom(schedulerCtx, swapTarget.slot, teachers).length === 0 && (
              <p className="text-xs text-[var(--semantic-danger)] text-center py-6">
                Bu saat dilimi için müsait ve muaf olmayan başka öğretmen bulunamadı.
              </p>
            )}
          </div>
        )}
      </GlassModal>

      {/* Excel / CSV Bulk Import Modal */}
      {importEntity && (
        <ExcelExamImportModal
          open={Boolean(importEntity)}
          entity={importEntity}
          panel={panel}
          onClose={() => setImportEntity(null)}
          onApply={(next, msg) => persist(next, msg, true)}
        />
      )}

      {/* QR Exam Envelope Modal */}
      <QrActionModal
        open={qrEnvelope.open}
        onClose={() => setQrEnvelope({ open: false, label: '' })}
        initialMode={qrEnvelope.mode || 'generate'}
        kind="exam_envelope"
        targetId={qrEnvelope.slotId}
        defaultLabel={qrEnvelope.label}
      />
    </div>
  );
};
