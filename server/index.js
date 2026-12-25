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
        messages: [],
      },
    ],
    qrTokens: [],
    examPanel: {
      termName: '2026-2027 Eğitim-Öğretim Yılı • 1. Dönem Ortak Sınavları',
      classes: [],
      rooms: [],
      courses: [],
      slots: [],
      availability: {},
      tracking: [],
    },
    pushSubscriptions: [],
  };
}

let db = loadDb();

function loadDb() {
  if (fs.existsSync(DB_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
      // Ensure master admin always exists
      const hasAdmin = parsed.users?.some(
        (u) => u.email.toLowerCase() === 'sayinenes66123@gmail.com'
      );
      if (!hasAdmin) {
        const fresh = createFreshProductionDb();
        parsed.users = [fresh.users[0], ...(parsed.users || [])];
      }
      if (!parsed.rolePermissions) parsed.rolePermissions = DEFAULT_ROLE_PERMISSIONS;
      if (!parsed.bellSchedule) parsed.bellSchedule = DEFAULT_BELL_SCHEDULE;
      if (!parsed.dutyLogs) parsed.dutyLogs = [];
      if (!parsed.dykCourses) parsed.dykCourses = [];
      if (!parsed.visitors) parsed.visitors = [];
      if (!parsed.qrTokens) parsed.qrTokens = [];
      if (!parsed.examPanel) parsed.examPanel = createFreshProductionDb().examPanel;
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

function getEffectivePermissions(user) {
  if (user.isSuperAdmin) return [...DEFAULT_ROLE_PERMISSIONS.principal];
  const base = db.rolePermissions[user.role] || [];
  const extra = user.extraPermissions || [];
  return Array.from(new Set([...base, ...extra]));
}

function hasPerm(user, perm) {
  if (user.isSuperAdmin || user.role === 'principal') return true;
  return getEffectivePermissions(user).includes(perm);
}

function getPublicState() {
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
    meetings: db.meetings,
    safetyAlerts: db.safetyAlerts,
    visitors: db.visitors,
    channels: db.channels,
    qrTokens: db.qrTokens,
    examPanel: db.examPanel,
  };
}

// SSE Connected Clients
const sseClients = new Set();

function broadcastSync(eventPayload = null) {
  db.revision = (db.revision || 0) + 1;
  persistDb();
  const msg = JSON.stringify({
    type: 'sync',
    revision: db.revision,
    event: eventPayload,
    state: getPublicState(),
  });
  for (const client of sseClients) {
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
  const user = db.users.find((u) => u.id === payload.userId && u.active);
  if (!user) return res.status(401).json({ error: 'Kullanıcı aktif değil.' });
  req.user = user;
  req.effectiveRole = payload.activeRole || user.role;
  next();
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, revision: db.revision, clients: sseClients.size });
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
  res.json({
    token,
    user: sanitizeUser(user),
    requiresRoleSelect: Boolean(user.isSuperAdmin),
    state: getPublicState(),
  });
});

// Master Admin Role Perspective Selection
app.post('/api/auth/select-role', requireAuth, (req, res) => {
  if (!req.user.isSuperAdmin) {
    return res.status(403).json({ error: 'Bu işlem için sistem yöneticisi yetkisi gerekir.' });
  }
  const { role, staffType } = req.body || {};
  const allowed = ['principal', 'admin', 'teacher', 'staff'];
  if (!allowed.includes(role)) {
    return res.status(400).json({ error: 'Geçersiz rol.' });
  }
  req.user.role = role;
  req.user.staffType = role === 'staff' ? staffType || 'memur' : undefined;
  const token = signToken({ userId: req.user.id, activeRole: role });
  broadcastSync({ kind: 'info', title: 'Oturum rolü güncellendi' });
  res.json({ token, user: sanitizeUser(req.user), state: getPublicState() });
});

// Get full state
app.get('/api/state', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user), state: getPublicState() });
});

// Real-Time SSE stream
app.get('/api/events', requireAuth, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const client = { res, userId: req.user.id };
  sseClients.add(client);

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
    userId: req.user.id,
    subscription,
    createdAt: new Date().toISOString(),
  });
  persistDb();
  res.json({ ok: true });
});

