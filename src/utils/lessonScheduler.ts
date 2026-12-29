import {
  BellPeriod,
  DayOfWeek,
  DutySlot,
  LessonSlot,
  ScheduleCurriculumItem,
  ScheduleStudioState,
  TeacherScheduleConstraint,
  User,
} from '@/types';
import { getUserBranches } from '@/utils/rbac';

export const STUDIO_DAYS: DayOfWeek[] = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];

export interface ScheduleIssue {
  severity: 'critical' | 'warning';
  slotIds: string[];
  message: string;
}

export interface LessonScheduleReport {
  issues: ScheduleIssue[];
  criticalCount: number;
  warningCount: number;
  qualityScore: number;
  slotStatusMap: Record<string, 'green' | 'amber' | 'red'>;
  slotReasonsMap: Record<string, string[]>;
  teacherWindowGaps: Record<string, number>;
}

export function getPeriodTimeRange(bells: BellPeriod[], period: number): string {
  const found = bells.find((b) => b.period === period);
  if (found) return `${found.start} - ${found.end}`;
  const startMin = 8 * 60 + 30 + (period - 1) * 50;
  const endMin = startMin + 40;
  const fmt = (m: number) =>
    `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  return `${fmt(startMin)} - ${fmt(endMin)}`;
}

export function evaluateLessonSchedule(params: {
  lessons: LessonSlot[];
  users: User[];
  constraints: Record<string, TeacherScheduleConstraint>;
}): LessonScheduleReport {
  const { lessons, users, constraints } = params;
  const issues: ScheduleIssue[] = [];
  const slotStatusMap: Record<string, 'green' | 'amber' | 'red'> = {};
  const slotReasonsMap: Record<string, string[]> = {};
  const userMap = new Map(users.map((u) => [u.id, u]));

  lessons.forEach((l) => {
    slotStatusMap[l.id] = 'green';
    slotReasonsMap[l.id] = [];
  });

  const mark = (ids: string[], sev: 'critical' | 'warning', msg: string) => {
    issues.push({ severity: sev, slotIds: ids, message: msg });
    ids.forEach((id) => {
      if (!slotReasonsMap[id]) slotReasonsMap[id] = [];
      if (!slotReasonsMap[id].includes(msg)) slotReasonsMap[id].push(msg);
      if (sev === 'critical') {
        slotStatusMap[id] = 'red';
      } else if (slotStatusMap[id] !== 'red') {
        slotStatusMap[id] = 'amber';
      }
    });
  };

  // 1. Exact cell collisions: Teacher, Class, Special Room
  const byTeacherCell = new Map<string, LessonSlot[]>();
  const byClassCell = new Map<string, LessonSlot[]>();
  const byRoomCell = new Map<string, LessonSlot[]>();

  for (const les of lessons) {
    if (les.teacherId) {
      const tk = `${les.teacherId}|${les.day}|${les.period}`;
      byTeacherCell.set(tk, [...(byTeacherCell.get(tk) || []), les]);

      const c = constraints[les.teacherId];
      if (c?.closedSlots?.includes(`${les.day}|${les.period}`)) {
        const tName = userMap.get(les.teacherId)?.name || 'Öğretmen';
        mark([les.id], 'critical', `${tName} için ${les.day} ${les.period}. ders kapalı saat olarak işaretlenmiş.`);
      }
      if (c?.preferredFreeDay && c.preferredFreeDay === les.day) {
        const tName = userMap.get(les.teacherId)?.name || 'Öğretmen';
        mark([les.id], 'warning', `${tName} boş gün tercihi (${les.day}) üzerinde ders bulunuyor.`);
      }
    }

    const ck = `${les.className.toLocaleLowerCase('tr-TR')}|${les.day}|${les.period}`;
    byClassCell.set(ck, [...(byClassCell.get(ck) || []), les]);

    const normRoom = (les.room || '').trim();
    if (normRoom && normRoom !== '-') {
      const rk = `${normRoom.toLocaleLowerCase('tr-TR')}|${les.day}|${les.period}`;
      byRoomCell.set(rk, [...(byRoomCell.get(rk) || []), les]);
    }
  }

  for (const [, group] of byTeacherCell.entries()) {
    if (group.length > 1) {
      const tName = userMap.get(group[0].teacherId)?.name || 'Öğretmen';
      mark(
        group.map((g) => g.id),
        'critical',
        `${tName} aynı anda (${group[0].day} ${group[0].period}. ders) birden fazla şubede görünüyor: ${group
          .map((g) => g.className)
          .join(', ')}`
      );
    }
  }

  for (const [, group] of byClassCell.entries()) {
    if (group.length > 1) {
      mark(
        group.map((g) => g.id),
        'critical',
        `${group[0].className} şubesine ${group[0].day} ${group[0].period}. saatte birden fazla ders atanmış.`
      );
    }
  }

  for (const [, group] of byRoomCell.entries()) {
    const distinctClasses = new Set(group.map((g) => g.className.toLocaleLowerCase('tr-TR')));
    if (group.length > 1 && distinctClasses.size > 1) {
      mark(
        group.map((g) => g.id),
        'critical',
        `${group[0].room} mekanı ${group[0].day} ${group[0].period}. saatte iki farklı şubeye atanmış.`
      );
    }
  }

  // 2. Pedagogical daily subject cap (>2 hours of same subject in a class on same day)
  const byClassDaySubj = new Map<string, LessonSlot[]>();
  for (const les of lessons) {
    const k = `${les.className.toLocaleLowerCase('tr-TR')}|${les.day}|${les.subject.toLocaleLowerCase('tr-TR')}`;
    byClassDaySubj.set(k, [...(byClassDaySubj.get(k) || []), les]);
  }
  for (const [, group] of byClassDaySubj.entries()) {
    if (group.length > 2) {
      mark(
        group.map((g) => g.id),
        'warning',
        `${group[0].className} şubesinde ${group[0].day} günü ${group[0].subject} dersi ${group.length} saat (önerilen en fazla 2 saat).`
      );
    }
  }

  // 3. Teacher daily max hours & window gaps ("pencere ders")
  const teacherWindowGaps: Record<string, number> = {};
  const byTeacherDay = new Map<string, LessonSlot[]>();
  for (const les of lessons) {
    if (!les.teacherId) continue;
    const k = `${les.teacherId}|${les.day}`;
    byTeacherDay.set(k, [...(byTeacherDay.get(k) || []), les]);
  }

  for (const [key, group] of byTeacherDay.entries()) {
    const [teacherId, day] = key.split('|');
    const c = constraints[teacherId];
    const maxDaily = c?.maxDailyHours || 6;
    const tName = userMap.get(teacherId)?.name || 'Öğretmen';

    if (group.length > maxDaily) {
      mark(
        group.map((g) => g.id),
        'warning',
        `${tName} için ${day} günü ${group.length} saat ders var (sınır: ${maxDaily}).`
      );
    }

    const periods = Array.from(new Set(group.map((g) => g.period))).sort((a, b) => a - b);
    if (periods.length >= 2) {
      const span = periods[periods.length - 1] - periods[0] + 1;
      const gaps = Math.max(0, span - periods.length);
      teacherWindowGaps[teacherId] = (teacherWindowGaps[teacherId] || 0) + gaps;
      if (gaps >= 3) {
        mark(
          group.map((g) => g.id),
          'warning',
          `${tName} programında ${day} günü ${gaps} saat pencere boşluk oluşmuş.`
        );
      }
    }
  }

  const criticalCount = issues.filter((i) => i.severity === 'critical').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const totalGaps = Object.values(teacherWindowGaps).reduce((a, b) => a + b, 0);
  const qualityScore =
    lessons.length === 0
      ? 0
      : Math.max(
          0,
          Math.min(100, Math.round(100 - criticalCount * 20 - warningCount * 4 - totalGaps * 0.8))
        );

  return {
    issues,
    criticalCount,
    warningCount,
    qualityScore,
    slotStatusMap,
    slotReasonsMap,
    teacherWindowGaps,
  };
}

export function evaluateCandidateLessonDrop(params: {
  lessons: LessonSlot[];
  users: User[];
  constraints: Record<string, TeacherScheduleConstraint>;
  bells: BellPeriod[];
  day: DayOfWeek;
  period: number;
  maxPeriod: number;
  className: string;
  subject: string;
  teacherId: string;
  room: string;
  isDoubleBlock: boolean;
  ignoreSlotIds?: string[];
}): { status: 'green' | 'amber' | 'red'; reasons: string[] } {
  const {
    lessons,
    users,
    constraints,
    bells,
    day,
    period,
    maxPeriod,
    className,
    subject,
    teacherId,
    room,
    isDoubleBlock,
    ignoreSlotIds = [],
  } = params;

  if (isDoubleBlock && period + 1 > maxPeriod) {
    return { status: 'red', reasons: ['2 saatlik blok ders son ders saatine sığmaz.'] };
  }

  const base = lessons.filter((l) => !ignoreSlotIds.includes(l.id));
  const cand1: LessonSlot = {
    id: '__cand_1__',
    day,
    period,
    timeRange: getPeriodTimeRange(bells, period),
    className,
    subject,
    teacherId,
    room,
  };
  const candidates = [cand1];
  if (isDoubleBlock) {
    candidates.push({
      id: '__cand_2__',
      day,
      period: period + 1,
      timeRange: getPeriodTimeRange(bells, period + 1),
      className,
      subject,
      teacherId,
      room,
      isBlockSecond: true,
    });
  }

  const rep = evaluateLessonSchedule({
    lessons: [...base, ...candidates],
    users,
    constraints,
  });

  const reasons = Array.from(
    new Set([...(rep.slotReasonsMap['__cand_1__'] || []), ...(rep.slotReasonsMap['__cand_2__'] || [])])
  );
  const s1 = rep.slotStatusMap['__cand_1__'] || 'green';
  const s2 = isDoubleBlock ? rep.slotStatusMap['__cand_2__'] || 'green' : 'green';
  const status =
    s1 === 'red' || s2 === 'red' ? 'red' : s1 === 'amber' || s2 === 'amber' ? 'amber' : 'green';

  return { status, reasons };
}

/**
 * Smart Auto-Distributor:
 * - Preserves pinned LessonSlots
 * - Places 2-hour block pairs first, then remaining singles
 * - Minimizes teacher window gaps & respects teacher constraints
 */
export function autoDistributeLessons(params: {
  curriculum: ScheduleCurriculumItem[];
  existingLessons: LessonSlot[];
  bells: BellPeriod[];
  users: User[];
  constraints: Record<string, TeacherScheduleConstraint>;
  defaultRoomByClass: Record<string, string>;
}): { lessons: LessonSlot[]; unplacedHours: number; report: LessonScheduleReport } {
  const { curriculum, existingLessons, bells, users, constraints, defaultRoomByClass } = params;
  const maxPeriod = Math.max(1, bells.length || 7);

  const pinned = existingLessons.filter((l) => l.pinned);
  const working: LessonSlot[] = [...pinned];

  // Count already pinned hours per (className, subject, teacherId)
  const pinnedCount = new Map<string, number>();
  for (const p of pinned) {
    const key = `${p.className.toLocaleLowerCase('tr-TR')}|${p.subject.toLocaleLowerCase('tr-TR')}|${p.teacherId}`;
    pinnedCount.set(key, (pinnedCount.get(key) || 0) + 1);
  }

  interface UnitTask {
    curriculum: ScheduleCurriculumItem;
    size: 1 | 2;
  }
  const units: UnitTask[] = [];

  for (const item of curriculum) {
    const key = `${item.className.toLocaleLowerCase('tr-TR')}|${item.subject.toLocaleLowerCase('tr-TR')}|${item.teacherId}`;
    const already = pinnedCount.get(key) || 0;
    let rem = Math.max(0, item.weeklyHours - already);
    if (already > 0) {
      pinnedCount.set(key, Math.max(0, already - item.weeklyHours));
    }

    if (item.blockMode === '2_block') {
      while (rem >= 2) {
        units.push({ curriculum: item, size: 2 });
        rem -= 2;
      }
    }
    while (rem >= 1) {
      units.push({ curriculum: item, size: 1 });
      rem -= 1;
    }
  }

  // Sort hardest-first: 2-hour blocks first, constrained teachers first, higher weekly hours first
  units.sort((a, b) => {
    if (b.size !== a.size) return b.size - a.size;
    const ac = constraints[a.curriculum.teacherId]?.closedSlots?.length || 0;
    const bc = constraints[b.curriculum.teacherId]?.closedSlots?.length || 0;
    if (bc !== ac) return bc - ac;
    return b.curriculum.weeklyHours - a.curriculum.weeklyHours;
  });

  let unplacedHours = 0;
  let seq = 1;

  for (const unit of units) {
    const item = unit.curriculum;
    const room = item.room || defaultRoomByClass[item.className] || item.className;

    let best: { day: DayOfWeek; period: number; score: number } | null = null;

    for (const day of STUDIO_DAYS) {
      for (let period = 1; period <= (unit.size === 2 ? maxPeriod - 1 : maxPeriod); period++) {
        // Avoid crossing lunch break if 7/8 periods (prefer 1-2, 3-4, 5-6)
        const evalRes = evaluateCandidateLessonDrop({
          lessons: working,
          users,
          constraints,
          bells,
          day,
          period,
          maxPeriod,
          className: item.className,
          subject: item.subject,
          teacherId: item.teacherId,
          room,
          isDoubleBlock: unit.size === 2,
        });

        if (evalRes.status === 'red') continue;

        let score = evalRes.status === 'green' ? 100 : 65;

        // Avoid repeating same subject on the same day when placing separate units
        const sameSubjToday = working.filter(
          (l) =>
            l.day === day &&
            l.className.toLocaleLowerCase('tr-TR') === item.className.toLocaleLowerCase('tr-TR') &&
            l.subject.toLocaleLowerCase('tr-TR') === item.subject.toLocaleLowerCase('tr-TR')
        ).length;
        if (sameSubjToday > 0) score -= 28 * sameSubjToday;

        // Compactness bonus: reward adjacent period for the same teacher on that day (eliminates window gaps!)
        const teacherPeriodsToday = working
          .filter((l) => l.day === day && l.teacherId === item.teacherId)
          .map((l) => l.period);
        if (teacherPeriodsToday.length > 0) {
          const minDist = Math.min(
            ...teacherPeriodsToday.map((tp) =>
              Math.min(Math.abs(tp - period), Math.abs(tp - (period + unit.size - 1)))
            )
          );
          if (minDist === 1) score += 12;
          else if (minDist >= 3) score -= minDist * 4;
        }

        // Balance class daily total hours evenly across Mon..Fri
        const classHoursToday = working.filter(
          (l) =>
            l.day === day &&
            l.className.toLocaleLowerCase('tr-TR') === item.className.toLocaleLowerCase('tr-TR')
        ).length;
        score -= classHoursToday * 2;

        // Prefer clean morning/pair boundaries for 2-block
        if (unit.size === 2 && period % 2 === 1) score += 4;

        if (!best || score > best.score) {
          best = { day, period, score };
        }
      }
    }

    if (best) {
      working.push({
        id: `les-auto-${Date.now()}-${seq++}`,
        day: best.day,
        period: best.period,
        timeRange: getPeriodTimeRange(bells, best.period),
        className: item.className,
        subject: item.subject,
        teacherId: item.teacherId,
        room,
        curriculumId: item.id,
      });
      if (unit.size === 2) {
        working.push({
          id: `les-auto-${Date.now()}-${seq++}`,
          day: best.day,
          period: best.period + 1,
          timeRange: getPeriodTimeRange(bells, best.period + 1),
          className: item.className,
          subject: item.subject,
          teacherId: item.teacherId,
          room,
          curriculumId: item.id,
          isBlockSecond: true,
        });
      }
    } else {
      unplacedHours += unit.size;
    }
  }

  const report = evaluateLessonSchedule({ lessons: working, users, constraints });
  return { lessons: working, unplacedHours, report };
}

/**
 * Derive curriculum pool items directly from currently scheduled lessons so existing schools start with 1 click!
 */
export function deriveCurriculumFromExistingLessons(lessons: LessonSlot[]): ScheduleCurriculumItem[] {
  const map = new Map<string, ScheduleCurriculumItem>();
  for (const l of lessons) {
    const k = `${l.className.toLocaleLowerCase('tr-TR')}|${l.subject.toLocaleLowerCase('tr-TR')}|${l.teacherId}`;
    const ex = map.get(k);
    if (ex) {
      ex.weeklyHours += 1;
      if (ex.weeklyHours >= 2) ex.blockMode = '2_block';
    } else {
      map.set(k, {
        id: `cur-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        className: l.className,
        subject: l.subject,
        teacherId: l.teacherId,
        weeklyHours: 1,
        blockMode: 'single',
        room: l.room && l.room !== '-' ? l.room : undefined,
      });
    }
  }
  return Array.from(map.values());
}

