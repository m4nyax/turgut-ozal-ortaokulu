import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import webpush from 'web-push';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3002);
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const VAPID_PATH = path.join(DATA_DIR, 'vapid.json');
const SECRET_PATH = path.join(DATA_DIR, 'secret.key');

fs.mkdirSync(DATA_DIR, { recursive: true });

// Persistent signing secret
function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (fs.existsSync(SECRET_PATH)) return fs.readFileSync(SECRET_PATH, 'utf8').trim();
  const generated = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(SECRET_PATH, generated, { mode: 0o600 });
  return generated;
}
const JWT_SECRET = getJwtSecret();

// Persistent VAPID keys for real Web Push (iOS 16.4+ & Android)
function getVapidKeys() {
  if (fs.existsSync(VAPID_PATH)) {
    try {
      return JSON.parse(fs.readFileSync(VAPID_PATH, 'utf8'));
    } catch {
      // regenerate below
    }
  }
  const keys = webpush.generateVAPIDKeys();
  fs.writeFileSync(VAPID_PATH, JSON.stringify(keys, null, 2), { mode: 0o600 });
  return keys;
}
const VAPID_KEYS = getVapidKeys();
webpush.setVapidDetails(
  'mailto:sayinenes66123@gmail.com',
  VAPID_KEYS.publicKey,
  VAPID_KEYS.privateKey
);

// Password hashing using Node built-in scrypt
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, key] = stored.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

