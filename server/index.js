import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import webpush from 'web-push';
import { SchoolSqliteStorage } from './storage.js';
import {
  DEFAULT_BELL_CONFIG,
  DEFAULT_MORNING_BELLS,
  ensureEcosystemCollections,
  inferShiftFromClassName,
  isPdrAuthorizedUser,
  registerEcosystemRoutes,
} from './ecosystemRoutes.js';
import {
  ensureProDefaults,
  projectProState,
  registerProModulesRoutes,
} from './proModulesRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3002);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const VAPID_PATH = path.join(DATA_DIR, 'vapid.json');
const SECRET_PATH = path.join(DATA_DIR, 'secret.key');

fs.mkdirSync(DATA_DIR, { recursive: true });
const storage = new SchoolSqliteStorage(DATA_DIR);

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

function verifyPasswordAsync(password, stored) {
  return new Promise((resolve) => {
    if (typeof password !== 'string' || !stored || !stored.includes(':')) return resolve(false);
    const [salt, key] = stored.split(':');
    crypto.scrypt(password, salt, 64, (err, derived) => {
      if (err) return resolve(false);
      const keyBuf = Buffer.from(key, 'hex');
      if (derived.length !== keyBuf.length) return resolve(false);
      try {
        resolve(crypto.timingSafeEqual(derived, keyBuf));
      } catch {
        resolve(false);
      }
    });
  });
}

function validateStrongPassword(raw) {
  const nextPw = String(raw || '').trim();
  const hasUpper = /[A-ZÇĞİÖŞÜ]/.test(nextPw);
  const hasLower = /[a-zçğıöşü]/.test(nextPw);
  const hasDigit = /\d/.test(nextPw);
  if (nextPw.length < 8 || !hasUpper || !hasLower || !hasDigit) {
    return {
      ok: false,
      error:
        'Şifre en az 8 karakter olmalı; en az 1 büyük harf, 1 küçük harf ve 1 rakam içermelidir.',
    };
  }
  return { ok: true, value: nextPw };
}

// Strict safe MIME allowlist for attachments (blocks HTML, SVG, XHTML, JS)
const ALLOWED_ATTACHMENT_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

function sanitizeAttachmentDataUrl(rawUrl, maxLen = 5_200_000) {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0 || rawUrl.length > maxLen) {
    return { dataUrl: undefined, mime: undefined };
  }
  const match = rawUrl.match(/^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return { dataUrl: undefined, mime: undefined };
  const mime = match[1].toLowerCase();
  if (!ALLOWED_ATTACHMENT_MIMES.has(mime)) {
    return { dataUrl: undefined, mime: undefined, rejected: true };
  }
  return { dataUrl: rawUrl, mime };
}

function sanitizePhotoDataUrl(rawUrl, maxLen = 3_200_000) {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0 || rawUrl.length > maxLen) {
    return undefined;
  }
  const match = rawUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  return match ? rawUrl : undefined;
}

// Turkey (Europe/Istanbul, UTC+3) safe date & 24h time helpers
function getTurkeyDateIso(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function getTurkeyTimeHHMM(date = new Date()) {
  const parts = new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const hh = parts.find((p) => p.type === 'hour')?.value || '00';
  const mm = parts.find((p) => p.type === 'minute')?.value || '00';
  return `${hh.padStart(2, '0')}:${mm.padStart(2, '0')}`;
}

// Lightweight in-memory sliding-window rate limiter
function createRateLimiter({ windowMs, max, message }) {
  const hits = new Map();
  setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [k, arr] of hits.entries()) {
      const kept = arr.filter((t) => t > cutoff);
      if (kept.length === 0) hits.delete(k);
      else hits.set(k, kept);
    }
  }, Math.max(30000, windowMs)).unref?.();

  return (req, res, next) => {
    const ip =
      String(req.headers['x-forwarded-for'] || '')
        .split(',')[0]
        .trim() ||
      req.socket?.remoteAddress ||
      'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;
    const arr = (hits.get(ip) || []).filter((t) => t > cutoff);
    if (arr.length >= max) {
      return res.status(429).json({
        error: message || 'Çok fazla deneme yaptınız. Lütfen biraz bekleyip tekrar deneyin.',
      });
    }
    arr.push(now);
    hits.set(ip, arr);
    next();
  };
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
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;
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
    'pdr_manage',
    'library_manage',
    'ek_ders_manage',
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
    'library_manage',
    'ek_ders_manage',
  ],
  teacher: [],
  staff: [],
  parent: [],
};

const DEFAULT_BELL_SCHEDULE = DEFAULT_MORNING_BELLS;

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
      roomStatuses:
        existingFlags.roomStatuses && typeof existingFlags.roomStatuses === 'object'
          ? { ...existingFlags.roomStatuses }
          : undefined,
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
function resolveInitialAdminPassword() {
  if (process.env.INITIAL_ADMIN_PASSWORD && process.env.INITIAL_ADMIN_PASSWORD.trim().length >= 8) {
    return process.env.INITIAL_ADMIN_PASSWORD.trim();
  }
  const generated = `TOO-${crypto.randomBytes(6).toString('base64url')}9aA`;
  console.warn(
    `[BOOTSTRAP] İlk kurulum SuperAdmin geçici şifresi üretildi (sayinenes66123@gmail.com): ${generated}`
  );
  return generated;
}