app.post('/api/push/test', requireAuth, async (req, res) => {
  await sendWebPush([req.user.id], {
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
  const { name, email, password, role, staffType, title, branch, shift, room, extraPermissions, customResponsibilities } =
    req.body || {};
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
  const newUser = {
    id: uid('u'),
    name: String(name).trim(),
    email: normEmail,
    passwordHash: hashPassword(String(password)),
    role,
    staffType: role === 'staff' ? staffType || 'memur' : undefined,
    title: String(title || '').trim() || 'Personel',
    branch: branch ? String(branch).trim() : undefined,
    shift: shift ? String(shift).trim() : undefined,
    room: room ? String(room).trim() : undefined,
    avatarInitials: initials.toUpperCase() || 'TÖ',
    extraPermissions: Array.isArray(extraPermissions) ? extraPermissions : [],
    customResponsibilities: Array.isArray(customResponsibilities) ? customResponsibilities : [],
    active: true,
  };
  db.users.push(newUser);
  // Add to general school channel
  const general = db.channels.find((c) => c.id === 'ch-school-general');
  if (general && !general.participantIds.includes(newUser.id)) {
    general.participantIds.push(newUser.id);
  }
  broadcastSync({ kind: 'info', title: 'Yeni personel eklendi', body: newUser.name });
  res.json({ user: sanitizeUser(newUser) });
});

app.patch('/api/users/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'staff_manage')) {
    return res.status(403).json({ error: 'Personel düzenleme yetkiniz yok.' });
  }
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Personel bulunamadı.' });
  const { name, role, staffType, title, branch, shift, room, extraPermissions, customResponsibilities, active, password } =
    req.body || {};
  if (name !== undefined) target.name = String(name).trim();
  if (role !== undefined && !target.isSuperAdmin && role !== 'parent') target.role = role;
  if (staffType !== undefined) target.staffType = staffType;
  if (title !== undefined) target.title = String(title).trim();
  if (branch !== undefined) target.branch = branch ? String(branch).trim() : undefined;
  if (shift !== undefined) target.shift = shift ? String(shift).trim() : undefined;
  if (room !== undefined) target.room = room ? String(room).trim() : undefined;
  if (Array.isArray(extraPermissions)) target.extraPermissions = extraPermissions;
  if (Array.isArray(customResponsibilities)) target.customResponsibilities = customResponsibilities;
  if (typeof active === 'boolean' && !target.isSuperAdmin) target.active = active;
  if (password && String(password).trim().length >= 4) {
    target.passwordHash = hashPassword(String(password).trim());
  }
  broadcastSync({ kind: 'info', title: 'Personel yetkileri güncellendi', body: target.name });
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
  broadcastSync({ kind: 'info', title: 'Rol yetkileri güncellendi' });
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
  broadcastSync({ kind: 'info', title: 'Zil saatleri güncellendi' });
  res.json({ bellSchedule: db.bellSchedule });
});

// === ANNOUNCEMENTS ===
app.post('/api/announcements', requireAuth, async (req, res) => {
  if (!hasPerm(req.user, 'announcements_create')) {
    return res.status(403).json({ error: 'Duyuru yayınlama yetkiniz yok.' });
  }
  const { title, content, priority, audience, departmentName, attachmentName } = req.body || {};
  if (!title || !content) return res.status(400).json({ error: 'Başlık ve içerik zorunludur.' });

  const targetUserIds = db.users
    .filter((u) => {
      if (!u.active || u.role === 'parent') return false;
      if (audience === 'all') return true;
      if (audience === 'admin') return u.role === 'principal' || u.role === 'admin';
      if (audience === 'teachers') return u.role === 'principal' || u.role === 'admin' || u.role === 'teacher';
      if (audience === 'staff') return u.role === 'principal' || u.role === 'admin' || u.role === 'staff';
      if (audience === 'department') return u.role === 'principal' || u.role === 'admin' || u.role === 'teacher';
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
    attachmentName: attachmentName || undefined,
    authorId: req.user.id,
    authorName: req.user.name,
    authorTitle: req.user.title,
    createdAt: new Date().toISOString(),
    readBy: [req.user.id],
    targetUserIds,
  };
  db.announcements.unshift(ann);
  broadcastSync({
    kind: ann.priority === 'urgent' ? 'urgent' : 'info',
    title: ann.priority === 'urgent' ? `ACİL DUYURU: ${ann.title}` : `Yeni Duyuru: ${ann.title}`,
    body: ann.authorName,
  });
  await sendWebPush(
    targetUserIds.filter((id) => id !== req.user.id),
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
  if (!ann.readBy.includes(req.user.id)) {
    ann.readBy.push(req.user.id);
    broadcastSync();
  }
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
  broadcastSync({ kind: 'info', title: 'Ders programına ders eklendi', body: `${lesson.className} ${lesson.subject}` });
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
  broadcastSync({ kind: 'info', title: `${normalized.length} ders içe aktarıldı` });
  res.json({ count: normalized.length });
});

app.delete('/api/lessons/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'schedule_manage')) return res.status(403).json({ error: 'Yetkiniz yok.' });
  db.lessons = db.lessons.filter((l) => l.id !== req.params.id);
  broadcastSync();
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
  broadcastSync({
    kind: 'info',
    title: substituteTeacherId ? 'Yeni İkame Ataması' : 'İkame Kaldırıldı',
    body: `${lesson.day} ${lesson.period}. Ders • ${lesson.className}`,
  });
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
  broadcastSync({ kind: 'info', title: 'Nöbet eklendi', body: `${duty.day} • ${duty.location}` });
  res.json({ duty });
});

app.delete('/api/duties/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'duty_manage')) return res.status(403).json({ error: 'Yetkiniz yok.' });
  db.duties = db.duties.filter((d) => d.id !== req.params.id);
  broadcastSync();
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
    userId: req.user.id,
    userName: req.user.name,
    createdAt: new Date().toISOString(),
  };
  db.dutyLogs.unshift(log);
  broadcastSync({ kind: 'info', title: 'Nöbet defteri onayı kaydedildi', body: `${log.location} — ${log.userName}` });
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
  broadcastSync({ kind: 'info', title: 'DYK kursu eklendi', body: course.title });
  res.json({ course });
});