// Lightweight HMAC-SHA256 Token (zero external deps)
function signToken(payload) {
  const data = Buffer.from(
    JSON.stringify({ ...payload, iat: Date.now(), exp: Date.now() + 30 * 86400 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', JWT_SECRET).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (parsed.exp && parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

const DEFAULT_ROLE_PERMISSIONS = {
  principal: [
    'announcements_create',
    'exams_manage',
    'schedule_manage',
    'duty_manage',
    'tasks_assign',
    'requests_review',
    'meetings_manage',
    'safety_manage',
    'staff_manage',
    'qr_manage',
  ],
  admin: [
    'announcements_create',
    'exams_manage',
    'schedule_manage',
    'duty_manage',
    'tasks_assign',
    'requests_review',
    'meetings_manage',
    'safety_manage',
    'qr_manage',
  ],
  teacher: [],
  staff: [],
  parent: [],
};

const DEFAULT_BELL_SCHEDULE = [
  { period: 1, label: '1. Ders', start: '08:30', end: '09:10' },
  { period: 2, label: '2. Ders', start: '09:20', end: '10:00' },
  { period: 3, label: '3. Ders', start: '10:10', end: '10:50' },
  { period: 4, label: '4. Ders', start: '11:00', end: '11:40' },
  { period: 5, label: '5. Ders', start: '11:50', end: '12:30' },
  { period: 6, label: '6. Ders', start: '13:20', end: '14:00' },
  { period: 7, label: '7. Ders', start: '14:10', end: '14:50' },
];

const DEFAULT_EXAM_DOC_SETTINGS = {
  governorateTitle: 'T.C. PURSAKLAR KAYMAKAMLIĞI',
  schoolTitle: 'Turgut Özal Ortaokulu Müdürlüğü',
  defaultDocTheme: 'corporate',
  rulesText:
    '1. Öğrenciler sınav saatinden en az 10 dakika önce sınav salonlarında hazır bulunur.\n2. Ortak ve kelebek sistemli sınavlarda salon kapı listesi ile sıra numaralarına uyulması zorunludur.\n3. Cep telefonu, akıllı saat ve ders dışı materyaller sınav başlamadan önce gözetmen masasına bırakılır.\n4. İlk 15 dakikadan sonra gelen öğrenciler sınava alınmaz; ilk 20 ve son 5 dakika salondan çıkılmaz.',
  signatories: [
    { role: 'Sınav Komisyonu', name: 'Ölçme ve Değerlendirme', title: 'Komisyon Üyesi' },
    { role: 'Kontrol Eden', name: 'Müdür Yardımcısı', title: 'Sınav Koordinasyon' },
    { role: 'Uygundur', name: 'Okul Müdürü', title: 'Turgut Özal Ortaokulu' },
  ],
  availabilityLocked: false,
};

function generatePublicCode() {
  return `TOO-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function getDefaultExamWeekRange() {
  const base = new Date();
  // Next Monday
  const day = base.getDay();
  const diffToMon = day === 0 ? 1 : day === 1 ? 7 : 8 - day;
  const mon = new Date(base.getTime() + diffToMon * 86400 * 1000);
  const fri = new Date(mon.getTime() + 4 * 86400 * 1000);
  return {
    startDate: mon.toISOString().slice(0, 10),
    endDate: fri.toISOString().slice(0, 10),
  };
}

function deriveSessionTimesFromBells(bells) {
  if (!Array.isArray(bells) || bells.length === 0) {
    return ['08:30', '10:10', '11:50', '13:20'];
  }
  // Pick non-adjacent or well-spaced middle school periods (e.g. 1st, 3rd, 5th, 6th)
  const picks = [0, 2, 4, 5]
    .map((idx) => bells[idx]?.start)
    .filter(Boolean);
  return picks.length >= 2 ? Array.from(new Set(picks)) : bells.slice(0, 4).map((b) => b.start);
}

function deriveTrackingFromStatus(status, existingFlags) {
  if (existingFlags && typeof existingFlags === 'object') {
    return {
      questionsReady: Boolean(existingFlags.questionsReady),
      printedAndSealed: Boolean(existingFlags.printedAndSealed),
      deliveredToInvigilator: Boolean(existingFlags.deliveredToInvigilator),
      returnedToOffice: Boolean(existingFlags.returnedToOffice),
      papersGraded: Boolean(existingFlags.papersGraded),
      eOkulEntered: Boolean(existingFlags.eOkulEntered),
      qrVerifiedAt: existingFlags.qrVerifiedAt,
      qrVerifiedBy: existingFlags.qrVerifiedBy,
      qrReturnedAt: existingFlags.qrReturnedAt,
      qrReturnedBy: existingFlags.qrReturnedBy,
      updatedAt: existingFlags.updatedAt,
    };
  }
  return {
    questionsReady: status !== 'Planlandı',
    printedAndSealed: ['Zarf Basıldı', 'Gözetmene Teslim', 'İdareye Teslim', 'Okundu', 'e-Okul Girildi'].includes(status),
    deliveredToInvigilator: ['Gözetmene Teslim', 'İdareye Teslim', 'Okundu', 'e-Okul Girildi'].includes(status),
    returnedToOffice: ['İdareye Teslim', 'Okundu', 'e-Okul Girildi'].includes(status),
    papersGraded: ['Okundu', 'e-Okul Girildi'].includes(status),
    eOkulEntered: status === 'e-Okul Girildi',
  };
}

function deriveStatusFromFlags(flags) {
  if (!flags) return 'Planlandı';
  if (flags.eOkulEntered) return 'e-Okul Girildi';
  if (flags.papersGraded) return 'Okundu';
  if (flags.returnedToOffice) return 'İdareye Teslim';
  if (flags.deliveredToInvigilator) return 'Gözetmene Teslim';
  if (flags.printedAndSealed) return 'Zarf Basıldı';
  if (flags.questionsReady) return 'Soru Hazır';
  return 'Planlandı';
}

function normalizeExamPanel(rawPanel, bells = DEFAULT_BELL_SCHEDULE) {
  const panel = rawPanel && typeof rawPanel === 'object' ? rawPanel : {};
  const { startDate, endDate } = getDefaultExamWeekRange();
  const defaultSessions = deriveSessionTimesFromBells(bells);

  let terms = Array.isArray(panel.terms) ? panel.terms : [];
  if (terms.length === 0) {
    const initialTitle =
      panel.termName || '2026-2027 Eğitim-Öğretim Yılı • 1. Dönem 1. Ortak Yazılı Sınavları';
    terms = [
      {
        id: 'eterm-default-1',
        academicYear: '2026-2027',
        semester: '1. Dönem',
        examKind: '1. Ortak Yazılı',
        title: initialTitle,
        startDate,
        endDate,
        excludedDates: [],
        sessionTimes: defaultSessions,
        maxExamsPerDayPerClass: 2,
        minRestMinutes: 15,
        respectWeeklyLessons: true,
        respectDutyTeachers: true,
        status: 'draft',
        versionLabel: 'v1.0',
        publicCode: generatePublicCode(),
      },
    ];
  } else {
    terms = terms.map((t, idx) => ({
      id: t.id || `eterm-${idx + 1}`,
      academicYear: t.academicYear || '2026-2027',
      semester: t.semester === '2. Dönem' ? '2. Dönem' : '1. Dönem',
      examKind: t.examKind || '1. Ortak Yazılı',
      title: t.title || panel.termName || 'Ortak Sınav Dönemi',
      startDate: t.startDate || startDate,
      endDate: t.endDate || endDate,
      excludedDates: Array.isArray(t.excludedDates) ? t.excludedDates : [],
      sessionTimes:
        Array.isArray(t.sessionTimes) && t.sessionTimes.length > 0
          ? t.sessionTimes
          : defaultSessions,
      maxExamsPerDayPerClass: Number(t.maxExamsPerDayPerClass) || 2,
      minRestMinutes: t.minRestMinutes !== undefined ? Number(t.minRestMinutes) : 15,
      respectWeeklyLessons: t.respectWeeklyLessons !== false,
      respectDutyTeachers: t.respectDutyTeachers !== false,
      status: t.status === 'published' ? 'published' : 'draft',
      versionLabel: t.versionLabel || 'v1.0',
      publishedAt: t.publishedAt,
      publicCode: t.publicCode || generatePublicCode(),
    }));
  }

  const activeTermId =
    panel.activeTermId && terms.some((t) => t.id === panel.activeTermId)
      ? panel.activeTermId
      : terms[0].id;
  const activeTerm = terms.find((t) => t.id === activeTermId) || terms[0];

  const classes = Array.isArray(panel.classes)
    ? panel.classes.map((c) => ({
        id: c.id,
        name: String(c.name || '').trim(),
        grade: c.grade || `${String(c.name || '8')[0]}. Sınıf`,
        studentCount: Number(c.studentCount) || 25,
        homeroomName: c.homeroomName,
        advisorTeacherId: c.advisorTeacherId,
      }))
    : [];

  const rooms = Array.isArray(panel.rooms)
    ? panel.rooms.map((r) => ({
        id: r.id,
        code: r.code || String(r.name || '').slice(0, 10).toUpperCase(),
        name: String(r.name || '').trim(),
        normalCapacity: Number(r.normalCapacity) || Math.round((Number(r.examCapacity) || 20) * 1.4),
        examCapacity: Number(r.examCapacity) || 20,
        rows: Number(r.rows) || 5,
        cols: Number(r.cols) || 4,
        floor: r.floor || '1. Kat',
        features: Array.isArray(r.features) ? r.features : [],
        active: r.active !== false,
      }))
    : [];

  const courses = Array.isArray(panel.courses)
    ? panel.courses.map((k) => {
        const classIds = Array.isArray(k.classIds) ? k.classIds : [];
        const firstCls = classes.find((c) => classIds.includes(c.id));
        return {
          id: k.id,
          code:
            k.code ||
            `${String(k.name || 'DRS')
              .slice(0, 3)
              .toLocaleUpperCase('tr-TR')}-${(firstCls?.grade || '8')[0]}`,
          name: String(k.name || '').trim(),
          grade: k.grade || firstCls?.grade || '8. Sınıf',
          classIds,
          commonGroup: k.commonGroup || undefined,
          durationMin: Number(k.durationMin) || 40,
          studentCount: Number(k.studentCount) || 25,
          ownerTeacherId: k.ownerTeacherId || undefined,
          teacherIds: Array.isArray(k.teacherIds)
            ? k.teacherIds
            : k.ownerTeacherId
            ? [k.ownerTeacherId]
            : [],
          deliveryMode: k.deliveryMode || 'standard',
          colorHex: k.colorHex || undefined,
          notes: k.notes || undefined,
        };
      })
    : [];

  const slots = Array.isArray(panel.slots)
    ? panel.slots.map((s) => {
        const roomIds = Array.isArray(s.roomIds)
          ? s.roomIds
          : Array.isArray(s.allocations)
          ? s.allocations.map((a) => a.roomId)
          : [];
        const invigilatorIds = Array.isArray(s.invigilatorIds)
          ? s.invigilatorIds
          : Array.isArray(s.invigilators)
          ? s.invigilators.map((iv) => iv.teacherId)
          : [];
        const trackingFlags = deriveTrackingFromStatus(s.trackingStatus || 'Planlandı', s.trackingFlags);
        return {
          id: s.id,
          termId: s.termId || activeTermId,
          courseId: s.courseId,
          date: s.date,
          time: s.time,
          durationMin: Number(s.durationMin) || 40,
          roomIds,
          allocations: Array.isArray(s.allocations)
            ? s.allocations
            : roomIds.map((rid) => {
                const rm = rooms.find((r) => r.id === rid);
                return { roomId: rid, allocatedCount: rm?.examCapacity || 20 };
              }),
          invigilatorIds,
          invigilators: Array.isArray(s.invigilators)
            ? s.invigilators
            : roomIds.map((rid, idx) =>
                invigilatorIds[idx]
                  ? { roomId: rid, teacherId: invigilatorIds[idx], role: 'primary' }
                  : null
              ).filter(Boolean),
          pinned: Boolean(s.pinned),
          revised: Boolean(s.revised),
          previousSnapshot: s.previousSnapshot || undefined,
          note: s.note || undefined,
          trackingFlags,
          trackingStatus: s.trackingFlags ? deriveStatusFromFlags(trackingFlags) : s.trackingStatus || 'Planlandı',
        };
      })
    : [];

  const docSettings = {
    ...DEFAULT_EXAM_DOC_SETTINGS,
    ...(panel.docSettings || {}),
    signatories:
      Array.isArray(panel.docSettings?.signatories) && panel.docSettings.signatories.length > 0
        ? panel.docSettings.signatories
        : DEFAULT_EXAM_DOC_SETTINGS.signatories,
  };

  return {
    activeTermId,
    termName: activeTerm.title,
    terms,
    classes,
    rooms,
    courses,
    slots,
    availability: panel.availability && typeof panel.availability === 'object' ? panel.availability : {},
    docSettings,
    tracking: Array.isArray(panel.tracking) ? panel.tracking : [],
  };
}

// Production-clean initial database: ZERO mock/demo data, ONLY real master admin account
function createFreshProductionDb() {
  return {
    revision: 1,
    users: [
      {
        id: 'u-master-admin',
        name: 'Muhammed Enes Sayın',
        email: 'sayinenes66123@gmail.com',
        passwordHash: hashPassword('me09042007'),
        role: 'principal',
        isSuperAdmin: true,
        title: 'Sistem Yöneticisi / Okul İdaresi',
        room: 'İdare',
        avatarInitials: 'ES',
        extraPermissions: [...DEFAULT_ROLE_PERMISSIONS.principal],
        customResponsibilities: ['Sistem Yönetimi', 'Tam Yetki'],
        canInvigilate: false,
        exemptReason: 'Okul İdaresi',
        maxDailyExams: 2,
        active: true,
      },
    ],
    rolePermissions: DEFAULT_ROLE_PERMISSIONS,
    bellSchedule: DEFAULT_BELL_SCHEDULE,
    announcements: [],
    lessons: [],
    duties: [],
    dutyLogs: [],
    dykCourses: [],
    workOrders: [],
    requests: [],
    meetings: [],
    safetyAlerts: [],
    visitors: [],
    channels: [
      {
        id: 'ch-school-general',
        name: 'Okul İçi Genel Koordinasyon',
        type: 'group',
        description: 'Resmi duyuru ve günlük okul koordinasyon kanalı',
        participantIds: ['u-master-admin'],
        readRoles: ['principal', 'admin', 'teacher', 'staff'],
        writeRoles: ['principal', 'admin', 'teacher', 'staff'],
        lastReadBy: {},
        messages: [],
      },
    ],
    qrTokens: [],
    examPanel: normalizeExamPanel(
      {
        termName: '2026-2027 Eğitim-Öğretim Yılı • 1. Dönem 1. Ortak Yazılı Sınavları',
      },
      DEFAULT_BELL_SCHEDULE
    ),
    students: [],
    attendanceRecords: [],
    studentLogs: [],
    scheduleStudio: {
      classes: [],
      rooms: [],
      curriculum: [],
      teacherConstraints: {},
    },
    pushSubscriptions: [],
  };
}

function normalizeBranchesInput(branches, branch) {
  let list = [];
  if (Array.isArray(branches)) {
    list = branches.map((b) => String(b || '').trim()).filter(Boolean);
  } else if (branch) {
    list = String(branch)
      .split(/[,•;/|]+/)
      .map((b) => b.trim())
      .filter(Boolean);
  }
  const unique = Array.from(new Set(list));
  return {
    branches: unique,
    branch: unique.length > 0 ? unique.join(' • ') : undefined,
  };
}

let db = loadDb();

function loadDb() {
  if (fs.existsSync(DB_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
      const hasAdmin = parsed.users?.some(
        (u) => u.email.toLowerCase() === 'sayinenes66123@gmail.com'
      );
      if (!hasAdmin) {
        const fresh = createFreshProductionDb();
        parsed.users = [fresh.users[0], ...(parsed.users || [])];
      }
      // Ensure master admin keeps principal base role in DB (perspective lives in session token)
      parsed.users = (parsed.users || []).map((u) => {
        const normBr = normalizeBranchesInput(u.branches, u.branch);
        if (u.email?.toLowerCase() === 'sayinenes66123@gmail.com') {
          return {
            ...u,
            ...normBr,
            role: 'principal',
            isSuperAdmin: true,
            canInvigilate: u.canInvigilate ?? false,
            maxDailyExams: u.maxDailyExams ?? 2,
          };
        }
        return {
          ...u,
          ...normBr,
          canInvigilate: u.canInvigilate ?? (u.role === 'teacher'),
          maxDailyExams: Number(u.maxDailyExams) || 2,
        };
      });
      if (!parsed.rolePermissions) parsed.rolePermissions = DEFAULT_ROLE_PERMISSIONS;
      if (!parsed.bellSchedule) parsed.bellSchedule = DEFAULT_BELL_SCHEDULE;
      if (!parsed.dutyLogs) parsed.dutyLogs = [];
      if (!parsed.dykCourses) parsed.dykCourses = [];
      if (!parsed.visitors) parsed.visitors = [];
      if (!parsed.qrTokens) parsed.qrTokens = [];
      if (!Array.isArray(parsed.students)) parsed.students = [];
      if (!Array.isArray(parsed.attendanceRecords)) parsed.attendanceRecords = [];
      if (!Array.isArray(parsed.studentLogs)) parsed.studentLogs = [];
      if (!parsed.scheduleStudio || typeof parsed.scheduleStudio !== 'object') {
        parsed.scheduleStudio = {
          classes: [],
          rooms: [],
          curriculum: [],
          teacherConstraints: {},
        };
      } else {
        if (!Array.isArray(parsed.scheduleStudio.classes)) parsed.scheduleStudio.classes = [];
        if (!Array.isArray(parsed.scheduleStudio.rooms)) parsed.scheduleStudio.rooms = [];
        if (!Array.isArray(parsed.scheduleStudio.curriculum)) parsed.scheduleStudio.curriculum = [];
        if (!parsed.scheduleStudio.teacherConstraints) parsed.scheduleStudio.teacherConstraints = {};
      }
      parsed.channels = (parsed.channels || []).map((c) => {
        if (c.type === 'group') {
          return {
            ...c,
            readRoles: Array.isArray(c.readRoles) && c.readRoles.length > 0
              ? c.readRoles
              : ['principal', 'admin', 'teacher', 'staff'],
            writeRoles: Array.isArray(c.writeRoles) && c.writeRoles.length > 0
              ? c.writeRoles
              : ['principal', 'admin', 'teacher', 'staff'],
            lastReadBy: c.lastReadBy && typeof c.lastReadBy === 'object' ? c.lastReadBy : {},
          };
        }
        return {
          ...c,
          lastReadBy: c.lastReadBy && typeof c.lastReadBy === 'object' ? c.lastReadBy : {},
        };
      });
      parsed.examPanel = normalizeExamPanel(parsed.examPanel, parsed.bellSchedule);
      if (!parsed.pushSubscriptions) parsed.pushSubscriptions = [];
      return parsed;
    } catch {
      // fall through
    }
  }
  const fresh = createFreshProductionDb();
  persistDb(fresh);
  return fresh;
}

function persistDb(data = db) {
  const tmp = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, DB_PATH);
}

function uid(prefix) {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

function sanitizeUser(u) {
  const { passwordHash: _ph, ...safe } = u;
  return safe;
}

function projectSessionUser(dbUser, payload) {
  const safe = sanitizeUser(dbUser);
  if (dbUser.isSuperAdmin && payload?.activeRole && payload.activeRole !== 'principal') {
    return {
      ...safe,
      role: payload.activeRole,
      staffType: payload.activeRole === 'staff' ? payload.activeStaffType || 'memur' : undefined,
      inPerspectivePreview: true,
    };
  }
  return {
    ...safe,
    inPerspectivePreview: false,
  };
}

function getEffectivePermissions(user) {
  if (user.inPerspectivePreview) {
    if (user.role === 'principal') return [...DEFAULT_ROLE_PERMISSIONS.principal];
    return [...(db.rolePermissions[user.role] || [])];
  }
  if (user.isSuperAdmin) return [...DEFAULT_ROLE_PERMISSIONS.principal];
  const base = db.rolePermissions[user.role] || [];
  const extra = user.extraPermissions || [];
  return Array.from(new Set([...base, ...extra]));
}

function hasPerm(user, perm) {
  if (user.inPerspectivePreview) {
    if (user.role === 'principal') return true;
    return (db.rolePermissions[user.role] || []).includes(perm);
  }
  if (user.isSuperAdmin || user.role === 'principal') return true;
  return getEffectivePermissions(user).includes(perm);
}

function isAcademicStaffRole(role) {
  return role === 'principal' || role === 'admin' || role === 'teacher';
}

function getPublicState(sessionUser = null) {
  const role = sessionUser?.role || 'principal';
  const canSeeStudents = isAcademicStaffRole(role);
  const meetingsProjected = canSeeStudents
    ? db.meetings
    : db.meetings.map((m) => ({ ...m, studentNotes: [] }));

  return {
    revision: db.revision,
    users: db.users.map(sanitizeUser),
    rolePermissions: db.rolePermissions,
    bellSchedule: db.bellSchedule,
    announcements: db.announcements,
    lessons: db.lessons,
    duties: db.duties,
    dutyLogs: db.dutyLogs,
    dykCourses: db.dykCourses,
    workOrders: db.workOrders,
    requests: db.requests,
    meetings: meetingsProjected,
    safetyAlerts: db.safetyAlerts,
    visitors: db.visitors,
    channels: db.channels,
    qrTokens: db.qrTokens,
    examPanel: db.examPanel,
    students: canSeeStudents ? db.students : [],
    attendanceRecords: canSeeStudents ? db.attendanceRecords : [],
    studentLogs: canSeeStudents ? db.studentLogs : [],
    scheduleStudio: db.scheduleStudio,
  };
}

// SSE Connected Clients
const sseClients = new Set();

function broadcastSync(eventPayload = null, actorId = null) {
  db.revision = (db.revision || 0) + 1;
  persistDb();
  const academicMsg = JSON.stringify({
    type: 'sync',
    revision: db.revision,
    actorId,
    event: eventPayload,
    state: getPublicState({ role: 'teacher' }),
  });
  const supportMsg = JSON.stringify({
    type: 'sync',
    revision: db.revision,
    actorId,
    event: eventPayload,
    state: getPublicState({ role: 'staff' }),
  });
  for (const client of sseClients) {
    try {
      const payload = isAcademicStaffRole(client.role || 'principal') ? academicMsg : supportMsg;
      client.res.write(`data: ${payload}\n\n`);
    } catch {
      sseClients.delete(client);
    }
  }
}

function broadcastEphemeral(payload, excludeUserId = null) {
  const msg = JSON.stringify(payload);
  for (const client of sseClients) {
    if (excludeUserId && client.userId === excludeUserId) continue;
    try {
      client.res.write(`data: ${msg}\n\n`);
    } catch {
      sseClients.delete(client);
    }
  }
}

async function sendWebPush(targetUserIds, payload) {
  if (!db.pushSubscriptions.length) return;
  const targets = targetUserIds
    ? db.pushSubscriptions.filter((s) => targetUserIds.includes(s.userId))
    : db.pushSubscriptions;

  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || '/',
    urgent: Boolean(payload.urgent),
  });

  const staleEndpoints = new Set();
  await Promise.all(
    targets.map(async (sub) => {
      try {
        await webpush.sendNotification(sub.subscription, body);
      } catch (err) {
        if (err && (err.statusCode === 404 || err.statusCode === 410)) {
          staleEndpoints.add(sub.subscription.endpoint);
        }
      }
    })
  );

  if (staleEndpoints.size > 0) {
    db.pushSubscriptions = db.pushSubscriptions.filter(
      (s) => !staleEndpoints.has(s.subscription.endpoint)
    );
    persistDb();
  }
}

// Express App
const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Auth Middleware
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const token = bearer || req.query.token;
  const payload = verifyToken(token);
  if (!payload) return res.status(401).json({ error: 'Oturum geçersiz veya süresi dolmuş.' });
  const dbUser = db.users.find((u) => u.id === payload.userId && u.active);
  if (!dbUser) return res.status(401).json({ error: 'Kullanıcı aktif değil.' });
  req.dbUser = dbUser;
  req.tokenPayload = payload;
  req.user = projectSessionUser(dbUser, payload);
  next();
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, revision: db.revision, clients: sseClients.size });
});

// ============================================================================
// PUBLIC UNAUTHENTICATED STUDENT / PARENT EXAM SCHEDULE (KVKK-SAFE, ZERO PII)
// ============================================================================
app.get('/api/public/exam-schedule/:publicCode', (req, res) => {
  const code = String(req.params.publicCode || '').trim().toUpperCase();
  const panel = db.examPanel;
  const term =
    (panel.terms || []).find((t) => String(t.publicCode || '').toUpperCase() === code) ||
    (code === 'AKTIF' ? (panel.terms || []).find((t) => t.id === panel.activeTermId) : null);

  if (!term) {
    return res.status(404).json({ error: 'Bu bağlantıya ait aktif bir sınav takvimi bulunamadı.' });
  }

  const termSlots = (panel.slots || [])
    .filter((s) => !s.termId || s.termId === term.id)
    .sort((a, b) => (a.date !== b.date ? a.date.localeCompare(b.date) : a.time.localeCompare(b.time)));

  const exams = termSlots
    .map((slot) => {
      const course = panel.courses.find((c) => c.id === slot.courseId);
      if (!course) return null;
      const clsList = (course.classIds || [])
        .map((cid) => panel.classes.find((x) => x.id === cid))
        .filter(Boolean);
      const allocs =
        Array.isArray(slot.allocations) && slot.allocations.length > 0
          ? slot.allocations
          : (slot.roomIds || []).map((rid) => ({ roomId: rid, allocatedCount: 0 }));

      return {
        id: slot.id,
        date: slot.date,
        time: slot.time,
        durationMin: slot.durationMin || course.durationMin || 40,
        courseCode: course.code || '',
        courseName: course.name,
        grade: course.grade || clsList[0]?.grade || '',
        classIds: clsList.map((c) => c.id),
        classNames: clsList.map((c) => c.name),
        deliveryMode: course.deliveryMode || 'standard',
        revised: Boolean(slot.revised),
        previousDate: slot.previousSnapshot?.date,
        previousTime: slot.previousSnapshot?.time,
        rooms: allocs
          .map((a) => {
            const rm = panel.rooms.find((r) => r.id === a.roomId);
            return rm
              ? { name: rm.name, floor: rm.floor || '', allocatedCount: a.allocatedCount || rm.examCapacity }
              : null;
          })
          .filter(Boolean),
      };
    })
    .filter(Boolean);

  res.json({
    governorateTitle: panel.docSettings?.governorateTitle || DEFAULT_EXAM_DOC_SETTINGS.governorateTitle,
    schoolTitle: panel.docSettings?.schoolTitle || DEFAULT_EXAM_DOC_SETTINGS.schoolTitle,
    rulesText: panel.docSettings?.rulesText || DEFAULT_EXAM_DOC_SETTINGS.rulesText,
    term: {
      title: term.title,
      academicYear: term.academicYear,
      semester: term.semester,
      examKind: term.examKind,
      versionLabel: term.versionLabel,
      status: term.status,
      publishedAt: term.publishedAt,
      publicCode: term.publicCode,
    },
    classes: (panel.classes || []).map((c) => ({ id: c.id, name: c.name, grade: c.grade })),
    exams,
  });
});

// Login
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const normalized = String(email || '').trim().toLowerCase();
  const user = db.users.find(
    (u) => u.email.toLowerCase() === normalized && u.active && u.role !== 'parent'
  );
  if (!user) {
    return res.status(401).json({ error: 'Bu e-posta ile kayıtlı aktif bir personel bulunamadı.' });
  }
  if (!verifyPassword(String(password || ''), user.passwordHash)) {
    return res.status(401).json({ error: 'Şifre hatalı. Lütfen tekrar deneyin.' });
  }
  const token = signToken({ userId: user.id, activeRole: user.role });
  const projectedUser = projectSessionUser(user, { activeRole: user.role });
  res.json({
    token,
    user: projectedUser,
    requiresRoleSelect: Boolean(user.isSuperAdmin),
    state: getPublicState(projectedUser),
  });
});

// Master Admin Role Perspective Selection (session-isolated, true permission simulation)
app.post('/api/auth/select-role', requireAuth, (req, res) => {
  if (!req.dbUser.isSuperAdmin) {
    return res.status(403).json({ error: 'Bu işlem için sistem yöneticisi yetkisi gerekir.' });
  }
  const { role, staffType } = req.body || {};
  const allowed = ['principal', 'admin', 'teacher', 'staff'];
  if (!allowed.includes(role)) {
    return res.status(400).json({ error: 'Geçersiz rol.' });
  }
  const activeStaffType = role === 'staff' ? staffType || 'memur' : undefined;
  const payload = { userId: req.dbUser.id, activeRole: role, activeStaffType };
  const token = signToken(payload);
  const projectedUser = projectSessionUser(req.dbUser, payload);
  res.json({
    token,
    user: projectedUser,
    state: getPublicState(projectedUser),
  });
});

// Self-service Password Change
app.post('/api/auth/change-password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Mevcut şifre ve yeni şifre gereklidir.' });
  }
  if (!verifyPassword(String(currentPassword), req.dbUser.passwordHash)) {
    return res.status(400).json({ error: 'Mevcut şifreniz hatalı.' });
  }
  const nextPw = String(newPassword).trim();
  const hasUpper = /[A-ZÇĞİÖŞÜ]/.test(nextPw);
  const hasLower = /[a-zçğıöşü]/.test(nextPw);
  const hasDigit = /\d/.test(nextPw);
  if (nextPw.length < 8 || !hasUpper || !hasLower || !hasDigit) {
    return res.status(400).json({
      error:
        'Yeni şifre en az 8 karakter olmalı; en az 1 büyük harf, 1 küçük harf ve 1 rakam içermelidir.',
    });
  }
  req.dbUser.passwordHash = hashPassword(nextPw);
  persistDb();
  res.json({ ok: true });
});

// Get full state
app.get('/api/state', requireAuth, (req, res) => {
  res.json({ user: req.user, state: getPublicState(req.user) });
});

// Real-Time SSE stream
app.get('/api/events', requireAuth, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  req.socket?.setNoDelay?.(true);
  res.flushHeaders?.();

  const client = { res, userId: req.dbUser.id, role: req.user.role };
  sseClients.add(client);

  // 2KB comment preamble forces HTTP/reverse/carrier proxies to flush SSE immediately
  res.write(`: ${' '.repeat(2048)}\n\n`);
  res.write(
    `data: ${JSON.stringify({ type: 'connected', revision: db.revision })}\n\n`
  );

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
      sseClients.delete(client);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(client);
  });
});

// === WEB PUSH ENDPOINTS ===
app.get('/api/push/public-key', requireAuth, (_req, res) => {
  res.json({ publicKey: VAPID_KEYS.publicKey });
});

app.post('/api/push/subscribe', requireAuth, (req, res) => {
  const { subscription } = req.body || {};
  if (!subscription || !subscription.endpoint) {
    return res.status(400).json({ error: 'Geçersiz bildirim aboneliği.' });
  }
  db.pushSubscriptions = db.pushSubscriptions.filter(
    (s) => s.subscription.endpoint !== subscription.endpoint
  );
  db.pushSubscriptions.push({
    userId: req.dbUser.id,
    subscription,
    createdAt: new Date().toISOString(),
  });
  persistDb();
  res.json({ ok: true });
});

app.post('/api/push/test', requireAuth, async (req, res) => {
  await sendWebPush([req.dbUser.id], {
    title: 'Turgut Özal Ortaokulu',
    body: 'Anlık bildirim bağlantınız başarıyla doğrulandı.',
    url: '/settings',
  });
  res.json({ ok: true });
});

// === STAFF & DYNAMIC RBAC / RESPONSIBILITY MANAGEMENT ===
app.post('/api/users', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'staff_manage')) {
    return res.status(403).json({ error: 'Personel ekleme yetkiniz yok.' });
  }
  const {
    name,
    email,
    password,
    role,
    staffType,
    title,
    branch,
    branches,
    shift,
    room,
    extraPermissions,
    customResponsibilities,
    canInvigilate,
    exemptReason,
    maxDailyExams,
  } = req.body || {};
  if (!name || !email || !password || !role) {
    return res.status(400).json({ error: 'Ad, e-posta, şifre ve rol zorunludur.' });
  }
  if (role === 'parent') {
    return res.status(400).json({ error: 'Veli rolü Faz 1 kapsamında kapalıdır.' });
  }
  const normEmail = String(email).trim().toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === normEmail)) {
    return res.status(409).json({ error: 'Bu e-posta zaten kayıtlı.' });
  }
  const parts = String(name).trim().split(/\s+/);
  const initials = (parts[0]?.[0] || '') + (parts[parts.length - 1]?.[0] || '');
  const normBr = normalizeBranchesInput(branches, branch);
  const newUser = {
    id: uid('u'),
    name: String(name).trim(),
    email: normEmail,
    passwordHash: hashPassword(String(password)),
    role,
    staffType: role === 'staff' ? staffType || 'memur' : undefined,
    title: String(title || '').trim() || 'Personel',
    branch: normBr.branch,
    branches: normBr.branches,
    shift: shift ? String(shift).trim() : undefined,
    room: room ? String(room).trim() : undefined,
    avatarInitials: initials.toUpperCase() || 'TÖ',
    extraPermissions: Array.isArray(extraPermissions) ? extraPermissions : [],
    customResponsibilities: Array.isArray(customResponsibilities) ? customResponsibilities : [],
    canInvigilate: typeof canInvigilate === 'boolean' ? canInvigilate : role === 'teacher',
    exemptReason: exemptReason ? String(exemptReason).trim() : undefined,
    maxDailyExams: Number(maxDailyExams) || 2,
    active: true,
  };
  db.users.push(newUser);
  const general = db.channels.find((c) => c.id === 'ch-school-general');
  if (general && !general.participantIds.includes(newUser.id)) {
    general.participantIds.push(newUser.id);
  }
  broadcastSync({ kind: 'info', title: 'Yeni personel eklendi', body: newUser.name }, req.dbUser.id);
  res.json({ user: sanitizeUser(newUser) });
});

app.patch('/api/users/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'staff_manage')) {
    return res.status(403).json({ error: 'Personel düzenleme yetkiniz yok.' });
  }
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Personel bulunamadı.' });
  const {
    name,
    role,
    staffType,
    title,
    branch,
    branches,
    shift,
    room,
    extraPermissions,
    customResponsibilities,
    canInvigilate,
    exemptReason,
    maxDailyExams,
    active,
    password,
  } = req.body || {};
  if (name !== undefined) {
    target.name = String(name).trim();
    const parts = target.name.split(/\s+/);
    target.avatarInitials = ((parts[0]?.[0] || '') + (parts[parts.length - 1]?.[0] || '')).toUpperCase() || 'TÖ';
  }
  if (role !== undefined && !target.isSuperAdmin && role !== 'parent') target.role = role;
  if (staffType !== undefined) target.staffType = target.role === 'staff' ? staffType : undefined;
  if (title !== undefined) target.title = String(title).trim();
  if (branches !== undefined || branch !== undefined) {
    const normBr = normalizeBranchesInput(branches, branch);
    target.branches = normBr.branches;
    target.branch = normBr.branch;
  }
  if (shift !== undefined) target.shift = shift ? String(shift).trim() : undefined;
  if (room !== undefined) target.room = room ? String(room).trim() : undefined;
  if (Array.isArray(extraPermissions)) target.extraPermissions = extraPermissions;
  if (Array.isArray(customResponsibilities)) target.customResponsibilities = customResponsibilities;
  if (typeof canInvigilate === 'boolean') target.canInvigilate = canInvigilate;
  if (exemptReason !== undefined) target.exemptReason = exemptReason ? String(exemptReason).trim() : undefined;
  if (maxDailyExams !== undefined) target.maxDailyExams = Math.max(1, Number(maxDailyExams) || 2);
  if (typeof active === 'boolean' && !target.isSuperAdmin) target.active = active;
  if (password && String(password).trim().length >= 4) {
    target.passwordHash = hashPassword(String(password).trim());
  }
  broadcastSync({ kind: 'info', title: 'Personel kaydı güncellendi', body: target.name }, req.dbUser.id);
  res.json({ user: sanitizeUser(target) });
});

app.put('/api/role-permissions', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'staff_manage')) {
    return res.status(403).json({ error: 'Rol yetkilerini yalnızca okul müdürü düzenleyebilir.' });
  }
  const { rolePermissions } = req.body || {};
  if (!rolePermissions || typeof rolePermissions !== 'object') {
    return res.status(400).json({ error: 'Geçersiz yetki matrisi.' });
  }
  db.rolePermissions = {
    ...db.rolePermissions,
    ...rolePermissions,
    principal: [...DEFAULT_ROLE_PERMISSIONS.principal],
    parent: [],
  };
  broadcastSync({ kind: 'info', title: 'Rol yetkileri güncellendi' }, req.dbUser.id);
  res.json({ rolePermissions: db.rolePermissions });
});

// === BELL SCHEDULE ===
app.put('/api/bell-schedule', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'schedule_manage')) {
    return res.status(403).json({ error: 'Zil saatlerini düzenleme yetkiniz yok.' });
  }
  const { bellSchedule } = req.body || {};
  if (!Array.isArray(bellSchedule)) return res.status(400).json({ error: 'Geçersiz zil listesi.' });
  db.bellSchedule = bellSchedule;
  broadcastSync({ kind: 'info', title: 'Zil saatleri güncellendi' }, req.dbUser.id);
  res.json({ bellSchedule: db.bellSchedule });
});

// === ANNOUNCEMENTS ===
app.post('/api/announcements', requireAuth, async (req, res) => {
  if (!hasPerm(req.user, 'announcements_create')) {
    return res.status(403).json({ error: 'Duyuru yayınlama yetkiniz yok.' });
  }
  const {
    title,
    content,
    priority,
    audience,
    departmentName,
    attachmentName,
    attachmentDataUrl,
    attachmentMime,
  } = req.body || {};
  if (!title || !content) return res.status(400).json({ error: 'Başlık ve içerik zorunludur.' });

  const safeAttachmentDataUrl =
    typeof attachmentDataUrl === 'string' &&
    attachmentDataUrl.startsWith('data:') &&
    attachmentDataUrl.length <= 5_200_000
      ? attachmentDataUrl
      : undefined;

  const normDept = departmentName ? String(departmentName).trim().toLocaleLowerCase('tr-TR') : '';

  const targetUserIds = db.users
    .filter((u) => {
      if (!u.active || u.role === 'parent') return false;
      if (u.role === 'principal' || u.role === 'admin') return true;
      if (audience === 'all') return true;
      if (audience === 'admin') return false;
      if (audience === 'teachers') return u.role === 'teacher';
      if (audience === 'staff') return u.role === 'staff';
      if (audience === 'department') {
        if (u.role !== 'teacher') return false;
        if (!normDept || normDept === 'genel zümre') return true;
        const brList = Array.isArray(u.branches) && u.branches.length > 0
          ? u.branches
          : (u.branch ? [u.branch] : []);
        if (brList.length === 0) return false;
        return brList.some((b) => {
          const nb = String(b).toLocaleLowerCase('tr-TR');
          return normDept.includes(nb) || nb.includes(normDept);
        });
      }
      return true;
    })
    .map((u) => u.id);

  const ann = {
    id: uid('ann'),
    title: String(title).trim(),
    content: String(content).trim(),
    priority: priority === 'urgent' ? 'urgent' : 'normal',
    audience: audience || 'all',
    departmentName: departmentName || undefined,
    attachmentName: attachmentName ? String(attachmentName).trim() : undefined,
    attachmentDataUrl: safeAttachmentDataUrl,
    attachmentMime: safeAttachmentDataUrl && attachmentMime ? String(attachmentMime) : undefined,
    authorId: req.dbUser.id,
    authorName: req.dbUser.name,
    authorTitle: req.user.title,
    createdAt: new Date().toISOString(),
    readBy: [req.dbUser.id],
    targetUserIds,
  };
  db.announcements.unshift(ann);
  broadcastSync(
    {
      kind: ann.priority === 'urgent' ? 'urgent' : 'info',
      title: ann.priority === 'urgent' ? `ACİL DUYURU: ${ann.title}` : `Yeni Duyuru: ${ann.title}`,
      body: ann.authorName,
    },
    req.dbUser.id
  );
  await sendWebPush(
    targetUserIds.filter((id) => id !== req.dbUser.id),
    {
      title: ann.priority === 'urgent' ? `ACİL DUYURU — ${ann.title}` : ann.title,
      body: `${ann.authorName}: ${ann.content.slice(0, 120)}`,
      url: '/announcements',
      urgent: ann.priority === 'urgent',
    }
  );
  res.json({ announcement: ann });
});

app.post('/api/announcements/:id/read', requireAuth, (req, res) => {
  const ann = db.announcements.find((a) => a.id === req.params.id);
  if (!ann) return res.status(404).json({ error: 'Duyuru bulunamadı.' });
  if (!ann.readBy.includes(req.dbUser.id)) {
    ann.readBy.push(req.dbUser.id);
    broadcastSync(null, req.dbUser.id);
  }
  res.json({ ok: true });
});

app.delete('/api/announcements/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'announcements_create')) {
    return res.status(403).json({ error: 'Duyuru silme yetkiniz yok.' });
  }
  db.announcements = db.announcements.filter((a) => a.id !== req.params.id);
  broadcastSync(null, req.dbUser.id);
  res.json({ ok: true });
});

// === SCHEDULE, SUBSTITUTIONS, BILSA IMPORT, DUTIES, DUTY LOGS & DYK ===
app.post('/api/lessons', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'schedule_manage')) {
    return res.status(403).json({ error: 'Ders programı düzenleme yetkiniz yok.' });
  }
  const { day, period, timeRange, className, subject, teacherId, room } = req.body || {};
  const lesson = {
    id: uid('les'),
    day,
    period: Number(period),
    timeRange: timeRange || '08:30 - 09:10',
    className: String(className || '').trim(),
    subject: String(subject || '').trim(),
    teacherId,
    room: String(room || '').trim() || '-',
  };
  db.lessons.push(lesson);
  broadcastSync(
    { kind: 'info', title: 'Ders programına ders eklendi', body: `${lesson.className} ${lesson.subject}` },
    req.dbUser.id
  );
  res.json({ lesson });
});

app.post('/api/lessons/import', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'schedule_manage')) {
    return res.status(403).json({ error: 'Toplu içe aktarma yetkiniz yok.' });
  }
  const { lessons, replaceExisting } = req.body || {};
  if (!Array.isArray(lessons)) return res.status(400).json({ error: 'Geçersiz ders listesi.' });
  const normalized = lessons.map((l) => ({
    id: uid('les'),
    day: l.day,
    period: Number(l.period) || 1,
    timeRange: l.timeRange || '08:30 - 09:10',
    className: String(l.className || '').trim(),
    subject: String(l.subject || '').trim(),
    teacherId: l.teacherId,
    room: String(l.room || '').trim() || '-',
  }));
  db.lessons = replaceExisting ? normalized : [...db.lessons, ...normalized];
  broadcastSync({ kind: 'info', title: `${normalized.length} ders içe aktarıldı` }, req.dbUser.id);
  res.json({ count: normalized.length });
});

app.delete('/api/lessons/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'schedule_manage')) return res.status(403).json({ error: 'Yetkiniz yok.' });
  db.lessons = db.lessons.filter((l) => l.id !== req.params.id);
  broadcastSync(null, req.dbUser.id);
  res.json({ ok: true });
});

app.patch('/api/lessons/:id/substitute', requireAuth, async (req, res) => {
  if (!hasPerm(req.user, 'schedule_manage')) {
    return res.status(403).json({ error: 'İkame atama yetkiniz yok.' });
  }
  const lesson = db.lessons.find((l) => l.id === req.params.id);
  if (!lesson) return res.status(404).json({ error: 'Ders bulunamadı.' });
  const { substituteTeacherId, note } = req.body || {};
  lesson.substituteTeacherId = substituteTeacherId || undefined;
  lesson.substitutionNote = substituteTeacherId ? note || 'İdare tarafından ikame atandı' : undefined;
  lesson.substitutionDate = substituteTeacherId ? new Date().toISOString() : undefined;
  broadcastSync(
    {
      kind: 'info',
      title: substituteTeacherId ? 'Yeni İkame Ataması' : 'İkame Kaldırıldı',
      body: `${lesson.day} ${lesson.period}. Ders • ${lesson.className}`,
    },
    req.dbUser.id
  );
  if (substituteTeacherId) {
    await sendWebPush([substituteTeacherId], {
      title: 'Yeni Boş Ders İkame Görevi',
      body: `${lesson.day} ${lesson.period}. Ders (${lesson.timeRange}) — ${lesson.className} ${lesson.subject}`,
      url: '/schedule',
    });
  }
  res.json({ lesson });
});

app.post('/api/duties', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'duty_manage')) return res.status(403).json({ error: 'Nöbet düzenleme yetkiniz yok.' });
  const { day, location, timeRange, userId, roleLabel } = req.body || {};
  const duty = {
    id: uid('duty'),
    day,
    location: String(location || '').trim(),
    timeRange: String(timeRange || '08:00 - 15:30').trim(),
    userId,
    roleLabel: roleLabel || 'Nöbetçi Öğretmen',
  };
  db.duties.push(duty);
  broadcastSync({ kind: 'info', title: 'Nöbet eklendi', body: `${duty.day} • ${duty.location}` }, req.dbUser.id);
  res.json({ duty });
});

app.delete('/api/duties/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'duty_manage')) return res.status(403).json({ error: 'Yetkiniz yok.' });
  db.duties = db.duties.filter((d) => d.id !== req.params.id);
  broadcastSync(null, req.dbUser.id);
  res.json({ ok: true });
});

app.post('/api/duty-logs', requireAuth, (req, res) => {
  const { dutyId, location, status, note, qrVerified } = req.body || {};
  const log = {
    id: uid('dlog'),
    dutyId: dutyId || undefined,
    location: String(location || '').trim(),
    status: status === 'issue' ? 'Olay / Eksik Bildirimi' : 'Sorunsuz Tamamlandı',
    note: note ? String(note).trim() : undefined,
    qrVerified: Boolean(qrVerified),
    userId: req.dbUser.id,
    userName: req.dbUser.name,
    createdAt: new Date().toISOString(),
  };
  db.dutyLogs.unshift(log);
  broadcastSync(
    { kind: 'info', title: 'Nöbet defteri onayı kaydedildi', body: `${log.location} — ${log.userName}` },
    req.dbUser.id
  );
  res.json({ log });
});

app.post('/api/dyk', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'schedule_manage')) return res.status(403).json({ error: 'DYK ekleme yetkiniz yok.' });
  const { title, grade, day, timeRange, room, teacherId, note } = req.body || {};
  const course = {
    id: uid('dyk'),
    title: String(title || '').trim(),
    grade: String(grade || '8. Sınıf').trim(),
    day: String(day || 'Cumartesi').trim(),
    timeRange: String(timeRange || '09:00 - 10:30').trim(),
    room: String(room || '').trim(),
    teacherId,
    note: note ? String(note).trim() : undefined,
  };
  db.dykCourses.push(course);
  broadcastSync({ kind: 'info', title: 'DYK kursu eklendi', body: course.title }, req.dbUser.id);
  res.json({ course });
});

app.delete('/api/dyk/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'schedule_manage')) return res.status(403).json({ error: 'Yetkiniz yok.' });
  db.dykCourses = db.dykCourses.filter((c) => c.id !== req.params.id);
  broadcastSync(null, req.dbUser.id);
  res.json({ ok: true });
});

// === WORK ORDERS ===
app.post('/api/work-orders', requireAuth, (req, res) => {
  const { title, category, location, description, priority, photoDataUrl } = req.body || {};
  const now = new Date().toISOString();
  const wo = {
    id: uid('wo'),
    title: String(title || '').trim(),
    category: category || 'Diğer',
    location: String(location || '').trim(),
    description: String(description || '').trim(),
    priority: priority || 'Normal',
    status: 'Açık',
    createdById: req.dbUser.id,
    createdByName: req.dbUser.name,
    photoDataUrl: photoDataUrl || undefined,
    createdAt: now,
    updatedAt: now,
  };
  db.workOrders.unshift(wo);
  broadcastSync(
    { kind: wo.priority === 'Acil' ? 'urgent' : 'info', title: `Yeni İş Emri: ${wo.title}`, body: wo.location },
    req.dbUser.id
  );
  res.json({ workOrder: wo });
});

app.patch('/api/work-orders/:id', requireAuth, async (req, res) => {
  const wo = db.workOrders.find((w) => w.id === req.params.id);
  if (!wo) return res.status(404).json({ error: 'İş emri bulunamadı.' });
  const { status, assignedToId, assignedToName, closingNote, qrVerified } = req.body || {};
  if (assignedToId !== undefined && hasPerm(req.user, 'tasks_assign')) {
    wo.assignedToId = assignedToId;
    wo.assignedToName = assignedToName;
  }
  if (status !== undefined) wo.status = status;
  if (closingNote !== undefined) wo.closingNote = closingNote;
  if (qrVerified) wo.qrVerified = true;
  wo.updatedAt = new Date().toISOString();
  broadcastSync({ kind: 'info', title: 'İş emri güncellendi', body: `${wo.title} (${wo.status})` }, req.dbUser.id);
  if (assignedToId && assignedToId !== req.dbUser.id) {
    await sendWebPush([assignedToId], {
      title: 'Size Yeni İş Emri Atandı',
      body: `${wo.title} — ${wo.location}`,
      url: '/tasks',
    });
  }
  res.json({ workOrder: wo });
});

app.delete('/api/work-orders/:id', requireAuth, (req, res) => {
  const wo = db.workOrders.find((w) => w.id === req.params.id);
  if (!wo) return res.status(404).json({ error: 'İş emri bulunamadı.' });
  if (!hasPerm(req.user, 'tasks_assign') && wo.createdById !== req.dbUser.id) {
    return res.status(403).json({ error: 'İş emrini silme yetkiniz yok.' });
  }
  db.workOrders = db.workOrders.filter((w) => w.id !== req.params.id);
  broadcastSync(null, req.dbUser.id);
  res.json({ ok: true });
});

// === REQUESTS ===
app.post('/api/requests', requireAuth, (req, res) => {
  const {
    type,
    title,
    description,
    dateRange,
    quantity,
    attachmentName,
    attachmentDataUrl,
    attachmentMime,
  } = req.body || {};
  const safeAttachmentDataUrl =
    typeof attachmentDataUrl === 'string' &&
    attachmentDataUrl.startsWith('data:') &&
    attachmentDataUrl.length <= 5_200_000
      ? attachmentDataUrl
      : undefined;
  const now = new Date().toISOString();
  const item = {
    id: uid('req'),
    type,
    title: String(title || '').trim(),
    description: String(description || '').trim(),
    dateRange: dateRange || undefined,
    quantity: quantity || undefined,
    attachmentName: attachmentName ? String(attachmentName).trim() : undefined,
    attachmentDataUrl: safeAttachmentDataUrl,
    attachmentMime: safeAttachmentDataUrl && attachmentMime ? String(attachmentMime) : undefined,
    requesterId: req.dbUser.id,
    requesterName: req.dbUser.name,
    requesterTitle: req.user.title,
    status: 'Bekliyor',
    createdAt: now,
    timeline: [{ status: 'Bekliyor', note: 'Talep oluşturuldu', actorName: req.dbUser.name, timestamp: now }],
  };
  db.requests.unshift(item);
  broadcastSync({ kind: 'info', title: 'Yeni Talep', body: `${item.requesterName}: ${item.title}` }, req.dbUser.id);
  res.json({ request: item });
});

app.patch('/api/requests/:id', requireAuth, async (req, res) => {
  if (!hasPerm(req.user, 'requests_review')) {
    return res.status(403).json({ error: 'Talep onaylama yetkiniz yok.' });
  }
  const item = db.requests.find((r) => r.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Talep bulunamadı.' });
  const { status, note } = req.body || {};
  item.status = status;
  if (note) item.reviewerNote = note;
  item.timeline.push({
    status,
    note: note || `Durum "${status}" olarak güncellendi`,
    actorName: req.dbUser.name,
    timestamp: new Date().toISOString(),
  });
  broadcastSync({ kind: 'info', title: 'Talep sonuçlandırıldı', body: `${item.title} → ${status}` }, req.dbUser.id);
  if (item.requesterId !== req.dbUser.id) {
    await sendWebPush([item.requesterId], {
      title: `Talebiniz: ${status}`,
      body: item.title,
      url: '/requests',
    });
  }
  res.json({ request: item });
});

// === MEETINGS (INCLUDING ŞÖK STUDENT NOTES) ===
app.post('/api/meetings', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'meetings_manage')) {
    return res.status(403).json({ error: 'Toplantı oluşturma yetkiniz yok.' });
  }
  const { title, group, targetClassName, date, time, location, agenda } = req.body || {};
  const meeting = {
    id: uid('meet'),
    title: String(title || '').trim(),
    group: String(group || '').trim(),
    targetClassName: targetClassName ? String(targetClassName).trim() : undefined,
    date: String(date || '').trim(),
    time: String(time || '').trim(),
    location: String(location || '').trim(),
    status: 'Yaklaşan',
    organizerName: req.dbUser.name,
    agenda: Array.isArray(agenda) ? agenda : [],
    decisions: [],
    actionItems: [],
    studentNotes: [],
    attendees: [{ userId: req.dbUser.id, name: req.dbUser.name, timestamp: new Date().toISOString(), viaQr: false }],
  };
  db.meetings.unshift(meeting);
  broadcastSync({ kind: 'info', title: 'Yeni Toplantı', body: meeting.title }, req.dbUser.id);
  res.json({ meeting });
});

app.patch('/api/meetings/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'meetings_manage')) return res.status(403).json({ error: 'Yetkiniz yok.' });
  const m = db.meetings.find((x) => x.id === req.params.id);
  if (!m) return res.status(404).json({ error: 'Toplantı bulunamadı.' });
  const { status, targetClassName } = req.body || {};
  if (status === 'Yaklaşan' || status === 'Tamamlandı') m.status = status;
  if (targetClassName !== undefined) m.targetClassName = targetClassName ? String(targetClassName).trim() : undefined;
  broadcastSync(null, req.dbUser.id);
  res.json({ meeting: m });
});

app.post('/api/meetings/:id/student-notes', requireAuth, (req, res) => {
  if (!isAcademicStaffRole(req.user.role)) {
    return res.status(403).json({ error: 'ŞÖK öğrenci notu ekleme yetkiniz yok.' });
  }
  const m = db.meetings.find((x) => x.id === req.params.id);
  if (!m) return res.status(404).json({ error: 'Toplantı bulunamadı.' });
  const { studentId, note } = req.body || {};
  const stu = db.students.find((s) => s.id === studentId);
  if (!stu || !String(note || '').trim()) {
    return res.status(400).json({ error: 'Öğrenci ve gözlem/karar notu zorunludur.' });
  }
  if (!Array.isArray(m.studentNotes)) m.studentNotes = [];
  m.studentNotes.unshift({
    id: uid('msnote'),
    studentId: stu.id,
    studentNo: stu.studentNo,
    studentName: stu.fullName,
    className: stu.className,
    note: String(note).trim(),
    authorName: req.dbUser.name,
    createdAt: new Date().toISOString(),
  });
  broadcastSync(null, req.dbUser.id);
  res.json({ meeting: m });
});

app.delete('/api/meetings/:id/student-notes/:noteId', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'meetings_manage')) return res.status(403).json({ error: 'Yetkiniz yok.' });
  const m = db.meetings.find((x) => x.id === req.params.id);
  if (!m) return res.status(404).json({ error: 'Toplantı bulunamadı.' });
  m.studentNotes = (m.studentNotes || []).filter((n) => n.id !== req.params.noteId);
  broadcastSync(null, req.dbUser.id);
  res.json({ meeting: m });
});

app.delete('/api/meetings/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'meetings_manage')) return res.status(403).json({ error: 'Yetkiniz yok.' });
  db.meetings = db.meetings.filter((x) => x.id !== req.params.id);
  broadcastSync(null, req.dbUser.id);
  res.json({ ok: true });
});

app.post('/api/meetings/:id/decision', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'meetings_manage')) return res.status(403).json({ error: 'Yetkiniz yok.' });
  const m = db.meetings.find((x) => x.id === req.params.id);
  if (!m) return res.status(404).json({ error: 'Toplantı bulunamadı.' });
  const text = String(req.body?.decision || '').trim();
  if (text) m.decisions.push(text);
  broadcastSync(null, req.dbUser.id);
  res.json({ meeting: m });
});

app.post('/api/meetings/:id/action', requireAuth, (req, res) => {
  const m = db.meetings.find((x) => x.id === req.params.id);
  if (!m) return res.status(404).json({ error: 'Toplantı bulunamadı.' });
  const { actionId, text, ownerName } = req.body || {};
  if (actionId) {
    const ai = m.actionItems.find((a) => a.id === actionId);
    if (ai) ai.completed = !ai.completed;
  } else if (text) {
    m.actionItems.push({
      id: uid('ai'),
      text: String(text).trim(),
      ownerName: ownerName || req.dbUser.name,
      completed: false,
    });
  }
  broadcastSync(null, req.dbUser.id);
  res.json({ meeting: m });
});

// === SAFETY & VISITORS ===
app.post('/api/safety', requireAuth, async (req, res) => {
  const { location, note } = req.body || {};
  const now = new Date().toISOString();
  const alert = {
    id: uid('safe'),
    location,
    note: note ? String(note).trim() : undefined,
    triggeredById: req.dbUser.id,
    triggeredByName: req.dbUser.name,
    triggeredByTitle: req.user.title,
    status: 'Aktif',
    createdAt: now,
    updatedAt: now,
  };
  db.safetyAlerts.unshift(alert);
  broadcastSync(
    {
      kind: 'urgent',
      title: `ACİL GÜVENLİK ÇAĞRISI: ${location}`,
      body: `${req.dbUser.name}${alert.note ? ' — ' + alert.note : ''}`,
    },
    req.dbUser.id
  );
  await sendWebPush(null, {
    title: `ACİL GÜVENLİK ÇAĞRISI • ${location}`,
    body: `${req.dbUser.name} acil destek istedi!`,
    url: '/safety',
    urgent: true,
  });
  res.json({ alert });
});

app.patch('/api/safety/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'safety_manage') && !(req.user.role === 'staff' && req.user.staffType === 'guvenlik')) {
    return res.status(403).json({ error: 'Güvenlik çağrısını kapatma yetkiniz yok.' });
  }
  const alert = db.safetyAlerts.find((a) => a.id === req.params.id);
  if (!alert) return res.status(404).json({ error: 'Çağrı bulunamadı.' });
  const { status, resolutionNote } = req.body || {};
  alert.status = status;
  alert.responderName = req.dbUser.name;
  if (resolutionNote) alert.resolutionNote = resolutionNote;
  alert.updatedAt = new Date().toISOString();
  broadcastSync({ kind: 'info', title: `Güvenlik Çağrısı: ${status}`, body: alert.location }, req.dbUser.id);
  res.json({ alert });
});

app.post('/api/visitors', requireAuth, (req, res) => {
  const { fullName, visitingPerson, reason } = req.body || {};
  if (!fullName || !visitingPerson) {
    return res.status(400).json({ error: 'Ziyaretçi adı ve kime geldiği zorunludur.' });
  }
  const visitor = {
    id: uid('vis'),
    fullName: String(fullName).trim(),
    visitingPerson: String(visitingPerson).trim(),
    reason: String(reason || 'Görüşme').trim(),
    checkInAt: new Date().toISOString(),
    checkOutAt: undefined,
    recordedBy: req.dbUser.name,
    qrVerified: false,
  };
  db.visitors.unshift(visitor);
  broadcastSync(
    { kind: 'info', title: 'Ziyaretçi girişi', body: `${visitor.fullName} → ${visitor.visitingPerson}` },
    req.dbUser.id
  );
  res.json({ visitor });
});

app.patch('/api/visitors/:id/checkout', requireAuth, (req, res) => {
  const v = db.visitors.find((x) => x.id === req.params.id);
  if (!v) return res.status(404).json({ error: 'Ziyaretçi bulunamadı.' });
  v.checkOutAt = new Date().toISOString();
  broadcastSync(null, req.dbUser.id);
  res.json({ visitor: v });
});

// === NEXT-GEN MESSAGING (ROLE CHANNELS, TYPING SSE, 30s EDIT, REPLY, DELETE) ===
function canUserReadChannel(ch, user) {
  if (ch.type === 'direct') {
    return ch.participantIds.includes(user.id);
  }
  if (user.role === 'principal' || (user.isSuperAdmin && !user.inPerspectivePreview)) return true;
  const readRoles = Array.isArray(ch.readRoles) && ch.readRoles.length > 0
    ? ch.readRoles
    : ['principal', 'admin', 'teacher', 'staff'];
  return readRoles.includes(user.role);
}

function canUserWriteChannel(ch, user) {
  if (ch.type === 'direct') {
    return ch.participantIds.includes(user.id);
  }
  if (user.role === 'principal' || (user.isSuperAdmin && !user.inPerspectivePreview)) return true;
  const writeRoles = Array.isArray(ch.writeRoles) && ch.writeRoles.length > 0
    ? ch.writeRoles
    : ['principal', 'admin', 'teacher', 'staff'];
  return writeRoles.includes(user.role);
}

app.post('/api/channels', requireAuth, (req, res) => {
  const isPrincipal = req.user.role === 'principal' || (req.dbUser.isSuperAdmin && !req.user.inPerspectivePreview);
  if (!isPrincipal) {
    return res.status(403).json({ error: 'Yeni grup kanalı oluşturma yetkisi yalnızca Okul Müdürüne aittir.' });
  }
  const { name, description, readRoles, writeRoles } = req.body || {};
  if (!String(name || '').trim()) {
    return res.status(400).json({ error: 'Kanal adı zorunludur.' });
  }
  const validRoles = ['principal', 'admin', 'teacher', 'staff'];
  const normRead = Array.isArray(readRoles) && readRoles.length > 0
    ? Array.from(new Set(['principal', ...readRoles.filter((r) => validRoles.includes(r))]))
    : [...validRoles];
  const normWrite = Array.isArray(writeRoles) && writeRoles.length > 0
    ? Array.from(new Set(['principal', ...writeRoles.filter((r) => validRoles.includes(r))]))
    : ['principal'];

  const channel = {
    id: uid('ch'),
    name: String(name).trim(),
    type: 'group',
    description: String(description || 'Kurumsal iletişim kanalı').trim(),
    participantIds: db.users.filter((u) => u.active).map((u) => u.id),
    readRoles: normRead,
    writeRoles: normWrite,
    lastReadBy: { [req.dbUser.id]: new Date().toISOString() },
    createdById: req.dbUser.id,
    messages: [],
  };
  db.channels.unshift(channel);
  broadcastSync({ kind: 'info', title: 'Yeni İletişim Kanalı Açıldı', body: `#${channel.name}` }, req.dbUser.id);
  res.json({ channel });
});

app.patch('/api/channels/:id', requireAuth, (req, res) => {
  const isPrincipal = req.user.role === 'principal' || (req.dbUser.isSuperAdmin && !req.user.inPerspectivePreview);
  if (!isPrincipal) {
    return res.status(403).json({ error: 'Kanal yetkilerini yalnızca Okul Müdürü düzenleyebilir.' });
  }
  const ch = db.channels.find((c) => c.id === req.params.id && c.type === 'group');
  if (!ch) return res.status(404).json({ error: 'Kanal bulunamadı.' });
  const { name, description, readRoles, writeRoles } = req.body || {};
  const validRoles = ['principal', 'admin', 'teacher', 'staff'];
  if (name !== undefined && String(name).trim()) ch.name = String(name).trim();
  if (description !== undefined) ch.description = String(description).trim();
  if (Array.isArray(readRoles)) {
    ch.readRoles = Array.from(new Set(['principal', ...readRoles.filter((r) => validRoles.includes(r))]));
  }
  if (Array.isArray(writeRoles)) {
    ch.writeRoles = Array.from(new Set(['principal', ...writeRoles.filter((r) => validRoles.includes(r))]));
  }
  broadcastSync({ kind: 'info', title: 'Kanal ayarları güncellendi', body: `#${ch.name}` }, req.dbUser.id);
  res.json({ channel: ch });
});

app.delete('/api/channels/:id', requireAuth, (req, res) => {
  const isPrincipal = req.user.role === 'principal' || (req.dbUser.isSuperAdmin && !req.user.inPerspectivePreview);
  if (!isPrincipal) {
    return res.status(403).json({ error: 'Kanal silme yetkisi yalnızca Okul Müdürüne aittir.' });
  }
  if (req.params.id === 'ch-school-general') {
    return res.status(400).json({ error: 'Ana okul koordinasyon kanalı silinemez.' });
  }
  db.channels = db.channels.filter((c) => c.id !== req.params.id);
  broadcastSync(null, req.dbUser.id);
  res.json({ ok: true });
});

app.post('/api/channels/:id/read', requireAuth, (req, res) => {
  const ch = db.channels.find((c) => c.id === req.params.id);
  if (!ch) return res.status(404).json({ error: 'Kanal bulunamadı.' });
  if (!ch.lastReadBy) ch.lastReadBy = {};
  ch.lastReadBy[req.dbUser.id] = new Date().toISOString();
  persistDb();
  res.json({ ok: true });
});

app.post('/api/channels/:id/typing', requireAuth, (req, res) => {
  const ch = db.channels.find((c) => c.id === req.params.id);
  if (ch && canUserWriteChannel(ch, req.user)) {
    broadcastEphemeral(
      {
        type: 'typing',
        channelId: ch.id,
        userId: req.dbUser.id,
        userName: req.dbUser.name,
        timestamp: Date.now(),
      },
      req.dbUser.id
    );
  }
  res.json({ ok: true });
});

app.post('/api/channels/direct', requireAuth, (req, res) => {
  const { targetUserId } = req.body || {};
  const target = db.users.find((u) => u.id === targetUserId);
  if (!target) return res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
  let ch = db.channels.find(
    (c) =>
      c.type === 'direct' &&
      c.participantIds.includes(req.dbUser.id) &&
      c.participantIds.includes(target.id)
  );
  if (!ch) {
    ch = {
      id: uid('ch'),
      name: target.name,
      type: 'direct',
      description: 'Doğrudan resmi iletişim',
      participantIds: [req.dbUser.id, target.id],
      lastReadBy: { [req.dbUser.id]: new Date().toISOString() },
      messages: [],
    };
    db.channels.unshift(ch);
    broadcastSync(null, req.dbUser.id);
  }
  res.json({ channel: ch });
});

app.post('/api/channels/:id/messages', requireAuth, async (req, res) => {
  const ch = db.channels.find((c) => c.id === req.params.id);
  if (!ch) return res.status(404).json({ error: 'Kanal bulunamadı.' });
  if (!canUserReadChannel(ch, req.user) || !canUserWriteChannel(ch, req.user)) {
    return res.status(403).json({ error: 'Bu kanal salt-okunur durumdadır; rolünüz mesaj gönderemez.' });
  }
  const text = String(req.body?.text || '').trim();
  if (!text) return res.status(400).json({ error: 'Mesaj boş olamaz.' });
  const rawReply = req.body?.replyTo;
  const replyTo =
    rawReply && rawReply.id && rawReply.text
      ? {
          id: String(rawReply.id),
          senderName: String(rawReply.senderName || ''),
          text: String(rawReply.text).slice(0, 140),
        }
      : undefined;

  const now = new Date().toISOString();
  const msg = {
    id: uid('msg'),
    senderId: req.dbUser.id,
    senderName: req.dbUser.name,
    senderTitle: req.user.title,
    text,
    timestamp: now,
    replyTo,
  };
  ch.messages.push(msg);
  if (!ch.lastReadBy) ch.lastReadBy = {};
  ch.lastReadBy[req.dbUser.id] = now;

  broadcastSync({ kind: 'message', title: `${req.dbUser.name}`, body: text.slice(0, 80) }, req.dbUser.id);

  const pushTargets =
    ch.type === 'direct'
      ? ch.participantIds.filter((id) => id !== req.dbUser.id)
      : db.users
          .filter((u) => u.active && u.id !== req.dbUser.id && canUserReadChannel(ch, u))
          .map((u) => u.id);

  await sendWebPush(pushTargets, {
    title: ch.type === 'group' ? `#${ch.name} — ${req.dbUser.name}` : `Yeni Mesaj — ${req.dbUser.name}`,
    body: text.slice(0, 120),
    url: `/messages?channel=${ch.id}`,
  });
  res.json({ message: msg });
});

app.patch('/api/channels/:id/messages/:msgId', requireAuth, (req, res) => {
  const ch = db.channels.find((c) => c.id === req.params.id);
  if (!ch) return res.status(404).json({ error: 'Kanal bulunamadı.' });
  const msg = ch.messages.find((m) => m.id === req.params.msgId);
  if (!msg) return res.status(404).json({ error: 'Mesaj bulunamadı.' });
  if (msg.senderId !== req.dbUser.id) {
    return res.status(403).json({ error: 'Yalnızca kendi mesajınızı düzeltebilirsiniz.' });
  }
  const elapsedMs = Date.now() - new Date(msg.timestamp).getTime();
  if (elapsedMs > 32000) {
    return res.status(400).json({ error: '30 saniyelik mesaj düzeltme süresi doldu.' });
  }
  const nextText = String(req.body?.text || '').trim();
  if (!nextText) return res.status(400).json({ error: 'Mesaj boş bırakılamaz.' });
  msg.text = nextText;
  msg.editedAt = new Date().toISOString();
  broadcastSync(null, req.dbUser.id);
  res.json({ message: msg });
});

app.delete('/api/channels/:id/messages/:msgId', requireAuth, (req, res) => {
  const ch = db.channels.find((c) => c.id === req.params.id);
  if (!ch) return res.status(404).json({ error: 'Kanal bulunamadı.' });
  const msg = ch.messages.find((m) => m.id === req.params.msgId);
  if (!msg) return res.status(404).json({ error: 'Mesaj bulunamadı.' });
  const isPrincipal = req.user.role === 'principal' || (req.dbUser.isSuperAdmin && !req.user.inPerspectivePreview);
  if (msg.senderId !== req.dbUser.id && !isPrincipal) {
    return res.status(403).json({ error: 'Bu mesajı silme yetkiniz yok.' });
  }
  ch.messages = ch.messages.filter((m) => m.id !== req.params.msgId);
  broadcastSync(null, req.dbUser.id);
  res.json({ ok: true });
});

// ============================================================================
// SINIF ÖĞRENCİ LİSTESİ, 10-SN YOKLAMA VE NÖBET/İDARE ÖĞRENCİ FİŞLERİ (KVKK)
// ============================================================================
function stripTcNumbers(raw) {
  return String(raw || '').replace(/\b\d{11}\b/g, '').trim();
}

app.post('/api/students', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'schedule_manage') && !hasPerm(req.user, 'exams_manage')) {
    return res.status(403).json({ error: 'Öğrenci listesi düzenleme yetkisi Müdür ve Müdür Yardımcılarına aittir.' });
  }
  const incoming = Array.isArray(req.body?.students) ? req.body.students : [req.body];
  let added = 0;
  let updated = 0;

  for (const item of incoming) {
    if (!item) continue;
    const studentNo = stripTcNumbers(item.studentNo || '').slice(0, 12);
    const fullName = stripTcNumbers(item.fullName || '');
    const className = String(item.className || '').trim().toLocaleUpperCase('tr-TR');
    if (!studentNo || !fullName || !className) continue;
    const gradeMatch = className.match(/^([5678])/);
    const grade = item.grade ? String(item.grade).trim() : `${gradeMatch ? gradeMatch[1] : '8'}. Sınıf`;

    const existing = db.students.find(
      (s) =>
        s.className.toLocaleLowerCase('tr-TR') === className.toLocaleLowerCase('tr-TR') &&
        s.studentNo.toLocaleLowerCase('tr-TR') === studentNo.toLocaleLowerCase('tr-TR')
    );
    if (existing) {
      existing.fullName = fullName;
      existing.grade = grade;
      if (item.gender === 'K' || item.gender === 'E') existing.gender = item.gender;
      if (typeof item.frontRowPreferred === 'boolean') existing.frontRowPreferred = item.frontRowPreferred;
      if (item.specialNeedsNote !== undefined) existing.specialNeedsNote = stripTcNumbers(item.specialNeedsNote);
      if (item.parentContactNote !== undefined) existing.parentContactNote = stripTcNumbers(item.parentContactNote);
      updated++;
    } else {
      db.students.push({
        id: uid('stu'),
        studentNo,
        fullName,
        className,
        grade,
        gender: item.gender === 'K' || item.gender === 'E' ? item.gender : undefined,
        frontRowPreferred: Boolean(item.frontRowPreferred),
        specialNeedsNote: item.specialNeedsNote ? stripTcNumbers(item.specialNeedsNote) : undefined,
        parentContactNote: item.parentContactNote ? stripTcNumbers(item.parentContactNote) : undefined,
        createdAt: new Date().toISOString(),
      });
      added++;
    }
  }

  // Keep class studentCounts in examPanel.classes & scheduleStudio.classes automatically synced!
  const classCounts = new Map();
  db.students.forEach((s) => {
    classCounts.set(s.className, (classCounts.get(s.className) || 0) + 1);
  });
  for (const [clsName, count] of classCounts.entries()) {
    const gradeNum = clsName[0] || '8';
    const exCls = (db.examPanel.classes || []).find(
      (c) => c.name.toLocaleLowerCase('tr-TR') === clsName.toLocaleLowerCase('tr-TR')
    );
    if (exCls) {
      exCls.studentCount = count;
    } else {
      db.examPanel.classes.push({
        id: uid('ec'),
        name: clsName,
        grade: `${gradeNum}. Sınıf`,
        studentCount: count,
      });
    }
    const stCls = (db.scheduleStudio.classes || []).find(
      (c) => c.name.toLocaleLowerCase('tr-TR') === clsName.toLocaleLowerCase('tr-TR')
    );
    if (stCls) {
      stCls.studentCount = count;
    }
  }

  broadcastSync(
    { kind: 'info', title: 'Öğrenci listesi güncellendi', body: `+${added} yeni, ${updated} güncellendi` },
    req.dbUser.id
  );
  res.json({ added, updated, total: db.students.length });
});

