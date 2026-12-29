import React, { useMemo, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Layers,
  Lock,
  Plus,
  Printer,
  Redo2,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
  Unlock,
  Wand2,
} from 'lucide-react';
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassModal,
  SegmentedRail,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { TurkishTime24Input } from '@/components/ui/TurkishDateTimeInputs';
import { useApp } from '@/context/AppContext';
import {
  BellPeriod,
  DayOfWeek,
  LessonSlot,
  ScheduleCurriculumItem,
  ScheduleStudioClass,
  ScheduleStudioRoom,
  ScheduleStudioState,
} from '@/types';
import {
  autoDistributeLessons,
  buildMebClassCurriculumTemplate,
  deriveCurriculumFromExistingLessons,
  evaluateCandidateLessonDrop,
  evaluateLessonSchedule,
  exportScheduleStudioExcel,
  getPeriodTimeRange,
  printWeeklyHandoutA4,
  STUDIO_DAYS,
  suggestBalancedDuties,
} from '@/utils/lessonScheduler';

type StudioStep = 'setup' | 'constraints' | 'matrix';
type MatrixPerspective = 'class' | 'teacher' | 'master';

interface ActiveDragPayload {
  kind: 'pool' | 'slot';
  curriculum?: ScheduleCurriculumItem;
  slot?: LessonSlot;
  isDoubleBlock: boolean;
}