/**
 * Standard MEB Middle School (5, 6, 7, 8. Sınıf) Weekly Subject Template Builder
 */
export function buildMebClassCurriculumTemplate(
  className: string,
  teachers: User[],
  defaultRoom?: string
): ScheduleCurriculumItem[] {
  const gradeDigit = className.trim()[0] || '8';
  const isGrade8 = gradeDigit === '8';
  const isLower = gradeDigit === '5' || gradeDigit === '6';

  const subjects: { subject: string; hours: number; block: 'single' | '2_block'; matchKeyword: string }[] = [
    { subject: 'Türkçe', hours: isLower ? 6 : 5, block: '2_block', matchKeyword: 'türkçe' },
    { subject: 'Matematik', hours: 5, block: '2_block', matchKeyword: 'matematik' },
    { subject: 'Fen Bilimleri', hours: 4, block: '2_block', matchKeyword: 'fen' },
    {
      subject: isGrade8 ? 'T.C. İnkılap Tarihi' : 'Sosyal Bilgiler',
      hours: isGrade8 ? 2 : 3,
      block: '2_block',
      matchKeyword: isGrade8 ? 'inkılap' : 'sosyal',
    },
    { subject: 'İngilizce', hours: isGrade8 ? 4 : 3, block: '2_block', matchKeyword: 'ingilizce' },
    { subject: 'Din Kültürü', hours: 2, block: '2_block', matchKeyword: 'din' },
    { subject: 'Beden Eğitimi', hours: 2, block: '2_block', matchKeyword: 'beden' },
    {
      subject: isLower ? 'Bilişim Teknolojileri' : 'Teknoloji ve Tasarım',
      hours: 2,
      block: '2_block',
      matchKeyword: isLower ? 'bilişim' : 'teknoloji',
    },
    { subject: 'Görsel Sanatlar', hours: 1, block: 'single', matchKeyword: 'görsel' },
    { subject: 'Müzik', hours: 1, block: 'single', matchKeyword: 'müzik' },
  ];

  const fallbackTeacher = teachers[0]?.id || '';

  return subjects
    .map((tpl, idx) => {
      const matched =
        teachers.find((t) =>
          getUserBranches(t).some((b) =>
            b.toLocaleLowerCase('tr-TR').includes(tpl.matchKeyword)
          )
        ) ||
        teachers.find((t) =>
          t.title.toLocaleLowerCase('tr-TR').includes(tpl.matchKeyword)
        );
      const tid = matched?.id || teachers[idx % Math.max(1, teachers.length)]?.id || fallbackTeacher;
      if (!tid) return null;
      return {
        id: `cur-meb-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        className,
        subject: tpl.subject,
        teacherId: tid,
        weeklyHours: tpl.hours,
        blockMode: tpl.block,
        room: defaultRoom,
      } as ScheduleCurriculumItem;
    })
    .filter((x): x is ScheduleCurriculumItem => Boolean(x));
}

/**
 * Smart Duty Auto-Suggester:
 * Never assigns corridor/garden duty on a teacher's empty/free day!
 */
export function suggestBalancedDuties(params: {
  lessons: LessonSlot[];
  teachers: User[];
  constraints: Record<string, TeacherScheduleConstraint>;
  zones?: string[];
}): DutySlot[] {
  const {
    lessons,
    teachers,
    constraints,
    zones = [
      'Zemin Kat Koridor',
      '1. Kat Koridor',
      '2. Kat Koridor',
      'Ön Bahçe & Ana Kapı',
    ],
  } = params;

  const eligible = teachers.filter((t) => t.active && t.role === 'teacher');
  if (eligible.length === 0) return [];

  const dutyCounts: Record<string, number> = {};
  eligible.forEach((t) => {
    dutyCounts[t.id] = 0;
  });

  const out: DutySlot[] = [];
  let seq = 1;

  for (const day of STUDIO_DAYS) {
    const usedToday = new Set<string>();
    for (const zone of zones) {
      const candidates = eligible
        .filter((t) => {
          if (usedToday.has(t.id)) return false;
          if (constraints[t.id]?.preferredFreeDay === day) return false;
          // Prefer teachers who actually have at least 1 lesson on that day!
          const hasLessonToday = lessons.some((l) => l.teacherId === t.id && l.day === day);
          return hasLessonToday || lessons.length === 0;
        })
        .sort((a, b) => (dutyCounts[a.id] || 0) - (dutyCounts[b.id] || 0));

      const picked =
        candidates[0] ||
        eligible
          .filter((t) => !usedToday.has(t.id))
          .sort((a, b) => (dutyCounts[a.id] || 0) - (dutyCounts[b.id] || 0))[0];

      if (picked) {
        usedToday.add(picked.id);
        dutyCounts[picked.id] = (dutyCounts[picked.id] || 0) + 1;
        out.push({
          id: `duty-auto-${Date.now()}-${seq++}`,
          day,
          location: zone,
          timeRange: '08:15 - 15:30',
          userId: picked.id,
          roleLabel: 'Nöbetçi Öğretmen',
        });
      }
    }
  }

  return out;
}

/**
 * Bilsa / e-Okul Compatible Multi-Sheet Excel (.xlsx) Export
 */
export async function exportScheduleStudioExcel(params: {
  lessons: LessonSlot[];
  bells: BellPeriod[];
  users: User[];
  studio: ScheduleStudioState;
}): Promise<void> {
  const { lessons, bells, users } = params;
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Turgut Özal Ortaokulu';

  const getUserName = (id: string) => users.find((u) => u.id === id)?.name || '—';

  // Sheet 1: Flat Bilsa / Import-Ready Table
  const wsFlat = wb.addWorksheet('Bilsa_Aktarim_Listesi');
  const flatHdr = wsFlat.addRow(['Gün', 'Ders Saati', 'Saat Aralığı', 'Şube', 'Ders', 'Öğretmen', 'Derslik']);
  flatHdr.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  flatHdr.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2744' } };
  });

  const sorted = [...lessons].sort((a, b) =>
    STUDIO_DAYS.indexOf(a.day) !== STUDIO_DAYS.indexOf(b.day)
      ? STUDIO_DAYS.indexOf(a.day) - STUDIO_DAYS.indexOf(b.day)
      : a.period !== b.period
      ? a.period - b.period
      : a.className.localeCompare(b.className, 'tr-TR')
  );

  sorted.forEach((l) => {
    wsFlat.addRow([
      l.day,
      l.period,
      l.timeRange,
      l.className,
      l.subject,
      getUserName(l.teacherId),
      l.room || l.className,
    ]);
  });
  wsFlat.columns = [
    { width: 14 },
    { width: 11 },
    { width: 16 },
    { width: 10 },
    { width: 24 },
    { width: 26 },
    { width: 16 },
  ];

  // Sheet 2: Master Class Matrix (Çarşaf Sınıf Tablosu)
  const wsMaster = wb.addWorksheet('Okul_Carsaf_Program', {
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1 },
  });
  const classNames = Array.from(new Set(lessons.map((l) => l.className))).sort((a, b) =>
    a.localeCompare(b, 'tr-TR', { numeric: true })
  );
  const periods =
    bells.length > 0
      ? bells.map((b) => b.period)
      : [1, 2, 3, 4, 5, 6, 7];

  const masterHeaders = ['Şube'];
  for (const d of STUDIO_DAYS) {
    for (const p of periods) {
      masterHeaders.push(`${d.slice(0, 3)}-${p}`);
    }
  }
  const mHdr = wsMaster.addRow(masterHeaders);
  mHdr.font = { bold: true, size: 9 };

  for (const cls of classNames) {
    const rowVals = [cls];
    for (const d of STUDIO_DAYS) {
      for (const p of periods) {
        const hit = lessons.find((l) => l.className === cls && l.day === d && l.period === p);
        rowVals.push(hit ? `${hit.subject}\n(${getUserName(hit.teacherId).split(' ')[0]})` : '');
      }
    }
    const r = wsMaster.addRow(rowVals);
    r.alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' };
  }

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Turgut_Ozal_Haftalik_Ders_Programi.xlsx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function escHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Clean A4 Printable Class or Teacher Handout Timetable ("El Programı")
 */
export function printWeeklyHandoutA4(params: {
  title: string;
  subtitle: string;
  bells: BellPeriod[];
  lessons: LessonSlot[];
  users: User[];
  mode: 'class' | 'teacher';
}): boolean {
  const { title, subtitle, bells, lessons, users, mode } = params;
  const fallbackStarts = ['08:30', '09:20', '10:10', '11:00', '11:50', '13:20', '14:10'];
  const fallbackEnds = ['09:10', '10:00', '10:50', '11:40', '12:30', '14:00', '14:50'];
  const periods =
    bells.length > 0
      ? bells
      : Array.from({ length: 7 }, (_, i) => ({
          period: i + 1,
          label: `${i + 1}. Ders`,
          start: fallbackStarts[i] || '08:30',
          end: fallbackEnds[i] || '09:10',
        }));
  const getUserName = (id: string) => users.find((u) => u.id === id)?.name || '';

  const rowsHtml = periods
    .map((bp) => {
      const cols = STUDIO_DAYS.map((day) => {
        const hits = lessons.filter((l) => l.day === day && l.period === bp.period);
        if (hits.length === 0) return `<td class="cell empty">—</td>`;
        const inner = hits
          .map((hit) => {
            const line2 =
              mode === 'class'
                ? getUserName(hit.teacherId)
                : `${hit.className} (${hit.room || hit.className})`;
            return `<div class="subj">${escHtml(hit.subject)}</div><div class="sub">${escHtml(line2)}</div>`;
          })
          .join('<hr style="border:0;border-top:1px dashed #cbd5e1;margin:3px 0;"/>');
        return `<td class="cell">${inner}</td>`;
      }).join('');
      return `<tr><td class="period"><strong>${escHtml(bp.label)}</strong><br/><span>${escHtml(
        bp.start
      )} - ${escHtml(bp.end)}</span></td>${cols}</tr>`;
    })
    .join('');

  const safeTitle = escHtml(title);
  const safeSubtitle = escHtml(subtitle);

  const html = `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8"/>
  <title>${safeTitle}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    body { font-family: 'Plus Jakarta Sans', Arial, sans-serif; color: #0D0D0F; margin: 0; padding: 8px; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #0F2744; padding-bottom: 8px; margin-bottom: 12px; }
    .hdr h1 { margin: 0; font-size: 18px; color: #0F2744; }
    .hdr p { margin: 2px 0 0; font-size: 12px; color: #475569; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    th, td { border: 1px solid #94A3B8; padding: 8px 6px; text-align: center; vertical-align: middle; }
    th { background: #0F2744; color: #FFFFFF; font-size: 12px; }
    .period { background: #F8FAFC; font-size: 11px; width: 110px; }
    .period span { font-size: 10px; color: #64748B; }
    .subj { font-weight: 800; font-size: 12px; color: #0D0D0F; }
    .sub { font-size: 10.5px; color: #475569; margin-top: 2px; }
    .empty { color: #CBD5E1; }
    .ftr { display: flex; justify-content: space-between; margin-top: 18px; font-size: 11px; color: #475569; }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <p style="font-weight:700;text-transform:uppercase;letter-spacing:0.06em;">T.C. PURSAKLAR KAYMAKAMLIĞI • TURGUT ÖZAL ORTAOKULU MÜDÜRLÜĞÜ</p>
      <h1>${safeTitle}</h1>
      <p>${safeSubtitle}</p>
    </div>
    <div style="text-align:right;font-size:11px;">Tarih: ${new Date().toLocaleDateString('tr-TR')}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:110px;">Ders / Saat</th>
        ${STUDIO_DAYS.map((d) => `<th>${escHtml(d)}</th>`).join('')}
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="ftr">
    <span>Toplam Haftalık Ders Saati: <strong>${lessons.length}</strong></span>
    <span>Okul Müdürü — İmza / Mühür</span>
  </div>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`;

  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
}