app.patch('/api/students/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'schedule_manage') && !hasPerm(req.user, 'exams_manage')) {
    return res.status(403).json({ error: 'Öğrenci düzenleme yetkiniz yok.' });
  }
  const stu = db.students.find((s) => s.id === req.params.id);
  if (!stu) return res.status(404).json({ error: 'Öğrenci bulunamadı.' });
  const { studentNo, fullName, className, gender, frontRowPreferred, specialNeedsNote, parentContactNote } = req.body || {};
  if (studentNo !== undefined && stripTcNumbers(studentNo)) stu.studentNo = stripTcNumbers(studentNo).slice(0, 12);
  if (fullName !== undefined && stripTcNumbers(fullName)) stu.fullName = stripTcNumbers(fullName);
  if (className !== undefined && String(className).trim()) {
    stu.className = String(className).trim().toLocaleUpperCase('tr-TR');
    const gm = stu.className.match(/^([5678])/);
    stu.grade = `${gm ? gm[1] : '8'}. Sınıf`;
  }
  if (gender !== undefined) stu.gender = gender === 'K' || gender === 'E' ? gender : undefined;
  if (typeof frontRowPreferred === 'boolean') stu.frontRowPreferred = frontRowPreferred;
  if (specialNeedsNote !== undefined) stu.specialNeedsNote = stripTcNumbers(specialNeedsNote) || undefined;
  if (parentContactNote !== undefined) stu.parentContactNote = stripTcNumbers(parentContactNote) || undefined;
  broadcastSync(null, req.dbUser.id);
  res.json({ student: stu });
});

