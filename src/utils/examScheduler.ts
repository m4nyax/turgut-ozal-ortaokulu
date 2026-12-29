import {
  BellPeriod,
  DayOfWeek,
  DutySlot,
  ExamCourse,
  ExamInvigilatorAssignment,
  ExamPanelState,
  ExamRoom,
  ExamRoomAllocation,
  ExamSlot,
  ExamTerm,
  LessonSlot,
  User,
} from '@/types';

export type IssueSeverity = 'critical' | 'warning';

export type ValidationRuleCode =
  | 'CLASS_CONFLICT'
  | 'ROOM_CONFLICT'
  | 'TEACHER_CONFLICT'
  | 'CAPACITY_OVERFLOW'
  | 'MISSING_INVIGILATOR'
  | 'MEB_DAILY_CLASS_LIMIT'
  | 'TEACHER_UNAVAILABLE'
  | 'TEACHER_DAILY_LIMIT'
  | 'TEACHER_LESSON_CLASH'
  | 'TEACHER_DUTY_CLASH'
  | 'BREAK_VIOLATION';

/**
 * Mathematically exact room capacity = rows × cols (single source of truth).
 */
export function getEffectiveRoomCapacity(room?: { rows?: number; cols?: number; examCapacity?: number } | null): number {
  if (!room) return 0;
  const rows = Number(room.rows);
  const cols = Number(room.cols);
  if (rows > 0 && cols > 0) return rows * cols;
  return Math.max(1, Number(room.examCapacity) || 20);
}

export interface ExamValidationIssue {
  code: ValidationRuleCode;
  severity: IssueSeverity;
  slotIds: string[];
  message: string;
}

export interface ExamScheduleReport {
  issues: ExamValidationIssue[];
  criticalCount: number;
  warningCount: number;
  qualityScore: number; // 0 - 100
  scheduledCount: number;
  unscheduledCourses: ExamCourse[];
  slotStatusMap: Record<string, 'green' | 'amber' | 'red'>;
}

export interface SlotSuggestion {
  date: string;
  time: string;
  status: 'green' | 'amber' | 'red';
  score: number;
  allocations: ExamRoomAllocation[];
  reasons: string[];
}

export interface TeacherExamLoad {
  teacherId: string;
  total: number;
  morning: number;
  afternoon: number;
  dailyCounts: Record<string, number>;
  exceededDailyLimit: boolean;
}

export interface EphemeralStudent {
  className: string;
  studentNo: string;
  fullName: string;
  frontRowPreferred?: boolean;
}

export interface ButterflySeat {
  seatNumber: number;
  row: number;
  col: number;
  className: string;
  studentNo: string;
  fullName: string;
  courseName: string;
  isPlaceholder: boolean;
}

export interface ButterflyRoomPlan {
  room: ExamRoom;
  invigilatorNames: string[];
  seats: (ButterflySeat | null)[];
  studentsList: ButterflySeat[];
  classCounts: { className: string; count: number }[];
  unplacedCount?: number;
}

// ============================================================================
// Pure Time & Date Helpers
// ============================================================================

export function timeToMinutes(hhmm: string): number {
  const [h, m] = (hhmm || '08:30').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function intervalsOverlap(
  startA: number,
  durA: number,
  startB: number,
  durB: number
): boolean {
  return startA < startB + durB && startB < startA + durA;
}

export function gapMinutesBetween(
  startA: number,
  durA: number,
  startB: number,
  durB: number
): number {
  if (intervalsOverlap(startA, durA, startB, durB)) return -1;
  const endA = startA + durA;
  const endB = startB + durB;
  return startA >= endB ? startA - endB : startB - endA;
}

/** 1 = Pazartesi ... 7 = Pazar */
export function getIsoDayOfWeek(isoDate: string): number {
  const d = new Date(`${isoDate}T12:00:00Z`);
  const day = d.getUTCDay();
  return day === 0 ? 7 : day;
}

const ISO_TO_TR_DAY: Record<number, DayOfWeek | null> = {
  1: 'Pazartesi',
  2: 'Salı',
  3: 'Çarşamba',
  4: 'Perşembe',
  5: 'Cuma',
  6: null,
  7: null,
};

export function isoDateToTurkishDay(isoDate: string): DayOfWeek | null {
  return ISO_TO_TR_DAY[getIsoDayOfWeek(isoDate)] || null;
}

export function formatTrShortDate(isoDate: string): string {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short',
    weekday: 'short',
  });
}

export function formatTrFullDate(isoDate: string): string {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    weekday: 'long',
  });
}

export function getActiveExamTerm(panel: ExamPanelState, bells?: BellPeriod[]): ExamTerm {
  const terms = panel.terms || [];
  const found = terms.find((t) => t.id === panel.activeTermId) || terms[0];
  if (found) return found;

  const base = new Date();
  const mon = new Date(base.getTime() + 86400 * 1000);
  const fri = new Date(mon.getTime() + 4 * 86400 * 1000);
  const defaultSessions =
    bells && bells.length >= 4
      ? [bells[0].start, bells[2].start, bells[4]?.start || '11:50', bells[5]?.start || '13:20']
      : ['08:30', '10:10', '11:50', '13:20'];

  return {
    id: 'eterm-default-1',
    academicYear: '2026-2027',
    semester: '1. Dönem',
    examKind: '1. Ortak Yazılı',
    title: panel.termName || '2026-2027 • 1. Dönem 1. Ortak Yazılı Sınavları',
    startDate: mon.toISOString().slice(0, 10),
    endDate: fri.toISOString().slice(0, 10),
    excludedDates: [],
    sessionTimes: defaultSessions,
    maxExamsPerDayPerClass: 2,
    minRestMinutes: 15,
    respectWeeklyLessons: true,
    respectDutyTeachers: true,
    status: 'draft',
    versionLabel: 'v1.0',
    publicCode: 'AKTIF',
  };
}

export function getActiveExamDates(term: ExamTerm, includeWeekends = false): string[] {
  const excluded = new Set(term.excludedDates || []);
  const dates: string[] = [];
  if (!term.startDate || !term.endDate || term.endDate < term.startDate) return dates;

  const cur = new Date(`${term.startDate}T12:00:00Z`);
  const last = new Date(`${term.endDate}T12:00:00Z`);
  let guard = 0;
  const allowWeekend = includeWeekends || term.examKind === 'LGS Deneme Sınavı';

  while (cur <= last && guard < 90) {
    const iso = cur.toISOString().slice(0, 10);
    const dow = getIsoDayOfWeek(iso);
    if (!excluded.has(iso) && (allowWeekend || dow <= 5)) {
      dates.push(iso);
    }
    cur.setUTCDate(cur.getUTCDate() + 1);
    guard++;
  }
  return dates;
}