app.delete('/api/dyk/:id', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'schedule_manage')) return res.status(403).json({ error: 'Yetkiniz yok.' });
  db.dykCourses = db.dykCourses.filter((c) => c.id !== req.params.id);
  broadcastSync();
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
    createdById: req.user.id,
    createdByName: req.user.name,
    photoDataUrl: photoDataUrl || undefined,
    createdAt: now,
    updatedAt: now,
  };
  db.workOrders.unshift(wo);
  broadcastSync({ kind: wo.priority === 'Acil' ? 'urgent' : 'info', title: `Yeni İş Emri: ${wo.title}`, body: wo.location });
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
  broadcastSync({ kind: 'info', title: 'İş emri güncellendi', body: `${wo.title} (${wo.status})` });
  if (assignedToId) {
    await sendWebPush([assignedToId], {
      title: 'Size Yeni İş Emri Atandı',
      body: `${wo.title} — ${wo.location}`,
      url: '/tasks',
    });
  }
  res.json({ workOrder: wo });
});

// === REQUESTS ===
app.post('/api/requests', requireAuth, (req, res) => {
  const { type, title, description, dateRange, quantity } = req.body || {};
  const now = new Date().toISOString();
  const item = {
    id: uid('req'),
    type,
    title: String(title || '').trim(),
    description: String(description || '').trim(),
    dateRange: dateRange || undefined,
    quantity: quantity || undefined,
    requesterId: req.user.id,
    requesterName: req.user.name,
    requesterTitle: req.user.title,
    status: 'Bekliyor',
    createdAt: now,
    timeline: [{ status: 'Bekliyor', note: 'Talep oluşturuldu', actorName: req.user.name, timestamp: now }],
  };
  db.requests.unshift(item);
  broadcastSync({ kind: 'info', title: 'Yeni Talep', body: `${item.requesterName}: ${item.title}` });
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
    actorName: req.user.name,
    timestamp: new Date().toISOString(),
  });
  broadcastSync({ kind: 'info', title: 'Talep sonuçlandırıldı', body: `${item.title} → ${status}` });
  await sendWebPush([item.requesterId], {
    title: `Talebiniz: ${status}`,
    body: item.title,
    url: '/requests',
  });
  res.json({ request: item });
});

// === MEETINGS ===
app.post('/api/meetings', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'meetings_manage')) {
    return res.status(403).json({ error: 'Toplantı oluşturma yetkiniz yok.' });
  }
  const { title, group, date, time, location, agenda } = req.body || {};
  const meeting = {
    id: uid('meet'),
    title: String(title || '').trim(),
    group: String(group || '').trim(),
    date: String(date || '').trim(),
    time: String(time || '').trim(),
    location: String(location || '').trim(),
    status: 'Yaklaşan',
    organizerName: req.user.name,
    agenda: Array.isArray(agenda) ? agenda : [],
    decisions: [],
    actionItems: [],
    attendees: [{ userId: req.user.id, name: req.user.name, timestamp: new Date().toISOString(), viaQr: false }],
  };
  db.meetings.unshift(meeting);
  broadcastSync({ kind: 'info', title: 'Yeni Toplantı', body: meeting.title });
  res.json({ meeting });
});