app.delete('/api/students/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'schedule_manage') && !hasPerm(req.user, 'exams_manage')) {
    return res.status(403).json({ error: 'Öğrenci silme yetkiniz yok.' });
  }
  db.students = db.students.filter((s) => s.id !== req.params.id);
  broadcastSync(null, req.dbUser.id);
  res.json({ ok: true });
});

app.post('/api/students/clear-class', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'schedule_manage') && !hasPerm(req.user, 'exams_manage')) {
    return res.status(403).json({ error: 'Yetkiniz yok.' });
  }
  const cls = String(req.body?.className || '').trim().toLocaleLowerCase('tr-TR');
  if (!cls) return res.status(400).json({ error: 'Şube belirtilmedi.' });
  db.students = db.students.filter((s) => s.className.toLocaleLowerCase('tr-TR') !== cls);
  broadcastSync({ kind: 'info', title: `${req.body.className} şube listesi temizlendi` }, req.dbUser.id);
  res.json({ ok: true });
});

// 10-Second Lesson & DYK Course Attendance
app.post('/api/attendance', requireAuth, (req, res) => {
  if (!isAcademicStaffRole(req.user.role)) {
    return res.status(403).json({ error: 'Yoklama alma yetkiniz yok.' });
  }
  const {
    date,
    day,
    period,
    className,
    subject,
    kind,
    sourceId,
    absentStudentIds,
    lateStudentIds,
    excusedStudentIds,
    note,
  } = req.body || {};
  if (!className || !date) {
    return res.status(400).json({ error: 'Şube ve tarih zorunludur.' });
  }
  const normKind = kind === 'dyk' ? 'dyk' : 'lesson';
  const normPeriod = Number(period) || 1;
  const totalStudents = db.students.filter(
    (s) => s.className.toLocaleLowerCase('tr-TR') === String(className).trim().toLocaleLowerCase('tr-TR')
  ).length;

  let rec = db.attendanceRecords.find(
    (a) =>
      a.date === date &&
      a.period === normPeriod &&
      a.kind === normKind &&
      a.className.toLocaleLowerCase('tr-TR') === String(className).trim().toLocaleLowerCase('tr-TR')
  );

  const payload = {
    date: String(date),
    day: String(day || ''),
    period: normPeriod,
    className: String(className).trim(),
    subject: String(subject || 'Ders').trim(),
    kind: normKind,
    sourceId: sourceId || undefined,
    teacherId: req.dbUser.id,
    teacherName: req.dbUser.name,
    totalStudents,
    absentStudentIds: Array.isArray(absentStudentIds) ? absentStudentIds : [],
    lateStudentIds: Array.isArray(lateStudentIds) ? lateStudentIds : [],
    excusedStudentIds: Array.isArray(excusedStudentIds) ? excusedStudentIds : [],
    note: note ? String(note).trim() : undefined,
    updatedAt: new Date().toISOString(),
  };

  if (rec) {
    Object.assign(rec, payload);
  } else {
    rec = { id: uid('att'), ...payload };
    db.attendanceRecords.unshift(rec);
  }

  broadcastSync(
    {
      kind: 'info',
      title: `${payload.className} Yoklaması Kaydedildi`,
      body: `${payload.subject} • ${payload.absentStudentIds.length} yok, ${payload.lateStudentIds.length} geç`,
    },
    req.dbUser.id
  );
  res.json({ attendance: rec });
});