export function getTermSlots(panel: ExamPanelState, termId: string): ExamSlot[] {
  return (panel.slots || []).filter((s) => !s.termId || s.termId === termId);
}

// ============================================================================
// Proportional & Butterfly Room Allocation
// ============================================================================

export function allocateRoomsForCourse(
  course: ExamCourse,
  panel: ExamPanelState,
  occupiedRoomIds: Set<string>
): { allocations: ExamRoomAllocation[]; shortfall: number } {
  const studentCount = Math.max(1, course.studentCount || 25);
  const freeRooms = (panel.rooms || [])
    .filter((r) => r.active !== false && !occupiedRoomIds.has(r.id))
    .sort((a, b) => {
      const capA = getEffectiveRoomCapacity(a);
      const capB = getEffectiveRoomCapacity(b);
      // If not butterfly and a single room fits, prefer smallest single fitting room
      if (course.deliveryMode !== 'butterfly' && course.classIds.length <= 1) {
        const aFits = capA >= studentCount ? 0 : 1;
        const bFits = capB >= studentCount ? 0 : 1;
        if (aFits !== bFits) return aFits - bFits;
        if (aFits === 0) return capA - capB;
      }
      return capB - capA;
    });

  if (freeRooms.length === 0) {
    return { allocations: [], shortfall: studentCount };
  }

  // Single-class standard exam that fits in one room
  if (course.deliveryMode !== 'butterfly' && course.classIds.length <= 1) {
    const single = freeRooms.find((r) => getEffectiveRoomCapacity(r) >= studentCount);
    if (single) {
      const cls = panel.classes.find((c) => c.id === course.classIds[0]);
      return {
        allocations: [
          {
            roomId: single.id,
            allocatedCount: studentCount,
            classBreakdown: cls ? [{ classId: cls.id, className: cls.name, count: studentCount }] : undefined,
          },
        ],
        shortfall: 0,
      };
    }
  }

  // Multi-room split (Ortak Sınav or Butterfly): pick rooms until capacity covers studentCount
  const picked: ExamRoom[] = [];
  let capSum = 0;
  // For butterfly mode with multiple classes, ensure at least 2 rooms if possible so classes mix
  const minRooms = course.deliveryMode === 'butterfly' && freeRooms.length >= 2 ? 2 : 1;

  for (const r of freeRooms) {
    picked.push(r);
    capSum += getEffectiveRoomCapacity(r);
    if (capSum >= studentCount && picked.length >= minRooms) break;
  }

  if (capSum < studentCount) {
    return {
      allocations: picked.map((r) => ({ roomId: r.id, allocatedCount: getEffectiveRoomCapacity(r) })),
      shortfall: studentCount - capSum,
    };
  }

  // Proportional student split across picked rooms
  let remaining = studentCount;
  const totalCap = Math.max(1, picked.reduce((s, r) => s + getEffectiveRoomCapacity(r), 0));
  const allocations: ExamRoomAllocation[] = picked.map((r, idx) => {
    const cap = getEffectiveRoomCapacity(r);
    if (idx === picked.length - 1) {
      const count = Math.min(cap, Math.max(0, remaining));
      remaining -= count;
      return { roomId: r.id, allocatedCount: count };
    }
    const prop = Math.round((cap / totalCap) * studentCount);
    const count = Math.min(cap, remaining, Math.max(1, prop));
    remaining -= count;
    return { roomId: r.id, allocatedCount: count };
  });

  for (let i = 0; i < allocations.length && remaining > 0; i++) {
    const cap = getEffectiveRoomCapacity(picked[i]);
    const add = Math.min(remaining, Math.max(0, cap - allocations[i].allocatedCount));
    allocations[i].allocatedCount += add;
    remaining -= add;
  }

  return { allocations, shortfall: remaining };
}

// ============================================================================
// Teacher Availability, Weekly Lesson & Corridor Duty Checks
// ============================================================================

export function isTeacherUnavailable(
  teacherId: string,
  date: string,
  time: string,
  availability: Record<string, string[]>
): boolean {
  const keys = availability[teacherId] || [];
  if (keys.length === 0) return false;
  const dow = getIsoDayOfWeek(date);
  return (
    keys.includes(`${date}|${time}`) ||
    keys.includes(`${date}|ALL`) ||
    keys.includes(`DOW:${dow}|${time}`) ||
    keys.includes(`DOW:${dow}|ALL`)
  );
}

export function hasTeacherWeeklyLessonClash(
  teacherId: string,
  date: string,
  time: string,
  durationMin: number,
  lessons: LessonSlot[],
  bells: BellPeriod[],
  examBusyClassNames: Set<string>
): string | null {
  const trDay = isoDateToTurkishDay(date);
  if (!trDay) return null;
  const examStart = timeToMinutes(time);

  for (const les of lessons) {
    if (les.day !== trDay) continue;
    const activeTeacher = les.substituteTeacherId || les.teacherId;
    if (activeTeacher !== teacherId) continue;

    // If that class itself is taking an exam right now, the teacher is free to invigilate!
    if (examBusyClassNames.has(les.className.trim().toLocaleLowerCase('tr-TR'))) continue;

    const bell = bells.find((b) => b.period === les.period);
    const lesStart = bell ? timeToMinutes(bell.start) : timeToMinutes(les.timeRange.split('-')[0]?.trim() || '08:30');
    const lesDur = bell ? Math.max(30, timeToMinutes(bell.end) - lesStart) : 40;

    if (intervalsOverlap(examStart, durationMin, lesStart, lesDur)) {
      return `${les.className} (${les.subject})`;
    }
  }
  return null;
}

export function hasTeacherCorridorDuty(
  teacherId: string,
  date: string,
  duties: DutySlot[]
): string | null {
  const trDay = isoDateToTurkishDay(date);
  if (!trDay) return null;
  const duty = duties.find((d) => d.day === trDay && d.userId === teacherId);
  return duty ? duty.location : null;
}

// ============================================================================
// Full Constraint Validator (4 Critical + 6 MEB/Ecosystem Warnings + 0-100 Score)
// ============================================================================

