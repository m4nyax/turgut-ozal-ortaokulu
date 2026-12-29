import crypto from 'node:crypto';

export const DEFAULT_MORNING_BELLS = [
  { period: 1, label: '1. Ders', start: '07:50', end: '08:30' },
  { period: 2, label: '2. Ders', start: '08:40', end: '09:20' },
  { period: 3, label: '3. Ders', start: '09:30', end: '10:10' },
  { period: 4, label: '4. Ders', start: '10:20', end: '11:00' },
  { period: 5, label: '5. Ders', start: '11:10', end: '11:50' },
  { period: 6, label: '6. Ders', start: '12:00', end: '12:40' },
  { period: 7, label: '7. Ders', start: '12:50', end: '13:30' },
];

export const DEFAULT_AFTERNOON_BELLS = [
  { period: 1, label: '1. Ders', start: '13:40', end: '14:20' },
  { period: 2, label: '2. Ders', start: '14:30', end: '15:10' },
  { period: 3, label: '3. Ders', start: '15:20', end: '16:00' },
  { period: 4, label: '4. Ders', start: '16:10', end: '16:50' },
  { period: 5, label: '5. Ders', start: '17:00', end: '17:40' },
  { period: 6, label: '6. Ders', start: '17:50', end: '18:30' },
  { period: 7, label: '7. Ders', start: '18:40', end: '19:20' },
];

export const DEFAULT_BELL_CONFIG = {
  shiftMode: 'dual',
  morningLabel: 'Sabahçı (6 ve 8. Sınıflar)',
  afternoonLabel: 'Öğleci (5 ve 7. Sınıflar)',
  morningGrades: ['6', '8'],
  afternoonGrades: ['5', '7'],
  morningSchedule: DEFAULT_MORNING_BELLS,
  afternoonSchedule: DEFAULT_AFTERNOON_BELLS,
  lgsDate: '2027-06-06',
};

export const DEFAULT_FACILITIES = [
  {
    id: 'fac-fen-1',
    name: 'Fen Laboratuvarı 1',
    kind: 'lab',
    floor: '1. Kat',
    capacity: 30,
    features: ['Deney Masaları', 'Etkileşimli Tahta', 'Lavabo'],
    active: true,
  },
  {
    id: 'fac-fen-2',
    name: 'Fen Laboratuvarı 2',
    kind: 'lab',
    floor: '2. Kat',
    capacity: 30,
    features: ['Mikroskop Seti', 'Etkileşimli Tahta'],
    active: true,
  },
  {
    id: 'fac-bilisim',
    name: 'Bilişim Teknolojileri Sınıfı',
    kind: 'computer',
    floor: '1. Kat',
    capacity: 30,
    features: ['Bilgisayar İstasyonları', 'Fiber İnternet', 'Etkileşimli Tahta'],
    active: true,
  },
  {
    id: 'fac-teknoloji',
    name: 'İş-Teknik / Teknoloji-Tasarım Atölyesi',
    kind: 'workshop',
    floor: 'Zemin Kat',
    capacity: 28,
    features: ['Atölye Tezgahları', 'Malzeme Dolabı'],
    active: true,
  },
  {
    id: 'fac-salon',
    name: 'Çok Amaçlı Salon (Konferans)',
    kind: 'hall',
    floor: 'Zemin Kat',
    capacity: 120,
    features: ['Projeksiyon', 'Ses Sistemi', 'Sahne / Kürsü'],
    active: true,
  },
  {
    id: 'fac-kutuphane',
    name: 'Okul Kütüphanesi (3.501+ Kitap)',
    kind: 'library',
    floor: '1. Kat',
    capacity: 32,
    features: ['Okuma Masaları', 'Z-Kütüphane Köşesi'],
    active: true,
  },
  {
    id: 'fac-oyun',
    name: 'Oyun Odası (Anasınıfı & Etkinlik)',
    kind: 'playroom',
    floor: 'Zemin Kat',
    capacity: 24,
    features: ['Güvenli Zemin', 'Eğitsel Materyaller'],
    active: true,
  },
];

export const DEFAULT_PRESCHOOL_MENUS = [
  { day: 'Pazartesi', breakfast: '', lunch: '', snack: '', allergenNote: '' },
  { day: 'Salı', breakfast: '', lunch: '', snack: '', allergenNote: '' },
  { day: 'Çarşamba', breakfast: '', lunch: '', snack: '', allergenNote: '' },
  { day: 'Perşembe', breakfast: '', lunch: '', snack: '', allergenNote: '' },
  { day: 'Cuma', breakfast: '', lunch: '', snack: '', allergenNote: '' },
];

export const DEFAULT_SPECIAL_DAYS = [
  {
    id: 'sd-29ekim',
    title: '29 Ekim Cumhuriyet Bayramı',
    date: '2026-10-29',
    category: 'Resmî Bayram',
    responsibleTeacherIds: [],
    note: 'Tören ve pano hazırlığı',
  },
  {
    id: 'sd-10kasim',
    title: '10 Kasım Atatürk’ü Anma Günü',
    date: '2026-11-10',
    category: 'Anma Günü',
    responsibleTeacherIds: [],
    note: '09:05 saygı duruşu ve anma programı',
  },
  {
    id: 'sd-24kasim',
    title: '24 Kasım Öğretmenler Günü',
    date: '2026-11-24',
    category: 'Belirli Hafta',
    responsibleTeacherIds: [],
  },
  {
    id: 'sd-18mart',
    title: '18 Mart Çanakkale Zaferi ve Şehitleri Anma Günü',
    date: '2027-03-18',
    category: 'Anma Günü',
    responsibleTeacherIds: [],
  },
  {
    id: 'sd-23nisan',
    title: '23 Nisan Ulusal Egemenlik ve Çocuk Bayramı',
    date: '2027-04-23',
    category: 'Resmî Bayram',
    responsibleTeacherIds: [],
  },
  {
    id: 'sd-tubitak',
    title: 'TÜBİTAK 4006 Bilim Fuarı',
    date: '2027-05-14',
    category: 'Okul Etkinliği / Fuar',
    responsibleTeacherIds: [],
    note: 'Proje sergisi ve okul bahçesi/çok amaçlı salon hazırlığı',
  },
  {
    id: 'sd-19mayis',
    title: '19 Mayıs Atatürk’ü Anma, Gençlik ve Spor Bayramı',
    date: '2027-05-19',
    category: 'Resmî Bayram',
    responsibleTeacherIds: [],
  },
];

export const DAYS_TR = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];

export function inferShiftFromClassName(className, bellConfig = DEFAULT_BELL_CONFIG) {
  const s = String(className || '').trim();
  const match = s.match(/^([5678])/);
  if (match && bellConfig?.shiftMode === 'dual') {
    const grade = match[1];
    if (Array.isArray(bellConfig.afternoonGrades) && bellConfig.afternoonGrades.includes(grade)) {
      return 'afternoon';
    }
    if (Array.isArray(bellConfig.morningGrades) && bellConfig.morningGrades.includes(grade)) {
      return 'morning';
    }
  }
  return 'morning';
}

export function isPdrAuthorizedUser(user, rolePermissions) {
  if (!user) return false;
  if (user.role === 'principal') return true;
  if (user.isSuperAdmin && !user.inPerspectivePreview) return true;
  if (Array.isArray(user.extraPermissions) && user.extraPermissions.includes('pdr_manage')) return true;
  if (rolePermissions && Array.isArray(rolePermissions[user.role]) && rolePermissions[user.role].includes('pdr_manage')) {
    return true;
  }
  const hay = `${user.title || ''} ${user.branch || ''} ${(user.branches || []).join(' ')}`.toLocaleLowerCase('tr-TR');
  return hay.includes('rehber') || hay.includes('pdr') || hay.includes('psikolojik');
}

export function ensureEcosystemCollections(targetDb) {
  if (!targetDb.bellConfig || typeof targetDb.bellConfig !== 'object') {
    targetDb.bellConfig = {
      ...DEFAULT_BELL_CONFIG,
      morningSchedule:
        Array.isArray(targetDb.bellSchedule) && targetDb.bellSchedule.length > 0
          ? targetDb.bellSchedule
          : DEFAULT_MORNING_BELLS,
      afternoonSchedule: DEFAULT_AFTERNOON_BELLS,
    };
  } else {
    targetDb.bellConfig = {
      ...DEFAULT_BELL_CONFIG,
      ...targetDb.bellConfig,
      morningSchedule:
        Array.isArray(targetDb.bellConfig.morningSchedule) && targetDb.bellConfig.morningSchedule.length > 0
          ? targetDb.bellConfig.morningSchedule
          : DEFAULT_MORNING_BELLS,
      afternoonSchedule:
        Array.isArray(targetDb.bellConfig.afternoonSchedule) && targetDb.bellConfig.afternoonSchedule.length > 0
          ? targetDb.bellConfig.afternoonSchedule
          : DEFAULT_AFTERNOON_BELLS,
    };
  }

  if (!Array.isArray(targetDb.facilities) || targetDb.facilities.length === 0) {
    targetDb.facilities = DEFAULT_FACILITIES.map((f) => ({ ...f, features: [...f.features] }));
  }
  if (!Array.isArray(targetDb.reservations)) targetDb.reservations = [];
  if (!Array.isArray(targetDb.cleanlinessScores)) targetDb.cleanlinessScores = [];
  if (!Array.isArray(targetDb.cleaningChecks)) targetDb.cleaningChecks = [];
  if (!Array.isArray(targetDb.libraryBooks)) targetDb.libraryBooks = [];
  if (!Array.isArray(targetDb.libraryLoans)) targetDb.libraryLoans = [];
  if (!Array.isArray(targetDb.preschoolMenus) || targetDb.preschoolMenus.length === 0) {
    targetDb.preschoolMenus = DEFAULT_PRESCHOOL_MENUS.map((m) => ({ ...m }));
  }
  if (!Array.isArray(targetDb.preschoolPickups)) targetDb.preschoolPickups = [];
  if (!Array.isArray(targetDb.bepPlans)) targetDb.bepPlans = [];
  if (!Array.isArray(targetDb.ekDersAdjustments)) targetDb.ekDersAdjustments = [];
  if (!Array.isArray(targetDb.teacherOfficeHours)) targetDb.teacherOfficeHours = [];
  if (!Array.isArray(targetDb.parentAppointments)) targetDb.parentAppointments = [];
  if (!Array.isArray(targetDb.pdrReferrals)) targetDb.pdrReferrals = [];
  if (!Array.isArray(targetDb.pdrSessions)) targetDb.pdrSessions = [];
  if (!Array.isArray(targetDb.committees)) targetDb.committees = [];
  if (!Array.isArray(targetDb.specialDays) || targetDb.specialDays.length === 0) {
    targetDb.specialDays = DEFAULT_SPECIAL_DAYS.map((s) => ({ ...s, responsibleTeacherIds: [...s.responsibleTeacherIds] }));
  }
  if (!Array.isArray(targetDb.lgsTrials)) targetDb.lgsTrials = [];
  if (!Array.isArray(targetDb.dutyStudents)) targetDb.dutyStudents = [];
  if (!Array.isArray(targetDb.schoolBuses)) targetDb.schoolBuses = [];
  if (!Array.isArray(targetDb.polls)) targetDb.polls = [];
  if (!Array.isArray(targetDb.parentAccessCodes)) targetDb.parentAccessCodes = [];

  return targetDb;
}

function getTurkishWeekdayFromIso(isoDate) {
  const [y, m, d] = String(isoDate || '').split('-').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  const map = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  return map[dt.getUTCDay()];
}

function getTurkeyTodayName() {
  const iso = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return getTurkishWeekdayFromIso(iso) || 'Pazartesi';
}

function getUserBranchList(user) {
  if (!user) return [];
  if (Array.isArray(user.branches) && user.branches.length > 0) {
    return user.branches.map((b) => String(b).trim()).filter(Boolean);
  }
  if (user.branch) {
    return String(user.branch)
      .split(/[,•;/|]+/)
      .map((b) => b.trim())
      .filter(Boolean);
  }
  return [];
}