// Duty / Admin Quick Student Slips (Geç Kağıdı, Revir, Erken Çıkış İzni)
app.post('/api/student-logs', requireAuth, (req, res) => {
  if (!isAcademicStaffRole(req.user.role)) {
    return res.status(403).json({ error: 'Öğrenci işlem fişi oluşturma yetkiniz yok.' });
  }
  const { studentId, type, note, date, time } = req.body || {};
  const stu = db.students.find((s) => s.id === studentId);
  if (!stu) return res.status(404).json({ error: 'Öğrenci bulunamadı.' });
  const now = new Date();
  const entry = {
    id: uid('slog'),
    studentId: stu.id,
    studentNo: stu.studentNo,
    studentName: stu.fullName,
    className: stu.className,
    type: ['late_slip', 'infirmary', 'early_leave', 'guidance_referral'].includes(type) ? type : 'late_slip',
    date: date || now.toISOString().slice(0, 10),
    time: time || now.toTimeString().slice(0, 5),
    note: note ? stripTcNumbers(note) : undefined,
    recordedById: req.dbUser.id,
    recordedByName: req.dbUser.name,
    createdAt: now.toISOString(),
  };
  db.studentLogs.unshift(entry);
  broadcastSync(
    {
      kind: 'info',
      title: `Öğrenci Kaydı (${stu.className})`,
      body: `${stu.fullName} — ${
        entry.type === 'late_slip'
          ? 'Geç Kağıdı'
          : entry.type === 'infirmary'
          ? 'Revir / Sevk'
          : entry.type === 'early_leave'
          ? 'Veli İzniyle Çıkış'
          : 'Rehberlik Yönlendirme'
      }`,
    },
    req.dbUser.id
  );
  res.json({ studentLog: entry });
});