app.post('/api/meetings/:id/decision', requireAuth, (req, res) => {
  if (!hasPerm(req.user, 'meetings_manage')) return res.status(403).json({ error: 'Yetkiniz yok.' });
  const m = db.meetings.find((x) => x.id === req.params.id);
  if (!m) return res.status(404).json({ error: 'Toplantı bulunamadı.' });
  const text = String(req.body?.decision || '').trim();
  if (text) m.decisions.push(text);
  broadcastSync();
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
    m.actionItems.push({ id: uid('ai'), text: String(text).trim(), ownerName: ownerName || req.user.name, completed: false });
  }
  broadcastSync();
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
    triggeredById: req.user.id,
    triggeredByName: req.user.name,
    triggeredByTitle: req.user.title,
    status: 'Aktif',
    createdAt: now,
    updatedAt: now,
  };
  db.safetyAlerts.unshift(alert);
  broadcastSync({
    kind: 'urgent',
    title: `ACİL GÜVENLİK ÇAĞRISI: ${location}`,
    body: `${req.user.name}${alert.note ? ' — ' + alert.note : ''}`,
  });
  await sendWebPush(null, {
    title: `ACİL GÜVENLİK ÇAĞRISI • ${location}`,
    body: `${req.user.name} acil destek istedi!`,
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
  alert.responderName = req.user.name;
  if (resolutionNote) alert.resolutionNote = resolutionNote;
  alert.updatedAt = new Date().toISOString();
  broadcastSync({ kind: 'info', title: `Güvenlik Çağrısı: ${status}`, body: alert.location });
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
    recordedBy: req.user.name,
    qrVerified: false,
  };
  db.visitors.unshift(visitor);
  broadcastSync({ kind: 'info', title: 'Ziyaretçi girişi', body: `${visitor.fullName} → ${visitor.visitingPerson}` });
  res.json({ visitor });
});

app.patch('/api/visitors/:id/checkout', requireAuth, (req, res) => {
  const v = db.visitors.find((x) => x.id === req.params.id);
  if (!v) return res.status(404).json({ error: 'Ziyaretçi bulunamadı.' });
  v.checkOutAt = new Date().toISOString();
  broadcastSync();
  res.json({ visitor: v });
});

// === MESSAGES ===
app.post('/api/channels/direct', requireAuth, (req, res) => {
  const { targetUserId } = req.body || {};
  const target = db.users.find((u) => u.id === targetUserId);
  if (!target) return res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
  let ch = db.channels.find(
    (c) => c.type === 'direct' && c.participantIds.includes(req.user.id) && c.participantIds.includes(target.id)
  );
  if (!ch) {
    ch = {
      id: uid('ch'),
      name: target.name,
      type: 'direct',
      description: 'Doğrudan resmi iletişim',
      participantIds: [req.user.id, target.id],
      messages: [],
    };
    db.channels.unshift(ch);
    broadcastSync();
  }
  res.json({ channel: ch });
});

app.post('/api/channels/:id/messages', requireAuth, async (req, res) => {
  const ch = db.channels.find((c) => c.id === req.params.id);
  if (!ch) return res.status(404).json({ error: 'Kanal bulunamadı.' });
  const text = String(req.body?.text || '').trim();
  if (!text) return res.status(400).json({ error: 'Mesaj boş olamaz.' });
  const msg = {
    id: uid('msg'),
    senderId: req.user.id,
    senderName: req.user.name,
    senderTitle: req.user.title,
    text,
    timestamp: new Date().toISOString(),
  };
  ch.messages.push(msg);
  broadcastSync({ kind: 'message', title: `${req.user.name}`, body: text.slice(0, 80) });
  await sendWebPush(
    ch.participantIds.filter((id) => id !== req.user.id),
    {
      title: `Yeni Mesaj — ${req.user.name}`,
      body: text.slice(0, 120),
      url: `/messages?channel=${ch.id}`,
    }
  );
  res.json({ message: msg });
});