function DraggablePoolItem({
  item,
  remainingHours,
  teacherName,
  onQuickPlace,
  onDelete,
}: {
  item: ScheduleCurriculumItem;
  remainingHours: number;
  teacherName: string;
  onQuickPlace: () => void;
  onDelete: () => void;
}) {
  const isDouble = item.blockMode === '2_block' && remainingHours >= 2;
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `pool-${item.id}`,
    data: {
      kind: 'pool',
      curriculum: item,
      isDoubleBlock: isDouble,
    } satisfies ActiveDragPayload,
    disabled: remainingHours <= 0,
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`p-2.5 rounded-2xl border select-none touch-pan-y transition-all ${
        remainingHours <= 0
          ? 'opacity-45 glass-pill cursor-default'
          : 'glass-pill hover:border-[var(--accent-color)] cursor-grab active:cursor-grabbing'
      } ${isDragging ? 'opacity-30' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-extrabold text-[var(--text-primary)] truncate">
              {item.className} • {item.subject}
            </span>
            {item.blockMode === '2_block' && <GlassBadge variant="info">2’li Blok</GlassBadge>}
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">{teacherName}</p>
        </div>

        <GlassBadge variant={remainingHours > 0 ? 'lime' : 'success'}>
          {remainingHours > 0 ? `${remainingHours}s kaldı` : 'Tamam'}
        </GlassBadge>
      </div>

      {remainingHours > 0 && (
        <div
          className="mt-2 pt-1.5 border-t border-[var(--border-glass)] flex items-center justify-between gap-1"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onQuickPlace}
            className="text-[11px] font-bold text-[var(--accent-ink)] hover:underline cursor-pointer"
          >
            + Dokunarak Yerleştir
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label="Müfredat Kartını Sil"
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--semantic-danger)] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

function DraggableMatrixLesson({
  slot,
  perspective,
  teacherName,
  status,
  reasons,
  onTogglePin,
  onRemove,
}: {
  slot: LessonSlot;
  perspective: MatrixPerspective;
  teacherName: string;
  status: 'green' | 'amber' | 'red';
  reasons: string[];
  onTogglePin: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `slot-${slot.id}`,
    data: {
      kind: 'slot',
      slot,
      isDoubleBlock: false,
    } satisfies ActiveDragPayload,
    disabled: Boolean(slot.pinned),
  });

  const dot =
    status === 'red'
      ? 'bg-[#FF3B30]'
      : status === 'amber'
      ? 'bg-amber-500'
      : 'bg-emerald-500';

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      title={reasons.length > 0 ? reasons.join('\n') : `${slot.className} • ${slot.subject}`}
      className={`p-2 rounded-xl border bg-[var(--bg-secondary)] select-none touch-pan-y transition-all ${
        slot.pinned
          ? 'border-[var(--accent-color)]'
          : status === 'red'
          ? 'border-[#FF3B30] cursor-grab active:cursor-grabbing'
          : 'border-[var(--border-glass)] hover:border-[var(--border-strong)] cursor-grab active:cursor-grabbing'
      } ${isDragging ? 'opacity-35' : ''}`}
    >
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
          <span className="text-[11px] font-extrabold truncate">
            {perspective === 'teacher' ? `${slot.className} • ${slot.subject}` : slot.subject}
          </span>
        </div>

        <div
          className="flex items-center gap-0.5 shrink-0"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onTogglePin}
            title={slot.pinned ? 'Kilidi Aç' : 'Dersi Sabitle'}
            className="p-1 rounded hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] cursor-pointer"
          >
            {slot.pinned ? (
              <Lock className="w-3 h-3 text-[var(--accent-ink)]" />
            ) : (
              <Unlock className="w-3 h-3" />
            )}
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

      <p className="text-[10px] text-[var(--text-secondary)] truncate mt-0.5">
        {perspective === 'teacher'
          ? `Derslik: ${slot.room || slot.className}`
          : `${teacherName}${slot.room && slot.room !== '-' ? ` (${slot.room})` : ''}`}
      </p>
    </div>
  );
}

function DroppableTimetableCell({
  day,
  period,
  evalTone,
  children,
}: {
  day: DayOfWeek;
  period: number;
  evalTone: 'green' | 'amber' | 'red' | null;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `tcell|${day}|${period}`,
    data: { day, period },
  });

  let toneClass = '';
  if (evalTone === 'green') {
    toneClass = isOver
      ? 'bg-emerald-500/20 ring-2 ring-inset ring-emerald-500'
      : 'bg-emerald-500/5';
  } else if (evalTone === 'amber') {
    toneClass = isOver
      ? 'bg-amber-500/20 ring-2 ring-inset ring-amber-500'
      : 'bg-amber-500/5';
  } else if (evalTone === 'red') {
    toneClass = isOver
      ? 'bg-[#FF3B30]/20 ring-2 ring-inset ring-[#FF3B30]'
      : 'bg-[#FF3B30]/5';
  }

  return (
    <td
      ref={setNodeRef}
      className={`p-1.5 border-r last:border-r-0 border-[var(--border-glass)] align-top min-h-[68px] transition-colors ${toneClass}`}
    >
      <div className="space-y-1.5 min-h-[58px]">{children}</div>
    </td>
  );
}

export const ScheduleStudioTab: React.FC<{ onDirtyChange?: (dirty: boolean) => void }> = ({
  onDirtyChange,
}) => {
  const { state, saveScheduleStudio, syncExamsFromSchedule, confirmAction, notify } = useApp();

  const [step, setStep] = useState<StudioStep>('matrix');
  const [perspective, setPerspective] = useState<MatrixPerspective>('class');

  // Local working drafts with Undo/Redo history stack
  const [studioDraft, setStudioDraft] = useState<ScheduleStudioState>(() => {
    const base = state.scheduleStudio || {
      classes: [],
      rooms: [],
      curriculum: [],
      teacherConstraints: {},
    };
    const derivedClasses: ScheduleStudioClass[] =
      base.classes.length > 0
        ? base.classes
        : (state.examPanel.classes || []).map((c) => ({
            id: c.id,
            name: c.name,
            grade: c.grade,
            defaultRoom: c.homeroomName || c.name,
            studentCount: c.studentCount || 28,
          }));
    const derivedRooms: ScheduleStudioRoom[] =
      base.rooms.length > 0
        ? base.rooms
        : [
            { id: 'sr-lab-fen', name: 'Fen Laboratuvarı', kind: 'lab', capacity: 32 },
            { id: 'sr-lab-bt', name: 'Bilişim Teknolojileri Sınıfı', kind: 'lab', capacity: 30 },
            { id: 'sr-gym', name: 'Spor Salonu', kind: 'gym', capacity: 40 },
          ];
    const derivedCurriculum =
      base.curriculum.length > 0
        ? base.curriculum
        : deriveCurriculumFromExistingLessons(state.lessons || []);

    return {
      ...base,
      classes: derivedClasses,
      rooms: derivedRooms,
      curriculum: derivedCurriculum,
    };
  });

  const [lessonsDraft, setLessonsDraft] = useState<LessonSlot[]>(() => state.lessons || []);
  const [bellsDraft, setBellsDraft] = useState<BellPeriod[]>(() =>
    state.bellSchedule.length > 0
      ? state.bellSchedule
      : Array.from({ length: 7 }, (_, i) => ({
          period: i + 1,
          label: `${i + 1}. Ders`,
          start: getPeriodTimeRange([], i + 1).split(' - ')[0],
          end: getPeriodTimeRange([], i + 1).split(' - ')[1],
        }))
  );

  const [undoStack, setUndoStack] = useState<LessonSlot[][]>([]);
  const [redoStack, setRedoStack] = useState<LessonSlot[][]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);

  // Keep clean (non-dirty) studio synchronized with live SSE updates from other admins
  React.useEffect(() => {
    if (dirty) return;
    setLessonsDraft(state.lessons || []);
    if (state.bellSchedule.length > 0) setBellsDraft(state.bellSchedule);
  }, [dirty, state.lessons, state.bellSchedule]);

  // Perspective target selectors
  const allClassNames = useMemo(() => {
    const s = new Set<string>();
    studioDraft.classes.forEach((c) => s.add(c.name));
    studioDraft.curriculum.forEach((c) => s.add(c.className));
    lessonsDraft.forEach((l) => s.add(l.className));
    (state.students || []).forEach((st) => s.add(st.className));
    const arr = Array.from(s)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'tr-TR', { numeric: true }));
    return arr.length > 0 ? arr : ['5-A', '6-A', '7-A', '8-A'];
  }, [studioDraft.classes, studioDraft.curriculum, lessonsDraft, state.students]);

  const teachers = useMemo(
    () =>
      state.users.filter(
        (u) => u.active && (u.role === 'teacher' || u.role === 'admin' || u.role === 'principal')
      ),
    [state.users]
  );

  const [activeClass, setActiveClass] = useState<string>(() => allClassNames[0] || '8-A');
  const [activeTeacherId, setActiveTeacherId] = useState<string>(() => teachers[0]?.id || '');
  const [constraintTeacherId, setConstraintTeacherId] = useState<string>(() => teachers[0]?.id || '');

  // Setup Form States
  const [newClsName, setNewClsName] = useState('');
  const [newClsRoom, setNewClsRoom] = useState('');
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomKind, setNewRoomKind] = useState<ScheduleStudioRoom['kind']>('lab');

  const [curClass, setCurClass] = useState(() => allClassNames[0] || '8-A');
  const [curSubject, setCurSubject] = useState('');
  const [curTeacher, setCurTeacher] = useState(() => teachers[0]?.id || '');
  const [curHours, setCurHours] = useState('4');
  const [curBlock, setCurBlock] = useState<'single' | '2_block'>('2_block');
  const [curRoom, setCurRoom] = useState('');

  // Hydrate default teacher selectors when users finish loading asynchronously
  React.useEffect(() => {
    if (teachers.length === 0) return;
    if (!activeTeacherId) setActiveTeacherId(teachers[0].id);
    if (!constraintTeacherId) setConstraintTeacherId(teachers[0].id);
    if (!curTeacher) setCurTeacher(teachers[0].id);
  }, [teachers, activeTeacherId, constraintTeacherId, curTeacher]);

  // Active Drag & Mobile 1-Tap Placement Modal
  const [activeDrag, setActiveDrag] = useState<ActiveDragPayload | null>(null);
  const [quickPlaceItem, setQuickPlaceItem] = useState<ScheduleCurriculumItem | null>(null);

  // Mobile touch scroll safe sensors (260ms delay on TouchSensor!)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 260, tolerance: 8 } })
  );

  const pushLessonsUpdate = (next: LessonSlot[]) => {
    setUndoStack((prev) => [...prev.slice(-19), lessonsDraft]);
    setRedoStack([]);
    setLessonsDraft(next);
    setDirty(true);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, lessonsDraft]);
    setUndoStack((u) => u.slice(0, -1));
    setLessonsDraft(prev);
    setDirty(true);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, lessonsDraft]);
    setRedoStack((r) => r.slice(0, -1));
    setLessonsDraft(next);
    setDirty(true);
  };

  const defaultRoomByClass = useMemo(() => {
    const map: Record<string, string> = {};
    studioDraft.classes.forEach((c) => {
      map[c.name] = c.defaultRoom || c.name;
    });
    return map;
  }, [studioDraft.classes]);

  const report = useMemo(
    () =>
      evaluateLessonSchedule({
        lessons: lessonsDraft,
        users: state.users,
        constraints: studioDraft.teacherConstraints,
      }),
    [lessonsDraft, state.users, studioDraft.teacherConstraints]
  );

  // Remaining unplaced hours per curriculum item
  const remainingByCurriculumId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of studioDraft.curriculum) {
      const placed = lessonsDraft.filter(
        (l) =>
          l.curriculumId === item.id ||
          (l.className.toLocaleLowerCase('tr-TR') === item.className.toLocaleLowerCase('tr-TR') &&
            l.subject.toLocaleLowerCase('tr-TR') === item.subject.toLocaleLowerCase('tr-TR') &&
            l.teacherId === item.teacherId)
      ).length;
      map[item.id] = Math.max(0, item.weeklyHours - placed);
    }
    return map;
  }, [studioDraft.curriculum, lessonsDraft]);

  const getUserName = (id?: string) => state.users.find((u) => u.id === id)?.name || '—';

  // Live cell color map while dragging
  const dragCellEvalMap = useMemo(() => {
    if (!activeDrag) return {};
    const out: Record<string, 'green' | 'amber' | 'red'> = {};
    const maxPeriod = bellsDraft.length || 7;

    const className =
      activeDrag.kind === 'pool'
        ? activeDrag.curriculum!.className
        : activeDrag.slot!.className;
    const subject =
      activeDrag.kind === 'pool' ? activeDrag.curriculum!.subject : activeDrag.slot!.subject;
    const teacherId =
      activeDrag.kind === 'pool'
        ? activeDrag.curriculum!.teacherId
        : activeDrag.slot!.teacherId;
    const room =
      activeDrag.kind === 'pool'
        ? activeDrag.curriculum!.room || defaultRoomByClass[className] || className
        : activeDrag.slot!.room;
    const ignoreSlotIds = activeDrag.kind === 'slot' ? [activeDrag.slot!.id] : [];

    for (const day of STUDIO_DAYS) {
      for (const bp of bellsDraft) {
        const res = evaluateCandidateLessonDrop({
          lessons: lessonsDraft,
          users: state.users,
          constraints: studioDraft.teacherConstraints,
          bells: bellsDraft,
          day,
          period: bp.period,
          maxPeriod,
          className,
          subject,
          teacherId,
          room,
          isDoubleBlock: activeDrag.isDoubleBlock,
          ignoreSlotIds,
        });
        out[`${day}|${bp.period}`] = res.status;
      }
    }
    return out;
  }, [
    activeDrag,
    bellsDraft,
    lessonsDraft,
    state.users,
    studioDraft.teacherConstraints,
    defaultRoomByClass,
  ]);

  const handleDragStart = (ev: DragStartEvent) => {
    const data = ev.active.data.current as ActiveDragPayload | undefined;
    if (data) setActiveDrag(data);
  };

  const placeIntoCell = (payload: ActiveDragPayload, day: DayOfWeek, period: number) => {
    const maxPeriod = bellsDraft.length || 7;
    if (payload.kind === 'pool' && payload.curriculum) {
      const item = payload.curriculum;
      const room = item.room || defaultRoomByClass[item.className] || item.className;
      const check = evaluateCandidateLessonDrop({
        lessons: lessonsDraft,
        users: state.users,
        constraints: studioDraft.teacherConstraints,
        bells: bellsDraft,
        day,
        period,
        maxPeriod,
        className: item.className,
        subject: item.subject,
        teacherId: item.teacherId,
        room,
        isDoubleBlock: payload.isDoubleBlock,
      });

      if (check.status === 'red') {
        notify('Çakışma Engellendi', check.reasons[0] || 'Bu saat uygun değil.', 'normal', 'danger');
        return;
      }

      const added: LessonSlot[] = [
        {
          id: `les-${Date.now()}-1`,
          day,
          period,
          timeRange: getPeriodTimeRange(bellsDraft, period),
          className: item.className,
          subject: item.subject,
          teacherId: item.teacherId,
          room,
          curriculumId: item.id,
        },
      ];
      if (payload.isDoubleBlock) {
        added.push({
          id: `les-${Date.now()}-2`,
          day,
          period: period + 1,
          timeRange: getPeriodTimeRange(bellsDraft, period + 1),
          className: item.className,
          subject: item.subject,
          teacherId: item.teacherId,
          room,
          curriculumId: item.id,
          isBlockSecond: true,
        });
      }
      pushLessonsUpdate([...lessonsDraft, ...added]);
      if (check.status === 'amber' && check.reasons[0]) {
        notify('Yerleştirildi (Uyarı)', check.reasons[0], 'normal', 'warning');
      }
    } else if (payload.kind === 'slot' && payload.slot) {
      const slot = payload.slot;
      if (slot.day === day && slot.period === period) return;
      const check = evaluateCandidateLessonDrop({
        lessons: lessonsDraft,
        users: state.users,
        constraints: studioDraft.teacherConstraints,
        bells: bellsDraft,
        day,
        period,
        maxPeriod,
        className: slot.className,
        subject: slot.subject,
        teacherId: slot.teacherId,
        room: slot.room,
        isDoubleBlock: false,
        ignoreSlotIds: [slot.id],
      });
      if (check.status === 'red') {
        notify('Taşıma Engellendi', check.reasons[0] || 'Hedef saatte çakışma var.', 'normal', 'danger');
        return;
      }
      pushLessonsUpdate(
        lessonsDraft.map((l) =>
          l.id === slot.id
            ? {
                ...l,
                day,
                period,
                timeRange: getPeriodTimeRange(bellsDraft, period),
              }
            : l
        )
      );
    }
  };

  const handleDragEnd = (ev: DragEndEvent) => {
    const payload = activeDrag;
    setActiveDrag(null);
    if (!payload || !ev.over) return;
    const target = ev.over.data.current as { day: DayOfWeek; period: number } | undefined;
    if (!target) return;
    placeIntoCell(payload, target.day, target.period);
  };

  const handleAutoDistribute = () => {
    if (studioDraft.curriculum.length === 0) {
      notify(
        'Müfredat Havuzu Boş',
        'Önce “1. Tanımlar & Ders Havuzu” adımından dersleri ekleyin veya şablon yükleyin.',
        'normal',
        'warning'
      );
      setStep('setup');
      return;
    }
    const res = autoDistributeLessons({
      curriculum: studioDraft.curriculum,
      existingLessons: lessonsDraft,
      bells: bellsDraft,
      users: state.users,
      constraints: studioDraft.teacherConstraints,
      defaultRoomByClass,
    });
    pushLessonsUpdate(res.lessons);
    notify(
      `Otomatik Dağıtım Tamamlandı (Kalite: ${res.report.qualityScore}/100)`,
      res.unplacedHours > 0
        ? `${res.lessons.length} saat yerleştirildi, ${res.unplacedHours} saat kısıtlar nedeniyle açıkta kaldı.`
        : `Tüm ${res.lessons.length} ders saati sıfır çakışmayla yerleştirildi.`,
      'normal',
      res.unplacedHours > 0 ? 'warning' : 'success'
    );
  };

  const handlePublishSchedule = async () => {
    setSaving(true);
    try {
      await saveScheduleStudio({
        scheduleStudio: studioDraft,
        lessons: lessonsDraft,
        bellSchedule: bellsDraft,
        notifyMessage: `Haftalık ders programı güncellendi (${lessonsDraft.length} ders saati).`,
      });
      setDirty(false);
      notify(
        'Ders Programı Kaydedildi ve Yayınlandı',
        'Tüm öğretmen ve idare panellerine anında yansıdı.',
        'normal',
        'success'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleApplySmartDuties = async () => {
    const suggested = suggestBalancedDuties({
      lessons: lessonsDraft,
      teachers: state.users,
      constraints: studioDraft.teacherConstraints,
    });
    if (suggested.length === 0) {
      notify('Uygun öğretmen bulunamadı', undefined, 'normal', 'warning');
      return;
    }
    const ok = await confirmAction({
      title: 'Akıllı Nöbet Dağıtımı Uygula',
      message: `Öğretmenlerin boş günlerine nöbet yazmadan ${suggested.length} adet dengeli haftalık nöbet kaydı oluşturulup mevcut nöbetlerin yerine kaydedilsin mi?`,
      confirmLabel: 'Nöbetleri Kaydet',
    });
    if (!ok) return;
    await saveScheduleStudio({
      scheduleStudio: studioDraft,
      lessons: lessonsDraft,
      bellSchedule: bellsDraft,
      duties: suggested,
      notifyMessage: 'Boş gün korumalı haftalık nöbet çizelgesi güncellendi.',
    });
    notify('Akıllı Nöbet Çizelgesi Kaydedildi', `${suggested.length} nöbet atandı.`, 'normal', 'success');
  };

  // Filtered curriculum pool for current matrix view
  const visiblePool = useMemo(() => {
    if (perspective === 'class') {
      return studioDraft.curriculum.filter((c) => c.className === activeClass);
    }
    if (perspective === 'teacher') {
      return studioDraft.curriculum.filter((c) => c.teacherId === activeTeacherId);
    }
    return studioDraft.curriculum;
  }, [studioDraft.curriculum, perspective, activeClass, activeTeacherId]);

  // Constraint editor helpers
  const activeConstraint = studioDraft.teacherConstraints[constraintTeacherId] || {
    closedSlots: [],
    maxDailyHours: 6,
  };

  const toggleClosedCell = (day: DayOfWeek, period: number) => {
    if (!constraintTeacherId) return;
    const key = `${day}|${period}`;
    const exists = activeConstraint.closedSlots.includes(key);
    const nextClosed = exists
      ? activeConstraint.closedSlots.filter((k) => k !== key)
      : [...activeConstraint.closedSlots, key];
    setStudioDraft((prev) => ({
      ...prev,
      teacherConstraints: {
        ...prev.teacherConstraints,
        [constraintTeacherId]: {
          ...activeConstraint,
          closedSlots: nextClosed,
        },
      },
    }));
    setDirty(true);
  };

  return (
    <div className="space-y-4">
      {/* STUDIO COMMAND HEADER */}
      <GlassCard className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <GlassBadge
                variant={
                  lessonsDraft.length === 0
                    ? 'default'
                    : report.criticalCount > 0
                    ? 'danger'
                    : report.warningCount > 0
                    ? 'warning'
                    : 'success'
                }
              >
                {lessonsDraft.length === 0
                  ? 'Program Kalitesi: Hesaplanmadı (0/100)'
                  : `Program Kalitesi: ${report.qualityScore}/100`}
              </GlassBadge>
              <GlassBadge variant="outline">{lessonsDraft.length} Ders Saati</GlassBadge>
              {report.criticalCount > 0 && (
                <GlassBadge variant="danger">{report.criticalCount} Çakışma</GlassBadge>
              )}
              {report.warningCount > 0 && (
                <GlassBadge variant="warning">{report.warningCount} Pedagojik Uyarı</GlassBadge>
              )}
              {dirty && <GlassBadge variant="lime">Kaydedilmemiş Değişiklik</GlassBadge>}
            </div>
            <h3 className="text-sm sm:text-base font-extrabold">
              Sürükle-Bırak Ders Programı Stüdyosu
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              2’li blok ders destekli, boş gün ve pencere ders korumalı akıllı haftalık program kurucu.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <GlassButton
              size="sm"
              variant="ghost"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              title="Geri Al"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </GlassButton>
            <GlassButton
              size="sm"
              variant="ghost"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              title="İleri Al"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </GlassButton>
            <GlassButton size="sm" variant="secondary" onClick={handleAutoDistribute}>
              <Wand2 className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
              Otomatik Dağıt
            </GlassButton>
            <GlassButton
              size="sm"
              variant="primary"
              disabled={saving}
              onClick={handlePublishSchedule}
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Kaydediliyor...' : 'Kaydet ve Yayınla'}
            </GlassButton>
          </div>
        </div>

        {/* 3-Step Studio Navigation + Export Bar */}
        <div className="pt-2.5 border-t border-[var(--border-glass)] flex flex-col gap-2.5">
          <div className="w-full min-w-0">
            <SegmentedRail<StudioStep>
              value={step}
              onChange={setStep}
              fadeRight={false}
              className="flex-wrap sm:flex-nowrap"
              items={[
                {
                  id: 'setup',
                  label: '1. Tanımlar & Ders Havuzu',
                  badge: studioDraft.curriculum.length,
                },
                { id: 'constraints', label: '2. Öğretmen Boş Gün & Kısıtlar' },
                { id: 'matrix', label: '3. Sürükle-Bırak Haftalık Tablo' },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <GlassButton size="sm" variant="outline" onClick={handleApplySmartDuties}>
              <ShieldCheck className="w-3.5 h-3.5" />
              Boş Gün Korumalı Nöbet Öner
            </GlassButton>
            <GlassButton
              size="sm"
              variant="outline"
              onClick={async () => {
                if (dirty) await handlePublishSchedule();
                await syncExamsFromSchedule();
              }}
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              Sınav Panosuna Aktar
            </GlassButton>
            <GlassButton
              size="sm"
              variant="outline"
              onClick={() =>
                exportScheduleStudioExcel({
                  lessons: lessonsDraft,
                  bells: bellsDraft,
                  users: state.users,
                  studio: studioDraft,
                })
              }
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Bilsa / Excel İndir
            </GlassButton>
          </div>
        </div>
      </GlassCard>

      {/* STEP 1: DEFINITIONS & MEB CURRICULUM POOL */}
      {step === 'setup' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Classes, Special Labs & Bells */}
          <div className="lg:col-span-5 space-y-4">
            <GlassCard className="space-y-3">
              <h4 className="text-sm font-extrabold">Şubeler & Özel Atölye / Laboratuvarlar</h4>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newClsName.trim()) return;
                  const clean = newClsName.trim().toLocaleUpperCase('tr-TR');
                  if (!studioDraft.classes.some((c) => c.name === clean)) {
                    setStudioDraft((prev) => ({
                      ...prev,
                      classes: [
                        ...prev.classes,
                        {
                          id: `sc-${Date.now()}`,
                          name: clean,
                          grade: `${clean[0] || '8'}. Sınıf`,
                          defaultRoom: newClsRoom.trim() || clean,
                          studentCount: 28,
                        },
                      ],
                    }));
                    setDirty(true);
                  }
                  setNewClsName('');
                  setNewClsRoom('');
                }}
                className="grid grid-cols-3 gap-2"
              >
                <input
                  type="text"
                  value={newClsName}
                  onChange={(e) => setNewClsName(e.target.value)}
                  placeholder="Şube (8-A)"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={newClsRoom}
                  onChange={(e) => setNewClsRoom(e.target.value)}
                  placeholder="Derslik (201)"
                  className={inputClass}
                />
                <GlassButton type="submit" size="sm" variant="primary">
                  <Plus className="w-3.5 h-3.5" /> Şube Ekle
                </GlassButton>
              </form>

              <div className="flex flex-wrap gap-1.5">
                {allClassNames.map((cn) => (
                  <GlassBadge key={cn} variant="outline">
                    {cn}
                  </GlassBadge>
                ))}
              </div>

              <div className="pt-3 border-t border-[var(--border-glass)] space-y-2">
                <p className="text-xs font-bold">Özel Derslik / Laboratuvar (Çakışma Korumalı)</p>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    placeholder="Örn: Müzik Atölyesi"
                    className={inputClass}
                  />
                  <select
                    value={newRoomKind}
                    onChange={(e) => setNewRoomKind(e.target.value as ScheduleStudioRoom['kind'])}
                    className={inputClass}
                  >
                    <option value="lab">Laboratuvar</option>
                    <option value="workshop">Atölye</option>
                    <option value="gym">Spor Salonu</option>
                  </select>
                  <GlassButton
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      if (!newRoomName.trim()) return;
                      setStudioDraft((prev) => ({
                        ...prev,
                        rooms: [
                          ...prev.rooms,
                          {
                            id: `sr-${Date.now()}`,
                            name: newRoomName.trim(),
                            kind: newRoomKind,
                            capacity: 32,
                          },
                        ],
                      }));
                      setNewRoomName('');
                      setDirty(true);
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" /> Ekle
                  </GlassButton>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {studioDraft.rooms.map((rm) => (
                    <GlassBadge key={rm.id} variant="info">
                      {rm.name}
                    </GlassBadge>
                  ))}
                </div>
              </div>
            </GlassCard>

            <GlassCard className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-extrabold flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[var(--accent-ink)]" />
                  Günlük Ders / Zil Saatleri ({bellsDraft.length})
                </h4>
                <GlassButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const nextP = bellsDraft.length + 1;
                    const range = getPeriodTimeRange([], nextP).split(' - ');
                    setBellsDraft((prev) => [
                      ...prev,
                      { period: nextP, label: `${nextP}. Ders`, start: range[0], end: range[1] },
                    ]);
                    setDirty(true);
                  }}
                >
                  + Saat
                </GlassButton>
              </div>
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {bellsDraft.map((b, idx) => (
                  <div key={b.period} className="grid grid-cols-[72px_1fr_1fr] gap-2 items-center text-xs">
                    <span className="font-bold px-1.5 truncate">{b.label}</span>
                    <TurkishTime24Input
                      compact
                      value={b.start}
                      ariaLabel={`${b.label} Başlangıç`}
                      onChange={(next) => {
                        setBellsDraft((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, start: next } : x))
                        );
                        setDirty(true);
                      }}
                    />
                    <TurkishTime24Input
                      compact
                      value={b.end}
                      ariaLabel={`${b.label} Bitiş`}
                      onChange={(next) => {
                        setBellsDraft((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, end: next } : x))
                        );
                        setDirty(true);
                      }}
                    />
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>

          {/* Right: Weekly Curriculum Pool Builder */}
          <GlassCard className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold">Haftalık Ders & Öğretmen Atama Havuzu</h4>
                <p className="text-xs text-[var(--text-secondary)]">
                  Hangi şubeye hangi öğretmenin haftada kaç saat (tekli veya 2’li blok) gireceğini tanımlayın.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {state.lessons.length > 0 && (
                  <GlassButton
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const derived = deriveCurriculumFromExistingLessons(lessonsDraft);
                      setStudioDraft((prev) => ({ ...prev, curriculum: derived }));
                      setDirty(true);
                      notify('Mevcut derslerden müfredat havuzu çıkarıldı', `${derived.length} ders kartı`, 'normal', 'success');
                    }}
                  >
                    Mevcuttan Aktar
                  </GlassButton>
                )}
                <GlassButton
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    const targetCls = curClass || allClassNames[0] || '8-A';
                    const tpl = buildMebClassCurriculumTemplate(
                      targetCls,
                      teachers,
                      defaultRoomByClass[targetCls] || targetCls
                    );
                    setStudioDraft((prev) => ({
                      ...prev,
                      curriculum: [
                        ...prev.curriculum.filter((c) => c.className !== targetCls),
                        ...tpl,
                      ],
                    }));
                    setDirty(true);
                    notify(`${targetCls} MEB Ortaokul Haftalık Ders Şablonu Yüklendi`, `${tpl.length} ders eklendi.`, 'normal', 'success');
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {curClass || '8-A'} İçin MEB Şablonu Yükle
                </GlassButton>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!curSubject.trim() || !curTeacher) return;
                const item: ScheduleCurriculumItem = {
                  id: `cur-${Date.now()}`,
                  className: curClass.trim().toUpperCase(),
                  subject: curSubject.trim(),
                  teacherId: curTeacher,
                  weeklyHours: Math.max(1, Math.min(10, Number(curHours) || 2)),
                  blockMode: curBlock,
                  room: curRoom.trim() || undefined,
                };
                setStudioDraft((prev) => ({
                  ...prev,
                  curriculum: [item, ...prev.curriculum],
                }));
                setCurSubject('');
                setDirty(true);
              }}
              className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end p-3 rounded-2xl glass-pill"
            >
              <div>
                <label className={labelClass}>Şube</label>
                <input
                  type="text"
                  value={curClass}
                  onChange={(e) => setCurClass(e.target.value)}
                  placeholder="8-A"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Ders Adı</label>
                <input
                  type="text"
                  value={curSubject}
                  onChange={(e) => setCurSubject(e.target.value)}
                  placeholder="Örn: Matematik"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Öğretmen</label>
                <select
                  value={curTeacher}
                  onChange={(e) => setCurTeacher(e.target.value)}
                  className={inputClass}
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Haftalık Saat</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={curHours}
                  onChange={(e) => setCurHours(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Yerleşim Biçimi</label>
                <select
                  value={curBlock}
                  onChange={(e) => setCurBlock(e.target.value as 'single' | '2_block')}
                  className={inputClass}
                >
                  <option value="2_block">2’li Blok Öncelikli (2+2+1)</option>
                  <option value="single">Tekli Saatler (1+1+1)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Özel Mekan (İsteğe Bağlı)</label>
                <select
                  value={curRoom}
                  onChange={(e) => setCurRoom(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Sınıfın Kendi Dersliği</option>
                  {studioDraft.rooms.map((r) => (
                    <option key={r.id} value={r.name}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <GlassButton type="submit" variant="primary" className="w-full">
                  <Plus className="w-4 h-4" />
                  Havuza Ders Kartı Ekle
                </GlassButton>
              </div>
            </form>

            <div className="max-h-96 overflow-y-auto space-y-1.5 pr-1">
              {studioDraft.curriculum.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] text-center py-8">
                  Henüz ders kartı eklenmedi. Yukarıdaki “MEB Şablonu Yükle” butonuyla tek tıkla başlatabilirsiniz.
                </p>
              ) : (
                studioDraft.curriculum.map((c) => (
                  <div
                    key={c.id}
                    className="p-2.5 rounded-2xl glass-pill flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <GlassBadge variant="lime">{c.className}</GlassBadge>
                      <span className="font-bold truncate">{c.subject}</span>
                      <span className="text-[var(--text-secondary)] truncate">
                        • {getUserName(c.teacherId)}
                      </span>
                      <GlassBadge variant="outline">{c.weeklyHours} Saat</GlassBadge>
                      {c.blockMode === '2_block' && <GlassBadge variant="info">2’li Blok</GlassBadge>}
                      {c.room && <GlassBadge variant="default">{c.room}</GlassBadge>}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setStudioDraft((prev) => ({
                          ...prev,
                          curriculum: prev.curriculum.filter((x) => x.id !== c.id),
                        }));
                        setDirty(true);
                      }}
                      className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--semantic-danger)] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </GlassCard>
        </div>
      )}

      {/* STEP 2: TEACHER FREE DAY & CLOSED HOURS MATRIX */}
      {step === 'constraints' && (
        <GlassCard className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className={labelClass}>Öğretmen Seçin</label>
              <select
                value={constraintTeacherId}
                onChange={(e) => setConstraintTeacherId(e.target.value)}
                className={inputClass}
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.title})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Tercih Edilen Boş Gün (Nöbet & Ders Yazılmaz)</label>
              <select
                value={activeConstraint.preferredFreeDay || ''}
                onChange={(e) => {
                  const val = (e.target.value || undefined) as DayOfWeek | undefined;
                  setStudioDraft((prev) => ({
                    ...prev,
                    teacherConstraints: {
                      ...prev.teacherConstraints,
                      [constraintTeacherId]: {
                        ...activeConstraint,
                        preferredFreeDay: val,
                      },
                    },
                  }));
                  setDirty(true);
                }}
                className={inputClass}
              >
                <option value="">Boş Gün Kısıtı Yok</option>
                {STUDIO_DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d} (Tercihli Boş Gün)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Günlük En Fazla Ders Saati</label>
              <input
                type="number"
                min={2}
                max={8}
                value={activeConstraint.maxDailyHours || 6}
                onChange={(e) => {
                  setStudioDraft((prev) => ({
                    ...prev,
                    teacherConstraints: {
                      ...prev.teacherConstraints,
                      [constraintTeacherId]: {
                        ...activeConstraint,
                        maxDailyHours: Number(e.target.value) || 6,
                      },
                    },
                  }));
                  setDirty(true);
                }}
                className={inputClass}
              />
            </div>
          </div>

          <p className="text-xs text-[var(--text-secondary)]">
            Aşağıdaki tabloda öğretmenin <strong>derse giremeyeceği saatlere</strong> dokunarak kapatın.
            Otomatik dağıtım ve sürükle-bırak motoru kapalı saatlere ders yerleştirmez.
          </p>

          <div className="touch-scroll-x">
            <table className="w-full border-collapse text-xs min-w-[620px]">
              <thead>
                <tr className="bg-[var(--surface-subtle)]">
                  <th className="p-2.5 border border-[var(--border-glass)] text-left w-28">Saat</th>
                  {STUDIO_DAYS.map((d) => (
                    <th key={d} className="p-2.5 border border-[var(--border-glass)] text-center font-bold">
                      {d}
                      {activeConstraint.preferredFreeDay === d && (
                        <span className="block text-[10px] text-amber-500 font-semibold">
                          Boş Gün Tercihi
                        </span>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bellsDraft.map((bp) => (
                  <tr key={bp.period}>
                    <td className="p-2 border border-[var(--border-glass)] font-bold tabular-nums">
                      {bp.label}
                      <span className="block text-[10px] font-normal text-[var(--text-muted)]">
                        {bp.start} - {bp.end}
                      </span>
                    </td>
                    {STUDIO_DAYS.map((day) => {
                      const closed = activeConstraint.closedSlots.includes(`${day}|${bp.period}`);
                      const freeDay = activeConstraint.preferredFreeDay === day;
                      return (
                        <td
                          key={day}
                          onClick={() => toggleClosedCell(day, bp.period)}
                          className={`p-2 border border-[var(--border-glass)] text-center font-bold cursor-pointer select-none transition-colors ${
                            closed
                              ? 'bg-[#FF3B30]/18 text-[#FF3B30]'
                              : freeDay
                              ? 'bg-amber-500/12 text-amber-500'
                              : 'hover:bg-[var(--surface-hover)] text-emerald-500'
                          }`}
                        >
                          {closed ? 'Kapalı' : freeDay ? 'Boş Gün' : 'Açık'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      {/* STEP 3: DRAG-AND-DROP WEEKLY TIMETABLE STUDIO */}
      {step === 'matrix' && (
        <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          {/* Perspective Switcher + Print Handout Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedRail<MatrixPerspective>
                value={perspective}
                onChange={setPerspective}
                items={[
                  { id: 'class', label: 'Sınıf Görünümü' },
                  { id: 'teacher', label: 'Öğretmen Görünümü' },
                  { id: 'master', label: 'Okul Çarşaf Tablo' },
                ]}
              />

              {perspective === 'class' && (
                <select
                  value={activeClass}
                  onChange={(e) => setActiveClass(e.target.value)}
                  className={`${inputClass} !w-auto font-bold text-xs`}
                >
                  {allClassNames.map((cn) => (
                    <option key={cn} value={cn}>
                      {cn} Şubesi
                    </option>
                  ))}
                </select>
              )}

              {perspective === 'teacher' && (
                <select
                  value={activeTeacherId}
                  onChange={(e) => setActiveTeacherId(e.target.value)}
                  className={`${inputClass} !w-auto font-bold text-xs`}
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {perspective !== 'master' && (
              <GlassButton
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (perspective === 'class') {
                    printWeeklyHandoutA4({
                      title: `${activeClass} Şubesi Haftalık Ders Programı`,
                      subtitle: 'Turgut Özal Ortaokulu Resmi Sınıf Ders Çizelgesi',
                      bells: bellsDraft,
                      lessons: lessonsDraft.filter((l) => l.className === activeClass),
                      users: state.users,
                      mode: 'class',
                    });
                  } else {
                    const t = state.users.find((u) => u.id === activeTeacherId);
                    printWeeklyHandoutA4({
                      title: `${t?.name || 'Öğretmen'} — Haftalık Ders El Programı`,
                      subtitle: `${t?.title || ''} • Pencere Boşluk: ${
                        report.teacherWindowGaps[activeTeacherId] || 0
                      } saat`,
                      bells: bellsDraft,
                      lessons: lessonsDraft.filter((l) => l.teacherId === activeTeacherId),
                      users: state.users,
                      mode: 'teacher',
                    });
                  }
                }}
              >
                <Printer className="w-3.5 h-3.5" />
                {perspective === 'class'
                  ? `${activeClass} A4 Program Yazdır`
                  : 'Öğretmen El Programı Yazdır'}
              </GlassButton>
            )}
          </div>

          {perspective === 'master' ? (
            /* MASTER SCHOOL SHEET (ÇARŞAF TABLO) */
            <GlassCard className="!p-0 overflow-hidden">
              <div className="w-full overflow-x-auto touch-scroll-x">
                <table className="w-full border-collapse text-[11px] min-w-[920px]">
                  <thead>
                    <tr className="bg-[var(--surface-subtle)]">
                      <th className="p-2 border border-[var(--border-glass)] text-left sticky left-0 bg-[var(--bg-secondary)] z-10 w-20">
                        Şube
                      </th>
                      {STUDIO_DAYS.map((d) => (
                        <th
                          key={d}
                          colSpan={bellsDraft.length}
                          className="p-2 border border-[var(--border-glass)] text-center font-extrabold"
                        >
                          {d}
                        </th>
                      ))}
                    </tr>
                    <tr className="bg-[var(--surface-subtle)]/60">
                      <th className="p-1.5 border border-[var(--border-glass)] sticky left-0 bg-[var(--bg-secondary)] z-10" />
                      {STUDIO_DAYS.flatMap((d) =>
                        bellsDraft.map((bp) => (
                          <th
                            key={`${d}-${bp.period}`}
                            className="p-1 border border-[var(--border-glass)] text-center text-[10px] tabular-nums"
                          >
                            {bp.period}
                          </th>
                        ))
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {allClassNames.map((cls) => (
                      <tr key={cls}>
                        <td className="p-2 border border-[var(--border-glass)] font-extrabold sticky left-0 bg-[var(--bg-secondary)] z-10">
                          {cls}
                        </td>
                        {STUDIO_DAYS.flatMap((d) =>
                          bellsDraft.map((bp) => {
                            const hit = lessonsDraft.find(
                              (l) => l.className === cls && l.day === d && l.period === bp.period
                            );
                            const st = hit ? report.slotStatusMap[hit.id] : null;
                            return (
                              <td
                                key={`${cls}-${d}-${bp.period}`}
                                title={
                                  hit
                                    ? `${hit.subject} — ${getUserName(hit.teacherId)}`
                                    : `${cls} ${d} ${bp.period}. Ders Boş`
                                }
                                className={`p-1 border border-[var(--border-glass)] text-center truncate max-w-[54px] ${
                                  st === 'red'
                                    ? 'bg-[#FF3B30]/20 text-[#FF3B30] font-bold'
                                    : st === 'amber'
                                    ? 'bg-amber-500/15 font-semibold'
                                    : ''
                                }`}
                              >
                                {hit ? hit.subject.slice(0, 4) : '·'}
                              </td>
                            );
                          })
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Unplaced Curriculum Pool */}
              <GlassCard className="lg:col-span-4 min-w-0 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[var(--accent-ink)]" />
                    Ders Havuzu ({visiblePool.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => setStep('setup')}
                    className="text-[11px] font-semibold text-[var(--accent-ink)] hover:underline cursor-pointer"
                  >
                    + Ders Kartı Ekle
                  </button>
                </div>

                {visiblePool.length === 0 ? (
                  <div className="p-4 rounded-2xl glass-pill text-center space-y-2">
                    <p className="text-xs text-[var(--text-secondary)]">
                      Bu görünüm için tanımlı ders kartı yok.
                    </p>
                    <GlassButton size="sm" variant="primary" onClick={() => setStep('setup')}>
                      Ders Havuzunu Aç
                    </GlassButton>
                  </div>
                ) : (
                  <div className="space-y-2 lg:max-h-[62dvh] lg:overflow-y-auto pr-0.5">
                    {visiblePool.map((item) => (
                      <DraggablePoolItem
                        key={item.id}
                        item={item}
                        remainingHours={remainingByCurriculumId[item.id] ?? 0}
                        teacherName={getUserName(item.teacherId)}
                        onQuickPlace={() => setQuickPlaceItem(item)}
                        onDelete={() => {
                          setStudioDraft((prev) => ({
                            ...prev,
                            curriculum: prev.curriculum.filter((x) => x.id !== item.id),
                          }));
                          setDirty(true);
                        }}
                      />
                    ))}
                  </div>
                )}
              </GlassCard>

              {/* 5-Day Interactive Drop Matrix */}
              <div className="lg:col-span-8 min-w-0 space-y-3">
                <GlassCard className="!p-0 overflow-hidden">
                  <div className="w-full overflow-x-auto touch-scroll-x">
                    <table className="w-full table-fixed border-collapse text-xs min-w-[660px]">
                      <thead>
                        <tr className="bg-[var(--surface-subtle)]">
                          <th className="p-2.5 border-b border-r border-[var(--border-glass)] text-left w-[86px]">
                            Saat
                          </th>
                          {STUDIO_DAYS.map((day) => (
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
                        {bellsDraft.map((bp) => (
                          <tr
                            key={bp.period}
                            className="border-b last:border-b-0 border-[var(--border-glass)]"
                          >
                            <td className="p-2 border-r border-[var(--border-glass)] bg-[var(--surface-subtle)]/40 tabular-nums">
                              <p className="font-bold">{bp.label}</p>
                              <p className="text-[10px] text-[var(--text-muted)]">
                                {bp.start} - {bp.end}
                              </p>
                            </td>
                            {STUDIO_DAYS.map((day) => {
                              const cellSlots = lessonsDraft.filter((l) => {
                                if (l.day !== day || l.period !== bp.period) return false;
                                return perspective === 'class'
                                  ? l.className === activeClass
                                  : l.teacherId === activeTeacherId;
                              });
                              const evalTone = activeDrag
                                ? dragCellEvalMap[`${day}|${bp.period}`] || null
                                : null;

                              return (
                                <DroppableTimetableCell
                                  key={`${day}-${bp.period}`}
                                  day={day}
                                  period={bp.period}
                                  evalTone={evalTone}
                                >
                                  {cellSlots.map((slot) => (
                                    <DraggableMatrixLesson
                                      key={slot.id}
                                      slot={slot}
                                      perspective={perspective}
                                      teacherName={getUserName(slot.teacherId)}
                                      status={report.slotStatusMap[slot.id] || 'green'}
                                      reasons={report.slotReasonsMap[slot.id] || []}
                                      onTogglePin={() =>
                                        pushLessonsUpdate(
                                          lessonsDraft.map((x) =>
                                            x.id === slot.id ? { ...x, pinned: !x.pinned } : x
                                          )
                                        )
                                      }
                                      onRemove={() =>
                                        pushLessonsUpdate(lessonsDraft.filter((x) => x.id !== slot.id))
                                      }
                                    />
                                  ))}
                                </DroppableTimetableCell>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </GlassCard>

                {/* Live Conflict & Quality Assistant Feed */}
                {report.issues.length > 0 ? (
                  <GlassCard className="space-y-2">
                    <p className="text-xs font-extrabold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-amber-500" />
                      Canlı Çakışma & Pedagojik Denetim Raporu ({report.issues.length})
                    </p>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {report.issues.slice(0, 12).map((iss, idx) => (
                        <div
                          key={idx}
                          className={`px-3 py-2 rounded-xl text-xs flex items-center gap-2 ${
                            iss.severity === 'critical'
                              ? 'bg-[#FF3B30]/12 text-[#FF3B30] font-semibold'
                              : 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          <span>• {iss.message}</span>
                        </div>
                      ))}
                    </div>
                  </GlassCard>
                ) : (
                  lessonsDraft.length > 0 && (
                    <div className="px-4 py-2.5 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        Sıfır çakışma! Öğretmen, derslik ve kapalı saat kurallarının tamamı uyumlu.
                      </span>
                    </div>
                  )
                )}
              </div>
            </div>
          )}

          <DragOverlay>
            {activeDrag ? (
              <div className="px-3.5 py-2 rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] font-extrabold text-xs shadow-2xl">
                {activeDrag.kind === 'pool'
                  ? `${activeDrag.curriculum?.className} • ${activeDrag.curriculum?.subject}${
                      activeDrag.isDoubleBlock ? ' (2 Saat Blok)' : ''
                    }`
                  : `${activeDrag.slot?.className} • ${activeDrag.slot?.subject}`}
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {/* MOBILE / 1-TAP SMART SLOT PICKER MODAL */}
      <GlassModal
        open={Boolean(quickPlaceItem)}
        onClose={() => setQuickPlaceItem(null)}
        title={
          quickPlaceItem
            ? `${quickPlaceItem.className} • ${quickPlaceItem.subject} — Uygun Saat Seçin`
            : 'Saat Seçin'
        }
        subtitle="Yeşil saatler sıfır çakışma ile en uygun yerleşim noktalarıdır"
      >
        {quickPlaceItem && (
          <div className="space-y-3">
            {STUDIO_DAYS.map((day) => (
              <div key={day} className="space-y-1.5">
                <p className="text-xs font-bold text-[var(--text-secondary)]">{day}</p>
                <div className="flex flex-wrap gap-1.5">
                  {bellsDraft.map((bp) => {
                    const rem = remainingByCurriculumId[quickPlaceItem.id] ?? 1;
                    const isDouble = quickPlaceItem.blockMode === '2_block' && rem >= 2;
                    const check = evaluateCandidateLessonDrop({
                      lessons: lessonsDraft,
                      users: state.users,
                      constraints: studioDraft.teacherConstraints,
                      bells: bellsDraft,
                      day,
                      period: bp.period,
                      maxPeriod: bellsDraft.length || 7,
                      className: quickPlaceItem.className,
                      subject: quickPlaceItem.subject,
                      teacherId: quickPlaceItem.teacherId,
                      room:
                        quickPlaceItem.room ||
                        defaultRoomByClass[quickPlaceItem.className] ||
                        quickPlaceItem.className,
                      isDoubleBlock: isDouble,
                    });
                    return (
                      <button
                        key={bp.period}
                        type="button"
                        disabled={check.status === 'red'}
                        onClick={() => {
                          placeIntoCell(
                            {
                              kind: 'pool',
                              curriculum: quickPlaceItem,
                              isDoubleBlock: isDouble,
                            },
                            day,
                            bp.period
                          );
                          setQuickPlaceItem(null);
                        }}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                          check.status === 'green'
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                            : check.status === 'amber'
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-400'
                            : 'glass-pill text-[var(--text-muted)]'
                        }`}
                      >
                        {isDouble ? `${bp.period}-${bp.period + 1}. Ders` : `${bp.period}. Ders`}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassModal>
    </div>
  );
};