app.delete('/api/student-logs/:id', requireAuth, (req, res) => {
  if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
  db.studentLogs = db.studentLogs.filter((l) => l.id !== req.params.id);
  broadcastSync(null, req.dbUser.id);
  res.json({ ok: true });
});

// ============================================================================
// SÜRÜKLE-BIRAK DERS PROGRAMI STÜDYOSU ATOMIC SAVE
// ============================================================================
app.put('/api/schedule-studio', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'schedule_manage')) {
    return res.status(403).json({ error: 'Ders Programı Stüdyosu yönetim yetkiniz yok.' });
  }
  const { scheduleStudio, lessons, bellSchedule, duties, notifyMessage } = req.body || {};
  if (scheduleStudio && typeof scheduleStudio === 'object') {
    db.scheduleStudio = {
      classes: Array.isArray(scheduleStudio.classes) ? scheduleStudio.classes : db.scheduleStudio.classes,
      rooms: Array.isArray(scheduleStudio.rooms) ? scheduleStudio.rooms : db.scheduleStudio.rooms,
      curriculum: Array.isArray(scheduleStudio.curriculum) ? scheduleStudio.curriculum : db.scheduleStudio.curriculum,
      teacherConstraints:
        scheduleStudio.teacherConstraints && typeof scheduleStudio.teacherConstraints === 'object'
          ? scheduleStudio.teacherConstraints
          : db.scheduleStudio.teacherConstraints,
      updatedAt: new Date().toISOString(),
    };
  }
  if (Array.isArray(lessons)) {
    db.lessons = lessons;
  }
  if (Array.isArray(bellSchedule) && bellSchedule.length > 0) {
    db.bellSchedule = bellSchedule;
  }
  if (Array.isArray(duties)) {
    db.duties = duties;
  }
  broadcastSync(
    notifyMessage
      ? { kind: 'info', title: 'Ders Programı Güncellendi', body: String(notifyMessage) }
      : null,
    req.dbUser.id
  );
  res.json({
    scheduleStudio: db.scheduleStudio,
    lessons: db.lessons,
    bellSchedule: db.bellSchedule,
    duties: db.duties,
  });
});