function createFreshProductionDb() {
  return {
    revision: 1,
    users: [
      {
        id: 'u-master-admin',
        name: 'Muhammed Enes Sayın',
        email: 'sayinenes66123@gmail.com',
        passwordHash: hashPassword(resolveInitialAdminPassword()),
        tokenVersion: 1,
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
  const loaded = storage.loadState();
  if (loaded.data && typeof loaded.data === 'object') {
    const parsed = loaded.data;

    // Ensure master admin keeps principal base role & tokenVersion in DB (never overwrite passwordHash!)
    parsed.users = (parsed.users || []).map((u) => {
      const normBr = normalizeBranchesInput(u.branches, u.branch);
      const tokenVersion = Number(u.tokenVersion) || 1;
      if (u.email?.toLowerCase() === 'sayinenes66123@gmail.com') {
        return {
          ...u,
          ...normBr,
          tokenVersion,
          role: 'principal',
          isSuperAdmin: true,
          canInvigilate: u.canInvigilate ?? false,
          maxDailyExams: u.maxDailyExams ?? 2,
        };
      }
      return {
        ...u,
        ...normBr,
        tokenVersion,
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
          readRoles:
            Array.isArray(c.readRoles) && c.readRoles.length > 0
              ? c.readRoles
              : ['principal', 'admin', 'teacher', 'staff'],
          writeRoles:
            Array.isArray(c.writeRoles) && c.writeRoles.length > 0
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
    ensureEcosystemCollections(parsed);
    ensureProDefaults(parsed);
    storage.saveState(parsed);
    return parsed;
  }

  const fresh = ensureEcosystemCollections(createFreshProductionDb());
  ensureProDefaults(fresh);
  storage.saveState(fresh);
  return fresh;
}

function persistDb(data = db) {
  storage.saveState(data);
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

function isAnnouncementVisibleForSession(ann, sessionUser) {
  if (!sessionUser) return false;
  if (sessionUser.role === 'principal' || sessionUser.role === 'admin') return true;
  if (ann.authorId === sessionUser.id) return true;
  if (Array.isArray(ann.targetUserIds) && ann.targetUserIds.length > 0) {
    if (ann.targetUserIds.includes(sessionUser.id)) return true;
  }
  if (ann.audience === 'all') return true;
  if (ann.audience === 'admin') return false;
  if (ann.audience === 'teachers') return sessionUser.role === 'teacher';
  if (ann.audience === 'staff') return sessionUser.role === 'staff';
  if (ann.audience === 'department') {
    if (sessionUser.role !== 'teacher') return false;
    const normDept = ann.departmentName ? String(ann.departmentName).trim().toLocaleLowerCase('tr-TR') : '';
    if (!normDept || normDept === 'genel zümre') return true;
    const brList =
      Array.isArray(sessionUser.branches) && sessionUser.branches.length > 0
        ? sessionUser.branches
        : sessionUser.branch
        ? [sessionUser.branch]
        : [];
    return brList.some((b) => {
      const nb = String(b).toLocaleLowerCase('tr-TR');
      return normDept.includes(nb) || nb.includes(normDept);
    });
  }
  return false;
}

function getPublicState(sessionUser = null) {
  const role = sessionUser?.role || 'staff';
  const userId = sessionUser?.id || '';
  const canSeeStudents = isAcademicStaffRole(role);
  const canReviewRequests = sessionUser ? hasPerm(sessionUser, 'requests_review') : false;
  const canManageQr =
    sessionUser && (hasPerm(sessionUser, 'qr_manage') || role === 'principal' || role === 'admin');
  const isMemur = role === 'staff' && sessionUser?.staffType === 'memur';

  const meetingsProjected = canSeeStudents
    ? db.meetings
    : db.meetings.map((m) => ({ ...m, studentNotes: [] }));

  const announcementsProjected = sessionUser
    ? db.announcements.filter((a) => isAnnouncementVisibleForSession(a, sessionUser))
    : [];

  const requestsProjected = sessionUser
    ? db.requests.filter((r) => {
        if (canReviewRequests) return true;
        if (r.requesterId === userId) return true;
        // Memur can see approved photocopy requests for QR delivery fulfillment
        if (isMemur && r.type === 'fotokopi' && (r.status === 'Onaylandı' || r.status === 'Tamamlandı')) {
          return true;
        }
        return false;
      })
    : [];

  const channelsProjected = sessionUser
    ? db.channels.filter((ch) => canUserReadChannel(ch, sessionUser))
    : [];

  const qrTokensProjected = canManageQr
    ? db.qrTokens
    : db.qrTokens.filter(
        (q) =>
          q.createdById === userId ||
          q.kind === 'task_report_location' ||
          (q.kind === 'visitor_pass' && role === 'staff' && sessionUser?.staffType === 'guvenlik')
      );

  const examPanelProjected = canSeeStudents
    ? db.examPanel
    : {
        ...db.examPanel,
        terms: [],
        courses: [],
        slots: [],
        availability: {},
      };

  const canAccessPdr = sessionUser ? isPdrAuthorizedUser(sessionUser, db.rolePermissions) : false;
  const isSecurityOrSafety =
    (role === 'staff' && sessionUser?.staffType === 'guvenlik') ||
    (sessionUser ? hasPerm(sessionUser, 'safety_manage') : false);

  const pdrReferralsProjected = canAccessPdr
    ? db.pdrReferrals || []
    : canSeeStudents
    ? (db.pdrReferrals || []).filter((r) => r.referrerId === userId)
    : [];

  const pdrSessionsProjected = canAccessPdr ? db.pdrSessions || [] : [];

  const parentAppointmentsProjected =
    role === 'principal' || role === 'admin' || isSecurityOrSafety
      ? db.parentAppointments || []
      : role === 'teacher'
      ? (db.parentAppointments || []).filter((a) => a.teacherId === userId)
      : [];

  const pollsProjected = sessionUser
    ? (db.polls || []).filter((p) => isAnnouncementVisibleForSession({ ...p, readBy: [], targetUserIds: [] }, sessionUser))
    : [];

  return {
    revision: db.revision,
    users: db.users.map(sanitizeUser),
    rolePermissions: db.rolePermissions,
    bellSchedule: db.bellSchedule,
    bellConfig: db.bellConfig || DEFAULT_BELL_CONFIG,
    announcements: announcementsProjected,
    lessons: db.lessons,
    duties: db.duties,
    dutyLogs: db.dutyLogs,
    dykCourses: db.dykCourses,
    workOrders: db.workOrders,
    requests: requestsProjected,
    meetings: meetingsProjected,
    safetyAlerts: db.safetyAlerts,
    visitors: db.visitors,
    channels: channelsProjected,
    qrTokens: qrTokensProjected,
    examPanel: examPanelProjected,
    students: canSeeStudents ? db.students : [],
    attendanceRecords: canSeeStudents ? db.attendanceRecords : [],
    studentLogs: canSeeStudents ? db.studentLogs : [],
    scheduleStudio: db.scheduleStudio,
    // 16-Module Ecosystem Collections (Strict KVKK Projections)
    facilities: db.facilities || [],
    reservations: db.reservations || [],
    cleanlinessScores: db.cleanlinessScores || [],
    cleaningChecks: db.cleaningChecks || [],
    libraryBooks: db.libraryBooks || [],
    libraryLoans: canSeeStudents || (sessionUser && hasPerm(sessionUser, 'library_manage')) ? db.libraryLoans || [] : [],
    preschoolMenus: db.preschoolMenus || [],
    preschoolPickups: canSeeStudents || isSecurityOrSafety ? db.preschoolPickups || [] : [],
    bepPlans: canSeeStudents ? db.bepPlans || [] : [],
    ekDersAdjustments:
      role === 'principal' || role === 'admin' || (sessionUser && hasPerm(sessionUser, 'ek_ders_manage'))
        ? db.ekDersAdjustments || []
        : [],
    teacherOfficeHours: db.teacherOfficeHours || [],
    parentAppointments: parentAppointmentsProjected,
    pdrReferrals: pdrReferralsProjected,
    pdrSessions: pdrSessionsProjected,
    committees: db.committees || [],
    specialDays: db.specialDays || [],
    lgsTrials: canSeeStudents ? db.lgsTrials || [] : [],
    dutyStudents: canSeeStudents || isSecurityOrSafety ? db.dutyStudents || [] : [],
    schoolBuses: canSeeStudents || isSecurityOrSafety ? db.schoolBuses || [] : [],
    polls: pollsProjected,
    parentAccessCodes: canSeeStudents ? db.parentAccessCodes || [] : [],
    ...projectProState(db, sessionUser, {
      canSeeStudents,
      isManager: role === 'principal' || role === 'admin',
      isSecurityOrSafety,
      canAccessPdrVault: canAccessPdr,
    }),
  };
}

// SSE Connected Clients
const sseClients = new Set();
const MAX_SSE_CLIENTS_PER_USER = 6;

function cleanupSseClient(client) {
  if (client.keepAlive) {
    clearInterval(client.keepAlive);
    client.keepAlive = null;
  }
  sseClients.delete(client);
  try {
    if (!client.res.writableEnded && !client.res.destroyed) {
      client.res.end();
    }
  } catch {
    // ignore
  }
}

function disconnectUserSse(userId) {
  for (const client of Array.from(sseClients)) {
    if (client.userId === userId) {
      cleanupSseClient(client);
    }
  }
}

function safeSseWrite(client, dataLine) {
  if (client.res.writableEnded || client.res.destroyed) {
    cleanupSseClient(client);
    return;
  }
  try {
    const ok = client.res.write(dataLine);
    if (!ok) {
      client.backpressureCount = (client.backpressureCount || 0) + 1;
      if (client.backpressureCount > 12) {
        cleanupSseClient(client);
      }
    } else {
      client.backpressureCount = 0;
    }
  } catch {
    cleanupSseClient(client);
  }
}

function broadcastSync(eventPayload = null, actorId = null, options = {}) {
  db.revision = (db.revision || 0) + 1;
  persistDb();

  const { targetUserIds = null, academicOnly = false, eventFilter = null } = options || {};

  for (const client of Array.from(sseClients)) {
    const dbUser = db.users.find((u) => u.id === client.userId && u.active);
    if (!dbUser || (Number(dbUser.tokenVersion) || 1) !== (Number(client.tokenVersion) || 1)) {
      cleanupSseClient(client);
      continue;
    }
    const freshSessionUser = projectSessionUser(dbUser, client.tokenPayload);
    client.sessionUser = freshSessionUser;
    client.role = freshSessionUser.role;

    let visibleEvent = eventPayload;
    if (visibleEvent) {
      if (academicOnly && !isAcademicStaffRole(freshSessionUser.role)) {
        visibleEvent = null;
      } else if (Array.isArray(targetUserIds) && !targetUserIds.includes(client.userId)) {
        visibleEvent = null;
      } else if (typeof eventFilter === 'function' && !eventFilter(freshSessionUser)) {
        visibleEvent = null;
      }
    }

    const payload = JSON.stringify({
      type: 'sync',
      revision: db.revision,
      actorId,
      event: visibleEvent,
      state: getPublicState(freshSessionUser),
    });
    safeSseWrite(client, `data: ${payload}\n\n`);
  }
}

function broadcastEphemeral(payload, excludeUserId = null, filterFn = null) {
  const msg = JSON.stringify(payload);
  for (const client of Array.from(sseClients)) {
    if (excludeUserId && client.userId === excludeUserId) continue;
    if (typeof filterFn === 'function' && (!client.sessionUser || !filterFn(client.sessionUser))) {
      continue;
    }
    safeSseWrite(client, `data: ${msg}\n\n`);
  }
}

// Ultra-low-latency (~300 byte) chat delta broadcast so messages & edits land in <50ms
function broadcastChatDelta(payload, filterFn = null) {
  db.revision = (db.revision || 0) + 1;
  persistDb();
  const packet = JSON.stringify({
    ...payload,
    revision: db.revision,
  });
  for (const client of Array.from(sseClients)) {
    const dbUser = db.users.find((u) => u.id === client.userId && u.active);
    if (!dbUser || (Number(dbUser.tokenVersion) || 1) !== (Number(client.tokenVersion) || 1)) {
      cleanupSseClient(client);
      continue;
    }
    const freshSessionUser = projectSessionUser(dbUser, client.tokenPayload);
    client.sessionUser = freshSessionUser;
    client.role = freshSessionUser.role;
    if (typeof filterFn === 'function' && !filterFn(freshSessionUser)) {
      continue;
    }
    safeSseWrite(client, `data: ${packet}\n\n`);
  }
}

async function sendWebPush(targetUserIds, payload) {
  if (!db.pushSubscriptions.length) return { sent: 0, failed: 0 };
  const activeUserIds = new Set(db.users.filter((u) => u.active).map((u) => u.id));
  const targets = db.pushSubscriptions.filter((s) => {
    if (!activeUserIds.has(s.userId)) return false;
    if (Array.isArray(targetUserIds)) return targetUserIds.includes(s.userId);
    return true;
  });

  if (!targets.length) return { sent: 0, failed: 0 };

  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || '/',
    urgent: Boolean(payload.urgent),
    kind: payload.kind || (payload.urgent ? 'urgent' : 'normal'),
    channelId: payload.channelId || undefined,
    timestamp: Date.now(),
  });

  const isMessage = typeof payload.url === 'string' && payload.url.startsWith('/messages');
  const pushOptions = {
    TTL: payload.urgent ? 3600 : 86400,
    urgency: payload.urgent || isMessage ? 'high' : 'normal',
    timeout: 12000,
  };

  const staleEndpoints = new Set();
  let sent = 0;
  let failed = 0;
  await Promise.all(
    targets.map(async (sub) => {
      try {
        await webpush.sendNotification(sub.subscription, body, pushOptions);
        sent++;
      } catch (err) {
        failed++;
        const code = err?.statusCode;
        if (code === 401 || code === 403 || code === 404 || code === 410) {
          staleEndpoints.add(sub.subscription.endpoint);
        } else {
          console.warn('[WebPush] Send failed:', code || err?.message);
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
  return { sent, failed };
}

// Non-blocking Web Push dispatcher so HTTP API responses never stall on slow FCM/APNs endpoints
function queueWebPush(targetUserIds, payload) {
  sendWebPush(targetUserIds, payload).catch((err) => {
    console.warn('[WebPush] Background dispatch error:', err?.message);
  });
}

// Express App
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const allowedOrigins = new Set([
  'https://turgutozal.duckdns.org',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  ...(process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
    : []),
]);

app.use(
  cors({
    origin(origin, cb) {
      if (!origin || allowedOrigins.has(origin)) return cb(null, true);
      return cb(null, false);
    },
    credentials: false,
  })
);
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  next();
});
app.use(express.json({ limit: '10mb' }));

const loginLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 25,
  message: 'Çok fazla giriş denemesi. Lütfen birkaç dakika bekleyip tekrar deneyin.',
});
const passwordLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 15,
  message: 'Çok fazla şifre değişikliği denemesi. Lütfen birkaç dakika sonra tekrar deneyin.',
});
const qrVerifyLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 45,
  message: 'Çok sık QR doğrulama isteği gönderildi. Lütfen kısa bir süre bekleyin.',
});

// Auth Middleware
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  // Query-string token is ONLY allowed for EventSource (/api/events)
  const queryToken = req.path === '/api/events' && typeof req.query.token === 'string' ? req.query.token : null;
  const token = bearer || queryToken;
  const payload = verifyToken(token);
  if (!payload) return res.status(401).json({ error: 'Oturum geçersiz veya süresi dolmuş.' });
  const dbUser = db.users.find((u) => u.id === payload.userId && u.active);
  if (!dbUser) return res.status(401).json({ error: 'Kullanıcı aktif değil.' });
  const currentVersion = Number(dbUser.tokenVersion) || 1;
  if (payload.tokenVersion && Number(payload.tokenVersion) !== currentVersion) {
    return res.status(401).json({ error: 'Oturumunuz güvenlik nedeniyle sonlandırıldı. Lütfen tekrar giriş yapın.' });
  }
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
  const publishedTerms = (panel.terms || []).filter((t) => t.status === 'published');
  const term =
    publishedTerms.find((t) => String(t.publicCode || '').toUpperCase() === code) ||
    (code === 'AKTIF'
      ? publishedTerms.find((t) => t.id === panel.activeTermId) || publishedTerms[0]
      : null);

  if (!term) {
    return res.status(404).json({ error: 'Yayınlanmış aktif bir sınav takvimi bulunamadı.' });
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

// Login (rate-limited, async scrypt, constant generic error against user enumeration)
app.post('/api/auth/login', loginLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  const normalized = String(email || '').trim().toLowerCase();
  const user = db.users.find(
    (u) => u.email.toLowerCase() === normalized && u.active && u.role !== 'parent'
  );
  if (!user) {
    return res.status(401).json({ error: 'E-posta veya şifre hatalı. Lütfen kontrol edip tekrar deneyin.' });
  }
  const ok = await verifyPasswordAsync(String(password || ''), user.passwordHash);
  if (!ok) {
    return res.status(401).json({ error: 'E-posta veya şifre hatalı. Lütfen kontrol edip tekrar deneyin.' });
  }
  const tokenVersion = Number(user.tokenVersion) || 1;
  const token = signToken({ userId: user.id, activeRole: user.role, tokenVersion });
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
  const tokenVersion = Number(req.dbUser.tokenVersion) || 1;
  const payload = { userId: req.dbUser.id, activeRole: role, activeStaffType, tokenVersion };
  const token = signToken(payload);
  const projectedUser = projectSessionUser(req.dbUser, payload);
  res.json({
    token,
    user: projectedUser,
    state: getPublicState(projectedUser),
  });
});

// Self-service Password Change (revokes all other sessions via tokenVersion bump)
app.post('/api/auth/change-password', requireAuth, passwordLimiter, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Mevcut şifre ve yeni şifre gereklidir.' });
  }
  const ok = await verifyPasswordAsync(String(currentPassword), req.dbUser.passwordHash);
  if (!ok) {
    return res.status(400).json({ error: 'Mevcut şifreniz hatalı.' });
  }
  const pwCheck = validateStrongPassword(newPassword);
  if (!pwCheck.ok) {
    return res.status(400).json({ error: pwCheck.error });
  }
  req.dbUser.passwordHash = hashPassword(pwCheck.value);
  req.dbUser.tokenVersion = (Number(req.dbUser.tokenVersion) || 1) + 1;
  persistDb();
  disconnectUserSse(req.dbUser.id);
  const nextPayload = {
    userId: req.dbUser.id,
    activeRole: req.tokenPayload.activeRole || req.dbUser.role,
    activeStaffType: req.tokenPayload.activeStaffType,
    tokenVersion: req.dbUser.tokenVersion,
  };
  const freshToken = signToken(nextPayload);
  res.json({ ok: true, token: freshToken });
});