export function registerEcosystemRoutes({
  app,
  getDb,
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
}) {
  const publicPortalLimiter = createRateLimiter({
    windowMs: 5 * 60 * 1000,
    max: 60,
    message: 'Çok fazla sorgulama yapıldı. Lütfen biraz bekleyin.',
  });

  const logAction = (req, action, entityType, entityId, summary, meta) => {
    storage.logAudit({
      actorId: req?.dbUser?.id || 'public',
      actorName: req?.dbUser?.name || 'Harici / Sistem',
      actorRole: req?.user?.role || 'public',
      action,
      entityType,
      entityId,
      summary,
      meta,
    });
  };

  // ==========================================================================
  // MODULE 15: SQLite Health & Audit Trail Viewer
  // ==========================================================================
  app.get('/api/db/health', requireAuth, (_req, res) => {
    res.json({ stats: storage.getStats() });
  });

  app.get('/api/audit-logs', requireAuth, (req, res) => {
    if (!hasPerm(req.user, 'staff_manage') && req.user.role !== 'principal') {
      return res.status(403).json({ error: 'Denetim kayıtlarını görüntüleme yetkiniz yok.' });
    }
    const logs = storage.queryAuditLogs({
      limit: req.query.limit,
      entityType: req.query.entityType,
      action: req.query.action,
      search: req.query.search,
    });
    res.json({ logs, stats: storage.getStats() });
  });

  // ==========================================================================
  // MODULE 1: Dual-Shift Bell Configuration (Sabahçı 6-8 / Öğleci 5-7)
  // ==========================================================================
  app.put('/api/bell-config', requireAuth, (req, res) => {
    if (!hasPerm(req.user, 'schedule_manage') && !hasPerm(req.user, 'staff_manage')) {
      return res.status(403).json({ error: 'Zil saatlerini ve ikili öğretim ayarını düzenleme yetkiniz yok.' });
    }
    const db = getDb();
    const {
      shiftMode,
      morningLabel,
      afternoonLabel,
      morningGrades,
      afternoonGrades,
      morningSchedule,
      afternoonSchedule,
      lgsDate,
    } = req.body || {};

    const cleanSchedule = (list, fallback) => {
      if (!Array.isArray(list) || list.length === 0) return fallback;
      return list
        .map((p, idx) => ({
          period: Number(p.period) || idx + 1,
          label: String(p.label || `${idx + 1}. Ders`).trim(),
          start: String(p.start || '07:50').trim(),
          end: String(p.end || '08:30').trim(),
        }))
        .slice(0, 12);
    };

    const nextMorning = cleanSchedule(morningSchedule, db.bellConfig.morningSchedule);
    const nextAfternoon = cleanSchedule(afternoonSchedule, db.bellConfig.afternoonSchedule);

    db.bellConfig = {
      shiftMode: shiftMode === 'single' ? 'single' : 'dual',
      morningLabel: String(morningLabel || DEFAULT_BELL_CONFIG.morningLabel).trim(),
      afternoonLabel: String(afternoonLabel || DEFAULT_BELL_CONFIG.afternoonLabel).trim(),
      morningGrades: Array.isArray(morningGrades) && morningGrades.length ? morningGrades.map(String) : ['6', '8'],
      afternoonGrades:
        Array.isArray(afternoonGrades) && afternoonGrades.length ? afternoonGrades.map(String) : ['5', '7'],
      morningSchedule: nextMorning,
      afternoonSchedule: nextAfternoon,
      lgsDate: lgsDate ? String(lgsDate).trim() : db.bellConfig.lgsDate || '2027-06-06',
    };
    db.bellSchedule = nextMorning;

    logAction(
      req,
      'UPDATE',
      'bell_config',
      'bell-config',
      `Zil düzeni güncellendi (${db.bellConfig.shiftMode === 'dual' ? 'İkili Öğretim: Sabahçı/Öğleci' : 'Tekli Öğretim'})`
    );
    broadcastSync(
      {
        kind: 'info',
        title: 'Zil Saatleri Güncellendi',
        body: db.bellConfig.shiftMode === 'dual' ? 'Sabahçı & Öğleci ikili öğretim aktif' : 'Tekli öğretim aktif',
      },
      req.dbUser.id
    );
    res.json({ bellConfig: db.bellConfig, bellSchedule: db.bellSchedule });
  });

  // ==========================================================================
  // MODULE 2: Facility & Lab Reservations (with Conflict Check & Auto WorkOrder)
  // ==========================================================================
  app.post('/api/facilities', requireAuth, (req, res) => {
    if (!hasPerm(req.user, 'schedule_manage') && !hasPerm(req.user, 'staff_manage')) {
      return res.status(403).json({ error: 'Ortak mekan tanımlama yetkiniz yok.' });
    }
    const db = getDb();
    const { name, kind, floor, capacity, features } = req.body || {};
    if (!String(name || '').trim()) {
      return res.status(400).json({ error: 'Mekan adı zorunludur.' });
    }
    const fac = {
      id: uid('fac'),
      name: String(name).trim(),
      kind: ['lab', 'computer', 'workshop', 'hall', 'library', 'playroom', 'other'].includes(kind) ? kind : 'other',
      floor: String(floor || 'Zemin Kat').trim(),
      capacity: Math.max(1, Number(capacity) || 30),
      features: Array.isArray(features)
        ? features.map((f) => String(f).trim()).filter(Boolean)
        : String(features || '')
            .split(',')
            .map((f) => f.trim())
            .filter(Boolean),
      active: true,
    };
    db.facilities.push(fac);
    logAction(req, 'CREATE', 'facility', fac.id, `Yeni ortak mekan eklendi: ${fac.name}`);
    broadcastSync(null, req.dbUser.id);
    res.json({ facility: fac });
  });

  app.delete('/api/facilities/:id', requireAuth, (req, res) => {
    if (!hasPerm(req.user, 'schedule_manage') && !hasPerm(req.user, 'staff_manage')) {
      return res.status(403).json({ error: 'Yetkiniz yok.' });
    }
    const db = getDb();
    const idx = db.facilities.findIndex((f) => f.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Mekan bulunamadı.' });
    const [removed] = db.facilities.splice(idx, 1);
    db.reservations = db.reservations.filter((r) => r.facilityId !== removed.id);
    logAction(req, 'DELETE', 'facility', removed.id, `Ortak mekan silindi: ${removed.name}`);
    broadcastSync(null, req.dbUser.id);
    res.json({ ok: true });
  });

  app.post('/api/reservations', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) {
      return res.status(403).json({ error: 'Mekan rezervasyonunu öğretmenler ve idareciler oluşturabilir.' });
    }
    const db = getDb();
    const { facilityId, date, shift, period, className, purpose, techRequestNote, createWorkOrder } = req.body || {};
    const fac = db.facilities.find((f) => f.id === facilityId && f.active);
    if (!fac) return res.status(404).json({ error: 'Seçilen ortak mekan bulunamadı.' });
    const cleanDate = String(date || getTurkeyDateIso()).trim();
    const cleanShift = shift === 'afternoon' ? 'afternoon' : 'morning';
    const cleanPeriod = Math.max(1, Math.min(10, Number(period) || 1));

    const conflict = db.reservations.find(
      (r) => r.facilityId === fac.id && r.date === cleanDate && r.shift === cleanShift && r.period === cleanPeriod
    );
    if (conflict) {
      return res.status(409).json({
        error: `${fac.name} bu tarih ve saatte (${conflict.teacherName} — ${conflict.className}) tarafından rezerve edilmiş.`,
      });
    }

    const schedule =
      cleanShift === 'afternoon' ? db.bellConfig.afternoonSchedule : db.bellConfig.morningSchedule;
    const bell = schedule.find((b) => b.period === cleanPeriod);
    const timeRange = bell ? `${bell.start} - ${bell.end}` : `${cleanPeriod}. Ders`;

    const reservation = {
      id: uid('resv'),
      facilityId: fac.id,
      facilityName: fac.name,
      date: cleanDate,
      shift: cleanShift,
      period: cleanPeriod,
      timeRange,
      className: String(className || 'Genel').trim(),
      purpose: String(purpose || 'Ders / Etkinlik').trim(),
      teacherId: req.dbUser.id,
      teacherName: req.dbUser.name,
      techRequestNote: techRequestNote ? String(techRequestNote).trim() : undefined,
      qrVerified: false,
      createdAt: new Date().toISOString(),
    };
    db.reservations.unshift(reservation);

    // Optional automatic technical preparation WorkOrder (e.g., Konferans Salonu projeksiyon/ses)
    if (createWorkOrder && reservation.techRequestNote) {
      db.workOrders.unshift({
        id: uid('wo'),
        title: `${fac.name} Etkinlik Hazırlığı (${cleanDate} ${timeRange})`,
        category: 'Akıllı Tahta',
        location: fac.name,
        description: `${req.dbUser.name} (${reservation.className}): ${reservation.techRequestNote}`,
        priority: 'Normal',
        status: 'Açık',
        createdById: req.dbUser.id,
        createdByName: req.dbUser.name,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }

    logAction(
      req,
      'CREATE',
      'reservation',
      reservation.id,
      `${fac.name} rezerve edildi (${cleanDate} ${cleanShift === 'afternoon' ? 'Öğleci' : 'Sabahçı'} ${cleanPeriod}. Ders)`
    );
    broadcastSync(
      {
        kind: 'info',
        title: 'Mekan Rezervasyonu',
        body: `${fac.name} • ${cleanDate} ${timeRange} (${req.dbUser.name})`,
      },
      req.dbUser.id
    );
    res.json({ reservation });
  });

  app.delete('/api/reservations/:id', requireAuth, (req, res) => {
    const db = getDb();
    const idx = db.reservations.findIndex((r) => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Rezervasyon bulunamadı.' });
    const target = db.reservations[idx];
    const canDelete =
      target.teacherId === req.dbUser.id ||
      hasPerm(req.user, 'schedule_manage') ||
      req.user.role === 'principal' ||
      req.user.role === 'admin';
    if (!canDelete) return res.status(403).json({ error: 'Yalnızca kendi rezervasyonunuzu iptal edebilirsiniz.' });
    db.reservations.splice(idx, 1);
    logAction(req, 'DELETE', 'reservation', target.id, `Rezervasyon iptal edildi: ${target.facilityName} (${target.date})`);
    broadcastSync(null, req.dbUser.id);
    res.json({ ok: true });
  });

  // ==========================================================================
  // MODULE 3: "Temiz Sınıflar" Daily Scoring & Cleaning Checklist
  // ==========================================================================
  app.post('/api/cleanliness/scores', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) {
      return res.status(403).json({ error: 'Temiz Sınıflar puanlamasını öğretmenler ve idareciler girebilir.' });
    }
    const db = getDb();
    const { date, shift, className, deskOrder, boardFloor, recycling, note } = req.body || {};
    const cleanClass = String(className || '').trim();
    if (!cleanClass) return res.status(400).json({ error: 'Şube seçimi zorunludur.' });
    const cleanDate = String(date || getTurkeyDateIso()).trim();
    const cleanShift = shift === 'afternoon' ? 'afternoon' : inferShiftFromClassName(cleanClass, db.bellConfig);
    const clamp5 = (n) => Math.max(1, Math.min(5, Number(n) || 5));
    const dScore = clamp5(deskOrder);
    const bScore = clamp5(boardFloor);
    const rScore = clamp5(recycling);
    const averageScore = Number(((dScore + bScore + rScore) / 3).toFixed(2));

    const existingIdx = db.cleanlinessScores.findIndex(
      (s) => s.date === cleanDate && s.shift === cleanShift && s.className === cleanClass
    );
    const entry = {
      id: existingIdx >= 0 ? db.cleanlinessScores[existingIdx].id : uid('cln'),
      date: cleanDate,
      shift: cleanShift,
      className: cleanClass,
      deskOrder: dScore,
      boardFloor: bScore,
      recycling: rScore,
      averageScore,
      note: note ? String(note).trim() : undefined,
      scorerId: req.dbUser.id,
      scorerName: req.dbUser.name,
      createdAt: new Date().toISOString(),
    };
    if (existingIdx >= 0) db.cleanlinessScores[existingIdx] = entry;
    else db.cleanlinessScores.unshift(entry);

    logAction(
      req,
      'UPSERT',
      'cleanliness',
      entry.id,
      `Temiz Sınıflar puanı: ${cleanClass} (${averageScore}/5)`
    );
    broadcastSync(null, req.dbUser.id);
    res.json({ score: entry });
  });

  app.delete('/api/cleanliness/scores/:id', requireAuth, (req, res) => {
    const db = getDb();
    const idx = db.cleanlinessScores.findIndex((s) => s.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Puan kaydı bulunamadı.' });
    const item = db.cleanlinessScores[idx];
    if (item.scorerId !== req.dbUser.id && req.user.role !== 'principal' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Bu kaydı silme yetkiniz yok.' });
    }
    db.cleanlinessScores.splice(idx, 1);
    logAction(req, 'DELETE', 'cleanliness', item.id, `Temiz Sınıflar puanı silindi: ${item.className}`);
    broadcastSync(null, req.dbUser.id);
    res.json({ ok: true });
  });

  app.post('/api/cleanliness/cleaning-check', requireAuth, (req, res) => {
    const db = getDb();
    const { date, shift, zone, completed, note } = req.body || {};
    const cleanZone = String(zone || '').trim();
    if (!cleanZone) return res.status(400).json({ error: 'Bölge adı zorunludur.' });
    const cleanDate = String(date || getTurkeyDateIso()).trim();
    const cleanShift = shift === 'afternoon' ? 'afternoon' : 'morning';

    const idx = db.cleaningChecks.findIndex(
      (c) => c.date === cleanDate && c.shift === cleanShift && c.zone === cleanZone
    );
    const nextItem = {
      id: idx >= 0 ? db.cleaningChecks[idx].id : uid('chk'),
      date: cleanDate,
      shift: cleanShift,
      zone: cleanZone,
      completed: Boolean(completed),
      completedById: completed ? req.dbUser.id : undefined,
      completedByName: completed ? req.dbUser.name : undefined,
      completedAt: completed ? new Date().toISOString() : undefined,
      note: note ? String(note).trim() : undefined,
    };
    if (idx >= 0) db.cleaningChecks[idx] = nextItem;
    else db.cleaningChecks.unshift(nextItem);

    logAction(
      req,
      'UPDATE',
      'cleaning_check',
      nextItem.id,
      `Temizlik kontrolü (${cleanZone}): ${completed ? 'Tamamlandı' : 'Bekliyor'}`
    );
    broadcastSync(null, req.dbUser.id);
    res.json({ check: nextItem });
  });

  // ==========================================================================
  // MODULE 4: School Library (3,501+ Books, ISBN/QR Lending & Returns)
  // ==========================================================================
  app.post('/api/library/books', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role) && !hasPerm(req.user, 'library_manage')) {
      return res.status(403).json({ error: 'Kütüphane envanterine kitap ekleme yetkiniz yok.' });
    }
    const db = getDb();
    const rawList = Array.isArray(req.body?.books) ? req.body.books : [req.body];
    let added = 0;
    const created = [];

    for (const raw of rawList) {
      const title = String(raw?.title || '').trim();
      if (!title) continue;
      const isbn = String(raw?.isbn || `TOO-${crypto.randomBytes(3).toString('hex').toUpperCase()}`).trim();
      const copies = Math.max(1, Number(raw?.copiesTotal) || 1);
      const book = {
        id: uid('bk'),
        title,
        author: String(raw?.author || 'Belirtilmedi').trim(),
        isbn,
        category: String(raw?.category || 'Roman / Hikaye').trim(),
        shelf: String(raw?.shelf || 'A-1').trim(),
        copiesTotal: copies,
        copiesAvailable: copies,
        createdAt: new Date().toISOString(),
      };
      db.libraryBooks.unshift(book);
      created.push(book);
      added++;
    }
    if (added === 0) return res.status(400).json({ error: 'Geçerli en az bir kitap başlığı girilmelidir.' });
    logAction(req, 'CREATE', 'library_book', created[0].id, `Kütüphaneye ${added} kitap eklendi`);
    broadcastSync(null, req.dbUser.id);
    res.json({ added, books: created });
  });

  app.delete('/api/library/books/:id', requireAuth, (req, res) => {
    if (!hasPerm(req.user, 'library_manage') && req.user.role !== 'principal' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Kitap silme yetkiniz yok.' });
    }
    const db = getDb();
    const idx = db.libraryBooks.findIndex((b) => b.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Kitap bulunamadı.' });
    const [removed] = db.libraryBooks.splice(idx, 1);
    logAction(req, 'DELETE', 'library_book', removed.id, `Kitap envanterden kaldırıldı: ${removed.title}`);
    broadcastSync(null, req.dbUser.id);
    res.json({ ok: true });
  });

  app.post('/api/library/loans', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role) && !hasPerm(req.user, 'library_manage')) {
      return res.status(403).json({ error: 'Ödünç kitap verme yetkiniz yok.' });
    }
    const db = getDb();
    const { bookId, studentId, dueDays } = req.body || {};
    const book = db.libraryBooks.find((b) => b.id === bookId);
    if (!book) return res.status(404).json({ error: 'Kitap bulunamadı.' });
    if (book.copiesAvailable <= 0) {
      return res.status(409).json({ error: 'Bu kitabın rafta müsait kopyası kalmamış.' });
    }
    const student = db.students.find((s) => s.id === studentId);
    if (!student) return res.status(404).json({ error: 'Öğrenci bulunamadı.' });

    const days = Math.max(1, Math.min(60, Number(dueDays) || 14));
    const dueDt = new Date(Date.now() + days * 86400 * 1000);
    const dueDate = getTurkeyDateIso(dueDt);

    book.copiesAvailable -= 1;
    const loan = {
      id: uid('loan'),
      bookId: book.id,
      bookTitle: book.title,
      bookIsbn: book.isbn,
      studentId: student.id,
      studentNo: student.studentNo,
      studentName: student.fullName,
      className: student.className,
      borrowedAt: new Date().toISOString(),
      dueDate,
      issuedById: req.dbUser.id,
      issuedByName: req.dbUser.name,
    };
    db.libraryLoans.unshift(loan);
    logAction(req, 'CREATE', 'library_loan', loan.id, `Kitap ödünç verildi: "${book.title}" -> ${student.fullName} (${student.className})`);
    broadcastSync(null, req.dbUser.id, { academicOnly: true });
    res.json({ loan });
  });

  app.post('/api/library/loans/:id/return', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role) && !hasPerm(req.user, 'library_manage')) {
      return res.status(403).json({ error: 'Kitap iade alma yetkiniz yok.' });
    }
    const db = getDb();
    const loan = db.libraryLoans.find((l) => l.id === req.params.id);
    if (!loan) return res.status(404).json({ error: 'Ödünç kaydı bulunamadı.' });
    if (loan.returnedAt) return res.status(400).json({ error: 'Bu kitap zaten iade alınmış.' });

    loan.returnedAt = new Date().toISOString();
    const book = db.libraryBooks.find((b) => b.id === loan.bookId);
    if (book) {
      book.copiesAvailable = Math.min(book.copiesTotal, book.copiesAvailable + 1);
    }
    logAction(req, 'UPDATE', 'library_loan', loan.id, `Kitap iade alındı: "${loan.bookTitle}" (${loan.studentName})`);
    broadcastSync(null, req.dbUser.id, { academicOnly: true });
    res.json({ loan });
  });

  // ==========================================================================
  // MODULE 5: Preschool (3 Classes) & Special Ed / BEP / Support Room
  // ==========================================================================
  app.put('/api/preschool/menu', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) {
      return res.status(403).json({ error: 'Yemekhane menüsünü güncelleme yetkiniz yok.' });
    }
    const db = getDb();
    const { menus } = req.body || {};
    if (!Array.isArray(menus)) return res.status(400).json({ error: 'Geçersiz menü listesi.' });
    db.preschoolMenus = DAYS_TR.map((day) => {
      const found = menus.find((m) => m.day === day) || {};
      return {
        day,
        breakfast: String(found.breakfast || '').trim(),
        lunch: String(found.lunch || '').trim(),
        snack: String(found.snack || '').trim(),
        allergenNote: String(found.allergenNote || '').trim() || undefined,
      };
    });
    logAction(req, 'UPDATE', 'preschool_menu', 'weekly', 'Anasınıfı haftalık yemekhane menüsü güncellendi');
    broadcastSync(null, req.dbUser.id);
    res.json({ preschoolMenus: db.preschoolMenus });
  });

  app.post('/api/preschool/pickups', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) {
      return res.status(403).json({ error: 'Yetkili teslim listesi ekleme yetkiniz yok.' });
    }
    const db = getDb();
    const { studentId, studentName, className, authorizedGuardians, note } = req.body || {};
    const stu = studentId ? db.students.find((s) => s.id === studentId) : null;
    const finalName = stu ? stu.fullName : String(studentName || '').trim();
    const finalClass = stu ? stu.className : String(className || 'Anasınıfı-A').trim();
    if (!finalName) return res.status(400).json({ error: 'Öğrenci adı zorunludur.' });

    const guardians = Array.isArray(authorizedGuardians)
      ? authorizedGuardians.map((g) => String(g).trim()).filter(Boolean)
      : String(authorizedGuardians || '')
          .split(',')
          .map((g) => g.trim())
          .filter(Boolean);

    const record = {
      id: uid('pkp'),
      studentId: stu?.id || uid('pre-stu'),
      studentName: finalName,
      className: finalClass,
      authorizedGuardians: guardians.length ? guardians : ['Anne / Baba'],
      note: note ? String(note).trim() : undefined,
    };
    db.preschoolPickups.unshift(record);
    logAction(req, 'CREATE', 'preschool_pickup', record.id, `Anasınıfı teslim kaydı oluşturuldu: ${finalName}`);
    broadcastSync(null, req.dbUser.id);
    res.json({ pickup: record });
  });

  app.patch('/api/preschool/pickups/:id/handover', requireAuth, (req, res) => {
    const isSecurity = req.user.role === 'staff' && req.user.staffType === 'guvenlik';
    if (!isAcademicStaffRole(req.user.role) && !isSecurity && !hasPerm(req.user, 'safety_manage')) {
      return res.status(403).json({ error: 'Öğrenci teslim onayı verme yetkiniz yok.' });
    }
    const db = getDb();
    const rec = db.preschoolPickups.find((p) => p.id === req.params.id);
    if (!rec) return res.status(404).json({ error: 'Teslim kaydı bulunamadı.' });
    const { handedOverTo, note } = req.body || {};
    rec.handedOverDate = getTurkeyDateIso();
    rec.handedOverTime = getTurkeyTimeHHMM();
    rec.handedOverTo = String(handedOverTo || rec.authorizedGuardians[0] || 'Veli').trim();
    rec.handedOverByName = req.dbUser.name;
    if (note !== undefined) rec.note = String(note).trim() || undefined;
    logAction(req, 'UPDATE', 'preschool_pickup', rec.id, `Anasınıfı teslim edildi: ${rec.studentName} -> ${rec.handedOverTo}`);
    broadcastSync(null, req.dbUser.id);
    res.json({ pickup: rec });
  });

  app.delete('/api/preschool/pickups/:id', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const idx = db.preschoolPickups.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    const [removed] = db.preschoolPickups.splice(idx, 1);
    logAction(req, 'DELETE', 'preschool_pickup', removed.id, `Anasınıfı teslim kaydı silindi: ${removed.studentName}`);
    broadcastSync(null, req.dbUser.id);
    res.json({ ok: true });
  });

  app.post('/api/bep/plans', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) {
      return res.status(403).json({ error: 'BEP / Destek Eğitim kayıtları yalnızca akademik personele açıktır (KVKK).' });
    }
    const db = getDb();
    const { studentId, supportRoomHours, supportTeacherId, supportScheduleText, nextMeetingDate, goalsSummary, status } =
      req.body || {};
    const stu = db.students.find((s) => s.id === studentId);
    if (!stu) return res.status(404).json({ error: 'Öğrenci bulunamadı.' });
    const supTeacher = supportTeacherId ? db.users.find((u) => u.id === supportTeacherId) : null;

    const plan = {
      id: uid('bep'),
      studentId: stu.id,
      studentNo: stu.studentNo,
      studentName: stu.fullName,
      className: stu.className,
      supportRoomHours: Math.max(0, Number(supportRoomHours) || 0),
      supportTeacherId: supTeacher?.id,
      supportTeacherName: supTeacher?.name,
      supportScheduleText: String(supportScheduleText || '').trim(),
      nextMeetingDate: String(nextMeetingDate || '').trim(),
      goalsSummary: String(goalsSummary || '').trim(),
      status: ['Aktif', 'Gözden Geçirilecek', 'Tamamlandı'].includes(status) ? status : 'Aktif',
      updatedAt: new Date().toISOString(),
    };
    db.bepPlans.unshift(plan);
    logAction(req, 'CREATE', 'bep_plan', plan.id, `BEP / Destek Eğitim planı eklendi: ${stu.className} #${stu.studentNo}`);
    broadcastSync(null, req.dbUser.id, { academicOnly: true });
    res.json({ plan });
  });

  app.patch('/api/bep/plans/:id', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const plan = db.bepPlans.find((p) => p.id === req.params.id);
    if (!plan) return res.status(404).json({ error: 'BEP kaydı bulunamadı.' });
    const { supportRoomHours, supportTeacherId, supportScheduleText, nextMeetingDate, goalsSummary, status } =
      req.body || {};
    if (supportRoomHours !== undefined) plan.supportRoomHours = Math.max(0, Number(supportRoomHours) || 0);
    if (supportTeacherId !== undefined) {
      const t = db.users.find((u) => u.id === supportTeacherId);
      plan.supportTeacherId = t?.id;
      plan.supportTeacherName = t?.name;
    }
    if (supportScheduleText !== undefined) plan.supportScheduleText = String(supportScheduleText).trim();
    if (nextMeetingDate !== undefined) plan.nextMeetingDate = String(nextMeetingDate).trim();
    if (goalsSummary !== undefined) plan.goalsSummary = String(goalsSummary).trim();
    if (['Aktif', 'Gözden Geçirilecek', 'Tamamlandı'].includes(status)) plan.status = status;
    plan.updatedAt = new Date().toISOString();
    logAction(req, 'UPDATE', 'bep_plan', plan.id, `BEP planı güncellendi: ${plan.className} #${plan.studentNo}`);
    broadcastSync(null, req.dbUser.id, { academicOnly: true });
    res.json({ plan });
  });

  app.delete('/api/bep/plans/:id', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const idx = db.bepPlans.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    const [removed] = db.bepPlans.splice(idx, 1);
    logAction(req, 'DELETE', 'bep_plan', removed.id, `BEP planı silindi: ${removed.className} #${removed.studentNo}`);
    broadcastSync(null, req.dbUser.id, { academicOnly: true });
    res.json({ ok: true });
  });

  // ==========================================================================
  // MODULE 6: Automatic Ek Ders Puantaj & KBS Prep
  // ==========================================================================
  app.get('/api/ek-ders/report', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role) && !hasPerm(req.user, 'ek_ders_manage')) {
      return res.status(403).json({ error: 'Ek ders raporunu görüntüleme yetkiniz yok.' });
    }
    const db = getDb();
    const month = String(req.query.month || getTurkeyDateIso().slice(0, 7)).trim(); // YYYY-MM
    const canSeeAll =
      req.user.role === 'principal' || req.user.role === 'admin' || hasPerm(req.user, 'ek_ders_manage');

    const targetUsers = db.users.filter((u) => {
      if (!u.active) return false;
      if (u.role !== 'teacher' && u.role !== 'admin' && u.role !== 'principal') return false;
      return canSeeAll ? true : u.id === req.dbUser.id;
    });

    const rows = targetUsers.map((u) => {
      const weeklyLessonHours = db.lessons.filter((l) => l.teacherId === u.id).length;
      // MEB middle school: 15 saat maaş karşılığı, üstü ek ders + hazırlık planlama (her 10 saate 1 saat)
      const weeklyExcess = Math.max(0, weeklyLessonHours - 15);
      const prepBonus = Math.floor(weeklyLessonHours / 10);
      const monthlyLessonExtra = (weeklyExcess + prepBonus) * 4;

      // Nöbet: haftada 1 nöbet görevi = 3 saat × 4 hafta
      const weeklyDutyCount = db.duties.filter((d) => d.userId === u.id).length;
      const dutyExtraHours = Math.min(weeklyDutyCount, 1) * 3 * 4;

      // DYK: haftalık kurs başına 2 saat × 4 hafta (DYK %100 artırımlı notu UI'da gösterilir)
      const dykCount = db.dykCourses.filter((c) => c.teacherId === u.id).length;
      const dykExtraHours = dykCount * 2 * 4;

      // İkame (boş ders doldurma): sistemde atanan ikame dersleri
      const substitutionHours = db.lessons.filter((l) => l.substituteTeacherId === u.id).length;

      // Sınav gözetmenliği (seçilen ay içindeki oturumlar, oturum başına 2 saat referans)
      const examDutyHours =
        (db.examPanel?.slots || []).filter(
          (s) => String(s.date || '').startsWith(month) && (s.invigilatorIds || []).includes(u.id)
        ).length * 2;

      // Onaylı izin/rapor sayısı (kesinti uyarısı: onaylı her izin talebi için 3 saat referans kesinti)
      const approvedLeaves = db.requests.filter(
        (r) =>
          r.requesterId === u.id &&
          r.type === 'İzin / Rapor Ön Bildirimi' &&
          (r.status === 'Onaylandı' || r.status === 'Tamamlandı') &&
          String(r.createdAt || '').startsWith(month)
      ).length;
      const approvedLeaveDeduction = approvedLeaves * 3;

      const adj = db.ekDersAdjustments.find((a) => a.month === month && a.teacherId === u.id);
      const manualExtraHours = Number(adj?.extraHours) || 0;
      const manualDeductionHours = Number(adj?.deductionHours) || 0;

      const totalPayableHours = Math.max(
        0,
        monthlyLessonExtra +
          dutyExtraHours +
          dykExtraHours +
          substitutionHours +
          examDutyHours +
          manualExtraHours -
          approvedLeaveDeduction -
          manualDeductionHours
      );

      return {
        teacherId: u.id,
        teacherName: u.name,
        title: u.title,
        branch: getUserBranchList(u).join(', ') || u.title,
        weeklyLessonHours,
        monthlyLessonExtra,
        dutyExtraHours,
        dykExtraHours,
        substitutionHours,
        examDutyHours,
        approvedLeaveDeduction,
        manualExtraHours,
        manualDeductionHours,
        manualNote: adj?.note,
        totalPayableHours,
      };
    });

    res.json({ month, rows });
  });

  app.put('/api/ek-ders/adjustments', requireAuth, (req, res) => {
    if (!hasPerm(req.user, 'ek_ders_manage') && req.user.role !== 'principal' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Ek ders düzeltme yetkiniz yok.' });
    }
    const db = getDb();
    const { month, teacherId, extraHours, deductionHours, note } = req.body || {};
    if (!month || !teacherId) return res.status(400).json({ error: 'Ay ve öğretmen zorunludur.' });

    const idx = db.ekDersAdjustments.findIndex((a) => a.month === month && a.teacherId === teacherId);
    const rec = {
      id: idx >= 0 ? db.ekDersAdjustments[idx].id : uid('ekd'),
      month: String(month).trim(),
      teacherId: String(teacherId).trim(),
      extraHours: Math.max(0, Number(extraHours) || 0),
      deductionHours: Math.max(0, Number(deductionHours) || 0),
      note: note ? String(note).trim() : undefined,
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) db.ekDersAdjustments[idx] = rec;
    else db.ekDersAdjustments.push(rec);

    const teacherName = db.users.find((u) => u.id === teacherId)?.name || teacherId;
    logAction(req, 'UPSERT', 'ek_ders', rec.id, `Ek ders düzeltmesi (${month} • ${teacherName}): +${rec.extraHours} / -${rec.deductionHours}`);
    broadcastSync(null, req.dbUser.id, { academicOnly: true });
    res.json({ adjustment: rec });
  });

  // ==========================================================================
  // MODULE 7: Unauthenticated Public Digital TV Board (/pano) — ZERO Student PII
  // ==========================================================================
  app.get('/api/public/tv-board', publicPortalLimiter, (_req, res) => {
    const db = getDb();
    const turkeyDate = getTurkeyDateIso();
    const turkeyTime = getTurkeyTimeHHMM();
    const todayName = getTurkeyTodayName();
    const userMap = new Map(db.users.map((u) => [u.id, u.name]));

    const todayLessons = db.lessons
      .filter((l) => l.day === todayName)
      .map((l) => ({
        id: l.id,
        shift: l.shift || inferShiftFromClassName(l.className, db.bellConfig),
        period: l.period,
        timeRange: l.timeRange,
        className: l.className,
        subject: l.subject,
        teacherName: userMap.get(l.substituteTeacherId || l.teacherId) || 'Öğretmen',
        room: l.room,
        isSubstituted: Boolean(l.substituteTeacherId),
      }))
      .sort((a, b) => a.period - b.period || a.className.localeCompare(b.className, 'tr-TR'));

    const todayDuties = db.duties
      .filter((d) => d.day === todayName)
      .map((d) => ({
        id: d.id,
        shift: d.shift || 'morning',
        location: d.location,
        timeRange: d.timeRange,
        teacherName: userMap.get(d.userId) || 'Nöbetçi',
        roleLabel: d.roleLabel,
      }));

    // Public-safe general announcements only (audience === 'all')
    const announcements = db.announcements
      .filter((a) => a.audience === 'all')
      .slice(0, 6)
      .map((a) => ({
        id: a.id,
        title: a.title,
        content: a.content,
        priority: a.priority,
        createdAt: a.createdAt,
      }));

    // Upcoming published exam slots
    const publishedTermIds = new Set(
      (db.examPanel?.terms || []).filter((t) => t.status === 'published').map((t) => t.id)
    );
    const upcomingExams = (db.examPanel?.slots || [])
      .filter((s) => (!s.termId || publishedTermIds.has(s.termId)) && String(s.date || '') >= turkeyDate)
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
      .slice(0, 6)
      .map((s) => {
        const c = (db.examPanel?.courses || []).find((x) => x.id === s.courseId);
        const clsNames = (c?.classIds || [])
          .map((cid) => (db.examPanel?.classes || []).find((cl) => cl.id === cid)?.name)
          .filter(Boolean);
        return {
          id: s.id,
          date: s.date,
          time: s.time,
          courseName: c?.name || 'Ortak Sınav',
          classNames: clsNames,
        };
      });

    // Weekly Cleanest Classes Leaderboard (last 14 days, split morning/afternoon)
    const cutoffIso = getTurkeyDateIso(new Date(Date.now() - 14 * 86400 * 1000));
    const computeLeaderboard = (shiftVal) => {
      const agg = new Map();
      for (const sc of db.cleanlinessScores) {
        if (sc.shift !== shiftVal || sc.date < cutoffIso) continue;
        const cur = agg.get(sc.className) || { sum: 0, count: 0 };
        cur.sum += Number(sc.averageScore) || 0;
        cur.count += 1;
        agg.set(sc.className, cur);
      }
      return Array.from(agg.entries())
        .map(([className, v]) => ({
          className,
          avgScore: Number((v.sum / v.count).toFixed(2)),
          count: v.count,
        }))
        .sort((a, b) => b.avgScore - a.avgScore || b.count - a.count)
        .slice(0, 5);
    };

    const upcomingSpecialDays = db.specialDays
      .filter((sd) => sd.date >= turkeyDate && !sd.completed)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 4)
      .map((sd) => ({ id: sd.id, title: sd.title, date: sd.date, category: sd.category }));

    const activeTournaments = (db.tournaments || [])
      .filter((t) => t.status === 'Aktif' || t.status === 'Tamamlandı')
      .slice(0, 3)
      .map((t) => {
        const played = (t.matches || []).filter((m) => m.played);
        const ptsMap = new Map();
        for (const team of t.teams || []) ptsMap.set(team, { team, pts: 0, gf: 0, ga: 0 });
        for (const m of played) {
          const a = ptsMap.get(m.teamA) || { team: m.teamA, pts: 0, gf: 0, ga: 0 };
          const b = ptsMap.get(m.teamB) || { team: m.teamB, pts: 0, gf: 0, ga: 0 };
          const hs = Number(m.scoreA || 0);
          const as = Number(m.scoreB || 0);
          a.gf += hs; a.ga += as;
          b.gf += as; b.ga += hs;
          if (hs > as) a.pts += 3;
          else if (as > hs) b.pts += 3;
          else { a.pts += 1; b.pts += 1; }
          ptsMap.set(m.teamA, a);
          ptsMap.set(m.teamB, b);
        }
        const leader = Array.from(ptsMap.values()).sort(
          (x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga)
        )[0];
        const lastPlayed = played[played.length - 1];
        const nextMatch = (t.matches || []).find((m) => !m.played);
        return {
          id: t.id,
          title: t.title,
          category: t.category,
          leaderName: t.champion || leader?.team,
          matchesCount: (t.matches || []).length,
          recentMatch: lastPlayed
            ? `${lastPlayed.teamA} ${lastPlayed.scoreA}-${lastPlayed.scoreB} ${lastPlayed.teamB}`
            : nextMatch
            ? `Sıradaki: ${nextMatch.teamA} vs ${nextMatch.teamB}`
            : undefined,
        };
      });

    res.json({
      schoolTitle: 'Pursaklar Turgut Özal Ortaokulu',
      schoolCode: '725531',
      serverTimeIso: new Date().toISOString(),
      turkeyDate,
      turkeyTime,
      todayName,
      bellConfig: db.bellConfig,
      todayLessons,
      todayDuties,
      announcements,
      upcomingExams,
      cleanestClassesMorning: computeLeaderboard('morning'),
      cleanestClassesAfternoon: computeLeaderboard('afternoon'),
      upcomingSpecialDays,
      activeTournaments,
      lgsDate: db.bellConfig.lgsDate || '2027-06-06',
    });
  });

  // ==========================================================================
  // MODULE 8: Parent Appointments & Teacher Office Hours (Security Gate Synced)
  // ==========================================================================
  app.put('/api/appointments/office-hours', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const { teacherId, slots } = req.body || {};
    const targetTeacherId =
      teacherId && (req.user.role === 'principal' || req.user.role === 'admin')
        ? String(teacherId)
        : req.dbUser.id;
    if (!Array.isArray(slots)) return res.status(400).json({ error: 'Geçersiz görüşme saati listesi.' });

    db.teacherOfficeHours = db.teacherOfficeHours.filter((h) => h.teacherId !== targetTeacherId);
    for (const s of slots) {
      if (!DAYS_TR.includes(s.day) || !String(s.timeRange || '').trim()) continue;
      db.teacherOfficeHours.push({
        id: uid('oh'),
        teacherId: targetTeacherId,
        day: s.day,
        timeRange: String(s.timeRange).trim(),
        location: String(s.location || 'Öğretmenler Odası / Görüşme Odası').trim(),
      });
    }
    logAction(req, 'UPDATE', 'office_hours', targetTeacherId, 'Veli görüşme saatleri güncellendi');
    broadcastSync(null, req.dbUser.id);
    res.json({ teacherOfficeHours: db.teacherOfficeHours });
  });

  app.post('/api/appointments', requireAuth, (req, res) => {
    const db = getDb();
    const { teacherId, parentName, parentPhone, studentName, className, date, time, topic, note } = req.body || {};
    const teacher = db.users.find((u) => u.id === (teacherId || req.dbUser.id));
    if (!teacher) return res.status(404).json({ error: 'Öğretmen bulunamadı.' });
    if (!String(parentName || '').trim() || !String(studentName || '').trim()) {
      return res.status(400).json({ error: 'Veli adı ve öğrenci adı zorunludur.' });
    }
    const appt = {
      id: uid('apt'),
      teacherId: teacher.id,
      teacherName: teacher.name,
      parentName: String(parentName).trim(),
      parentPhone: parentPhone ? String(parentPhone).trim() : undefined,
      studentName: String(studentName).trim(),
      className: String(className || '').trim(),
      date: String(date || getTurkeyDateIso()).trim(),
      time: String(time || '10:00').trim(),
      topic: String(topic || 'Öğrenci Durumu Görüşmesi').trim(),
      status: 'Onaylandı',
      note: note ? String(note).trim() : undefined,
      createdAt: new Date().toISOString(),
    };
    db.parentAppointments.unshift(appt);
    logAction(req, 'CREATE', 'parent_appointment', appt.id, `Veli randevusu: ${appt.parentName} -> ${teacher.name} (${appt.date} ${appt.time})`);
    broadcastSync(
      { kind: 'info', title: 'Yeni Veli Randevusu', body: `${appt.parentName} (${appt.date} ${appt.time})` },
      req.dbUser.id
    );
    if (teacher.id !== req.dbUser.id) {
      queueWebPush([teacher.id], {
        title: 'Yeni Veli Görüşme Randevusu',
        body: `${appt.parentName} (${appt.studentName}) — ${appt.date} ${appt.time}`,
        url: '/appointments',
      });
    }
    res.json({ appointment: appt });
  });

  app.patch('/api/appointments/:id', requireAuth, (req, res) => {
    const db = getDb();
    const appt = db.parentAppointments.find((a) => a.id === req.params.id);
    if (!appt) return res.status(404).json({ error: 'Randevu bulunamadı.' });
    const isSecurity = req.user.role === 'staff' && req.user.staffType === 'guvenlik';
    const allowed =
      appt.teacherId === req.dbUser.id ||
      req.user.role === 'principal' ||
      req.user.role === 'admin' ||
      isSecurity ||
      hasPerm(req.user, 'safety_manage');
    if (!allowed) return res.status(403).json({ error: 'Randevu güncelleme yetkiniz yok.' });

    const { status, note, createVisitor } = req.body || {};
    if (['Bekliyor', 'Onaylandı', 'Kapıda', 'Tamamlandı', 'İptal'].includes(status)) {
      appt.status = status;
    }
    if (note !== undefined) appt.note = String(note).trim() || undefined;

    let createdVisitor = null;
    if ((status === 'Kapıda' || createVisitor) && !appt.visitorRecordId) {
      createdVisitor = {
        id: uid('vis'),
        fullName: appt.parentName,
        visitingPerson: appt.teacherName,
        reason: `Veli Randevusu (${appt.studentName} ${appt.className})`,
        checkInAt: new Date().toISOString(),
        recordedBy: req.dbUser.name,
        qrVerified: true,
        verifiedByName: req.dbUser.name,
        verifiedAt: new Date().toISOString(),
      };
      db.visitors.unshift(createdVisitor);
      appt.visitorRecordId = createdVisitor.id;
      queueWebPush([appt.teacherId], {
        title: 'Randevulu Veli Ana Kapıda',
        body: `${appt.parentName} (${appt.studentName}) giriş yaptı.`,
        url: '/appointments',
      });
    }

    logAction(req, 'UPDATE', 'parent_appointment', appt.id, `Veli randevusu durumu: ${appt.parentName} -> ${appt.status}`);
    broadcastSync(
      status === 'Kapıda'
        ? { kind: 'info', title: 'Randevulu Veli Kapıda', body: `${appt.parentName} → ${appt.teacherName}` }
        : null,
      req.dbUser.id
    );
    res.json({ appointment: appt, visitor: createdVisitor });
  });

  app.delete('/api/appointments/:id', requireAuth, (req, res) => {
    const db = getDb();
    const idx = db.parentAppointments.findIndex((a) => a.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Randevu bulunamadı.' });
    const appt = db.parentAppointments[idx];
    if (appt.teacherId !== req.dbUser.id && req.user.role !== 'principal' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Yetkiniz yok.' });
    }
    db.parentAppointments.splice(idx, 1);
    logAction(req, 'DELETE', 'parent_appointment', appt.id, `Veli randevusu silindi: ${appt.parentName}`);
    broadcastSync(null, req.dbUser.id);
    res.json({ ok: true });
  });

  // ==========================================================================
  // MODULE 9: Leave Request -> Automatic Empty Lesson Substitution Recommender
  // ==========================================================================
  app.get('/api/requests/:id/substitution-suggestions', requireAuth, (req, res) => {
    if (!hasPerm(req.user, 'schedule_manage') && !hasPerm(req.user, 'requests_review')) {
      return res.status(403).json({ error: 'İkame önerilerini görme yetkiniz yok.' });
    }
    const db = getDb();
    const schoolReq = db.requests.find((r) => r.id === req.params.id);
    if (!schoolReq) return res.status(404).json({ error: 'Talep bulunamadı.' });

    const requestedDay = String(req.query.day || '').trim();
    // Detect day names in dateRange if present, or fall back to requestedDay / all teacher days
    let targetDays = [];
    if (DAYS_TR.includes(requestedDay)) {
      targetDays = [requestedDay];
    } else {
      const rangeStr = `${schoolReq.dateRange || ''} ${schoolReq.description || ''}`;
      for (const d of DAYS_TR) {
        if (rangeStr.toLocaleLowerCase('tr-TR').includes(d.toLocaleLowerCase('tr-TR'))) {
          targetDays.push(d);
        }
      }
      // Also parse YYYY-MM-DD or DD.MM.YYYY date if present
      const isoMatch = rangeStr.match(/(\d{4}-\d{2}-\d{2})/);
      if (isoMatch) {
        const w = getTurkishWeekdayFromIso(isoMatch[1]);
        if (w && DAYS_TR.includes(w) && !targetDays.includes(w)) targetDays.push(w);
      }
      const trMatch = rangeStr.match(/(\d{2})\.(\d{2})\.(\d{4})/);
      if (trMatch) {
        const w = getTurkishWeekdayFromIso(`${trMatch[3]}-${trMatch[2]}-${trMatch[1]}`);
        if (w && DAYS_TR.includes(w) && !targetDays.includes(w)) targetDays.push(w);
      }
    }

    const teacherLessons = db.lessons.filter(
      (l) => l.teacherId === schoolReq.requesterId && (targetDays.length === 0 || targetDays.includes(l.day))
    );

    const activeTeachers = db.users.filter(
      (u) => u.active && u.id !== schoolReq.requesterId && (u.role === 'teacher' || u.role === 'admin')
    );

    const suggestions = teacherLessons.map((les) => {
      const shift = les.shift || inferShiftFromClassName(les.className, db.bellConfig);
      const busyIds = new Set(
        db.lessons
          .filter(
            (other) =>
              other.day === les.day &&
              other.period === les.period &&
              (other.shift || inferShiftFromClassName(other.className, db.bellConfig)) === shift
          )
          .flatMap((other) => [other.teacherId, other.substituteTeacherId].filter(Boolean))
      );

      const subjLow = String(les.subject || '').toLocaleLowerCase('tr-TR');
      const candidates = activeTeachers
        .filter((t) => !busyIds.has(t.id))
        .map((t) => {
          const branches = getUserBranchList(t);
          const sameBranch = branches.some((b) => {
            const bl = b.toLocaleLowerCase('tr-TR');
            return bl.includes(subjLow) || subjLow.includes(bl);
          });
          const dailyLoad = db.lessons.filter(
            (x) => x.day === les.day && (x.teacherId === t.id || x.substituteTeacherId === t.id)
          ).length;
          return {
            teacherId: t.id,
            teacherName: t.name,
            sameBranch,
            dailyLoad,
            branches,
          };
        })
        .sort((a, b) => Number(b.sameBranch) - Number(a.sameBranch) || a.dailyLoad - b.dailyLoad)
        .slice(0, 12);

      return {
        lessonId: les.id,
        day: les.day,
        period: les.period,
        shift,
        timeRange: les.timeRange,
        className: les.className,
        subject: les.subject,
        room: les.room,
        currentSubstituteId: les.substituteTeacherId,
        candidates,
      };
    });

    res.json({ requestId: schoolReq.id, requesterName: schoolReq.requesterName, suggestions });
  });

  app.post('/api/requests/:id/auto-substitute', requireAuth, (req, res) => {
    if (!hasPerm(req.user, 'schedule_manage') && !hasPerm(req.user, 'requests_review')) {
      return res.status(403).json({ error: 'İkame atama yetkiniz yok.' });
    }
    const db = getDb();
    const schoolReq = db.requests.find((r) => r.id === req.params.id);
    if (!schoolReq) return res.status(404).json({ error: 'Talep bulunamadı.' });

    const { assignments, note } = req.body || {};
    if (!Array.isArray(assignments) || assignments.length === 0) {
      return res.status(400).json({ error: 'En az bir ders için ikame öğretmen seçilmelidir.' });
    }

    const notified = new Map();
    let assignedCount = 0;
    for (const item of assignments) {
      const lesson = db.lessons.find((l) => l.id === item.lessonId);
      const subUser = db.users.find((u) => u.id === item.substituteTeacherId && u.active);
      if (!lesson || !subUser) continue;
      lesson.substituteTeacherId = subUser.id;
      lesson.substitutionNote = String(note || `${schoolReq.requesterName} izin/rapor ikamesi`).trim();
      lesson.substitutionDate = getTurkeyDateIso();
      assignedCount++;
      const list = notified.get(subUser.id) || [];
      list.push(`${lesson.day} ${lesson.period}. Ders (${lesson.className} ${lesson.subject})`);
      notified.set(subUser.id, list);
    }

    logAction(
      req,
      'UPDATE',
      'substitution',
      schoolReq.id,
      `İzin talebi için ${assignedCount} derse otomatik ikame atandı (${schoolReq.requesterName})`
    );
    broadcastSync(
      {
        kind: 'info',
        title: 'Boş Ders İkameleri Atandı',
        body: `${schoolReq.requesterName} adına ${assignedCount} ders için ikame öğretmen görevlendirildi.`,
      },
      req.dbUser.id
    );

    for (const [teacherId, slotTexts] of notified.entries()) {
      if (teacherId !== req.dbUser.id) {
        queueWebPush([teacherId], {
          title: 'Yeni Boş Ders (İkame) Göreviniz Var',
          body: slotTexts.join(' • '),
          url: '/schedule',
        });
      }
    }

    res.json({ assignedCount });
  });

  // ==========================================================================
  // MODULE 10: PDR / Rehberlik Servisi (STRICT KVKK ISOLATION)
  // ==========================================================================
  app.post('/api/pdr/referrals', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) {
      return res.status(403).json({ error: 'Rehberlik yönlendirmesi yalnızca öğretmen ve idarecilerce açılabilir.' });
    }
    const db = getDb();
    const { studentId, category, urgency, briefReason } = req.body || {};
    const stu = db.students.find((s) => s.id === studentId);
    if (!stu) return res.status(404).json({ error: 'Öğrenci bulunamadı.' });
    if (!String(briefReason || '').trim()) {
      return res.status(400).json({ error: 'Kısa yönlendirme gerekçesi zorunludur.' });
    }

    const referral = {
      id: uid('pdr-ref'),
      studentId: stu.id,
      studentNo: stu.studentNo,
      studentName: stu.fullName,
      className: stu.className,
      category: category || 'Akademik Destek',
      urgency: ['Normal', 'Öncelikli', 'Acil'].includes(urgency) ? urgency : 'Normal',
      briefReason: String(briefReason).trim(),
      status: 'Bekliyor',
      referrerId: req.dbUser.id,
      referrerName: req.dbUser.name,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.pdrReferrals.unshift(referral);

    const pdrTargetIds = db.users
      .filter((u) => u.active && isPdrAuthorizedUser(u, db.rolePermissions))
      .map((u) => u.id);

    logAction(req, 'CREATE', 'pdr_referral', referral.id, `PDR yönlendirmesi açıldı (${stu.className} #${stu.studentNo} — ${referral.category})`);
    broadcastSync(
      {
        kind: referral.urgency === 'Acil' ? 'urgent' : 'info',
        title: 'Yeni Rehberlik Yönlendirmesi',
        body: `${stu.className} • ${referral.category} (${referral.urgency})`,
      },
      req.dbUser.id,
      { targetUserIds: Array.from(new Set([...pdrTargetIds, req.dbUser.id])) }
    );
    const pushTargets = pdrTargetIds.filter((id) => id !== req.dbUser.id);
    if (pushTargets.length) {
      queueWebPush(pushTargets, {
        title: `PDR Yönlendirmesi (${referral.urgency})`,
        body: `${stu.className} öğrencisi için ${req.dbUser.name} tarafından yönlendirme açıldı.`,
        url: '/pdr',
        urgent: referral.urgency === 'Acil',
      });
    }
    res.json({ referral });
  });

  app.patch('/api/pdr/referrals/:id', requireAuth, (req, res) => {
    const db = getDb();
    if (!isPdrAuthorizedUser(req.user, db.rolePermissions)) {
      return res.status(403).json({ error: 'Yönlendirme durumunu yalnızca PDR / Rehberlik ve Okul Müdürü güncelleyebilir.' });
    }
    const referral = db.pdrReferrals.find((r) => r.id === req.params.id);
    if (!referral) return res.status(404).json({ error: 'Yönlendirme bulunamadı.' });
    const { status, counselorStatusNote } = req.body || {};
    if (['Bekliyor', 'Görüşüldü', 'Takip Ediliyor', 'Kapandı'].includes(status)) {
      referral.status = status;
    }
    if (counselorStatusNote !== undefined) {
      referral.counselorStatusNote = String(counselorStatusNote).trim() || undefined;
    }
    referral.updatedAt = new Date().toISOString();
    logAction(req, 'UPDATE', 'pdr_referral', referral.id, `PDR yönlendirme durumu güncellendi: ${referral.status}`);
    broadcastSync(null, req.dbUser.id, { academicOnly: true });
    res.json({ referral });
  });

  app.delete('/api/pdr/referrals/:id', requireAuth, (req, res) => {
    const db = getDb();
    const idx = db.pdrReferrals.findIndex((r) => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    const item = db.pdrReferrals[idx];
    const allowed =
      isPdrAuthorizedUser(req.user, db.rolePermissions) ||
      (item.referrerId === req.dbUser.id && item.status === 'Bekliyor');
    if (!allowed) return res.status(403).json({ error: 'Bu yönlendirmeyi silme yetkiniz yok.' });
    db.pdrReferrals.splice(idx, 1);
    logAction(req, 'DELETE', 'pdr_referral', item.id, 'PDR yönlendirmesi silindi');
    broadcastSync(null, req.dbUser.id, { academicOnly: true });
    res.json({ ok: true });
  });

  app.post('/api/pdr/sessions', requireAuth, (req, res) => {
    const db = getDb();
    if (!isPdrAuthorizedUser(req.user, db.rolePermissions)) {
      return res.status(403).json({ error: 'KVKK Gizliliği: PDR görüşme kayıtlarına yalnızca Rehber Öğretmen ve Okul Müdürü erişebilir.' });
    }
    const { referralId, studentId, date, sessionType, confidentialNotes, followUpDate, riskLevel } = req.body || {};
    const stu = db.students.find((s) => s.id === studentId);
    if (!stu) return res.status(404).json({ error: 'Öğrenci bulunamadı.' });
    if (!String(confidentialNotes || '').trim()) {
      return res.status(400).json({ error: 'Görüşme notu boş bırakılamaz.' });
    }
    const session = {
      id: uid('pdr-ses'),
      referralId: referralId || undefined,
      studentId: stu.id,
      studentNo: stu.studentNo,
      studentName: stu.fullName,
      className: stu.className,
      date: String(date || getTurkeyDateIso()).trim(),
      sessionType: sessionType || 'Bireysel Öğrenci',
      confidentialNotes: String(confidentialNotes).trim(),
      followUpDate: followUpDate ? String(followUpDate).trim() : undefined,
      riskLevel: ['Düşük', 'Orta', 'Yüksek'].includes(riskLevel) ? riskLevel : 'Düşük',
      counselorId: req.dbUser.id,
      counselorName: req.dbUser.name,
      createdAt: new Date().toISOString(),
    };
    db.pdrSessions.unshift(session);
    logAction(req, 'CREATE', 'pdr_session', session.id, `Gizli PDR görüşme kaydı eklendi (${stu.className} #${stu.studentNo})`);
    broadcastSync(null, req.dbUser.id);
    res.json({ session });
  });

  app.delete('/api/pdr/sessions/:id', requireAuth, (req, res) => {
    const db = getDb();
    if (!isPdrAuthorizedUser(req.user, db.rolePermissions)) {
      return res.status(403).json({ error: 'Yetkiniz yok.' });
    }
    const idx = db.pdrSessions.findIndex((s) => s.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Görüşme kaydı bulunamadı.' });
    const [removed] = db.pdrSessions.splice(idx, 1);
    logAction(req, 'DELETE', 'pdr_session', removed.id, 'Gizli PDR görüşme kaydı silindi');
    broadcastSync(null, req.dbUser.id);
    res.json({ ok: true });
  });

  // ==========================================================================
  // MODULE 11: Committees, Clubs, Projects (TÜBİTAK/eTwinning) & Special Days
  // ==========================================================================
  app.post('/api/committees', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const { kind, name, leadTeacherId, memberIds, description, meetingSchedule } = req.body || {};
    if (!String(name || '').trim()) return res.status(400).json({ error: 'Kurul / Kulüp / Proje adı zorunludur.' });
    const item = {
      id: uid('com'),
      kind: ['Kurul', 'Komisyon', 'Kulüp', 'Proje (TÜBİTAK / eTwinning)'].includes(kind) ? kind : 'Kurul',
      name: String(name).trim(),
      leadTeacherId: leadTeacherId || req.dbUser.id,
      memberIds: Array.isArray(memberIds) ? Array.from(new Set(memberIds.map(String))) : [req.dbUser.id],
      description: description ? String(description).trim() : undefined,
      meetingSchedule: meetingSchedule ? String(meetingSchedule).trim() : undefined,
      deliverables: [],
      createdAt: new Date().toISOString(),
    };
    db.committees.unshift(item);
    logAction(req, 'CREATE', 'committee', item.id, `${item.kind} oluşturuldu: ${item.name}`);
    broadcastSync(null, req.dbUser.id);
    res.json({ committee: item });
  });

  app.post('/api/committees/:id/deliverables', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const com = db.committees.find((c) => c.id === req.params.id);
    if (!com) return res.status(404).json({ error: 'Kurul / Proje bulunamadı.' });
    const { title, dueDate } = req.body || {};
    if (!String(title || '').trim()) return res.status(400).json({ error: 'Görev başlığı zorunludur.' });
    com.deliverables.push({
      id: uid('del'),
      title: String(title).trim(),
      dueDate: dueDate ? String(dueDate).trim() : undefined,
      completed: false,
    });
    logAction(req, 'UPDATE', 'committee', com.id, `Proje/Kurul görevi eklendi: ${title}`);
    broadcastSync(null, req.dbUser.id);
    res.json({ committee: com });
  });

  app.patch('/api/committees/:id/deliverables/:delId', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const com = db.committees.find((c) => c.id === req.params.id);
    if (!com) return res.status(404).json({ error: 'Kurul bulunamadı.' });
    const del = com.deliverables.find((d) => d.id === req.params.delId);
    if (!del) return res.status(404).json({ error: 'Görev bulunamadı.' });
    del.completed = !del.completed;
    broadcastSync(null, req.dbUser.id);
    res.json({ committee: com });
  });

  app.delete('/api/committees/:id', requireAuth, (req, res) => {
    if (req.user.role !== 'principal' && req.user.role !== 'admin' && !hasPerm(req.user, 'meetings_manage')) {
      return res.status(403).json({ error: 'Silme yetkiniz yok.' });
    }
    const db = getDb();
    const idx = db.committees.findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    const [removed] = db.committees.splice(idx, 1);
    logAction(req, 'DELETE', 'committee', removed.id, `Kurul/Proje silindi: ${removed.name}`);
    broadcastSync(null, req.dbUser.id);
    res.json({ ok: true });
  });

  app.post('/api/special-days', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const { title, date, category, responsibleTeacherIds, responsibleClass, note } = req.body || {};
    if (!String(title || '').trim() || !String(date || '').trim()) {
      return res.status(400).json({ error: 'Etkinlik başlığı ve tarihi zorunludur.' });
    }
    const ev = {
      id: uid('sd'),
      title: String(title).trim(),
      date: String(date).trim(),
      category: category || 'Belirli Hafta',
      responsibleTeacherIds: Array.isArray(responsibleTeacherIds) ? responsibleTeacherIds.map(String) : [],
      responsibleClass: responsibleClass ? String(responsibleClass).trim() : undefined,
      note: note ? String(note).trim() : undefined,
      completed: false,
    };
    db.specialDays.push(ev);
    db.specialDays.sort((a, b) => a.date.localeCompare(b.date));
    logAction(req, 'CREATE', 'special_day', ev.id, `Belirli gün/etkinlik eklendi: ${ev.title} (${ev.date})`);
    broadcastSync(null, req.dbUser.id);
    res.json({ specialDay: ev });
  });

  app.patch('/api/special-days/:id', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const ev = db.specialDays.find((s) => s.id === req.params.id);
    if (!ev) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    const { responsibleTeacherIds, responsibleClass, note, completed, date } = req.body || {};
    if (Array.isArray(responsibleTeacherIds)) ev.responsibleTeacherIds = responsibleTeacherIds.map(String);
    if (responsibleClass !== undefined) ev.responsibleClass = String(responsibleClass).trim() || undefined;
    if (note !== undefined) ev.note = String(note).trim() || undefined;
    if (completed !== undefined) ev.completed = Boolean(completed);
    if (date) ev.date = String(date).trim();
    logAction(req, 'UPDATE', 'special_day', ev.id, `Belirli gün güncellendi: ${ev.title}`);
    broadcastSync(null, req.dbUser.id);
    res.json({ specialDay: ev });
  });

  app.delete('/api/special-days/:id', requireAuth, (req, res) => {
    if (req.user.role !== 'principal' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Silme yetkiniz yok.' });
    }
    const db = getDb();
    const idx = db.specialDays.findIndex((s) => s.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    const [removed] = db.specialDays.splice(idx, 1);
    logAction(req, 'DELETE', 'special_day', removed.id, `Belirli gün silindi: ${removed.title}`);
    broadcastSync(null, req.dbUser.id);
    res.json({ ok: true });
  });

  // ==========================================================================
  // MODULE 12: LGS & Trial Exam Analysis
  // ==========================================================================
  app.post('/api/lgs/trials', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const { title, date, grade, results } = req.body || {};
    if (!String(title || '').trim() || !Array.isArray(results) || results.length === 0) {
      return res.status(400).json({ error: 'Deneme başlığı ve en az 1 öğrenci sonucu zorunludur.' });
    }
    const cleanResults = results.map((r) => {
      const turkce = Number(r.turkce) || 0;
      const mat = Number(r.mat) || 0;
      const fen = Number(r.fen) || 0;
      const inkilap = Number(r.inkilap) || 0;
      const din = Number(r.din) || 0;
      const ing = Number(r.ing) || 0;
      const totalNet = Number((turkce + mat + fen + inkilap + din + ing).toFixed(2));
      // Approximate MEB LGS 500-point scale if score not explicitly given
      const computedScore =
        Number(r.score) > 0
          ? Number(Number(r.score).toFixed(2))
          : Number(
              Math.min(
                500,
                Math.max(100, 195 + (turkce * 4 + mat * 4 + fen * 4 + inkilap * 1 + din * 1 + ing * 1) * 1.13)
              ).toFixed(2)
            );
      const matchedStu = db.students.find(
        (s) =>
          (r.studentId && s.id === r.studentId) ||
          (r.studentNo && s.studentNo === String(r.studentNo).trim())
      );
      return {
        studentId: matchedStu?.id || r.studentId,
        studentNo: String(r.studentNo || matchedStu?.studentNo || '').trim(),
        studentName: String(r.studentName || matchedStu?.fullName || 'Öğrenci').trim(),
        className: String(r.className || matchedStu?.className || '8-A').trim(),
        turkce,
        mat,
        fen,
        inkilap,
        din,
        ing,
        totalNet,
        score: computedScore,
      };
    });

    const trial = {
      id: uid('lgs'),
      title: String(title).trim(),
      date: String(date || getTurkeyDateIso()).trim(),
      grade: String(grade || '8. Sınıf').trim(),
      results: cleanResults,
      createdById: req.dbUser.id,
      createdByName: req.dbUser.name,
      createdAt: new Date().toISOString(),
    };
    db.lgsTrials.unshift(trial);
    logAction(req, 'CREATE', 'lgs_trial', trial.id, `LGS/Deneme analizi yüklendi: ${trial.title} (${cleanResults.length} öğrenci)`);
    broadcastSync(null, req.dbUser.id, { academicOnly: true });
    res.json({ trial });
  });

  app.delete('/api/lgs/trials/:id', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const idx = db.lgsTrials.findIndex((t) => t.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Deneme bulunamadı.' });
    const [removed] = db.lgsTrials.splice(idx, 1);
    logAction(req, 'DELETE', 'lgs_trial', removed.id, `Deneme silindi: ${removed.title}`);
    broadcastSync(null, req.dbUser.id, { academicOnly: true });
    res.json({ ok: true });
  });

  // ==========================================================================
  // MODULE 13: Duty Students & School Bus / Dismissal List
  // ==========================================================================
  app.post('/api/duty-students', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const { date, day, shift, location, studentId } = req.body || {};
    const stu = db.students.find((s) => s.id === studentId);
    if (!stu) return res.status(404).json({ error: 'Öğrenci bulunamadı.' });
    const cleanDate = String(date || getTurkeyDateIso()).trim();
    const entry = {
      id: uid('dstu'),
      date: cleanDate,
      day: DAYS_TR.includes(day) ? day : getTurkishWeekdayFromIso(cleanDate) || 'Pazartesi',
      shift: shift === 'afternoon' ? 'afternoon' : inferShiftFromClassName(stu.className, db.bellConfig),
      location: String(location || 'Ana Kapı / Giriş').trim(),
      studentId: stu.id,
      studentNo: stu.studentNo,
      studentName: stu.fullName,
      className: stu.className,
      createdAt: new Date().toISOString(),
    };
    db.dutyStudents.unshift(entry);
    logAction(req, 'CREATE', 'duty_student', entry.id, `Nöbetçi öğrenci atandı: ${stu.fullName} (${entry.date})`);
    broadcastSync(null, req.dbUser.id);
    res.json({ dutyStudent: entry });
  });

  app.post('/api/duty-students/auto-generate', requireAuth, (req, res) => {
    if (!hasPerm(req.user, 'duty_manage') && req.user.role !== 'principal' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Otomatik nöbetçi öğrenci dağıtım yetkiniz yok.' });
    }
    const db = getDb();
    const { startDate, shift, className, location } = req.body || {};
    const cleanShift = shift === 'afternoon' ? 'afternoon' : 'morning';
    const pool = db.students.filter((s) => {
      if (className && className !== 'all') return s.className === className;
      return inferShiftFromClassName(s.className, db.bellConfig) === cleanShift;
    });
    if (pool.length === 0) {
      return res.status(400).json({ error: 'Seçilen devre/şube için öğrenci listesi boş.' });
    }
    // Sort by least prior duty assignments for fairness
    const priorCounts = new Map();
    for (const d of db.dutyStudents) {
      priorCounts.set(d.studentId, (priorCounts.get(d.studentId) || 0) + 1);
    }
    const sortedPool = [...pool].sort(
      (a, b) => (priorCounts.get(a.id) || 0) - (priorCounts.get(b.id) || 0) || a.studentNo.localeCompare(b.studentNo)
    );

    const baseDt = startDate ? new Date(`${startDate}T12:00:00Z`) : new Date();
    const created = [];
    let poolIdx = 0;
    for (let offset = 0; offset < 7 && created.length < 5; offset++) {
      const dt = new Date(baseDt.getTime() + offset * 86400 * 1000);
      const iso = getTurkeyDateIso(dt);
      const dayName = getTurkishWeekdayFromIso(iso);
      if (!dayName || !DAYS_TR.includes(dayName)) continue;
      const stu = sortedPool[poolIdx % sortedPool.length];
      poolIdx++;
      const entry = {
        id: uid('dstu'),
        date: iso,
        day: dayName,
        shift: cleanShift,
        location: String(location || 'Ana Giriş & İdare Koridoru').trim(),
        studentId: stu.id,
        studentNo: stu.studentNo,
        studentName: stu.fullName,
        className: stu.className,
        createdAt: new Date().toISOString(),
      };
      db.dutyStudents.unshift(entry);
      created.push(entry);
    }
    logAction(req, 'CREATE', 'duty_student', 'auto-week', `${created.length} günlük nöbetçi öğrenci çizelgesi otomatik oluşturuldu`);
    broadcastSync(null, req.dbUser.id);
    res.json({ created });
  });

  app.delete('/api/duty-students/:id', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const idx = db.dutyStudents.findIndex((d) => d.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    db.dutyStudents.splice(idx, 1);
    broadcastSync(null, req.dbUser.id);
    res.json({ ok: true });
  });

  app.post('/api/school-buses', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role) && !hasPerm(req.user, 'safety_manage')) {
      return res.status(403).json({ error: 'Servis ekleme yetkiniz yok.' });
    }
    const db = getDb();
    const { plate, routeName, driverName, driverPhone, hostessName, shift, studentIds, note } = req.body || {};
    if (!String(plate || '').trim() || !String(routeName || '').trim()) {
      return res.status(400).json({ error: 'Plaka ve güzergah adı zorunludur.' });
    }
    const bus = {
      id: uid('bus'),
      plate: String(plate).trim().toUpperCase(),
      routeName: String(routeName).trim(),
      driverName: String(driverName || '').trim(),
      driverPhone: String(driverPhone || '').trim(),
      hostessName: hostessName ? String(hostessName).trim() : undefined,
      shift: ['morning', 'afternoon', 'both'].includes(shift) ? shift : 'both',
      studentIds: Array.isArray(studentIds) ? studentIds.map(String) : [],
      note: note ? String(note).trim() : undefined,
    };
    db.schoolBuses.unshift(bus);
    logAction(req, 'CREATE', 'school_bus', bus.id, `Okul servisi eklendi: ${bus.plate} (${bus.routeName})`);
    broadcastSync(null, req.dbUser.id);
    res.json({ bus });
  });

  app.delete('/api/school-buses/:id', requireAuth, (req, res) => {
    if (req.user.role !== 'principal' && req.user.role !== 'admin' && !hasPerm(req.user, 'safety_manage')) {
      return res.status(403).json({ error: 'Yetkiniz yok.' });
    }
    const db = getDb();
    const idx = db.schoolBuses.findIndex((b) => b.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Servis bulunamadı.' });
    const [removed] = db.schoolBuses.splice(idx, 1);
    db.students.forEach((s) => {
      if (s.busId === removed.id) s.busId = undefined;
    });
    logAction(req, 'DELETE', 'school_bus', removed.id, `Servis silindi: ${removed.plate}`);
    broadcastSync(null, req.dbUser.id);
    res.json({ ok: true });
  });

  app.patch('/api/students/:id/dismissal', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const stu = db.students.find((s) => s.id === req.params.id);
    if (!stu) return res.status(404).json({ error: 'Öğrenci bulunamadı.' });
    const { dismissalMode, busId } = req.body || {};
    if (['Servis', 'Veli Alımı', 'Yaya'].includes(dismissalMode)) {
      stu.dismissalMode = dismissalMode;
    }
    // Sync bus studentIds cleanly
    db.schoolBuses.forEach((b) => {
      b.studentIds = (b.studentIds || []).filter((id) => id !== stu.id);
    });
    if (stu.dismissalMode === 'Servis' && busId) {
      stu.busId = String(busId);
      const bus = db.schoolBuses.find((b) => b.id === stu.busId);
      if (bus && !bus.studentIds.includes(stu.id)) bus.studentIds.push(stu.id);
    } else {
      stu.busId = undefined;
    }
    broadcastSync(null, req.dbUser.id);
    res.json({ student: stu });
  });

  // ==========================================================================
  // MODULE 14: School Polls / Quick Voting
  // ==========================================================================
  app.post('/api/polls', requireAuth, (req, res) => {
    if (!hasPerm(req.user, 'announcements_create') && req.user.role !== 'principal' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Anket / oylama açma yetkiniz yok.' });
    }
    const db = getDb();
    const { title, description, audience, anonymous, options } = req.body || {};
    const cleanOptions = (Array.isArray(options) ? options : [])
      .map((o) => String(o || '').trim())
      .filter(Boolean);
    if (!String(title || '').trim() || cleanOptions.length < 2) {
      return res.status(400).json({ error: 'Anket başlığı ve en az 2 seçenek gereklidir.' });
    }
    const poll = {
      id: uid('poll'),
      title: String(title).trim(),
      description: description ? String(description).trim() : undefined,
      audience: ['all', 'admin', 'teachers', 'staff', 'department'].includes(audience) ? audience : 'all',
      anonymous: Boolean(anonymous),
      closed: false,
      options: cleanOptions.map((text) => ({ id: uid('opt'), text, voterIds: [] })),
      authorId: req.dbUser.id,
      authorName: req.dbUser.name,
      createdAt: new Date().toISOString(),
    };
    db.polls.unshift(poll);
    logAction(req, 'CREATE', 'poll', poll.id, `Yeni kurum içi anket açıldı: ${poll.title}`);
    broadcastSync(
      { kind: 'info', title: 'Yeni Okul Anketi / Oylama', body: poll.title },
      req.dbUser.id
    );
    res.json({ poll });
  });

  app.post('/api/polls/:id/vote', requireAuth, (req, res) => {
    const db = getDb();
    const poll = db.polls.find((p) => p.id === req.params.id);
    if (!poll) return res.status(404).json({ error: 'Anket bulunamadı.' });
    if (poll.closed) return res.status(400).json({ error: 'Bu anket oylamaya kapatılmıştır.' });
    const { optionId } = req.body || {};
    const opt = poll.options.find((o) => o.id === optionId);
    if (!opt) return res.status(404).json({ error: 'Seçenek bulunamadı.' });

    for (const o of poll.options) {
      o.voterIds = o.voterIds.filter((id) => id !== req.dbUser.id);
    }
    opt.voterIds.push(req.dbUser.id);
    broadcastSync(null, req.dbUser.id);
    res.json({ poll });
  });

  app.patch('/api/polls/:id/close', requireAuth, (req, res) => {
    const db = getDb();
    const poll = db.polls.find((p) => p.id === req.params.id);
    if (!poll) return res.status(404).json({ error: 'Anket bulunamadı.' });
    if (poll.authorId !== req.dbUser.id && req.user.role !== 'principal' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Yetkiniz yok.' });
    }
    poll.closed = !poll.closed;
    logAction(req, 'UPDATE', 'poll', poll.id, `Anket ${poll.closed ? 'kapatıldı' : 'yeniden açıldı'}: ${poll.title}`);
    broadcastSync(null, req.dbUser.id);
    res.json({ poll });
  });

  app.delete('/api/polls/:id', requireAuth, (req, res) => {
    const db = getDb();
    const idx = db.polls.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Anket bulunamadı.' });
    const poll = db.polls[idx];
    if (poll.authorId !== req.dbUser.id && req.user.role !== 'principal' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Yetkiniz yok.' });
    }
    db.polls.splice(idx, 1);
    logAction(req, 'DELETE', 'poll', poll.id, `Anket silindi: ${poll.title}`);
    broadcastSync(null, req.dbUser.id);
    res.json({ ok: true });
  });

  // ==========================================================================
  // MODULE 16: Read-Only Parent Portal (/veli) & Access Code Management
  // ==========================================================================
  app.post('/api/parent-codes', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const { studentId, className } = req.body || {};
    const targets = studentId
      ? db.students.filter((s) => s.id === studentId)
      : className
      ? db.students.filter((s) => s.className === className)
      : [];
    if (targets.length === 0) {
      return res.status(400).json({ error: 'Erişim kodu üretilecek öğrenci bulunamadı.' });
    }

    const generated = [];
    for (const stu of targets) {
      let existing = db.parentAccessCodes.find((p) => p.studentId === stu.id && p.active);
      if (!existing) {
        existing = {
          id: uid('pcode'),
          code: `VELI-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
          studentId: stu.id,
          studentNo: stu.studentNo,
          studentName: stu.fullName,
          className: stu.className,
          active: true,
          createdAt: new Date().toISOString(),
        };
        db.parentAccessCodes.unshift(existing);
      }
      generated.push(existing);
    }
    logAction(req, 'CREATE', 'parent_code', generated[0].id, `${generated.length} öğrenci için veli portalı erişim kodu hazırlandı`);
    broadcastSync(null, req.dbUser.id, { academicOnly: true });
    res.json({ codes: generated });
  });

  app.delete('/api/parent-codes/:id', requireAuth, (req, res) => {
    if (req.user.role !== 'principal' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Yetkiniz yok.' });
    }
    const db = getDb();
    const idx = db.parentAccessCodes.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Kod bulunamadı.' });
    db.parentAccessCodes.splice(idx, 1);
    broadcastSync(null, req.dbUser.id, { academicOnly: true });
    res.json({ ok: true });
  });

  app.post('/api/public/parent-portal/lookup', publicPortalLimiter, (req, res) => {
    const db = getDb();
    const rawCode = String(req.body?.code || '').trim().toUpperCase();
    const codeRec = db.parentAccessCodes.find((p) => p.active && p.code.toUpperCase() === rawCode);
    if (!codeRec) {
      return res.status(404).json({ error: 'Veli erişim kodu geçersiz veya pasif. Lütfen sınıf öğretmeninizden kod alın.' });
    }
    const stu = db.students.find((s) => s.id === codeRec.studentId);
    if (!stu) return res.status(404).json({ error: 'Öğrenci kaydı bulunamadı.' });

    const bus = stu.busId ? db.schoolBuses.find((b) => b.id === stu.busId) : null;
    const absentCount = db.attendanceRecords.filter((a) => (a.absentStudentIds || []).includes(stu.id)).length;
    const lateCount = db.attendanceRecords.filter((a) => (a.lateStudentIds || []).includes(stu.id)).length;
    const excusedCount = db.attendanceRecords.filter((a) => (a.excusedStudentIds || []).includes(stu.id)).length;

    // Only safe operational slip types (NEVER internal guidance_referral or internal remarks!)
    const recentLogs = db.studentLogs
      .filter((l) => l.studentId === stu.id && l.type !== 'guidance_referral')
      .slice(0, 10)
      .map((l) => ({
        date: l.date,
        time: l.time,
        type:
          l.type === 'late_slip'
            ? 'Geç Kalma Kaydı'
            : l.type === 'infirmary'
            ? 'Revir / Sağlık Kaydı'
            : 'Erken İzin',
      }));

    // Upcoming published exams for student's class
    const turkeyDate = getTurkeyDateIso();
    const publishedTermIds = new Set(
      (db.examPanel?.terms || []).filter((t) => t.status === 'published').map((t) => t.id)
    );
    const stuClassObj = (db.examPanel?.classes || []).find(
      (c) => c.name.toLocaleLowerCase('tr-TR') === stu.className.toLocaleLowerCase('tr-TR')
    );
    const upcomingExams = (db.examPanel?.slots || [])
      .filter((s) => {
        if (s.termId && !publishedTermIds.has(s.termId)) return false;
        if (String(s.date || '') < turkeyDate) return false;
        const c = (db.examPanel?.courses || []).find((x) => x.id === s.courseId);
        return c && stuClassObj && (c.classIds || []).includes(stuClassObj.id);
      })
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
      .map((s) => {
        const c = (db.examPanel?.courses || []).find((x) => x.id === s.courseId);
        const roomNames = (s.roomIds || [])
          .map((rid) => (db.examPanel?.rooms || []).find((r) => r.id === rid)?.name)
          .filter(Boolean);
        return {
          id: s.id,
          date: s.date,
          time: s.time,
          courseName: c?.name || 'Ortak Yazılı',
          rooms: roomNames,
        };
      });

    const teacherOfficeHours = db.teacherOfficeHours
      .map((h) => {
        const t = db.users.find((u) => u.id === h.teacherId && u.active);
        if (!t) return null;
        return {
          teacherId: t.id,
          teacherName: t.name,
          branch: getUserBranchList(t).join(', ') || t.title,
          day: h.day,
          timeRange: h.timeRange,
          location: h.location,
        };
      })
      .filter(Boolean);

    const schoolAnnouncements = db.announcements
      .filter((a) => a.audience === 'all')
      .slice(0, 6)
      .map((a) => ({
        id: a.id,
        title: a.title,
        content: a.content,
        createdAt: a.createdAt,
      }));

    const lostItems = (db.lostItems || [])
      .filter((item) => item.status === 'Güvenlikte Bekliyor')
      .slice(0, 12)
      .map((item) => ({
        id: item.id,
        title: item.title,
        category: item.category,
        foundLocation: item.foundLocation,
        foundDate: item.foundDate,
        photoDataUrl: item.photoDataUrl,
      }));

    const currentElective = (db.electiveChoices || []).find((e) => e.studentId === stu.id);

    res.json({
      student: {
        studentNo: stu.studentNo,
        fullName: stu.fullName,
        className: stu.className,
        grade: stu.grade,
        dismissalMode: stu.dismissalMode || 'Belirtilmedi',
        mediaConsent: stu.mediaConsent || 'pending',
        busInfo: bus
          ? {
              plate: bus.plate,
              routeName: bus.routeName,
              driverName: bus.driverName,
              driverPhone: bus.driverPhone,
            }
          : undefined,
      },
      attendanceSummary: { absentCount, lateCount, excusedCount, recentLogs },
      upcomingExams,
      preschoolMenu: db.preschoolMenus,
      teacherOfficeHours,
      schoolAnnouncements,
      lostItems,
      currentElectiveChoice: currentElective
        ? {
            choice1: currentElective.choice1,
            choice2: currentElective.choice2,
            choice3: currentElective.choice3,
            updatedAt: currentElective.updatedAt,
          }
        : undefined,
    });
  });

  app.post('/api/public/parent-portal/appointment', publicPortalLimiter, (req, res) => {
    const db = getDb();
    const { code, teacherId, parentName, parentPhone, date, time, topic } = req.body || {};
    const codeRec = db.parentAccessCodes.find(
      (p) => p.active && p.code.toUpperCase() === String(code || '').trim().toUpperCase()
    );
    if (!codeRec) return res.status(403).json({ error: 'Geçersiz veli erişim kodu.' });
    const teacher = db.users.find((u) => u.id === teacherId && u.active);
    if (!teacher) return res.status(404).json({ error: 'Öğretmen bulunamadı.' });
    if (!String(parentName || '').trim() || !String(date || '').trim()) {
      return res.status(400).json({ error: 'Veli adı ve randevu tarihi zorunludur.' });
    }

    const appt = {
      id: uid('apt'),
      teacherId: teacher.id,
      teacherName: teacher.name,
      parentName: String(parentName).trim(),
      parentPhone: parentPhone ? String(parentPhone).trim() : undefined,
      studentName: codeRec.studentName,
      className: codeRec.className,
      date: String(date).trim(),
      time: String(time || '10:00').trim(),
      topic: String(topic || 'Veli Görüşme Talebi').trim(),
      status: 'Bekliyor',
      createdAt: new Date().toISOString(),
    };
    db.parentAppointments.unshift(appt);
    logAction(
      null,
      'CREATE',
      'parent_appointment',
      appt.id,
      `Veli Portalı üzerinden randevu talebi: ${appt.parentName} -> ${teacher.name} (${appt.date})`
    );
    broadcastSync(
      { kind: 'info', title: 'Veli Randevu Talebi', body: `${appt.parentName} (${appt.studentName})` },
      null
    );
    queueWebPush([teacher.id], {
      title: 'Yeni Veli Randevu Talebi',
      body: `${appt.parentName} (${appt.studentName} ${appt.className}) — ${appt.date} ${appt.time}`,
      url: '/appointments',
    });
    res.json({ ok: true, appointment: appt });
  });
}