// === UNIVERSAL QR CODE APPROVAL & DEEP-LINK ENGINE ===
function extractCleanQrCode(input) {
  const s = String(input || '').trim();
  if (!s) return '';
  // Match URL path /qr/<CODE> or /p/<PUBLIC-CODE>
  const urlQrMatch = s.match(/\/qr\/([A-Za-z0-9_-]+)/i);
  if (urlQrMatch) return urlQrMatch[1].toUpperCase();
  const urlPublicMatch = s.match(/\/p\/([A-Za-z0-9_-]+)/i);
  if (urlPublicMatch) return `PUBLIC:${urlPublicMatch[1].toUpperCase()}`;
  const upper = s.toUpperCase();
  if (upper.startsWith('TOO-QR:')) return upper.replace('TOO-QR:', '').trim();
  if (upper.startsWith('TOO-')) return `PUBLIC:${upper}`;
  return upper;
}

function upsertQrToken(payload, actor) {
  const kind = payload.kind || 'duty_checkin';
  const targetId = payload.targetId ? String(payload.targetId).trim() : undefined;
  const locationName = payload.locationName ? String(payload.locationName).trim() : undefined;
  const persistent = Boolean(payload.persistent);
  const label = String(payload.label || locationName || 'QR Onay Noktası').trim();
  const reuseExisting = payload.reuseExisting !== false;

  if (reuseExisting) {
    const existing = db.qrTokens.find((q) => {
      if (q.kind !== kind) return false;
      if (targetId) return q.targetId === targetId;
      if (locationName) {
        return String(q.locationName || '').toLocaleLowerCase('tr-TR') === locationName.toLocaleLowerCase('tr-TR');
      }
      if (persistent) {
        return q.label.toLocaleLowerCase('tr-TR') === label.toLocaleLowerCase('tr-TR');
      }
      return false;
    });
    if (existing) {
      if (label && existing.label !== label) existing.label = label;
      return { token: existing, created: false };
    }
  }

  let code = crypto.randomBytes(3).toString('hex').toUpperCase();
  while (db.qrTokens.some((q) => q.code === code)) {
    code = crypto.randomBytes(3).toString('hex').toUpperCase();
  }

  const token = {
    id: uid('qr'),
    code,
    kind,
    targetId,
    locationName,
    persistent,
    label,
    createdById: actor.id,
    createdByName: actor.name,
    createdAt: new Date().toISOString(),
    verifications: [],
  };
  db.qrTokens.unshift(token);
  return { token, created: true };
}

app.post('/api/qr/create', requireAuth, (req, res) => {
  const { token, created } = upsertQrToken(req.body || {}, req.dbUser);
  if (created) {
    broadcastSync({ kind: 'info', title: 'QR Onay Kodu Hazır', body: token.label }, req.dbUser.id);
  } else {
    persistDb();
  }
  res.json({ qrToken: token });
});

app.post('/api/qr/ensure-batch', requireAuth, (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  let anyCreated = false;
  const qrTokens = items.slice(0, 150).map((item) => {
    const { token, created } = upsertQrToken({ ...item, reuseExisting: true }, req.dbUser);
    if (created) anyCreated = true;
    return token;
  });
  if (anyCreated) {
    broadcastSync(null, req.dbUser.id);
  } else {
    persistDb();
  }
  res.json({ qrTokens });
});

app.delete('/api/qr/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'qr_manage') && req.user.role !== 'principal' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'QR kod silme yetkiniz yok.' });
  }
  db.qrTokens = db.qrTokens.filter((q) => q.id !== req.params.id);
  broadcastSync(null, req.dbUser.id);
  res.json({ ok: true });
});

app.post('/api/qr/verify', requireAuth, (req, res) => {
  const parsedCode = extractCleanQrCode(req.body?.code);
  if (!parsedCode) {
    return res.status(400).json({ error: 'Lütfen geçerli bir QR kodu okutun veya girin.' });
  }

  // Handle public exam schedule QR scanned from inside staff scanner
  if (parsedCode.startsWith('PUBLIC:')) {
    const pubCode = parsedCode.replace('PUBLIC:', '');
    return res.json({
      ok: true,
      qrToken: {
        id: `pub-${pubCode}`,
        code: pubCode,
        kind: 'exam_envelope',
        label: `Açık Sınav Takvimi (${pubCode})`,
        createdById: req.dbUser.id,
        createdByName: 'Sistem',
        createdAt: new Date().toISOString(),
        verifications: [],
      },
      actionTitle: 'Açık Sınav Takvimi Algılandı',
      actionDetail: `Veli / Öğrenci Sınav Takvimi (${pubCode}) sayfasına yönlendiriliyorsunuz.`,
      redirectUrl: `/p/${pubCode}`,
    });
  }

  const token = db.qrTokens.find((q) => q.code === parsedCode);
  if (!token) return res.status(404).json({ error: 'Geçersiz veya sistemde kayıtlı olmayan QR onay kodu.' });

  const now = new Date().toISOString();
  let actionTitle = 'QR Onayı Tamamlandı';
  let actionDetail = token.label;
  let redirectUrl = '/';

  if (token.kind === 'duty_checkin') {
    const loc = token.locationName || token.label;
    db.dutyLogs.unshift({
      id: uid('dlog'),
      dutyId: token.targetId,
      location: loc,
      status: 'Sorunsuz Tamamlandı',
      note: `QR (${token.code}) ile yerinde doğrulandı`,
      qrVerified: true,
      userId: req.dbUser.id,
      userName: req.dbUser.name,
      createdAt: now,
    });
    actionTitle = 'Nöbet Bölgesi QR Onaylandı';
    actionDetail = `${loc} • ${req.dbUser.name} tarafından nöbet kontrol kaydı işlendi.`;
    redirectUrl = '/schedule';
  } else if (token.kind === 'meeting_attendance') {
    const m = token.targetId ? db.meetings.find((x) => x.id === token.targetId) : null;
    if (m) {
      if (!m.attendees) m.attendees = [];
      const already = m.attendees.some((a) => a.userId === req.dbUser.id);
      if (!already) {
        m.attendees.push({ userId: req.dbUser.id, name: req.dbUser.name, timestamp: now, viaQr: true });
      }
      actionTitle = already ? 'Toplantı Yoklamanız Zaten Kayıtlı' : 'Toplantı Yoklaması Alındı';
      actionDetail = `${m.title} (${m.location}) • Katılımcı: ${req.dbUser.name}`;
    } else {
      actionTitle = 'Toplantı QR Yoklaması Alındı';
      actionDetail = `${token.label} • Katılımcı: ${req.dbUser.name}`;
    }
    redirectUrl = '/meetings';
  } else if (token.kind === 'task_close') {
    const wo = token.targetId ? db.workOrders.find((w) => w.id === token.targetId) : null;
    if (wo) {
      wo.status = 'Çözüldü';
      wo.qrVerified = true;
      wo.closingNote = `${req.dbUser.name} tarafından sahada QR (${token.code}) ile onaylanıp kapatıldı.`;
      wo.updatedAt = now;
      actionTitle = 'Saha İş Emri QR ile Kapatıldı';
      actionDetail = `${wo.title} (${wo.location}) çözüldü olarak işaretlendi.`;
    }
    redirectUrl = '/tasks';
  } else if (token.kind === 'task_report_location') {
    const loc = token.locationName || token.label;
    const isFieldCloser =
      req.user.role === 'staff' && (req.user.staffType === 'hizmetli' || req.user.staffType === 'memur');
    const openAtLoc = db.workOrders.filter(
      (w) =>
        w.status !== 'Çözüldü' &&
        w.location.toLocaleLowerCase('tr-TR') === loc.toLocaleLowerCase('tr-TR')
    );

    if (isFieldCloser && openAtLoc.length > 0) {
      openAtLoc.forEach((wo) => {
        wo.status = 'Çözüldü';
        wo.qrVerified = true;
        wo.closingNote = `${req.dbUser.name} tarafından mekan QR etiketi (${token.code}) okutularak yerinde kapatıldı.`;
        wo.updatedAt = now;
      });
      actionTitle = `${openAtLoc.length} Saha İş Emri Yerinde Kapatıldı`;
      actionDetail = `${loc} konumundaki açık iş emirleri QR ile çözüldü işaretlendi.`;
      redirectUrl = '/tasks';
    } else {
      actionTitle = 'Mekan Arıza / Bakım Etiketi Okundu';
      actionDetail = `${loc} konumu otomatik seçildi; hızlı arıza kaydını tamamlayabilirsiniz.`;
      redirectUrl = `/tasks?reportLocation=${encodeURIComponent(loc)}`;
    }
  } else if (token.kind === 'visitor_pass') {
    const vis = token.targetId ? db.visitors.find((v) => v.id === token.targetId) : null;
    const isGateGuard =
      (req.user.role === 'staff' && req.user.staffType === 'guvenlik') ||
      hasPerm(req.user, 'safety_manage');

    if (vis) {
      if (!vis.checkOutAt && (vis.qrVerified || (req.user.role === 'staff' && req.user.staffType === 'guvenlik'))) {
        vis.qrVerified = true;
        vis.checkOutAt = now;
        vis.checkedOutByName = req.dbUser.name;
        actionTitle = 'Ziyaretçi Çıkışı QR ile Tamamlandı';
        actionDetail = `${vis.fullName} okuldan çıkış yaptı olarak kaydedildi.`;
      } else if (!vis.qrVerified) {
        vis.qrVerified = true;
        vis.verifiedByName = req.dbUser.name;
        vis.verifiedAt = now;
        actionTitle = isGateGuard ? 'Ziyaretçi Geçişi Doğrulandı' : 'Ziyaretçi Görüşmesi Doğrulandı';
        actionDetail = `${vis.fullName} (${vis.visitingPerson}) • Kapıda tekrar okutulduğunda çıkışı otomatik kapatılır.`;
      } else {
        actionTitle = 'Ziyaretçi Kaydı Zaten Kapatılmış';
        actionDetail = `${vis.fullName} çıkış kaydı mevcut.`;
      }
    }
    redirectUrl = '/safety';
  } else if (token.kind === 'exam_envelope') {
    // targetId can be "<slotId>" or "<slotId>::<roomId>"
    const rawTarget = String(token.targetId || '');
    const [slotId] = rawTarget.split('::');
    const slot = (db.examPanel.slots || []).find((s) => s.id === slotId);
    if (slot) {
      const flags = deriveTrackingFromStatus(slot.trackingStatus, slot.trackingFlags);
      flags.questionsReady = true;
      flags.printedAndSealed = true;
      if (!flags.deliveredToInvigilator) {
        // Stage 1: Envelope handed over to invigilator before exam
        flags.deliveredToInvigilator = true;
        flags.qrVerifiedAt = now;
        flags.qrVerifiedBy = req.dbUser.name;
        actionTitle = '1. Aşama: Sınav Zarfı Gözetmene Teslim Edildi';
        actionDetail = `${token.label} • Teslim Alan/Onaylayan: ${req.dbUser.name}`;
      } else if (!flags.returnedToOffice) {
        // Stage 2: Answer envelope returned back to administration after exam
        flags.returnedToOffice = true;
        flags.qrReturnedAt = now;
        flags.qrReturnedBy = req.dbUser.name;
        actionTitle = '2. Aşama: Cevap Zarfı İdareye İade Alındı';
        actionDetail = `${token.label} • İade Kaydı: ${req.dbUser.name}`;
      } else {
        actionTitle = 'Sınav Zarfı Teslim & İade Döngüsü Tamamlanmış';
        actionDetail = `${token.label} • Teslim: ${flags.qrVerifiedBy || '-'} / İade: ${flags.qrReturnedBy || '-'}`;
      }
      flags.updatedAt = now;
      slot.trackingFlags = flags;
      slot.trackingStatus = deriveStatusFromFlags(flags);
    }
    redirectUrl = '/exams';
  } else if (token.kind === 'request_delivery') {
    const rq = token.targetId ? db.requests.find((r) => r.id === token.targetId) : null;
    if (rq) {
      rq.status = 'Tamamlandı';
      rq.qrVerified = true;
      rq.qrDeliveredBy = req.dbUser.name;
      rq.qrDeliveredAt = now;
      rq.timeline.push({
        status: 'Tamamlandı',
        note: `Evrak / Malzeme QR (${token.code}) ile teslim edildi.`,
        actorName: req.dbUser.name,
        timestamp: now,
      });
      actionTitle = 'Talep / Evrak QR Teslimi Tamamlandı';
      actionDetail = `${rq.title} (${rq.requesterName}) teslim edildi olarak kapatıldı.`;
    }
    redirectUrl = '/requests';
  }

  token.verifications.unshift({
    userId: req.dbUser.id,
    userName: req.dbUser.name,
    userTitle: req.user.title,
    timestamp: now,
    actionSummary: actionTitle,
  });

  broadcastSync(
    {
      kind: 'info',
      title: actionTitle,
      body: `${req.dbUser.name} • ${token.label}`,
    },
    req.dbUser.id
  );
  res.json({
    ok: true,
    qrToken: token,
    actionTitle,
    actionDetail,
    redirectUrl,
  });
});