// Explicit Logout (removes optional push endpoint and disconnects SSE)
app.post('/api/auth/logout', requireAuth, (req, res) => {
  const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : null;
  if (endpoint) {
    db.pushSubscriptions = db.pushSubscriptions.filter(
      (s) => !(s.userId === req.dbUser.id && s.subscription?.endpoint === endpoint)
    );
    persistDb();
  }
  res.json({ ok: true });
});

// Get full state
app.get('/api/state', requireAuth, (req, res) => {
  res.json({ user: req.user, state: getPublicState(req.user) });
});

// Real-Time SSE stream
app.get('/api/events', requireAuth, (req, res) => {
  // Limit concurrent SSE streams per user to prevent memory exhaustion
  const userStreams = Array.from(sseClients).filter((c) => c.userId === req.dbUser.id);
  if (userStreams.length >= MAX_SSE_CLIENTS_PER_USER) {
    cleanupSseClient(userStreams[0]);
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Content-Encoding', 'identity');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  req.socket?.setNoDelay?.(true);
  res.flushHeaders?.();

  const client = {
    res,
    userId: req.dbUser.id,
    role: req.user.role,
    sessionUser: req.user,
    tokenPayload: req.tokenPayload,
    tokenVersion: Number(req.dbUser.tokenVersion) || 1,
    keepAlive: null,
    backpressureCount: 0,
  };
  sseClients.add(client);

  // 2KB comment preamble forces HTTP/reverse/carrier proxies to flush SSE immediately
  safeSseWrite(client, `: ${' '.repeat(2048)}\n\n`);
  safeSseWrite(client, `data: ${JSON.stringify({ type: 'connected', revision: db.revision })}\n\n`);

  client.keepAlive = setInterval(() => {
    safeSseWrite(client, ': ping\n\n');
  }, 25000);

  req.on('close', () => cleanupSseClient(client));
  res.on('error', () => cleanupSseClient(client));
});

// === WEB PUSH ENDPOINTS ===
app.get('/api/push/public-key', requireAuth, (_req, res) => {
  res.json({ publicKey: VAPID_KEYS.publicKey });
});

app.post('/api/push/subscribe', requireAuth, (req, res) => {
  const { subscription } = req.body || {};
  const endpoint = typeof subscription?.endpoint === 'string' ? subscription.endpoint : '';
  const hasKeys =
    subscription?.keys &&
    typeof subscription.keys.p256dh === 'string' &&
    subscription.keys.p256dh.length > 10 &&
    typeof subscription.keys.auth === 'string' &&
    subscription.keys.auth.length > 5;
  if (!endpoint.startsWith('https://') || !hasKeys) {
    return res.status(400).json({ error: 'Geçersiz bildirim aboneliği.' });
  }
  db.pushSubscriptions = db.pushSubscriptions.filter(
    (s) => s.subscription?.endpoint !== endpoint
  );
  db.pushSubscriptions.push({
    userId: req.dbUser.id,
    subscription: {
      endpoint,
      keys: {
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
      },
    },
    createdAt: new Date().toISOString(),
  });
  persistDb();
  res.json({ ok: true });
});

app.post('/api/push/unsubscribe', requireAuth, (req, res) => {
  const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : null;
  if (endpoint) {
    db.pushSubscriptions = db.pushSubscriptions.filter(
      (s) => !(s.userId === req.dbUser.id && s.subscription?.endpoint === endpoint)
    );
  } else {
    db.pushSubscriptions = db.pushSubscriptions.filter((s) => s.userId !== req.dbUser.id);
  }
  persistDb();
  res.json({ ok: true });
});

app.post('/api/push/test', requireAuth, async (req, res) => {
  const result = await sendWebPush([req.dbUser.id], {
    title: 'Turgut Özal Ortaokulu',
    body: 'Anlık bildirim bağlantınız başarıyla doğrulandı.',
    url: '/settings',
  });
  if (result.sent === 0) {
    return res.status(400).json({
      error: 'Bu hesapta aktif bildirim aboneliği bulunamadı veya gönderim başarısız oldu. Lütfen bildirimleri yeniden etkinleştirin.',
    });
  }
  res.json({ ok: true, sent: result.sent });
});

// === STAFF & DYNAMIC RBAC / RESPONSIBILITY MANAGEMENT ===
const VALID_STAFF_ROLES = new Set(['principal', 'admin', 'teacher', 'staff']);
const VALID_PERMISSIONS = new Set(DEFAULT_ROLE_PERMISSIONS.principal);

function isPrincipalActor(req) {
  return req.user.role === 'principal' || (req.dbUser.isSuperAdmin && !req.user.inPerspectivePreview);
}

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
  if (!VALID_STAFF_ROLES.has(role)) {
    return res.status(400).json({ error: 'Geçersiz personel rolü.' });
  }
  if (role === 'principal' && !isPrincipalActor(req)) {
    return res.status(403).json({ error: 'Okul Müdürü rolü yalnızca Okul Müdürü tarafından atanabilir.' });
  }
  const pwCheck = validateStrongPassword(password);
  if (!pwCheck.ok) {
    return res.status(400).json({ error: pwCheck.error });
  }
  const normEmail = String(email).trim().toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === normEmail)) {
    return res.status(409).json({ error: 'Bu e-posta zaten kayıtlı.' });
  }
  const parts = String(name).trim().split(/\s+/);
  const initials = (parts[0]?.[0] || '') + (parts[parts.length - 1]?.[0] || '');
  const normBr = normalizeBranchesInput(branches, branch);
  const safeExtraPerms = Array.isArray(extraPermissions)
    ? extraPermissions.filter((p) => VALID_PERMISSIONS.has(p) && (isPrincipalActor(req) || p !== 'staff_manage'))
    : [];
  const newUser = {
    id: uid('u'),
    name: String(name).trim(),
    email: normEmail,
    passwordHash: hashPassword(pwCheck.value),
    tokenVersion: 1,
    role,
    staffType: role === 'staff' ? staffType || 'memur' : undefined,
    title: String(title || '').trim() || 'Personel',
    branch: normBr.branch,
    branches: normBr.branches,
    shift: shift ? String(shift).trim() : undefined,
    room: room ? String(room).trim() : undefined,
    avatarInitials: initials.toLocaleUpperCase('tr-TR') || 'TÖ',
    extraPermissions: safeExtraPerms,
    customResponsibilities: Array.isArray(customResponsibilities) ? customResponsibilities : [],
    canInvigilate: typeof canInvigilate === 'boolean' ? canInvigilate : role === 'teacher',
    exemptReason: exemptReason ? String(exemptReason).trim() : undefined,
    maxDailyExams: Math.max(1, Number(maxDailyExams) || 2),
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
  if (target.isSuperAdmin && !req.dbUser.isSuperAdmin) {
    return res.status(403).json({ error: 'Sistem yöneticisi hesabı yalnızca sistem yöneticisi tarafından düzenlenebilir.' });
  }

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

  if (password !== undefined && String(password).trim() !== '') {
    if (target.isSuperAdmin && target.id !== req.dbUser.id) {
      return res.status(403).json({ error: 'Sistem yöneticisinin şifresi değiştirilemez.' });
    }
    const pwCheck = validateStrongPassword(password);
    if (!pwCheck.ok) {
      return res.status(400).json({ error: pwCheck.error });
    }
    target.passwordHash = hashPassword(pwCheck.value);
    target.tokenVersion = (Number(target.tokenVersion) || 1) + 1;
    disconnectUserSse(target.id);
  }

  if (role !== undefined && !target.isSuperAdmin) {
    if (!VALID_STAFF_ROLES.has(role)) {
      return res.status(400).json({ error: 'Geçersiz personel rolü.' });
    }
    if (role === 'principal' && !isPrincipalActor(req)) {
      return res.status(403).json({ error: 'Okul Müdürü rolü yalnızca Okul Müdürü tarafından atanabilir.' });
    }
    target.role = role;
  }

  if (name !== undefined && String(name).trim()) {
    target.name = String(name).trim();
    const parts = target.name.split(/\s+/);
    target.avatarInitials = ((parts[0]?.[0] || '') + (parts[parts.length - 1]?.[0] || '')).toLocaleUpperCase('tr-TR') || 'TÖ';
  }
  if (staffType !== undefined || role !== undefined) {
    target.staffType = target.role === 'staff' ? (staffType || target.staffType || 'memur') : undefined;
  }
  if (title !== undefined) target.title = String(title).trim();
  if (branches !== undefined || branch !== undefined) {
    const normBr = normalizeBranchesInput(branches, branch);
    target.branches = normBr.branches;
    target.branch = normBr.branch;
  }
  if (shift !== undefined) target.shift = shift ? String(shift).trim() : undefined;
  if (room !== undefined) target.room = room ? String(room).trim() : undefined;
  if (Array.isArray(extraPermissions)) {
    target.extraPermissions = extraPermissions.filter(
      (p) => VALID_PERMISSIONS.has(p) && (isPrincipalActor(req) || p !== 'staff_manage')
    );
  }
  if (Array.isArray(customResponsibilities)) target.customResponsibilities = customResponsibilities;
  if (typeof canInvigilate === 'boolean') target.canInvigilate = canInvigilate;
  if (exemptReason !== undefined) target.exemptReason = exemptReason ? String(exemptReason).trim() : undefined;
  if (maxDailyExams !== undefined) target.maxDailyExams = Math.max(1, Number(maxDailyExams) || 2);
  if (typeof active === 'boolean' && !target.isSuperAdmin) {
    target.active = active;
    if (!active) {
      target.tokenVersion = (Number(target.tokenVersion) || 1) + 1;
      disconnectUserSse(target.id);
      db.pushSubscriptions = db.pushSubscriptions.filter((s) => s.userId !== target.id);
    }
  }
  storage.logAudit({
    actorId: req.dbUser.id,
    actorName: req.dbUser.name,
    actorRole: req.user.role,
    action: 'UPDATE',
    entityType: 'user',
    entityId: target.id,
    summary: `Personel güncellendi: ${target.name}`,
  });
  broadcastSync({ kind: 'info', title: 'Personel kaydı güncellendi', body: target.name }, req.dbUser.id);
  res.json({ user: sanitizeUser(target) });
});