// === QR CODE APPROVAL ENGINE (KYKTagram-style) ===
app.post('/api/qr/create', requireAuth, (req, res) => {
  const { kind, targetId, label } = req.body || {};
  const code = crypto.randomBytes(3).toString('hex').toUpperCase(); // 6-char human-readable + QR payload
  const token = {
    id: uid('qr'),
    code,
    kind, // 'duty_checkin' | 'meeting_attendance' | 'task_close' | 'visitor_pass'
    targetId: targetId || undefined,
    label: String(label || 'QR Onay Noktası').trim(),
    createdById: req.user.id,
    createdByName: req.user.name,
    createdAt: new Date().toISOString(),
    verifications: [],
  };
  db.qrTokens.unshift(token);
  broadcastSync({ kind: 'info', title: 'QR Onay Kodu Oluşturuldu', body: token.label });
  res.json({ qrToken: token });
});

app.post('/api/qr/verify', requireAuth, (req, res) => {
  const raw = String(req.body?.code || '').trim().toUpperCase();
  const code = raw.startsWith('TOO-QR:') ? raw.replace('TOO-QR:', '') : raw;
  const token = db.qrTokens.find((q) => q.code === code);
  if (!token) return res.status(404).json({ error: 'Geçersiz veya bulunamayan QR onay kodu.' });

  const now = new Date().toISOString();
  const record = {
    userId: req.user.id,
    userName: req.user.name,
    userTitle: req.user.title,
    timestamp: now,
  };
  token.verifications.unshift(record);

  // Trigger linked domain action automatically
  if (token.kind === 'duty_checkin') {
    db.dutyLogs.unshift({
      id: uid('dlog'),
      dutyId: token.targetId,
      location: token.label,
      status: 'Sorunsuz Tamamlandı',
      note: `QR (${token.code}) ile doğrulandı`,
      qrVerified: true,
      userId: req.user.id,
      userName: req.user.name,
      createdAt: now,
    });
  } else if (token.kind === 'meeting_attendance' && token.targetId) {
    const m = db.meetings.find((x) => x.id === token.targetId);
    if (m) {
      if (!m.attendees) m.attendees = [];
      if (!m.attendees.some((a) => a.userId === req.user.id)) {
        m.attendees.push({ userId: req.user.id, name: req.user.name, timestamp: now, viaQr: true });
      }
    }
  } else if (token.kind === 'task_close' && token.targetId) {
    const wo = db.workOrders.find((w) => w.id === token.targetId);
    if (wo) {
      wo.status = 'Çözüldü';
      wo.qrVerified = true;
      wo.closingNote = `${req.user.name} tarafından sahada QR (${token.code}) ile onaylanıp kapatıldı.`;
      wo.updatedAt = now;
    }
  } else if (token.kind === 'visitor_pass' && token.targetId) {
    const vis = db.visitors.find((v) => v.id === token.targetId);
    if (vis) vis.qrVerified = true;
  }

  broadcastSync({
    kind: 'info',
    title: 'QR Onayı Tamamlandı',
    body: `${req.user.name} • ${token.label}`,
  });
  res.json({ ok: true, qrToken: token });
});

// === EXAM PANEL (SINAV PANOSU — BIGA MYO FULL FEATURE PARITY, REAL-TIME SYNCED) ===
app.put('/api/exam-panel', requireAuth, async (req, res) => {
  if (!hasPerm(req.user, 'exams_manage')) {
    return res.status(403).json({ error: 'Sınav Panosu yönetim yetkiniz yok.' });
  }
  const { examPanel, notifyMessage } = req.body || {};
  if (!examPanel || typeof examPanel !== 'object') {
    return res.status(400).json({ error: 'Geçersiz sınav verisi.' });
  }
  db.examPanel = examPanel;
  broadcastSync({
    kind: 'info',
    title: notifyMessage || 'Sınav Panosu güncellendi',
    body: `${req.user.name} tarafından senkronize edildi`,
  });
  if (notifyMessage) {
    const mgmtIds = db.users
      .filter((u) => u.active && u.id !== req.user.id && (u.role === 'principal' || u.role === 'admin'))
      .map((u) => u.id);
    await sendWebPush(mgmtIds, {
      title: 'Sınav Panosu Güncellendi',
      body: `${req.user.name}: ${notifyMessage}`,
      url: '/exams',
    });
  }
  res.json({ examPanel: db.examPanel });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Turgut Ozal API listening on http://127.0.0.1:${PORT}`);
});