// ============================================================================
// EXAM PANEL (GRANULAR + REAL-TIME SYNCED ENDPOINTS)
// ============================================================================

app.put('/api/exam-panel', requireAuth, async (req, res) => {
  if (!hasPerm(req.user, 'exams_manage')) {
    return res.status(403).json({ error: 'Sınav Panosu yönetim yetkiniz yok.' });
  }
  const { examPanel, notifyMessage } = req.body || {};
  if (!examPanel || typeof examPanel !== 'object') {
    return res.status(400).json({ error: 'Geçersiz sınav verisi.' });
  }
  db.examPanel = normalizeExamPanel(examPanel, db.bellSchedule);
  broadcastSync(
    notifyMessage
      ? {
          kind: 'info',
          title: notifyMessage,
          body: `${req.dbUser.name} tarafından güncellendi`,
        }
      : null,
    req.dbUser.id
  );
  res.json({ examPanel: db.examPanel });
});

// Teacher Self-Service & Manager Availability Endpoint
app.put('/api/exams/availability', requireAuth, (req, res) => {
  const { teacherId, unavailableKeys } = req.body || {};
  const targetId = teacherId || req.dbUser.id;
  const canManageAll = hasPerm(req.user, 'exams_manage');

  if (targetId !== req.dbUser.id && !canManageAll) {
    return res.status(403).json({ error: 'Yalnızca kendi müsaitlik tablonuzu düzenleyebilirsiniz.' });
  }
  if (!canManageAll && db.examPanel.docSettings?.availabilityLocked) {
    return res.status(403).json({ error: 'Müsaitlik bildirimi okul idaresi tarafından kilitlenmiştir.' });
  }
  if (!Array.isArray(unavailableKeys)) {
    return res.status(400).json({ error: 'Geçersiz müsaitlik verisi.' });
  }

  db.examPanel.availability = {
    ...(db.examPanel.availability || {}),
    [targetId]: unavailableKeys.map(String),
  };
  broadcastSync(null, req.dbUser.id);
  res.json({ availability: db.examPanel.availability });
});

// 5-Stage Tracking Endpoint (open to managers AND teachers assigned to that exam/course)
app.patch('/api/exams/slots/:slotId/tracking', requireAuth, (req, res) => {
  const slot = (db.examPanel.slots || []).find((s) => s.id === req.params.slotId);
  if (!slot) return res.status(404).json({ error: 'Sınav oturumu bulunamadı.' });

  const course = (db.examPanel.courses || []).find((c) => c.id === slot.courseId);
  const canManageAll = hasPerm(req.user, 'exams_manage');
  const isInvolvedTeacher =
    course?.ownerTeacherId === req.dbUser.id ||
    (course?.teacherIds || []).includes(req.dbUser.id) ||
    (slot.invigilatorIds || []).includes(req.dbUser.id);

  if (!canManageAll && !isInvolvedTeacher) {
    return res.status(403).json({ error: 'Bu sınavın evrak/not durumunu güncelleme yetkiniz yok.' });
  }

  const { flagsPatch, trackingStatus } = req.body || {};
  const currentFlags = deriveTrackingFromStatus(slot.trackingStatus, slot.trackingFlags);
  if (flagsPatch && typeof flagsPatch === 'object') {
    const nextFlags = {
      ...currentFlags,
      ...flagsPatch,
      updatedAt: new Date().toISOString(),
    };
    slot.trackingFlags = nextFlags;
    slot.trackingStatus = deriveStatusFromFlags(nextFlags);
  } else if (trackingStatus) {
    slot.trackingStatus = trackingStatus;
    slot.trackingFlags = {
      ...deriveTrackingFromStatus(trackingStatus),
      updatedAt: new Date().toISOString(),
    };
  }

  broadcastSync(null, req.dbUser.id);
  res.json({ slot });
});

// Publish Term & Push Notify Involved Teachers
app.post('/api/exams/terms/:termId/publish', requireAuth, async (req, res) => {
  if (!hasPerm(req.user, 'exams_manage')) {
    return res.status(403).json({ error: 'Sınav programını yayınlama yetkiniz yok.' });
  }
  const term = (db.examPanel.terms || []).find((t) => t.id === req.params.termId);
  if (!term) return res.status(404).json({ error: 'Sınav dönemi bulunamadı.' });

  term.status = 'published';
  term.publishedAt = new Date().toISOString();
  if (!term.publicCode) term.publicCode = generatePublicCode();

  const termSlots = (db.examPanel.slots || []).filter((s) => !s.termId || s.termId === term.id);
  const notifyTeacherIds = new Set();
  termSlots.forEach((s) => {
    (s.invigilatorIds || []).forEach((id) => notifyTeacherIds.add(id));
    const c = (db.examPanel.courses || []).find((x) => x.id === s.courseId);
    if (c?.ownerTeacherId) notifyTeacherIds.add(c.ownerTeacherId);
    (c?.teacherIds || []).forEach((id) => notifyTeacherIds.add(id));
  });

  broadcastSync(
    {
      kind: 'info',
      title: `Sınav Programı Yayınlandı (${term.versionLabel})`,
      body: term.title,
    },
    req.dbUser.id
  );

  const pushTargets = Array.from(notifyTeacherIds).filter((id) => id !== req.dbUser.id);
  if (pushTargets.length > 0) {
    await sendWebPush(pushTargets, {
      title: 'Sınav & Gözetmenlik Programı Yayınlandı',
      body: `${term.title} (${term.versionLabel}) — Görevlerinizi görüntüleyin.`,
      url: '/exams',
    });
  }

  res.json({ term, examPanel: db.examPanel });
});

// 1-Click Ecosystem Sync: Pull Classes, Rooms, and Courses from Weekly Lesson Schedule
app.post('/api/exams/sync-from-schedule', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'exams_manage')) {
    return res.status(403).json({ error: 'Yetkiniz yok.' });
  }
  const panel = normalizeExamPanel(db.examPanel, db.bellSchedule);
  let addedClasses = 0;
  let addedRooms = 0;
  let addedCourses = 0;

  const classMap = new Map(panel.classes.map((c) => [c.name.toLocaleLowerCase('tr-TR'), c]));
  const roomMap = new Map(panel.rooms.map((r) => [r.name.toLocaleLowerCase('tr-TR'), r]));

  for (const les of db.lessons) {
    const clsName = String(les.className || '').trim();
    if (clsName && !classMap.has(clsName.toLocaleLowerCase('tr-TR'))) {
      const gradeMatch = clsName.match(/^([5678])/);
      const grade = gradeMatch ? `${gradeMatch[1]}. Sınıf` : '8. Sınıf';
      const newCls = {
        id: uid('ec'),
        name: clsName,
        grade,
        studentCount: 28,
        homeroomName: les.room && les.room !== '-' ? les.room : undefined,
      };
      panel.classes.push(newCls);
      classMap.set(clsName.toLocaleLowerCase('tr-TR'), newCls);
      addedClasses++;
    }

    const rmRaw = String(les.room || '').trim();
    if (rmRaw && rmRaw !== '-') {
      const rmLabel = rmRaw.toLowerCase().startsWith('salon') || rmRaw.toLowerCase().startsWith('derslik')
        ? rmRaw
        : `Derslik ${rmRaw}`;
      if (!roomMap.has(rmLabel.toLocaleLowerCase('tr-TR'))) {
        const floor = rmRaw.startsWith('2') ? '2. Kat' : rmRaw.startsWith('1') ? '1. Kat' : 'Zemin Kat';
        const newRm = {
          id: uid('er'),
          code: rmRaw.toUpperCase(),
          name: rmLabel,
          normalCapacity: 30,
          examCapacity: 20,
          rows: 5,
          cols: 4,
          floor,
          features: ['Akıllı Tahta'],
          active: true,
        };
        panel.rooms.push(newRm);
        roomMap.set(rmLabel.toLocaleLowerCase('tr-TR'), newRm);
        addedRooms++;
      }
    }
  }

  // Group subjects by grade + subject name for Ortak Sınav courses
  const subjectBuckets = new Map();
  for (const les of db.lessons) {
    const subj = String(les.subject || '').trim();
    const cls = classMap.get(String(les.className || '').trim().toLocaleLowerCase('tr-TR'));
    if (!subj || !cls) continue;
    const key = `${cls.grade}|${subj.toLocaleLowerCase('tr-TR')}`;
    const entry = subjectBuckets.get(key) || {
      grade: cls.grade,
      subject: subj,
      classIds: new Set(),
      teacherIds: new Set(),
    };
    entry.classIds.add(cls.id);
    if (les.teacherId) entry.teacherIds.add(les.teacherId);
    subjectBuckets.set(key, entry);
  }

  for (const entry of subjectBuckets.values()) {
    const exists = panel.courses.some(
      (k) =>
        k.name.toLocaleLowerCase('tr-TR') === entry.subject.toLocaleLowerCase('tr-TR') &&
        (k.grade === entry.grade ||
          (Array.isArray(k.classIds) && k.classIds.some((cid) => entry.classIds.has(cid))))
    );
    if (!exists) {
      const classIds = Array.from(entry.classIds);
      const teacherIds = Array.from(entry.teacherIds);
      const studentCount = panel.classes
        .filter((c) => classIds.includes(c.id))
        .reduce((s, c) => s + c.studentCount, 0);
      const gradeNum = entry.grade[0] || '8';
      panel.courses.push({
        id: uid('ek'),
        code: `${entry.subject.slice(0, 3).toLocaleUpperCase('tr-TR')}-${gradeNum}`,
        name: entry.subject,
        grade: entry.grade,
        classIds,
        commonGroup: classIds.length > 1 ? `${entry.grade} Ortak` : undefined,
        durationMin: 40,
        studentCount: studentCount || 28,
        ownerTeacherId: teacherIds[0],
        teacherIds,
        deliveryMode: 'standard',
      });
      addedCourses++;
    }
  }

  db.examPanel = normalizeExamPanel(panel, db.bellSchedule);
  broadcastSync(
    {
      kind: 'info',
      title: 'Ders programından sınav verileri çekildi',
      body: `+${addedClasses} şube, +${addedRooms} derslik, +${addedCourses} sınav dersi`,
    },
    req.dbUser.id
  );
  res.json({ addedClasses, addedRooms, addedCourses, examPanel: db.examPanel });
});

// Serve built Vite SPA in production (supports /p/:publicCode & all client routes)
const DIST_DIR = path.join(__dirname, '..', 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Turgut Ozal API listening on http://127.0.0.1:${PORT}`);
});