app.put('/api/role-permissions', requireAuth, (req, res) => {
  if (!isPrincipalActor(req)) {
    return res.status(403).json({ error: 'Rol yetkilerini yalnızca okul müdürü düzenleyebilir.' });
  }
  const { rolePermissions } = req.body || {};
  if (!rolePermissions || typeof rolePermissions !== 'object') {
    return res.status(400).json({ error: 'Geçersiz yetki matrisi.' });
  }
  const cleanPerms = (list) =>
    Array.isArray(list) ? Array.from(new Set(list.filter((p) => VALID_PERMISSIONS.has(p)))) : [];
  db.rolePermissions = {
    principal: [...DEFAULT_ROLE_PERMISSIONS.principal],
    admin: cleanPerms(rolePermissions.admin ?? db.rolePermissions.admin),
    teacher: cleanPerms(rolePermissions.teacher ?? db.rolePermissions.teacher),
    staff: cleanPerms(rolePermissions.staff ?? db.rolePermissions.staff),
    parent: [],
  };
  storage.logAudit({
    actorId: req.dbUser.id,
    actorName: req.dbUser.name,
    actorRole: req.user.role,
    action: 'UPDATE',
    entityType: 'role_permissions',
    entityId: 'matrix',
    summary: 'Rol yetki matrisi güncellendi',
  });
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
  if (db.bellConfig) {
    db.bellConfig.morningSchedule = bellSchedule;
  }
  storage.logAudit({
    actorId: req.dbUser.id,
    actorName: req.dbUser.name,
    actorRole: req.user.role,
    action: 'UPDATE',
    entityType: 'bell_schedule',
    entityId: 'morning',
    summary: `Zil saatleri güncellendi (${bellSchedule.length} ders saati)`,
  });
  broadcastSync({ kind: 'info', title: 'Zil saatleri güncellendi' }, req.dbUser.id);
  res.json({ bellSchedule: db.bellSchedule });
});

// === ANNOUNCEMENTS ===
app.post('/api/announcements', requireAuth, (req, res) => {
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
    requiresSignature,
  } = req.body || {};
  if (!String(title || '').trim() || !String(content || '').trim()) {
    return res.status(400).json({ error: 'Başlık ve içerik zorunludur.' });
  }

  const sanitizedAtt = sanitizeAttachmentDataUrl(attachmentDataUrl);
  if (sanitizedAtt.rejected) {
    return res.status(400).json({
      error: 'Desteklenmeyen veya güvenli olmayan dosya türü. Yalnızca PDF, görsel (PNG/JPG/WEBP), Word, Excel ve TXT kabul edilir.',
    });
  }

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
    audience: ['all', 'admin', 'teachers', 'staff', 'department'].includes(audience) ? audience : 'all',
    departmentName: departmentName ? String(departmentName).trim() : undefined,
    attachmentName: sanitizedAtt.dataUrl && attachmentName ? String(attachmentName).trim() : undefined,
    attachmentDataUrl: sanitizedAtt.dataUrl,
    attachmentMime: sanitizedAtt.mime,
    authorId: req.dbUser.id,
    authorName: req.dbUser.name,
    authorTitle: req.user.title,
    createdAt: new Date().toISOString(),
    readBy: [req.dbUser.id],
    targetUserIds,
    requiresSignature: Boolean(requiresSignature),
    acknowledgedBy: requiresSignature
      ? [{ userId: req.dbUser.id, userName: req.dbUser.name, timestamp: new Date().toISOString() }]
      : [],
  };
  db.announcements.unshift(ann);
  broadcastSync(
    {
      kind: ann.priority === 'urgent' ? 'urgent' : 'info',
      title: ann.priority === 'urgent' ? `ACİL DUYURU: ${ann.title}` : `Yeni Duyuru: ${ann.title}`,
      body: ann.authorName,
    },
    req.dbUser.id,
    { targetUserIds }
  );
  queueWebPush(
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

app.patch('/api/announcements/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'announcements_create')) {
    return res.status(403).json({ error: 'Duyuru düzenleme yetkiniz yok.' });
  }
  const ann = db.announcements.find((a) => a.id === req.params.id);
  if (!ann) return res.status(404).json({ error: 'Duyuru bulunamadı.' });
  const { title, content, priority } = req.body || {};
  if (title !== undefined && String(title).trim()) ann.title = String(title).trim();
  if (content !== undefined && String(content).trim()) ann.content = String(content).trim();
  if (priority === 'urgent' || priority === 'normal') ann.priority = priority;
  ann.updatedAt = new Date().toISOString();
  broadcastSync(
    { kind: 'info', title: 'Duyuru güncellendi', body: ann.title },
    req.dbUser.id,
    { targetUserIds: ann.targetUserIds }
  );
  res.json({ announcement: ann });
});

app.post('/api/announcements/:id/read', requireAuth, (req, res) => {
  const ann = db.announcements.find((a) => a.id === req.params.id);
  if (!ann || !isAnnouncementVisibleForSession(ann, req.user)) {
    return res.status(404).json({ error: 'Duyuru bulunamadı.' });
  }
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
  const { day, period, shift, timeRange, className, subject, teacherId, room } = req.body || {};
  const cleanClass = String(className || '').trim();
  const resolvedShift =
    shift === 'afternoon' || shift === 'morning'
      ? shift
      : inferShiftFromClassName(cleanClass, db.bellConfig);
  const lesson = {
    id: uid('les'),
    day,
    period: Number(period),
    shift: resolvedShift,
    timeRange: timeRange || '07:50 - 08:30',
    className: cleanClass,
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
  const normalized = lessons.map((l) => {
    const cleanClass = String(l.className || '').trim();
    return {
      id: uid('les'),
      day: l.day,
      period: Number(l.period) || 1,
      shift:
        l.shift === 'afternoon' || l.shift === 'morning'
          ? l.shift
          : inferShiftFromClassName(cleanClass, db.bellConfig),
      timeRange: l.timeRange || '07:50 - 08:30',
      className: cleanClass,
      subject: String(l.subject || '').trim(),
      teacherId: l.teacherId,
      room: String(l.room || '').trim() || '-',
    };
  });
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
  const { day, shift, location, timeRange, userId, roleLabel } = req.body || {};
  const resolvedShift = shift === 'afternoon' ? 'afternoon' : 'morning';
  const duty = {
    id: uid('duty'),
    day,
    shift: resolvedShift,
    location: String(location || '').trim(),
    timeRange: String(timeRange || (resolvedShift === 'afternoon' ? '13:30 - 19:30' : '07:40 - 13:40')).trim(),
    userId,
    roleLabel: roleLabel || 'Nöbetçi Öğretmen',
  };
  db.duties.push(duty);
  broadcastSync({ kind: 'info', title: 'Nöbet eklendi', body: `${duty.day} (${resolvedShift === 'afternoon' ? 'Öğleci' : 'Sabahçı'}) • ${duty.location}` }, req.dbUser.id);
  res.json({ duty });
});

app.delete('/api/duties/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'duty_manage')) return res.status(403).json({ error: 'Yetkiniz yok.' });
  db.duties = db.duties.filter((d) => d.id !== req.params.id);
  broadcastSync(null, req.dbUser.id);
  res.json({ ok: true });
});

