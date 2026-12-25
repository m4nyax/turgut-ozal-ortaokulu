import { ExamCourse, ExamPanelState, ExamRoom, ExamSlot, User } from '@/types';

export interface ConflictItem {
  slotId: string;
  message: string;
}

/**
 * Pure Exam Scheduler Engine (Biga MYO parity adapted for Turgut Özal Ortaokulu)
 * - Preserves pinned (locked) slots
 * - Zero class overlap in same date+time
 * - Zero room overlap in same date+time
 * - Automatic multi-room splitting based on examCapacity
 */
export function autoScheduleExams(
  panel: ExamPanelState,
  dates: string[],
  times: string[]
): { slots: ExamSlot[]; unscheduled: ExamCourse[] } {
  const pinnedSlots = panel.slots.filter((s) => s.pinned);
  const pinnedCourseIds = new Set(pinnedSlots.map((s) => s.courseId));
  const result: ExamSlot[] = [...pinnedSlots];
  const unscheduled: ExamCourse[] = [];

  // Sort unpinned courses by studentCount desc (largest first for optimal room packing)
  const toSchedule = panel.courses
    .filter((c) => !pinnedCourseIds.has(c.id))
    .sort((a, b) => b.studentCount - a.studentCount);

  const sortedRooms = [...panel.rooms].sort((a, b) => b.examCapacity - a.examCapacity);

  for (const course of toSchedule) {
    let placed = false;

    outer: for (const date of dates) {
      for (const time of times) {
        const sameTimeSlots = result.filter((s) => s.date === date && s.time === time);

        // Rule 1: No class overlap
        const busyClasses = new Set<string>();
        sameTimeSlots.forEach((s) => {
          const c = panel.courses.find((x) => x.id === s.courseId);
          c?.classIds.forEach((cid) => busyClasses.add(cid));
        });
        if (course.classIds.some((cid) => busyClasses.has(cid))) continue;

        // Rule 2: Teacher availability check (if ownerTeacherId is set)
        if (course.ownerTeacherId) {
          const unavailable = panel.availability[course.ownerTeacherId] || [];
          if (unavailable.includes(`${date}|${time}`)) continue;
        }

        // Rule 3: Room capacity & automatic multi-room splitting
        const busyRooms = new Set(sameTimeSlots.flatMap((s) => s.roomIds));
        const freeRooms = sortedRooms.filter((r) => !busyRooms.has(r.id));

        const pickedRooms: ExamRoom[] = [];
        let accCap = 0;
        for (const r of freeRooms) {
          pickedRooms.push(r);
          accCap += r.examCapacity;
          if (accCap >= course.studentCount) break;
        }

        if (accCap < course.studentCount || pickedRooms.length === 0) continue;

        const existingOld = panel.slots.find((s) => s.courseId === course.id);
        result.push({
          id: existingOld?.id || `es-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          courseId: course.id,
          date,
          time,
          roomIds: pickedRooms.map((r) => r.id),
          invigilatorIds: existingOld?.invigilatorIds?.slice(0, pickedRooms.length) || [],
          pinned: false,
          revised: Boolean(existingOld && (existingOld.date !== date || existingOld.time !== time)),
          trackingStatus: existingOld?.trackingStatus || 'Planlandı',
        });
        placed = true;
        break outer;
      }
    }

    if (!placed) unscheduled.push(course);
  }

  return { slots: result, unscheduled };
}

/**
 * Fair Invigilator Distributor
 * - Assigns 1 invigilator per room in each slot
 * - Balances total load evenly across teachers
 * - Respects availability & avoids double-booking in same date+time
 */
export function distributeInvigilatorsFairly(
  panel: ExamPanelState,
  teachers: User[]
): ExamSlot[] {
  const loadCount: Record<string, number> = {};
  teachers.forEach((t) => {
    loadCount[t.id] = 0;
  });

  // Count already pinned invigilators
  panel.slots.forEach((s) => {
    if (s.pinned) {
      s.invigilatorIds.forEach((tid) => {
        if (loadCount[tid] !== undefined) loadCount[tid] += 1;
      });
    }
  });

  const busyByKey: Record<string, Set<string>> = {};
  panel.slots.forEach((s) => {
    const key = `${s.date}|${s.time}`;
    if (!busyByKey[key]) busyByKey[key] = new Set();
    if (s.pinned) s.invigilatorIds.forEach((id) => busyByKey[key].add(id));
  });

  return panel.slots.map((slot) => {
    if (slot.pinned && slot.invigilatorIds.length === slot.roomIds.length) return slot;
    const key = `${slot.date}|${slot.time}`;
    if (!busyByKey[key]) busyByKey[key] = new Set();

    const assigned: string[] = [];
    for (let i = 0; i < slot.roomIds.length; i++) {
      const candidates = teachers
        .filter((t) => {
          if (busyByKey[key].has(t.id)) return false;
          const unavail = panel.availability[t.id] || [];
          return !unavail.includes(key);
        })
        .sort((a, b) => (loadCount[a.id] || 0) - (loadCount[b.id] || 0));

      if (candidates.length > 0) {
        const chosen = candidates[0];
        assigned.push(chosen.id);
        busyByKey[key].add(chosen.id);
        loadCount[chosen.id] = (loadCount[chosen.id] || 0) + 1;
      }
    }

    return { ...slot, invigilatorIds: assigned };
  });
}

export function findBackupInvigilators(
  panel: ExamPanelState,
  slot: ExamSlot,
  teachers: User[]
): User[] {
  const key = `${slot.date}|${slot.time}`;
  const busy = new Set(
    panel.slots
      .filter((s) => s.date === slot.date && s.time === slot.time)
      .flatMap((s) => s.invigilatorIds)
  );
  return teachers.filter(
    (t) => !busy.has(t.id) && !(panel.availability[t.id] || []).includes(key)
  );
}

export function detectExamConflicts(panel: ExamPanelState): ConflictItem[] {
  const conflicts: ConflictItem[] = [];
  const byTime: Record<string, ExamSlot[]> = {};
  panel.slots.forEach((s) => {
    const k = `${s.date}|${s.time}`;
    if (!byTime[k]) byTime[k] = [];
    byTime[k].push(s);
  });

  Object.entries(byTime).forEach(([timeKey, list]) => {
    const seenRooms = new Set<string>();
    const seenInvig = new Set<string>();
    const seenClasses = new Set<string>();

    list.forEach((slot) => {
      const course = panel.courses.find((c) => c.id === slot.courseId);
      course?.classIds.forEach((cid) => {
        if (seenClasses.has(cid)) {
          conflicts.push({
            slotId: slot.id,
            message: `${timeKey}: Aynı şubeye çakışan sınav ataması!`,
          });
        }
        seenClasses.add(cid);
      });
      slot.roomIds.forEach((rid) => {
        if (seenRooms.has(rid)) {
          conflicts.push({
            slotId: slot.id,
            message: `${timeKey}: Aynı salonda çakışan sınav!`,
          });
        }
        seenRooms.add(rid);
      });
      slot.invigilatorIds.forEach((tid) => {
        if (seenInvig.has(tid)) {
          conflicts.push({
            slotId: slot.id,
            message: `${timeKey}: Aynı gözetmen iki salona atanmış!`,
          });
        }
        seenInvig.add(tid);
      });
    });
  });

  return conflicts;
}