export interface SchedulerEcosystemContext {
  panel: ExamPanelState;
  term: ExamTerm;
  users: User[];
  lessons?: LessonSlot[];
  duties?: DutySlot[];
  bells?: BellPeriod[];
  slotsOverride?: ExamSlot[];
}

export function validateExamSchedule(ctx: SchedulerEcosystemContext): ExamScheduleReport {
  const { panel, term, users, lessons = [], duties = [], bells = [] } = ctx;
  const slots = ctx.slotsOverride ?? getTermSlots(panel, term.id);

  const courseMap = new Map(panel.courses.map((c) => [c.id, c]));
  const classMap = new Map(panel.classes.map((c) => [c.id, c]));
  const roomMap = new Map(panel.rooms.map((r) => [r.id, r]));
  const userMap = new Map(users.map((u) => [u.id, u]));

  const issues: ExamValidationIssue[] = [];
  const slotStatusMap: Record<string, 'green' | 'amber' | 'red'> = {};
  slots.forEach((s) => {
    slotStatusMap[s.id] = 'green';
  });

  const addIssue = (issue: ExamValidationIssue) => {
    issues.push(issue);
    for (const id of issue.slotIds) {
      if (issue.severity === 'critical') {
        slotStatusMap[id] = 'red';
      } else if (slotStatusMap[id] !== 'red') {
        slotStatusMap[id] = 'amber';
      }
    }
  };

  // Precompute which classes are in an exam at a given date+time window
  const getBusyClassNamesAt = (date: string, startMin: number, dur: number): Set<string> => {
    const names = new Set<string>();
    for (const s of slots) {
      if (s.date !== date) continue;
      const c = courseMap.get(s.courseId);
      const sDur = s.durationMin || c?.durationMin || 40;
      if (intervalsOverlap(startMin, dur, timeToMinutes(s.time), sDur)) {
        (c?.classIds || []).forEach((cid) => {
          const cls = classMap.get(cid);
          if (cls) names.add(cls.name.trim().toLocaleLowerCase('tr-TR'));
        });
      }
    }
    return names;
  };

  // 1. Per-slot checks: Capacity, Unavailability, Lesson Clash, Duty Clash
  for (const slot of slots) {
    const course = courseMap.get(slot.courseId);
    if (!course) continue;
    const dur = slot.durationMin || course.durationMin || 40;
    const startMin = timeToMinutes(slot.time);

    const totalCap = (slot.roomIds || []).reduce((sum, rid) => {
      const rm = roomMap.get(rid);
      return sum + (rm && rm.active !== false ? getEffectiveRoomCapacity(rm) : 0);
    }, 0);

    if (slot.roomIds.length === 0 || totalCap < course.studentCount) {
      addIssue({
        code: 'CAPACITY_OVERFLOW',
        severity: 'critical',
        slotIds: [slot.id],
        message: `${course.name} (${course.studentCount} öğr.) için atanan salon kapasitesi yetersiz (${totalCap}).`,
      });
    }

    const requiredInvigilators = Math.max(1, (slot.roomIds || []).length);
    const assignedInvigilators = (slot.invigilatorIds || []).filter(Boolean).length;
    if (assignedInvigilators < requiredInvigilators) {
      const missing = requiredInvigilators - assignedInvigilators;
      addIssue({
        code: 'MISSING_INVIGILATOR',
        severity: 'warning',
        slotIds: [slot.id],
        message: `${course.name} (${formatTrShortDate(slot.date)} ${slot.time}) için ${missing} salonda gözetmen atanmamış.`,
      });
    }

    const examClassNames = getBusyClassNamesAt(slot.date, startMin, dur);

    for (const tid of slot.invigilatorIds || []) {
      const teacher = userMap.get(tid);
      const tName = teacher?.name || 'Öğretmen';

      if (isTeacherUnavailable(tid, slot.date, slot.time, panel.availability || {})) {
        addIssue({
          code: 'TEACHER_UNAVAILABLE',
          severity: 'warning',
          slotIds: [slot.id],
          message: `${tName}, ${formatTrShortDate(slot.date)} ${slot.time} seansında müsait değil olarak işaretli.`,
        });
      }

      if (term.respectDutyTeachers) {
        const dutyLoc = hasTeacherCorridorDuty(tid, slot.date, duties);
        if (dutyLoc) {
          addIssue({
            code: 'TEACHER_DUTY_CLASH',
            severity: 'warning',
            slotIds: [slot.id],
            message: `${tName} o gün nöbetçi öğretmen (${dutyLoc}); gözetmenlik çakışabilir.`,
          });
        }
      }

      if (term.respectWeeklyLessons) {
        const clashLesson = hasTeacherWeeklyLessonClash(
          tid,
          slot.date,
          slot.time,
          dur,
          lessons,
          bells,
          examClassNames
        );
        if (clashLesson) {
          addIssue({
            code: 'TEACHER_LESSON_CLASH',
            severity: 'warning',
            slotIds: [slot.id],
            message: `${tName} aynı saatte ${clashLesson} dersinde görünüyor.`,
          });
        }
      }
    }
  }

  // 2. Pairwise same-day checks: Class conflict, Room conflict, Teacher conflict, Break violation
  for (let i = 0; i < slots.length; i++) {
    const a = slots[i];
    const courseA = courseMap.get(a.courseId);
    if (!courseA) continue;
    const startA = timeToMinutes(a.time);
    const durA = a.durationMin || courseA.durationMin || 40;
    const classesA = new Set(courseA.classIds || []);
    const roomsA = new Set(a.roomIds || []);
    const invA = new Set(a.invigilatorIds || []);

    for (let j = i + 1; j < slots.length; j++) {
      const b = slots[j];
      if (a.date !== b.date) continue;
      const courseB = courseMap.get(b.courseId);
      if (!courseB) continue;
      const startB = timeToMinutes(b.time);
      const durB = b.durationMin || courseB.durationMin || 40;

      const overlaps = intervalsOverlap(startA, durA, startB, durB);
      const sharedClassId = (courseB.classIds || []).find((cid) => classesA.has(cid));

      if (overlaps) {
        if (sharedClassId) {
          const cls = classMap.get(sharedClassId);
          addIssue({
            code: 'CLASS_CONFLICT',
            severity: 'critical',
            slotIds: [a.id, b.id],
            message: `${cls?.name || 'Şube'} için ${a.date} ${a.time} saatinde çakışan iki sınav: ${courseA.name} ve ${courseB.name}!`,
          });
        }

        const sharedRoomId = (b.roomIds || []).find((rid) => roomsA.has(rid));
        if (sharedRoomId) {
          // Allow shared room ONLY if both exams are intentionally in butterfly mode together and fit combined capacity
          const rm = roomMap.get(sharedRoomId);
          const bothButterfly =
            courseA.deliveryMode === 'butterfly' && courseB.deliveryMode === 'butterfly';
          const rmCap = rm ? getEffectiveRoomCapacity(rm) : 0;
          const allocA =
            a.allocations?.find((x) => x.roomId === sharedRoomId)?.allocatedCount ||
            Math.ceil((courseA.studentCount || 0) / Math.max(1, a.roomIds.length));
          const allocB =
            b.allocations?.find((x) => x.roomId === sharedRoomId)?.allocatedCount ||
            Math.ceil((courseB.studentCount || 0) / Math.max(1, b.roomIds.length));
          if (!bothButterfly) {
            addIssue({
              code: 'ROOM_CONFLICT',
              severity: 'critical',
              slotIds: [a.id, b.id],
              message: `${rm?.name || 'Salon'} içinde aynı saatte çakışan sınav: ${courseA.name} ve ${courseB.name}!`,
            });
          } else if (rmCap > 0 && allocA + allocB > rmCap) {
            addIssue({
              code: 'ROOM_CONFLICT',
              severity: 'critical',
              slotIds: [a.id, b.id],
              message: `${rm?.name || 'Salon'} kelebek paylaşımlı kapasite aşımı (${allocA + allocB}/${rmCap} öğrenci): ${courseA.name} + ${courseB.name}!`,
            });
          }
        }

        const sharedTeacherId = (b.invigilatorIds || []).find((tid) => invA.has(tid));
        if (sharedTeacherId) {
          const t = userMap.get(sharedTeacherId);
          addIssue({
            code: 'TEACHER_CONFLICT',
            severity: 'critical',
            slotIds: [a.id, b.id],
            message: `${t?.name || 'Gözetmen'} aynı saatte iki farklı sınav oturumuna atanmış!`,
          });
        }
      } else if (sharedClassId && (term.minRestMinutes || 0) > 0) {
        const gap = gapMinutesBetween(startA, durA, startB, durB);
        if (gap >= 0 && gap < term.minRestMinutes) {
          const cls = classMap.get(sharedClassId);
          addIssue({
            code: 'BREAK_VIOLATION',
            severity: 'warning',
            slotIds: [a.id, b.id],
            message: `${cls?.name || 'Şube'} için ${courseA.name} ve ${courseB.name} arası dinlenme süresi (${gap} dk) çok kısa.`,
          });
        }
      }
    }
  }

  // 3. MEB Rule: Max exams per day per class (default 2)
  const maxPerDay = term.maxExamsPerDayPerClass || 2;
  const classDayMap = new Map<string, string[]>();
  for (const s of slots) {
    const c = courseMap.get(s.courseId);
    if (!c) continue;
    for (const cid of c.classIds || []) {
      const key = `${cid}|${s.date}`;
      const arr = classDayMap.get(key) || [];
      arr.push(s.id);
      classDayMap.set(key, arr);
    }
  }
  for (const [key, slotIds] of classDayMap.entries()) {
    if (slotIds.length > maxPerDay) {
      const [cid, date] = key.split('|');
      const cls = classMap.get(cid);
      addIssue({
        code: 'MEB_DAILY_CLASS_LIMIT',
        severity: 'warning',
        slotIds,
        message: `MEB Kural Uyarısı: ${cls?.name || 'Şube'} şubesine ${formatTrShortDate(date)} gününde ${slotIds.length} yazılı konulmuş (önerilen en fazla ${maxPerDay}).`,
      });
    }
  }

  // 4. Teacher daily invigilation limit
  const teacherDayMap = new Map<string, string[]>();
  for (const s of slots) {
    for (const tid of s.invigilatorIds || []) {
      const key = `${tid}|${s.date}`;
      const arr = teacherDayMap.get(key) || [];
      arr.push(s.id);
      teacherDayMap.set(key, arr);
    }
  }
  for (const [key, slotIds] of teacherDayMap.entries()) {
    const [tid, date] = key.split('|');
    const u = userMap.get(tid);
    const maxDaily = u?.maxDailyExams || 2;
    if (slotIds.length > maxDaily) {
      addIssue({
        code: 'TEACHER_DAILY_LIMIT',
        severity: 'warning',
        slotIds,
        message: `${u?.name || 'Öğretmen'} için ${formatTrShortDate(date)} gününde ${slotIds.length} gözetmenlik var (günlük sınır: ${maxDaily}).`,
      });
    }
  }

  const scheduledCourseIds = new Set(slots.map((s) => s.courseId));
  const unscheduledCourses = panel.courses.filter((c) => !scheduledCourseIds.has(c.id));

  const criticalCount = issues.filter((i) => i.severity === 'critical').length;
  const missingInvCount = issues.filter((i) => i.code === 'MISSING_INVIGILATOR').length;
  const otherWarningCount = issues.filter(
    (i) => i.severity === 'warning' && i.code !== 'MISSING_INVIGILATOR'
  ).length;
  const warningCount = missingInvCount + otherWarningCount;
  const qualityScore =
    slots.length === 0
      ? 0
      : Math.max(
          0,
          Math.min(
            100,
            100 -
              criticalCount * 22 -
              missingInvCount * 12 -
              otherWarningCount * 5 -
              unscheduledCourses.length * 3
          )
        );

  return {
    issues,
    criticalCount,
    warningCount,
    qualityScore,
    scheduledCount: slots.length,
    unscheduledCourses,
    slotStatusMap,
  };
}