app.post('/api/duty-logs', requireAuth, (req, res) => {
  const { dutyId, location, status, note } = req.body || {};
  const cleanLoc = String(location || '').trim();
  if (!cleanLoc) return res.status(400).json({ error: 'Nöbet konumu zorunludur.' });
  const log = {
    id: uid('dlog'),
    dutyId: dutyId || undefined,
    location: cleanLoc,
    status: status === 'issue' ? 'Olay / Eksik Bildirimi' : 'Sorunsuz Tamamlandı',
    note: note ? String(note).trim() : undefined,
    // Manual submission cannot spoof qrVerified; only /api/qr/verify sets qrVerified: true
    qrVerified: false,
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
  if (!String(title || '').trim()) return res.status(400).json({ error: 'Kurs adı zorunludur.' });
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
const VALID_WO_STATUSES = new Set(['Açık', 'İşlemde', 'Çözüldü']);

app.post('/api/work-orders', requireAuth, (req, res) => {
  const { title, category, location, description, priority, photoDataUrl } = req.body || {};
  const cleanTitle = String(title || '').trim();
  const cleanLocation = String(location || '').trim();
  if (!cleanTitle || !cleanLocation) {
    return res.status(400).json({ error: 'Arıza başlığı ve konum zorunludur.' });
  }
  const safePhoto = sanitizePhotoDataUrl(photoDataUrl);
  if (photoDataUrl && !safePhoto) {
    return res.status(400).json({ error: 'Yalnızca PNG, JPG veya WEBP görselleri yüklenebilir.' });
  }
  const now = new Date().toISOString();
  const wo = {
    id: uid('wo'),
    title: cleanTitle,
    category: category || 'Diğer',
    location: cleanLocation,
    description: String(description || '').trim(),
    priority: ['Düşük', 'Normal', 'Acil'].includes(priority) ? priority : 'Normal',
    status: 'Açık',
    createdById: req.dbUser.id,
    createdByName: req.dbUser.name,
    photoDataUrl: safePhoto,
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

app.patch('/api/work-orders/:id', requireAuth, (req, res) => {
  const wo = db.workOrders.find((w) => w.id === req.params.id);
  if (!wo) return res.status(404).json({ error: 'İş emri bulunamadı.' });
  const canAssign = hasPerm(req.user, 'tasks_assign');
  const isAssignedStaff = wo.assignedToId === req.dbUser.id;
  const isSupportStaff =
    req.user.role === 'staff' && (req.user.staffType === 'hizmetli' || req.user.staffType === 'memur');
  const isCreator = wo.createdById === req.dbUser.id;

  if (!canAssign && !isAssignedStaff && !isSupportStaff && !isCreator) {
    return res.status(403).json({ error: 'Bu iş emrini güncelleme yetkiniz yok.' });
  }

  const { status, assignedToId, assignedToName, closingNote } = req.body || {};
  let newlyAssignedId = null;

  if (assignedToId !== undefined && canAssign) {
    if (assignedToId === '' || assignedToId === null) {
      wo.assignedToId = undefined;
      wo.assignedToName = undefined;
    } else {
      const targetUser = db.users.find((u) => u.id === assignedToId && u.active);
      if (targetUser) {
        if (wo.assignedToId !== targetUser.id) newlyAssignedId = targetUser.id;
        wo.assignedToId = targetUser.id;
        wo.assignedToName = assignedToName || targetUser.name;
      }
    }
  }
  if (status !== undefined) {
    if (!VALID_WO_STATUSES.has(status)) {
      return res.status(400).json({ error: 'Geçersiz iş emri durumu.' });
    }
    if (!canAssign && !isAssignedStaff && !isSupportStaff) {
      return res.status(403).json({ error: 'İş emri durumunu yalnızca yetkili/görevli personel değiştirebilir.' });
    }
    wo.status = status;
  }
  if (closingNote !== undefined) wo.closingNote = String(closingNote || '').trim() || undefined;
  wo.updatedAt = new Date().toISOString();
  broadcastSync({ kind: 'info', title: 'İş emri güncellendi', body: `${wo.title} (${wo.status})` }, req.dbUser.id);
  if (newlyAssignedId && newlyAssignedId !== req.dbUser.id) {
    queueWebPush([newlyAssignedId], {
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
const VALID_REQUEST_STATUSES = new Set(['Bekliyor', 'Onaylandı', 'Revize', 'Reddedildi', 'Tamamlandı']);

app.post('/api/requests', requireAuth, (req, res) => {
  const {
    type,
    title,
    description,
    dateRange,
    quantity,
    attachmentName,
    attachmentDataUrl,
  } = req.body || {};
  const cleanTitle = String(title || '').trim();
  if (!type || !cleanTitle) {
    return res.status(400).json({ error: 'Talep türü ve başlığı zorunludur.' });
  }
  const sanitizedAtt = sanitizeAttachmentDataUrl(attachmentDataUrl);
  if (sanitizedAtt.rejected) {
    return res.status(400).json({
      error: 'Desteklenmeyen veya güvenli olmayan dosya türü. Yalnızca PDF, görsel (PNG/JPG/WEBP), Word, Excel ve TXT kabul edilir.',
    });
  }
  const now = new Date().toISOString();
  const item = {
    id: uid('req'),
    type: String(type).trim(),
    title: cleanTitle,
    description: String(description || '').trim(),
    dateRange: dateRange ? String(dateRange).trim() : undefined,
    quantity: quantity ? String(quantity).trim() : undefined,
    attachmentName: sanitizedAtt.dataUrl && attachmentName ? String(attachmentName).trim() : undefined,
    attachmentDataUrl: sanitizedAtt.dataUrl,
    attachmentMime: sanitizedAtt.mime,
    requesterId: req.dbUser.id,
    requesterName: req.dbUser.name,
    requesterTitle: req.user.title,
    status: 'Bekliyor',
    createdAt: now,
    timeline: [{ status: 'Bekliyor', note: 'Talep oluşturuldu', actorName: req.dbUser.name, timestamp: now }],
  };
  db.requests.unshift(item);
  broadcastSync(
    { kind: 'info', title: 'Yeni Talep', body: `${item.requesterName}: ${item.title}` },
    req.dbUser.id,
    { eventFilter: (u) => hasPerm(u, 'requests_review') || u.id === item.requesterId }
  );
  res.json({ request: item });
});

app.patch('/api/requests/:id/resubmit', requireAuth, (req, res) => {
  const item = db.requests.find((r) => r.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Talep bulunamadı.' });
  if (item.requesterId !== req.dbUser.id) {
    return res.status(403).json({ error: 'Yalnızca kendi talebinizi düzenleyebilirsiniz.' });
  }
  if (item.status !== 'Revize' && item.status !== 'Bekliyor') {
    return res.status(400).json({ error: 'Sonuçlandırılmış talepler yeniden düzenlenemez.' });
  }
  const { title, description, dateRange, quantity, attachmentName, attachmentDataUrl } = req.body || {};
  if (title !== undefined && String(title).trim()) item.title = String(title).trim();
  if (description !== undefined) item.description = String(description).trim();
  if (dateRange !== undefined) item.dateRange = String(dateRange).trim() || undefined;
  if (quantity !== undefined) item.quantity = String(quantity).trim() || undefined;
  if (attachmentDataUrl !== undefined) {
    if (!attachmentDataUrl) {
      item.attachmentDataUrl = undefined;
      item.attachmentName = undefined;
      item.attachmentMime = undefined;
    } else {
      const sanitizedAtt = sanitizeAttachmentDataUrl(attachmentDataUrl);
      if (sanitizedAtt.rejected) {
        return res.status(400).json({ error: 'Güvenli olmayan dosya türü.' });
      }
      if (sanitizedAtt.dataUrl) {
        item.attachmentDataUrl = sanitizedAtt.dataUrl;
        item.attachmentMime = sanitizedAtt.mime;
        item.attachmentName = attachmentName ? String(attachmentName).trim() : item.attachmentName;
      }
    }
  }
  const now = new Date().toISOString();
  item.status = 'Bekliyor';
  item.timeline.push({
    status: 'Bekliyor',
    note: 'Talep sahibi tarafından güncellenip tekrar onaya gönderildi',
    actorName: req.dbUser.name,
    timestamp: now,
  });
  broadcastSync(
    { kind: 'info', title: 'Talep Güncellendi', body: `${item.requesterName}: ${item.title}` },
    req.dbUser.id,
    { eventFilter: (u) => hasPerm(u, 'requests_review') || u.id === item.requesterId }
  );
  res.json({ request: item });
});

app.delete('/api/requests/:id', requireAuth, (req, res) => {
  const item = db.requests.find((r) => r.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Talep bulunamadı.' });
  const canReview = hasPerm(req.user, 'requests_review');
  const isOwnPending = item.requesterId === req.dbUser.id && (item.status === 'Bekliyor' || item.status === 'Revize');
  if (!canReview && !isOwnPending) {
    return res.status(403).json({ error: 'Bu talebi iptal etme/silme yetkiniz yok.' });
  }
  db.requests = db.requests.filter((r) => r.id !== req.params.id);
  broadcastSync(null, req.dbUser.id);
  res.json({ ok: true });
});

app.patch('/api/requests/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'requests_review')) {
    return res.status(403).json({ error: 'Talep onaylama yetkiniz yok.' });
  }
  const item = db.requests.find((r) => r.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Talep bulunamadı.' });
  const { status, note } = req.body || {};
  if (!VALID_REQUEST_STATUSES.has(status)) {
    return res.status(400).json({ error: 'Geçersiz talep durumu.' });
  }
  item.status = status;
  if (note) item.reviewerNote = String(note).trim();
  item.timeline.push({
    status,
    note: note ? String(note).trim() : `Durum "${status}" olarak güncellendi`,
    actorName: req.dbUser.name,
    timestamp: new Date().toISOString(),
  });
  broadcastSync(
    { kind: 'info', title: 'Talep sonuçlandırıldı', body: `${item.title} → ${status}` },
    req.dbUser.id,
    { eventFilter: (u) => hasPerm(u, 'requests_review') || u.id === item.requesterId }
  );
  if (item.requesterId !== req.dbUser.id) {
    queueWebPush([item.requesterId], {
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
  if (!String(title || '').trim() || !String(date || '').trim()) {
    return res.status(400).json({ error: 'Toplantı başlığı ve tarihi zorunludur.' });
  }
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
  const { status, targetClassName, title, group, date, time, location } = req.body || {};
  if (status === 'Yaklaşan' || status === 'Tamamlandı') m.status = status;
  if (targetClassName !== undefined) m.targetClassName = targetClassName ? String(targetClassName).trim() : undefined;
  if (title !== undefined && String(title).trim()) m.title = String(title).trim();
  if (group !== undefined) m.group = String(group).trim();
  if (date !== undefined && String(date).trim()) m.date = String(date).trim();
  if (time !== undefined && String(time).trim()) m.time = String(time).trim();
  if (location !== undefined) m.location = String(location).trim();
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
    note: stripTcNumbers(note),
    authorId: req.dbUser.id,
    authorName: req.dbUser.name,
    createdAt: new Date().toISOString(),
  });
  broadcastSync(null, req.dbUser.id);
  res.json({ meeting: m });
});

app.delete('/api/meetings/:id/student-notes/:noteId', requireAuth, (req, res) => {
  const m = db.meetings.find((x) => x.id === req.params.id);
  if (!m) return res.status(404).json({ error: 'Toplantı bulunamadı.' });
  const targetNote = (m.studentNotes || []).find((n) => n.id === req.params.noteId);
  const canDelete =
    hasPerm(req.user, 'meetings_manage') ||
    (targetNote && targetNote.authorId && targetNote.authorId === req.dbUser.id);
  if (!canDelete) return res.status(403).json({ error: 'Yetkiniz yok.' });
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
    if (!hasPerm(req.user, 'meetings_manage') && !isAcademicStaffRole(req.user.role)) {
      return res.status(403).json({ error: 'Görev maddesini güncelleme yetkiniz yok.' });
    }
    const ai = m.actionItems.find((a) => a.id === actionId);
    if (ai) ai.completed = !ai.completed;
  } else if (text) {
    if (!hasPerm(req.user, 'meetings_manage')) {
      return res.status(403).json({ error: 'Toplantı görev maddesi ekleme yetkiniz yok.' });
    }
    m.actionItems.push({
      id: uid('ai'),
      text: String(text).trim(),
      ownerName: ownerName ? String(ownerName).trim() : req.dbUser.name,
      completed: false,
    });
  }
  broadcastSync(null, req.dbUser.id);
  res.json({ meeting: m });
});

// === SAFETY & VISITORS ===
const VALID_SAFETY_STATUSES = new Set(['Aktif', 'Müdahalede', 'Çözüldü']);

function canManageVisitors(user) {
  return hasPerm(user, 'safety_manage') || (user.role === 'staff' && user.staffType === 'guvenlik');
}

app.post('/api/safety', requireAuth, (req, res) => {
  const { location, note } = req.body || {};
  const cleanLocation = String(location || '').trim();
  if (!cleanLocation) {
    return res.status(400).json({ error: 'Acil güvenlik çağrısı için konum zorunludur.' });
  }
  const now = new Date().toISOString();
  const alert = {
    id: uid('safe'),
    location: cleanLocation,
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
      title: `ACİL GÜVENLİK ÇAĞRISI: ${cleanLocation}`,
      body: `${req.dbUser.name}${alert.note ? ' — ' + alert.note : ''}`,
    },
    req.dbUser.id
  );
  queueWebPush(null, {
    title: `ACİL GÜVENLİK ÇAĞRISI • ${cleanLocation}`,
    body: `${req.dbUser.name} acil destek istedi!`,
    url: '/safety',
    urgent: true,
  });
  res.json({ alert });
});

app.patch('/api/safety/:id', requireAuth, (req, res) => {
  if (!canManageVisitors(req.user)) {
    return res.status(403).json({ error: 'Güvenlik çağrısını kapatma yetkiniz yok.' });
  }
  const alert = db.safetyAlerts.find((a) => a.id === req.params.id);
  if (!alert) return res.status(404).json({ error: 'Çağrı bulunamadı.' });
  const { status, resolutionNote } = req.body || {};
  if (!VALID_SAFETY_STATUSES.has(status)) {
    return res.status(400).json({ error: 'Geçersiz çağrı durumu.' });
  }
  alert.status = status;
  alert.responderName = req.dbUser.name;
  if (resolutionNote) alert.resolutionNote = String(resolutionNote).trim();
  alert.updatedAt = new Date().toISOString();
  broadcastSync({ kind: 'info', title: `Güvenlik Çağrısı: ${status}`, body: alert.location }, req.dbUser.id);
  res.json({ alert });
});

app.post('/api/visitors', requireAuth, (req, res) => {
  if (!canManageVisitors(req.user)) {
    return res.status(403).json({ error: 'Ziyaretçi girişi yalnızca güvenlik görevlisi ve idare tarafından kaydedilebilir.' });
  }
  const { fullName, visitingPerson, reason } = req.body || {};
  if (!String(fullName || '').trim() || !String(visitingPerson || '').trim()) {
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
  if (!canManageVisitors(req.user)) {
    return res.status(403).json({ error: 'Ziyaretçi çıkışı yalnızca güvenlik görevlisi ve idare tarafından kapatılabilir.' });
  }
  const v = db.visitors.find((x) => x.id === req.params.id);
  if (!v) return res.status(404).json({ error: 'Ziyaretçi bulunamadı.' });
  v.checkOutAt = new Date().toISOString();
  v.checkedOutByName = req.dbUser.name;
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
  const isPrincipal = isPrincipalActor(req);
  if (!isPrincipal) {
    return res.status(403).json({ error: 'Kanal silme yetkisi yalnızca Okul Müdürüne aittir.' });
  }
  if (req.params.id === 'ch-school-general') {
    return res.status(400).json({ error: 'Ana okul koordinasyon kanalı silinemez.' });
  }
  const ch = db.channels.find((c) => c.id === req.params.id);
  if (!ch || ch.type !== 'group') {
    return res.status(404).json({ error: 'Silinecek grup kanalı bulunamadı.' });
  }
  db.channels = db.channels.filter((c) => c.id !== req.params.id);
  broadcastSync(null, req.dbUser.id);
  res.json({ ok: true });
});

app.post('/api/channels/:id/read', requireAuth, (req, res) => {
  const ch = db.channels.find((c) => c.id === req.params.id);
  if (!ch || !canUserReadChannel(ch, req.user)) {
    return res.status(404).json({ error: 'Kanal bulunamadı.' });
  }
  if (!ch.lastReadBy) ch.lastReadBy = {};
  ch.lastReadBy[req.dbUser.id] = new Date().toISOString();
  persistDb();
  res.json({ ok: true });
});

app.post('/api/channels/:id/typing', requireAuth, (req, res) => {
  const ch = db.channels.find((c) => c.id === req.params.id);
  const isTyping = req.body?.isTyping !== false;
  if (ch && canUserReadChannel(ch, req.user) && canUserWriteChannel(ch, req.user)) {
    broadcastEphemeral(
      {
        type: 'typing',
        channelId: ch.id,
        userId: req.dbUser.id,
        userName: req.dbUser.name,
        isTyping,
        timestamp: Date.now(),
      },
      req.dbUser.id,
      (sessionUser) => canUserReadChannel(ch, sessionUser)
    );
  }
  res.json({ ok: true });
});

app.post('/api/channels/direct', requireAuth, (req, res) => {
  const { targetUserId } = req.body || {};
  if (!targetUserId || targetUserId === req.dbUser.id) {
    return res.status(400).json({ error: 'Kendinizle doğrudan mesaj kanalı açamazsınız.' });
  }
  const target = db.users.find((u) => u.id === targetUserId && u.active);
  if (!target) return res.status(404).json({ error: 'Aktif kullanıcı bulunamadı.' });
  let ch = db.channels.find(
    (c) =>
      c.type === 'direct' &&
      c.participantIds.length === 2 &&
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

app.post('/api/channels/:id/messages', requireAuth, (req, res) => {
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

  // Instant ~300 byte delta SSE delivery to all authorized clients (zero full-DB lag!)
  broadcastChatDelta(
    {
      type: 'chat_message',
      channelId: ch.id,
      channelName: ch.name,
      channelType: ch.type,
      actorId: req.dbUser.id,
      message: msg,
      event: {
        kind: 'message',
        title: ch.type === 'group' ? `#${ch.name} • ${req.dbUser.name}` : req.dbUser.name,
        body: text.slice(0, 90),
        url: `/messages?channel=${ch.id}`,
        channelId: ch.id,
      },
    },
    (u) => canUserReadChannel(ch, u)
  );

  const pushTargets =
    ch.type === 'direct'
      ? ch.participantIds.filter((id) => id !== req.dbUser.id)
      : db.users
          .filter((u) => u.active && u.id !== req.dbUser.id && canUserReadChannel(ch, u))
          .map((u) => u.id);

  queueWebPush(pushTargets, {
    title: ch.type === 'group' ? `#${ch.name} — ${req.dbUser.name}` : `${req.dbUser.name}`,
    body: text.slice(0, 120),
    url: `/messages?channel=${ch.id}`,
    channelId: ch.id,
    kind: 'message',
  });
  res.json({ message: msg, revision: db.revision });
});

app.patch('/api/channels/:id/messages/:msgId', requireAuth, (req, res) => {
  const ch = db.channels.find((c) => c.id === req.params.id);
  if (!ch || !canUserReadChannel(ch, req.user)) return res.status(404).json({ error: 'Kanal bulunamadı.' });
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
  broadcastChatDelta(
    {
      type: 'chat_message_edited',
      channelId: ch.id,
      actorId: req.dbUser.id,
      message: msg,
    },
    (u) => canUserReadChannel(ch, u)
  );
  res.json({ message: msg, revision: db.revision });
});

app.delete('/api/channels/:id/messages/:msgId', requireAuth, (req, res) => {
  const ch = db.channels.find((c) => c.id === req.params.id);
  if (!ch || !canUserReadChannel(ch, req.user)) return res.status(404).json({ error: 'Kanal bulunamadı.' });
  const msg = ch.messages.find((m) => m.id === req.params.msgId);
  if (!msg) return res.status(404).json({ error: 'Mesaj bulunamadı.' });
  const isPrincipal = isPrincipalActor(req);
  // In private 1-1 DMs only the sender can delete their own message; in group channels Principal may moderate
  const canDelete = msg.senderId === req.dbUser.id || (ch.type === 'group' && isPrincipal);
  if (!canDelete) {
    return res.status(403).json({ error: 'Bu mesajı silme yetkiniz yok.' });
  }
  ch.messages = ch.messages.filter((m) => m.id !== req.params.msgId);
  broadcastChatDelta(
    {
      type: 'chat_message_deleted',
      channelId: ch.id,
      actorId: req.dbUser.id,
      msgId: msg.id,
    },
    (u) => canUserReadChannel(ch, u)
  );
  res.json({ ok: true, revision: db.revision });
});

// ============================================================================
// SINIF ÖĞRENCİ LİSTESİ, 10-SN YOKLAMA VE NÖBET/İDARE ÖĞRENCİ FİŞLERİ (KVKK)
// ============================================================================
function stripTcNumbers(raw) {
  // Strip contiguous, spaced, or dashed 11-digit Turkish ID numbers (KVKK safeguard)
  return String(raw || '')
    .replace(/(?:^|[^\d])(\d[\s-]?){11}(?=$|[^\d])/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function syncClassStudentCountsAcrossEcosystem() {
  const classCounts = new Map();
  for (const s of db.students) {
    const key = String(s.className || '').trim().toLocaleLowerCase('tr-TR');
    if (!key) continue;
    const prev = classCounts.get(key) || { name: s.className, count: 0 };
    prev.count += 1;
    classCounts.set(key, prev);
  }

  for (const [key, { name, count }] of classCounts.entries()) {
    const gradeNum = name[0] || '8';
    const exCls = (db.examPanel.classes || []).find(
      (c) => c.name.toLocaleLowerCase('tr-TR') === key
    );
    if (exCls) {
      exCls.studentCount = count;
    } else {
      db.examPanel.classes.push({
        id: uid('ec'),
        name,
        grade: `${gradeNum}. Sınıf`,
        studentCount: count,
      });
    }
    const stCls = (db.scheduleStudio.classes || []).find(
      (c) => c.name.toLocaleLowerCase('tr-TR') === key
    );
    if (stCls) stCls.studentCount = count;
  }

  // Zero out counts for classes whose rosters were cleared (only when roster had tracked students)
  for (const exCls of db.examPanel.classes || []) {
    const key = exCls.name.toLocaleLowerCase('tr-TR');
    if (classCounts.has(key)) {
      exCls.studentCount = classCounts.get(key).count;
    }
  }
  for (const stCls of db.scheduleStudio.classes || []) {
    const key = stCls.name.toLocaleLowerCase('tr-TR');
    if (classCounts.has(key)) {
      stCls.studentCount = classCounts.get(key).count;
    }
  }

  // Recompute examPanel.courses[].studentCount when linked classes have roster counts
  for (const course of db.examPanel.courses || []) {
    if (!Array.isArray(course.classIds) || course.classIds.length === 0) continue;
    const linked = (db.examPanel.classes || []).filter((c) => course.classIds.includes(c.id));
    if (linked.length > 0 && linked.some((c) => classCounts.has(c.name.toLocaleLowerCase('tr-TR')))) {
      const sum = linked.reduce((acc, c) => acc + (Number(c.studentCount) || 0), 0);
      if (sum > 0) course.studentCount = sum;
    }
  }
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
    if (!studentNo || !fullName || !className || className.startsWith('UNDEFINED')) continue;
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

  syncClassStudentCountsAcrossEcosystem();

  broadcastSync(
    { kind: 'info', title: 'Öğrenci listesi güncellendi', body: `+${added} yeni, ${updated} güncellendi` },
    req.dbUser.id,
    { academicOnly: true }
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
  syncClassStudentCountsAcrossEcosystem();
  broadcastSync(null, req.dbUser.id);
  res.json({ student: stu });
});

app.delete('/api/students/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'schedule_manage') && !hasPerm(req.user, 'exams_manage')) {
    return res.status(403).json({ error: 'Öğrenci silme yetkiniz yok.' });
  }
  db.students = db.students.filter((s) => s.id !== req.params.id);
  syncClassStudentCountsAcrossEcosystem();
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
  syncClassStudentCountsAcrossEcosystem();
  broadcastSync(
    { kind: 'info', title: `${req.body.className} şube listesi temizlendi` },
    req.dbUser.id,
    { academicOnly: true }
  );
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
  const normClassLower = String(className).trim().toLocaleLowerCase('tr-TR');
  const normSourceId = sourceId ? String(sourceId).trim() : undefined;

  const totalStudents = db.students.filter(
    (s) => s.className.toLocaleLowerCase('tr-TR') === normClassLower
  ).length;

  let rec = db.attendanceRecords.find((a) => {
    if (a.date !== date || a.kind !== normKind) return false;
    if (a.className.toLocaleLowerCase('tr-TR') !== normClassLower) return false;
    // If sourceId is provided (e.g. specific DYK course or quick slip), match by sourceId so separate courses never overwrite each other
    if (normSourceId || a.sourceId) {
      return a.sourceId === normSourceId && a.period === normPeriod;
    }
    return a.period === normPeriod;
  });

  if (
    rec &&
    rec.teacherId !== req.dbUser.id &&
    req.user.role !== 'principal' &&
    req.user.role !== 'admin' &&
    !hasPerm(req.user, 'schedule_manage')
  ) {
    return res.status(403).json({
      error: 'Başka bir öğretmenin kaydettiği yoklama kaydını yalnızca ilgili öğretmen veya okul idaresi güncelleyebilir.',
    });
  }

  const payload = {
    date: String(date),
    day: String(day || ''),
    period: normPeriod,
    className: String(className).trim(),
    subject: String(subject || 'Ders').trim(),
    kind: normKind,
    sourceId: normSourceId,
    teacherId: req.dbUser.id,
    teacherName: req.dbUser.name,
    totalStudents,
    absentStudentIds: Array.isArray(absentStudentIds) ? absentStudentIds : [],
    lateStudentIds: Array.isArray(lateStudentIds) ? lateStudentIds : [],
    excusedStudentIds: Array.isArray(excusedStudentIds) ? excusedStudentIds : [],
    note: note ? stripTcNumbers(note) : undefined,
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
    req.dbUser.id,
    { academicOnly: true }
  );
  res.json({ attendance: rec });
});

// Duty / Admin Quick Student Slips (Geç Kağıdı, Revir, Erken Çıkış İzni) — Strictly KVKK Academic Staff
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
    date: date || getTurkeyDateIso(now),
    time: time || getTurkeyTimeHHMM(now),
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
    req.dbUser.id,
    { academicOnly: true }
  );
  res.json({ studentLog: entry });
});

app.delete('/api/student-logs/:id', requireAuth, (req, res) => {
  if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
  const target = db.studentLogs.find((l) => l.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
  const canDelete =
    target.recordedById === req.dbUser.id ||
    req.user.role === 'principal' ||
    req.user.role === 'admin' ||
    hasPerm(req.user, 'schedule_manage');
  if (!canDelete) {
    return res.status(403).json({ error: 'Başkasının oluşturduğu öğrenci fişini yalnızca idare silebilir.' });
  }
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
  if (Array.isArray(duties) && !hasPerm(req.user, 'duty_manage')) {
    return res.status(403).json({ error: 'Nöbet çizelgesini güncelleme yetkiniz yok.' });
  }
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

function canCreateQrKind(user, kind) {
  if (hasPerm(user, 'qr_manage') || user.role === 'principal' || user.role === 'admin') return true;
  if (kind === 'visitor_pass') return canManageVisitors(user);
  if (kind === 'meeting_attendance') return hasPerm(user, 'meetings_manage');
  if (kind === 'exam_envelope') return hasPerm(user, 'exams_manage');
  if (kind === 'duty_checkin') return hasPerm(user, 'duty_manage');
  if (kind === 'task_close' || kind === 'task_report_location') return hasPerm(user, 'tasks_assign');
  if (kind === 'facility_checkin') return isAcademicStaffRole(user.role);
  if (kind === 'library_book') return isAcademicStaffRole(user.role) || hasPerm(user, 'library_manage');
  if (kind === 'request_delivery') {
    return hasPerm(user, 'requests_review') || (user.role === 'staff' && user.staffType === 'memur');
  }
  return false;
}

app.post('/api/qr/create', requireAuth, (req, res) => {
  const kind = req.body?.kind || 'duty_checkin';
  if (!canCreateQrKind(req.user, kind)) {
    return res.status(403).json({ error: 'Bu işlem türü için QR onay kodu oluşturma yetkiniz yok.' });
  }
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
  const forbidden = items.find((item) => !canCreateQrKind(req.user, item?.kind || 'duty_checkin'));
  if (forbidden) {
    return res.status(403).json({ error: 'Toplu QR kod oluşturma yetkiniz yok.' });
  }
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

app.post('/api/qr/verify', requireAuth, qrVerifyLimiter, (req, res) => {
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
    const canCloseTask =
      hasPerm(req.user, 'tasks_assign') ||
      (wo && wo.assignedToId === req.dbUser.id) ||
      (req.user.role === 'staff' && (req.user.staffType === 'hizmetli' || req.user.staffType === 'memur'));
    if (!canCloseTask) {
      return res.status(403).json({ error: 'Saha iş emrini QR ile kapatma yetkiniz yok.' });
    }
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
    const isGateGuard = canManageVisitors(req.user);

    if (vis) {
      // Fix: First scan ALWAYS verifies entry; ONLY a second scan (when already qrVerified) by gate guard/admin checks visitor out
      if (!vis.qrVerified && !vis.checkOutAt) {
        vis.qrVerified = true;
        vis.verifiedByName = req.dbUser.name;
        vis.verifiedAt = now;
        actionTitle = isGateGuard ? 'Ziyaretçi Girişi QR ile Doğrulandı' : 'Ziyaretçi Görüşmesi Doğrulandı';
        actionDetail = `${vis.fullName} (${vis.visitingPerson}) • Çıkışta güvenlik tarafından tekrar okutulduğunda kaydı kapatılır.`;
      } else if (!vis.checkOutAt && isGateGuard) {
        vis.checkOutAt = now;
        vis.checkedOutByName = req.dbUser.name;
        actionTitle = 'Ziyaretçi Çıkışı QR ile Tamamlandı';
        actionDetail = `${vis.fullName} okuldan çıkış yaptı olarak kaydedildi.`;
      } else if (!vis.checkOutAt) {
        actionTitle = 'Ziyaretçi Girişi Zaten Doğrulanmış';
        actionDetail = `${vis.fullName} • Çıkış işlemi kapı güvenlik görevlisi tarafından kapatılmalıdır.`;
      } else {
        actionTitle = 'Ziyaretçi Kaydı Zaten Kapatılmış';
        actionDetail = `${vis.fullName} çıkış kaydı mevcut.`;
      }
    }
    redirectUrl = '/safety';
  } else if (token.kind === 'exam_envelope') {
    // targetId can be "<slotId>" or "<slotId>::<roomId>"
    const rawTarget = String(token.targetId || '');
    const [slotId, roomId] = rawTarget.split('::');
    const slot = (db.examPanel.slots || []).find((s) => s.id === slotId);
    if (!slot) {
      return res.status(404).json({ error: 'İlgili sınav oturumu bulunamadı.' });
    }
    const course = (db.examPanel.courses || []).find((c) => c.id === slot.courseId);
    const canHandleEnvelope =
      hasPerm(req.user, 'exams_manage') ||
      (slot.invigilatorIds || []).includes(req.dbUser.id) ||
      course?.ownerTeacherId === req.dbUser.id ||
      (course?.teacherIds || []).includes(req.dbUser.id);
    if (!canHandleEnvelope) {
      return res.status(403).json({
        error: 'Sınav zarfı teslim/iade onayı yalnızca sınav komisyonu veya bu sınavın gözetmeni tarafından yapılabilir.',
      });
    }

    const flags = deriveTrackingFromStatus(slot.trackingStatus, slot.trackingFlags);
    flags.questionsReady = true;
    flags.printedAndSealed = true;

    const allRoomIds =
      Array.isArray(slot.allocations) && slot.allocations.length > 0
        ? slot.allocations.map((a) => a.roomId)
        : Array.isArray(slot.roomIds) && slot.roomIds.length > 0
        ? slot.roomIds
        : [];

    if (roomId && allRoomIds.length > 1) {
      // Multi-room exam: track each room's envelope independently so Room 2 pickup never marks the whole exam as Returned!
      const roomMap = { ...(flags.roomStatuses || {}) };
      const rs = roomMap[roomId] || { delivered: false, returned: false };
      if (!rs.delivered) {
        roomMap[roomId] = {
          ...rs,
          delivered: true,
          deliveredAt: now,
          deliveredBy: req.dbUser.name,
        };
        actionTitle = '1. Aşama: Salon Zarfı Gözetmene Teslim Edildi';
        actionDetail = `${token.label} • Teslim Alan/Onaylayan: ${req.dbUser.name}`;
      } else if (!rs.returned) {
        roomMap[roomId] = {
          ...rs,
          returned: true,
          returnedAt: now,
          returnedBy: req.dbUser.name,
        };
        actionTitle = '2. Aşama: Salon Cevap Zarfı İdareye İade Alındı';
        actionDetail = `${token.label} • İade Kaydı: ${req.dbUser.name}`;
      } else {
        actionTitle = 'Salon Zarfı Teslim & İade Döngüsü Tamamlanmış';
        actionDetail = `${token.label} • Teslim: ${rs.deliveredBy || '-'} / İade: ${rs.returnedBy || '-'}`;
      }
      flags.roomStatuses = roomMap;
      const deliveredCount = allRoomIds.filter((rid) => roomMap[rid]?.delivered).length;
      const returnedCount = allRoomIds.filter((rid) => roomMap[rid]?.returned).length;
      if (deliveredCount > 0) {
        flags.deliveredToInvigilator = true;
        flags.qrVerifiedAt = flags.qrVerifiedAt || now;
        flags.qrVerifiedBy = flags.qrVerifiedBy || req.dbUser.name;
      }
      if (returnedCount >= allRoomIds.length) {
        flags.returnedToOffice = true;
        flags.qrReturnedAt = now;
        flags.qrReturnedBy = req.dbUser.name;
      }
    } else {
      if (!flags.deliveredToInvigilator) {
        flags.deliveredToInvigilator = true;
        flags.qrVerifiedAt = now;
        flags.qrVerifiedBy = req.dbUser.name;
        actionTitle = '1. Aşama: Sınav Zarfı Gözetmene Teslim Edildi';
        actionDetail = `${token.label} • Teslim Alan/Onaylayan: ${req.dbUser.name}`;
      } else if (!flags.returnedToOffice) {
        flags.returnedToOffice = true;
        flags.qrReturnedAt = now;
        flags.qrReturnedBy = req.dbUser.name;
        actionTitle = '2. Aşama: Cevap Zarfı İdareye İade Alındı';
        actionDetail = `${token.label} • İade Kaydı: ${req.dbUser.name}`;
      } else {
        actionTitle = 'Sınav Zarfı Teslim & İade Döngüsü Tamamlanmış';
        actionDetail = `${token.label} • Teslim: ${flags.qrVerifiedBy || '-'} / İade: ${flags.qrReturnedBy || '-'}`;
      }
    }

    flags.updatedAt = now;
    slot.trackingFlags = flags;
    slot.trackingStatus = deriveStatusFromFlags(flags);
    redirectUrl = '/exams';
  } else if (token.kind === 'request_delivery') {
    const canDeliver =
      hasPerm(req.user, 'requests_review') || (req.user.role === 'staff' && req.user.staffType === 'memur');
    const rq = token.targetId ? db.requests.find((r) => r.id === token.targetId) : null;
    if (!canDeliver && (!rq || rq.requesterId !== req.dbUser.id || rq.status !== 'Onaylandı')) {
      return res.status(403).json({
        error: 'Talep teslim onayı yalnızca onaylanmış taleplerde yetkili personel veya talep sahibi tarafından yapılabilir.',
      });
    }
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
  } else if (token.kind === 'facility_checkin') {
    const resv = token.targetId ? (db.reservations || []).find((r) => r.id === token.targetId) : null;
    if (resv) {
      resv.qrVerified = true;
      resv.qrVerifiedAt = now;
      actionTitle = 'Mekan Kullanımı QR ile Onaylandı';
      actionDetail = `${resv.facilityName} (${resv.className} • ${resv.timeRange}) kullanımı başlatıldı.`;
    } else {
      const todayIso = getTurkeyDateIso();
      const matching = (db.reservations || []).find(
        (r) =>
          r.date === todayIso &&
          !r.qrVerified &&
          r.facilityName.toLocaleLowerCase('tr-TR') === String(token.locationName || token.label).toLocaleLowerCase('tr-TR')
      );
      if (matching) {
        matching.qrVerified = true;
        matching.qrVerifiedAt = now;
        actionTitle = 'Mekan Kapı QR Girişi Onaylandı';
        actionDetail = `${matching.facilityName} (${matching.teacherName} • ${matching.timeRange})`;
      } else {
        actionTitle = 'Ortak Mekan QR Etiketi Okundu';
        actionDetail = `${token.locationName || token.label} rezervasyon sayfasına yönlendiriliyorsunuz.`;
      }
    }
    redirectUrl = '/campus';
  } else if (token.kind === 'library_book') {
    const book = token.targetId ? (db.libraryBooks || []).find((b) => b.id === token.targetId) : null;
    actionTitle = 'Kütüphane Kitap QR / Barkod Okundu';
    actionDetail = book
      ? `${book.title} (${book.isbn}) • Rafta: ${book.copiesAvailable}/${book.copiesTotal}`
      : `${token.label} • Kütüphane ekranına yönlendiriliyorsunuz.`;
    redirectUrl = book ? `/library?isbn=${encodeURIComponent(book.isbn)}` : '/library';
  }

  token.verifications.unshift({
    userId: req.dbUser.id,
    userName: req.dbUser.name,
    userTitle: req.user.title,
    timestamp: now,
    actionSummary: actionTitle,
  });

  storage.logAudit({
    actorId: req.dbUser.id,
    actorName: req.dbUser.name,
    actorRole: req.user.role,
    action: 'QR_VERIFY',
    entityType: token.kind,
    entityId: token.targetId || token.id,
    summary: `${actionTitle}: ${token.label}`,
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

app.put('/api/exam-panel', requireAuth, (req, res) => {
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
    req.dbUser.id,
    { academicOnly: true }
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

// 5-Stage Tracking Endpoint (open to managers AND teachers assigned to that exam/course, strict allowlist)
const ALLOWED_TRACKING_FLAG_KEYS = [
  'questionsReady',
  'printedAndSealed',
  'deliveredToInvigilator',
  'returnedToOffice',
  'eOkulEntered',
];
const VALID_TRACKING_STATUSES = new Set([
  'Planlandı',
  'Hazır',
  'Zarf Teslim Edildi',
  'İdareye İade',
  'e-Okul Girildi',
]);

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
    const safePatch = {};
    for (const k of ALLOWED_TRACKING_FLAG_KEYS) {
      if (typeof flagsPatch[k] === 'boolean') safePatch[k] = flagsPatch[k];
    }
    const nextFlags = {
      ...currentFlags,
      ...safePatch,
      updatedAt: new Date().toISOString(),
    };
    slot.trackingFlags = nextFlags;
    slot.trackingStatus = deriveStatusFromFlags(nextFlags);
  } else if (trackingStatus && VALID_TRACKING_STATUSES.has(trackingStatus)) {
    slot.trackingStatus = trackingStatus;
    slot.trackingFlags = {
      ...currentFlags,
      ...deriveTrackingFromStatus(trackingStatus),
      updatedAt: new Date().toISOString(),
    };
  } else {
    return res.status(400).json({ error: 'Geçersiz evrak takip durumu.' });
  }

  broadcastSync(null, req.dbUser.id);
  res.json({ slot });
});

// Publish Term & Push Notify Involved Teachers
app.post('/api/exams/terms/:termId/publish', requireAuth, (req, res) => {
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
    req.dbUser.id,
    { academicOnly: true }
  );

  const pushTargets = Array.from(notifyTeacherIds).filter((id) => id !== req.dbUser.id);
  if (pushTargets.length > 0) {
    queueWebPush(pushTargets, {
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
  const rosterCountMap = new Map();
  for (const stu of db.students || []) {
    const key = String(stu.className || '').trim().toLocaleLowerCase('tr-TR');
    if (key) rosterCountMap.set(key, (rosterCountMap.get(key) || 0) + 1);
  }

  for (const les of db.lessons) {
    const clsName = String(les.className || '').trim();
    const clsKey = clsName.toLocaleLowerCase('tr-TR');
    if (clsName && !classMap.has(clsKey)) {
      const gradeMatch = clsName.match(/^([5678])/);
      const grade = gradeMatch ? `${gradeMatch[1]}. Sınıf` : '8. Sınıf';
      const newCls = {
        id: uid('ec'),
        name: clsName,
        grade,
        studentCount: rosterCountMap.get(clsKey) || 28,
        homeroomName: les.room && les.room !== '-' ? les.room : undefined,
      };
      panel.classes.push(newCls);
      classMap.set(clsKey, newCls);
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
        // Include subject name in commonGroup so different subjects in the same grade never collide
        commonGroup: classIds.length > 1 ? `${entry.grade} - ${entry.subject}` : undefined,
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
    req.dbUser.id,
    { academicOnly: true }
  );
  res.json({ addedClasses, addedRooms, addedCourses, examPanel: db.examPanel });
});

// ============================================================================
// REGISTER 16-MODULE INSTITUTIONAL ECOSYSTEM ROUTES
// ============================================================================
registerEcosystemRoutes({
  app,
  getDb: () => db,
  storage,
  uid,
  requireAuth,
  hasPerm,
  isAcademicStaffRole,
  broadcastSync,
  queueWebPush,
  getTurkeyDateIso,
  getTurkeyTimeHHMM,
  createRateLimiter,
});

// ============================================================================
// REGISTER 20 PRO MEB MODULES ROUTES
// ============================================================================
registerProModulesRoutes({
  app,
  getDb: () => db,
  storage,
  uid,
  requireAuth,
  hasPerm,
  isAcademicStaffRole,
  broadcastSync,
  queueWebPush,
  getTurkeyDateIso,
  createRateLimiter,
});

// Serve built Vite SPA in production (supports /p/:publicCode, /pano, /veli & all client routes)
const DIST_DIR = path.join(__dirname, '..', 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

// Global JSON error handler (prevents raw HTML stack traces on malformed JSON / 413 / async errors)
app.use((err, _req, res, _next) => {
  if (err && (err.type === 'entity.too.large' || err.status === 413)) {
    return res.status(413).json({ error: 'Gönderilen dosya veya veri boyutu çok büyük (maks. 10 MB).' });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Geçersiz istek biçimi (JSON).' });
  }
  console.error('[API Error]', err);
  res.status(err?.status || 500).json({ error: 'Sunucu tarafında beklenmeyen bir hata oluştu.' });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Turgut Ozal API listening on http://127.0.0.1:${PORT}`);
});