// ============================================================================
// Live Slot Evaluator & Smart Suggestions (Desktop DnD + Mobile Touch-Place)
// ============================================================================

export function evaluateSlotPlacement(
  ctx: SchedulerEcosystemContext,
  courseId: string,
  date: string,
  time: string,
  existingSlotId?: string
): SlotSuggestion {
  const course = ctx.panel.courses.find((c) => c.id === courseId);
  if (!course) {
    return {
      date,
      time,
      status: 'red',
      score: -1000,
      allocations: [],
      reasons: ['Ders bulunamadı.'],
    };
  }

  const baseSlots = (ctx.slotsOverride ?? getTermSlots(ctx.panel, ctx.term.id)).filter(
    (s) => s.id !== existingSlotId && s.courseId !== courseId
  );

  const startMin = timeToMinutes(time);
  const dur = course.durationMin || 40;
  const occupiedRooms = new Set<string>();

  for (const s of baseSlots) {
    if (s.date !== date) continue;
    const sc = ctx.panel.courses.find((c) => c.id === s.courseId);
    const sDur = s.durationMin || sc?.durationMin || 40;
    if (intervalsOverlap(startMin, dur, timeToMinutes(s.time), sDur)) {
      (s.roomIds || []).forEach((rid) => occupiedRooms.add(rid));
    }
  }

  const { allocations } = allocateRoomsForCourse(course, ctx.panel, occupiedRooms);
  const tempId = existingSlotId || '__candidate__';

  const candidateSlot: ExamSlot = {
    id: tempId,
    termId: ctx.term.id,
    courseId: course.id,
    date,
    time,
    durationMin: dur,
    roomIds: allocations.map((a) => a.roomId),
    allocations,
    invigilatorIds: [],
    invigilators: [],
    pinned: false,
    trackingStatus: 'Planlandı',
  };

  const report = validateExamSchedule({
    ...ctx,
    slotsOverride: [...baseSlots, candidateSlot],
  });

  // Invigilators are assigned AFTER slot placement; ignore MISSING_INVIGILATOR so conflict-free cells glow green
  const rel = report.issues.filter(
    (i) => i.slotIds.includes(tempId) && i.code !== 'MISSING_INVIGILATOR'
  );
  const crit = rel.filter((i) => i.severity === 'critical');
  const warn = rel.filter((i) => i.severity === 'warning');

  const status: 'green' | 'amber' | 'red' =
    crit.length > 0 ? 'red' : warn.length > 0 ? 'amber' : 'green';
  // Prefer days with fewer total exams to balance the week evenly
  const sameDayLoad = baseSlots.filter((s) => s.date === date).length;
  const splitPenalty = Math.max(0, allocations.length - 1) * 2;
  const score = 100 - crit.length * 100 - warn.length * 18 - sameDayLoad * 2 - splitPenalty;

  return {
    date,
    time,
    status,
    score,
    allocations,
    reasons: rel.map((i) => i.message),
  };
}

export function suggestSlotsForCourse(
  ctx: SchedulerEcosystemContext,
  courseId: string,
  limit = 6,
  existingSlotId?: string
): SlotSuggestion[] {
  const dates = getActiveExamDates(ctx.term);
  const sessions = ctx.term.sessionTimes || ['08:30', '10:10', '11:50', '13:20'];
  const list: SlotSuggestion[] = [];

  for (const d of dates) {
    for (const t of sessions) {
      list.push(evaluateSlotPlacement(ctx, courseId, d, t, existingSlotId));
    }
  }

  list.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.time.localeCompare(b.time);
  });

  return list.slice(0, limit);
}

// ============================================================================
// Auto-Distribute Exams (Pin-Safe, Common-Group-First, MEB Balanced)
// ============================================================================

export function autoScheduleExams(ctx: SchedulerEcosystemContext): {
  slots: ExamSlot[];
  unscheduled: ExamCourse[];
  report: ExamScheduleReport;
} {
  const { panel, term } = ctx;
  const dates = getActiveExamDates(term);
  const times = term.sessionTimes || ['08:30', '10:10', '11:50', '13:20'];

  const otherTermSlots = (panel.slots || []).filter((s) => s.termId && s.termId !== term.id);
  const currentTermSlots = getTermSlots(panel, term.id);
  const oldByCourse = new Map(currentTermSlots.map((s) => [s.courseId, s]));

  const pinnedSlots = currentTermSlots.filter((s) => s.pinned);
  const pinnedCourseIds = new Set(pinnedSlots.map((s) => s.courseId));

  const working: ExamSlot[] = [...pinnedSlots];
  const unscheduled: ExamCourse[] = [];

  const toSchedule = panel.courses
    .filter((c) => !pinnedCourseIds.has(c.id))
    .sort((a, b) => {
      // Multi-class Ortak Sınavlar & largest courses first
      if (b.classIds.length !== a.classIds.length) return b.classIds.length - a.classIds.length;
      return b.studentCount - a.studentCount;
    });

  // Group courses sharing the same explicit commonGroup
  const groupBuckets = new Map<string, ExamCourse[]>();
  const standalone: ExamCourse[] = [];
  for (const c of toSchedule) {
    if (c.commonGroup && c.commonGroup.trim()) {
      const k = c.commonGroup.trim().toLocaleLowerCase('tr-TR');
      const arr = groupBuckets.get(k) || [];
      arr.push(c);
      groupBuckets.set(k, arr);
    } else {
      standalone.push(c);
    }
  }

  // Place common groups simultaneously
  for (const [groupKey, groupCourses] of groupBuckets.entries()) {
    const pinnedSibling = pinnedSlots.find((ps) => {
      const pc = panel.courses.find((x) => x.id === ps.courseId);
      return pc?.commonGroup?.trim().toLocaleLowerCase('tr-TR') === groupKey;
    });

    const candidates = pinnedSibling
      ? [{ date: pinnedSibling.date, time: pinnedSibling.time }]
      : dates.flatMap((date) => times.map((time) => ({ date, time })));

    let bestBatch: { slots: ExamSlot[]; score: number } | null = null;

    for (const cand of candidates) {
      const trial: ExamSlot[] = [];
      let valid = true;
      let sumScore = 0;

      for (const c of groupCourses) {
        const ev = evaluateSlotPlacement(
          { ...ctx, slotsOverride: [...working, ...trial] },
          c.id,
          cand.date,
          cand.time
        );
        if (ev.status === 'red') {
          valid = false;
          break;
        }
        sumScore += ev.score;
        const old = oldByCourse.get(c.id);
        const changed = Boolean(old && (old.date !== cand.date || old.time !== cand.time));
        trial.push({
          id: old?.id || `es-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          termId: term.id,
          courseId: c.id,
          date: cand.date,
          time: cand.time,
          durationMin: c.durationMin || 40,
          roomIds: ev.allocations.map((a) => a.roomId),
          allocations: ev.allocations,
          invigilatorIds: changed ? [] : old?.invigilatorIds?.slice(0, ev.allocations.length) || [],
          invigilators: changed ? [] : old?.invigilators?.slice(0, ev.allocations.length) || [],
          pinned: false,
          revised: changed || old?.revised,
          previousSnapshot: changed && old ? { date: old.date, time: old.time } : old?.previousSnapshot,
          trackingStatus: old?.trackingStatus || 'Planlandı',
          trackingFlags: old?.trackingFlags,
        });
      }

      if (valid && (!bestBatch || sumScore > bestBatch.score)) {
        bestBatch = { slots: trial, score: sumScore };
      }
    }

    if (bestBatch) {
      working.push(...bestBatch.slots);
    } else {
      // Fallback: schedule individually
      standalone.push(...groupCourses);
    }
  }

  // Place standalone courses into highest-scoring green/amber slot
  for (const course of standalone) {
    const suggestions = suggestSlotsForCourse(
      { ...ctx, slotsOverride: working },
      course.id,
      dates.length * times.length + 1
    );
    const best = suggestions.find((s) => s.status !== 'red');
    if (!best) {
      unscheduled.push(course);
      continue;
    }
    const old = oldByCourse.get(course.id);
    const changed = Boolean(old && (old.date !== best.date || old.time !== best.time));
    working.push({
      id: old?.id || `es-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      termId: term.id,
      courseId: course.id,
      date: best.date,
      time: best.time,
      durationMin: course.durationMin || 40,
      roomIds: best.allocations.map((a) => a.roomId),
      allocations: best.allocations,
      invigilatorIds: changed ? [] : old?.invigilatorIds?.slice(0, best.allocations.length) || [],
      invigilators: changed ? [] : old?.invigilators?.slice(0, best.allocations.length) || [],
      pinned: false,
      revised: changed || old?.revised,
      previousSnapshot: changed && old ? { date: old.date, time: old.time } : old?.previousSnapshot,
      trackingStatus: old?.trackingStatus || 'Planlandı',
      trackingFlags: old?.trackingFlags,
    });
  }

  const report = validateExamSchedule({ ...ctx, slotsOverride: working });
  return {
    slots: [...otherTermSlots, ...working],
    unscheduled,
    report,
  };
}

// ============================================================================
// Fair Invigilator Distributor & Room-Specific Swap/Backup Finder
// ============================================================================

export function computeInvigilatorLoads(
  slots: ExamSlot[],
  teachers: User[]
): Record<string, TeacherExamLoad> {
  const map: Record<string, TeacherExamLoad> = {};
  teachers.forEach((t) => {
    map[t.id] = {
      teacherId: t.id,
      total: 0,
      morning: 0,
      afternoon: 0,
      dailyCounts: {},
      exceededDailyLimit: false,
    };
  });

  for (const s of slots) {
    const isMorning = timeToMinutes(s.time) < 12 * 60 + 30;
    for (const tid of s.invigilatorIds || []) {
      const entry = map[tid];
      if (!entry) continue;
      entry.total += 1;
      if (isMorning) entry.morning += 1;
      else entry.afternoon += 1;
      entry.dailyCounts[s.date] = (entry.dailyCounts[s.date] || 0) + 1;
    }
  }

  teachers.forEach((t) => {
    const entry = map[t.id];
    if (!entry) return;
    const limit = t.maxDailyExams || 2;
    entry.exceededDailyLimit = Object.values(entry.dailyCounts).some((c) => c > limit);
  });

  return map;
}

export function distributeInvigilatorsFairly(ctx: SchedulerEcosystemContext): ExamSlot[] {
  const { panel, term, users, lessons = [], duties = [], bells = [] } = ctx;
  const eligibleTeachers = users.filter(
    (u) =>
      u.active &&
      (u.role === 'teacher' || u.role === 'admin') &&
      u.canInvigilate !== false
  );

  const otherTermSlots = (panel.slots || []).filter((s) => s.termId && s.termId !== term.id);
  const termSlots = getTermSlots(panel, term.id);

  const fullyPinnedSlots = termSlots.filter(
    (s) => s.pinned && s.invigilatorIds.length >= s.roomIds.length && s.roomIds.length > 0
  );

  const loads = computeInvigilatorLoads(fullyPinnedSlots, eligibleTeachers);

  const courseMap = new Map(panel.courses.map((c) => [c.id, c]));
  const classMap = new Map(panel.classes.map((c) => [c.id, c]));

  // Track busy teachers per slot time window (include other terms too)
  const assignedSnapshots: ExamSlot[] = [
    ...otherTermSlots.map((s) => ({ ...s })),
    ...fullyPinnedSlots.map((s) => ({ ...s })),
  ];

  const nextTermSlots = termSlots.map((slot) => {
    if (slot.pinned && slot.invigilatorIds.length >= slot.roomIds.length && slot.roomIds.length > 0) {
      return slot;
    }

    const course = courseMap.get(slot.courseId);
    const dur = slot.durationMin || course?.durationMin || 40;
    const startMin = timeToMinutes(slot.time);
    const isMorning = startMin < 12 * 60 + 30;

    // Classes currently in an exam at this window
    const examClassNames = new Set<string>();
    termSlots.forEach((s) => {
      if (s.date !== slot.date) return;
      const sc = courseMap.get(s.courseId);
      const sDur = s.durationMin || sc?.durationMin || 40;
      if (intervalsOverlap(startMin, dur, timeToMinutes(s.time), sDur)) {
        (sc?.classIds || []).forEach((cid) => {
          const cls = classMap.get(cid);
          if (cls) examClassNames.add(cls.name.trim().toLocaleLowerCase('tr-TR'));
        });
      }
    });

    const invigilators: ExamInvigilatorAssignment[] = [];
    const chosenIds = new Set<string>();

    for (const roomId of slot.roomIds) {
      const candidates = eligibleTeachers
        .filter((t) => {
          if (chosenIds.has(t.id)) return false;
          if (isTeacherUnavailable(t.id, slot.date, slot.time, panel.availability || {})) {
            return false;
          }
          const daily = loads[t.id]?.dailyCounts[slot.date] || 0;
          if (daily >= (t.maxDailyExams || 2)) return false;

          // Not already invigilating an overlapping slot
          const busyInExam = assignedSnapshots.some((as) => {
            if (as.date !== slot.date) return false;
            const ac = courseMap.get(as.courseId);
            const aDur = as.durationMin || ac?.durationMin || 40;
            return (
              intervalsOverlap(startMin, dur, timeToMinutes(as.time), aDur) &&
              as.invigilatorIds.includes(t.id)
            );
          });
          return !busyInExam;
        })
        .sort((a, b) => {
          // Soft penalty if on corridor duty or teaching another class
          const aDuty = term.respectDutyTeachers && hasTeacherCorridorDuty(a.id, slot.date, duties) ? 1 : 0;
          const bDuty = term.respectDutyTeachers && hasTeacherCorridorDuty(b.id, slot.date, duties) ? 1 : 0;
          if (aDuty !== bDuty) return aDuty - bDuty;

          const aLes =
            term.respectWeeklyLessons &&
            hasTeacherWeeklyLessonClash(a.id, slot.date, slot.time, dur, lessons, bells, examClassNames)
              ? 1
              : 0;
          const bLes =
            term.respectWeeklyLessons &&
            hasTeacherWeeklyLessonClash(b.id, slot.date, slot.time, dur, lessons, bells, examClassNames)
              ? 1
              : 0;
          if (aLes !== bLes) return aLes - bLes;

          const la = loads[a.id]?.total || 0;
          const lb = loads[b.id]?.total || 0;
          if (la !== lb) return la - lb;

          // Morning / afternoon fairness tie-breaker
          const shiftA = isMorning ? loads[a.id]?.morning || 0 : loads[a.id]?.afternoon || 0;
          const shiftB = isMorning ? loads[b.id]?.morning || 0 : loads[b.id]?.afternoon || 0;
          return shiftA - shiftB;
        });

      if (candidates.length > 0) {
        const picked = candidates[0];
        chosenIds.add(picked.id);
        invigilators.push({ roomId, teacherId: picked.id, role: 'primary' });
        if (!loads[picked.id]) {
          loads[picked.id] = {
            teacherId: picked.id,
            total: 0,
            morning: 0,
            afternoon: 0,
            dailyCounts: {},
            exceededDailyLimit: false,
          };
        }
        loads[picked.id].total += 1;
        if (isMorning) loads[picked.id].morning += 1;
        else loads[picked.id].afternoon += 1;
        loads[picked.id].dailyCounts[slot.date] =
          (loads[picked.id].dailyCounts[slot.date] || 0) + 1;
      }
    }

    const updated: ExamSlot = {
      ...slot,
      invigilators,
      invigilatorIds: invigilators.map((iv) => iv.teacherId),
    };
    assignedSnapshots.push(updated);
    return updated;
  });

  return [...otherTermSlots, ...nextTermSlots];
}

export function findBackupInvigilatorsForRoom(
  ctx: SchedulerEcosystemContext,
  slot: ExamSlot,
  teachers: User[]
): { teacher: User; load: number; dutyWarning: string | null; lessonWarning: string | null }[] {
  const { panel, term, lessons = [], duties = [], bells = [] } = ctx;
  const termSlots = getTermSlots(panel, term.id);
  const loads = computeInvigilatorLoads(termSlots, teachers);
  const course = panel.courses.find((c) => c.id === slot.courseId);
  const dur = slot.durationMin || course?.durationMin || 40;
  const startMin = timeToMinutes(slot.time);

  const busyIds = new Set<string>();
  const examClassNames = new Set<string>();
  for (const s of termSlots) {
    if (s.date !== slot.date) continue;
    const sc = panel.courses.find((c) => c.id === s.courseId);
    const sDur = s.durationMin || sc?.durationMin || 40;
    if (intervalsOverlap(startMin, dur, timeToMinutes(s.time), sDur)) {
      (s.invigilatorIds || []).forEach((id) => busyIds.add(id));
      (sc?.classIds || []).forEach((cid) => {
        const cls = panel.classes.find((c) => c.id === cid);
        if (cls) examClassNames.add(cls.name.trim().toLocaleLowerCase('tr-TR'));
      });
    }
  }

  return teachers
    .filter(
      (t) =>
        t.active &&
        t.canInvigilate !== false &&
        !busyIds.has(t.id) &&
        !isTeacherUnavailable(t.id, slot.date, slot.time, panel.availability || {})
    )
    .map((t) => ({
      teacher: t,
      load: loads[t.id]?.total || 0,
      dutyWarning: term.respectDutyTeachers ? hasTeacherCorridorDuty(t.id, slot.date, duties) : null,
      lessonWarning: term.respectWeeklyLessons
        ? hasTeacherWeeklyLessonClash(t.id, slot.date, slot.time, dur, lessons, bells, examClassNames)
        : null,
    }))
    .sort((a, b) => {
      const aWarn = (a.dutyWarning ? 1 : 0) + (a.lessonWarning ? 1 : 0);
      const bWarn = (b.dutyWarning ? 1 : 0) + (b.lessonWarning ? 1 : 0);
      if (aWarn !== bWarn) return aWarn - bWarn;
      return a.load - b.load;
    });
}

// ============================================================================
// Middle-School Kelebek Sistemi (Butterfly Checkerboard Seating Generator)
// ============================================================================

export function generateButterflySeatingPlan(
  targetSlots: ExamSlot[],
  panel: ExamPanelState,
  users: User[],
  ephemeralStudents: EphemeralStudent[] = []
): ButterflyRoomPlan[] {
  if (targetSlots.length === 0) return [];

  // Build per-class queues of students across all participating courses in targetSlots
  type QueuedButterflyStudent = Omit<ButterflySeat, 'seatNumber' | 'row' | 'col'> & {
    frontRowPreferred?: boolean;
  };
  const classQueues = new Map<string, QueuedButterflyStudent[]>();
  const uniqueRoomIds = new Set<string>();
  const roomInvigMap = new Map<string, string[]>();

  for (const slot of targetSlots) {
    const course = panel.courses.find((c) => c.id === slot.courseId);
    if (!course) continue;

    (slot.roomIds || []).forEach((rid, idx) => {
      uniqueRoomIds.add(rid);
      const specificInv =
        slot.invigilators?.find((iv) => iv.roomId === rid)?.teacherId || slot.invigilatorIds?.[idx];
      if (specificInv) {
        const u = users.find((x) => x.id === specificInv);
        if (u) {
          const list = roomInvigMap.get(rid) || [];
          if (!list.includes(u.name)) list.push(u.name);
          roomInvigMap.set(rid, list);
        }
      }
    });

    for (const cid of course.classIds || []) {
      const cls = panel.classes.find((x) => x.id === cid);
      if (!cls) continue;
      if (classQueues.has(cls.name)) continue;

      const matchedEphemeral = ephemeralStudents
        .filter(
          (es) =>
            es.className.trim().toLocaleLowerCase('tr-TR') ===
            cls.name.trim().toLocaleLowerCase('tr-TR')
        )
        .sort((a, b) => Number(Boolean(b.frontRowPreferred)) - Number(Boolean(a.frontRowPreferred)));

      if (matchedEphemeral.length > 0) {
        classQueues.set(
          cls.name,
          matchedEphemeral.map((es) => ({
            className: cls.name,
            studentNo: es.studentNo,
            fullName: es.fullName,
            courseName: course.name,
            isPlaceholder: false,
            frontRowPreferred: Boolean(es.frontRowPreferred),
          }))
        );
      } else {
        const count = Math.max(1, cls.studentCount || 25);
        classQueues.set(
          cls.name,
          Array.from({ length: count }, (_, i) => ({
            className: cls.name,
            studentNo: `${cls.name}-${String(i + 1).padStart(2, '0')}`,
            fullName: `${cls.name} Öğrencisi #${String(i + 1).padStart(2, '0')}`,
            courseName: course.name,
            isPlaceholder: true,
          }))
        );
      }
    }
  }

  const rooms = Array.from(uniqueRoomIds)
    .map((rid) => panel.rooms.find((r) => r.id === rid))
    .filter((r): r is ExamRoom => Boolean(r));

  if (rooms.length === 0) return [];

  // Interleave students across rooms using checkerboard class alternation (adjacent seats != same class)
  const plans: ButterflyRoomPlan[] = [];

  for (const room of rooms) {
    const rows = Math.max(1, room.rows || 5);
    const cols = Math.max(1, room.cols || 4);
    const maxToSeat = getEffectiveRoomCapacity(room);

    const grid: (ButterflySeat | null)[][] = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => null)
    );
    const seatedList: ButterflySeat[] = [];
    let seatCounter = 1;

    outer: for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (seatedList.length >= maxToSeat) break outer;

        const leftNeighborClass = c > 0 ? grid[r][c - 1]?.className : null;
        const frontNeighborClass = r > 0 ? grid[r - 1][c]?.className : null;

        // Sort non-empty queues: prefer front-row priority students on row 0, avoid left & front neighbor class clashes, then largest queue
        const availableClasses = Array.from(classQueues.entries())
          .filter(([, q]) => q.length > 0)
          .sort((a, b) => {
            if (r === 0) {
              const aFrontPref = a[1][0]?.frontRowPreferred ? 0 : 1;
              const bFrontPref = b[1][0]?.frontRowPreferred ? 0 : 1;
              if (aFrontPref !== bFrontPref) return aFrontPref - bFrontPref;
            }
            const aLeftClash = a[0] === leftNeighborClass ? 1 : 0;
            const bLeftClash = b[0] === leftNeighborClass ? 1 : 0;
            if (aLeftClash !== bLeftClash) return aLeftClash - bLeftClash;

            const aFrontClash = a[0] === frontNeighborClass ? 1 : 0;
            const bFrontClash = b[0] === frontNeighborClass ? 1 : 0;
            if (aFrontClash !== bFrontClash) return aFrontClash - bFrontClash;

            return b[1].length - a[1].length;
          });

        if (availableClasses.length === 0) break outer;

        const chosenQueue = availableClasses[0][1];
        const nextStudent = chosenQueue.shift()!;
        const seat: ButterflySeat = {
          ...nextStudent,
          seatNumber: seatCounter++,
          row: r + 1,
          col: c + 1,
        };
        grid[r][c] = seat;
        seatedList.push(seat);
      }
    }

    const flatSeats: (ButterflySeat | null)[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        flatSeats.push(grid[r][c]);
      }
    }

    const countsMap = new Map<string, number>();
    seatedList.forEach((s) => {
      countsMap.set(s.className, (countsMap.get(s.className) || 0) + 1);
    });

    plans.push({
      room,
      invigilatorNames: roomInvigMap.get(room.id) || [],
      seats: flatSeats,
      studentsList: seatedList,
      classCounts: Array.from(countsMap.entries()).map(([className, count]) => ({
        className,
        count,
      })),
    });
  }

  // Record any unplaced overflow students so UI warns administrators instead of silently dropping them
  let unplacedTotal = 0;
  for (const q of classQueues.values()) unplacedTotal += q.length;
  if (unplacedTotal > 0 && plans.length > 0) {
    plans[0].unplacedCount = unplacedTotal;
  }

  return plans;
}

// ============================================================================
// Universal .ICS Calendar Generator (iOS Apple Calendar & Android Google Calendar)
// ============================================================================

function escapeIcs(text: string): string {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function downloadExamsIcs(
  filename: string,
  events: {
    id: string;
    date: string;
    time: string;
    durationMin: number;
    summary: string;
    location: string;
    description?: string;
  }[]
) {
  const pad = (n: number) => String(n).padStart(2, '0');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Turgut Ozal Ortaokulu//Sinav Panosu//TR',
    'CALSCALE:GREGORIAN',
    'X-WR-TIMEZONE:Europe/Istanbul',
    'BEGIN:VTIMEZONE',
    'TZID:Europe/Istanbul',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0300',
    'TZOFFSETTO:+0300',
    'TZNAME:+03',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];

  events.forEach((ev, idx) => {
    const [y, m, d] = ev.date.split('-').map(Number);
    const [hhRaw, mmRaw] = (ev.time || '08:30').split(':').map(Number);
    if (!y || !m || !d) return;
    const hh = Number.isFinite(hhRaw) ? hhRaw : 8;
    const mm = Number.isFinite(mmRaw) ? mmRaw : 0;
    const startDt = new Date(Date.UTC(y, m - 1, d, hh, mm));
    const endDt = new Date(startDt.getTime() + (ev.durationMin || 40) * 60_000);
    const fmt = (dt: Date) =>
      `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T${pad(
        dt.getUTCHours()
      )}${pad(dt.getUTCMinutes())}00`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:too-exam-${ev.id}-${idx}@turgutozal.k12.tr`,
      `DTSTART;TZID=Europe/Istanbul:${fmt(startDt)}`,
      `DTEND;TZID=Europe/Istanbul:${fmt(endDt)}`,
      `SUMMARY:${escapeIcs(ev.summary)}`,
      `LOCATION:${escapeIcs(ev.location)}`,
      ...(ev.description ? [`DESCRIPTION:${escapeIcs(ev.description)}`] : []),
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.ics') ? filename : `${filename}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
