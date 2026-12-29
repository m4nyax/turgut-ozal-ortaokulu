/**
 * Turgut Ozal Ortaokulu (725531) — 20-Feature Pro School Operations Backend Module
 * Clean, zero-dependency Express route registrar persisted in SQLite WAL via storage.saveState().
 */

const DEFAULT_ADMIN_CALENDAR = [
  { id: 'cal-09-1', month: 9, title: 'Ücretsiz MEB ders kitapları dağıtımı ve eksik/fazla bildirimi', category: 'Mevzuat', dueDayHint: '1-15 Eylül', completed: false },
  { id: 'cal-09-2', month: 9, title: 'Öğretmenler Kurulu, Zümre ve ŞÖK sene başı toplantıları', category: 'Sosyal & Kurul', dueDayHint: 'İlk hafta', completed: false },
  { id: 'cal-09-3', month: 9, title: 'Öğrenci kulüpleri ve KVKK fotoğraf/video açık rıza formları', category: 'Mevzuat', dueDayHint: '15-30 Eylül', completed: false },
  { id: 'cal-10-1', month: 10, title: 'Ekim ayı Kantin (EK-1) ve Okul Servis (EK-6) komisyon denetimi', category: 'İSG & Denetim', dueDayHint: 'Her ay sonu', completed: false },
  { id: 'cal-10-2', month: 10, title: 'MEBBİS İSG Deprem & Yangın Tahliye Tatbikatı ve rapor girişi', category: 'İSG & Denetim', dueDayHint: '13 Ekim haftası', completed: false },
  { id: 'cal-11-1', month: 11, title: '1. Dönem 1. Ortak Yazılı sınavları ve Kelebek salon planı', category: 'Sınav & e-Okul', dueDayHint: 'Kasım 1. hafta', completed: false },
  { id: 'cal-11-2', month: 11, title: '1. Ara Tatil mesleki çalışma (ÖBA) ve seminer takibi', category: 'Personel & KBS', dueDayHint: 'Kasım ortası', completed: false },
  { id: 'cal-12-1', month: 12, title: 'Aralık ayı Ek Ders / KBS puantaj ve yıl sonu bütçe kapama', category: 'Personel & KBS', dueDayHint: '20-25 Aralık', completed: false },
  { id: 'cal-12-2', month: 12, title: 'Yangın tüpleri periyodik dolum & ecza dolabı kontrolü', category: 'İSG & Denetim', dueDayHint: 'Aralık sonu', completed: false },
  { id: 'cal-01-1', month: 1, title: '1. Dönem e-Okul not, proje ve karne görüşü kapanış kontrolü', category: 'Sınav & e-Okul', dueDayHint: 'Ocak 2. hafta', completed: false },
  { id: 'cal-01-2', month: 1, title: '1. Dönem Takdir/Teşekkür belgeleri ve Karne dağıtımı', category: 'Sınav & e-Okul', dueDayHint: 'Ocak 3. hafta', completed: false },
  { id: 'cal-02-1', month: 2, title: '5-6-7. sınıflar gelecek yıl Seçmeli Ders veli tercih toplama', category: 'Mevzuat', dueDayHint: 'Şubat 1-20', completed: false },
  { id: 'cal-02-2', month: 2, title: '2. Dönem başı Zümre ve ŞÖK değerlendirme toplantıları', category: 'Sosyal & Kurul', dueDayHint: 'Şubat ilk hafta', completed: false },
  { id: 'cal-03-1', month: 3, title: 'İstiklal Marşı (12 Mart) & Çanakkale Zaferi (18 Mart) tören dosyası', category: 'Sosyal & Kurul', dueDayHint: 'Mart ortası', completed: false },
  { id: 'cal-03-2', month: 3, title: 'İOKBS Bursluluk sınavı öğrenci başvuru onay kontrolleri', category: 'Sınav & e-Okul', dueDayHint: 'Mart ayı', completed: false },
  { id: 'cal-04-1', month: 4, title: '23 Nisan Ulusal Egemenlik töreni ve TÜBİTAK 4006 hazırlıkları', category: 'Sosyal & Kurul', dueDayHint: 'Nisan 2-3. hafta', completed: false },
  { id: 'cal-05-1', month: 5, title: '8. Sınıf LGS başvuru/giriş belgesi kontrol ve moral semineri', category: 'Sınav & e-Okul', dueDayHint: 'Mayıs sonu', completed: false },
  { id: 'cal-06-1', month: 6, title: '2. Dönem e-Okul kapanış, yıl sonu ŞÖK ve Taşınır (TİF) sayımı', category: 'Mevzuat', dueDayHint: 'Haziran 2. hafta', completed: false },
];

const DEFAULT_SUPPLY_STOCKS = [
  { id: 'sup-a4', name: 'A4 Fotokopi Kağıdı (500’lü Paket)', unit: 'Paket', quantity: 42, minThreshold: 15, updatedAt: new Date().toISOString() },
  { id: 'sup-toner', name: 'Yüksek Kapasiteli Siyah Toner', unit: 'Adet', quantity: 6, minThreshold: 2, updatedAt: new Date().toISOString() },
  { id: 'sup-marker', name: 'Tahta Kalemi & Kartuş Seti', unit: 'Kutu', quantity: 18, minThreshold: 5, updatedAt: new Date().toISOString() },
];

export function ensureProDefaults(targetDb) {
  if (!Array.isArray(targetDb.absenceLetters)) targetDb.absenceLetters = [];
  if (!Array.isArray(targetDb.inspections)) targetDb.inspections = [];
  if (!Array.isArray(targetDb.isgAssets)) targetDb.isgAssets = [];
  if (!Array.isArray(targetDb.behaviorCases)) targetDb.behaviorCases = [];
  if (!Array.isArray(targetDb.adminCalendarTasks) || targetDb.adminCalendarTasks.length === 0) {
    targetDb.adminCalendarTasks = DEFAULT_ADMIN_CALENDAR.map((t) => ({ ...t }));
  }
  if (!Array.isArray(targetDb.lostItems)) targetDb.lostItems = [];
  if (!Array.isArray(targetDb.phoneCustodyLogs)) targetDb.phoneCustodyLogs = [];
  if (!Array.isArray(targetDb.inventoryItems)) targetDb.inventoryItems = [];
  if (!Array.isArray(targetDb.textbookStocks)) targetDb.textbookStocks = [];
  if (!Array.isArray(targetDb.schoolTrips)) targetDb.schoolTrips = [];
  if (!Array.isArray(targetDb.socialActivities)) targetDb.socialActivities = [];
  if (!Array.isArray(targetDb.examOutcomeAnalyses)) targetDb.examOutcomeAnalyses = [];
  if (!Array.isArray(targetDb.termClosureChecks)) targetDb.termClosureChecks = [];
  if (!Array.isArray(targetDb.shiftHandovers)) targetDb.shiftHandovers = [];
  if (!Array.isArray(targetDb.electiveChoices)) targetDb.electiveChoices = [];
  if (!Array.isArray(targetDb.printJobs)) targetDb.printJobs = [];
  if (!Array.isArray(targetDb.supplyStocks) || targetDb.supplyStocks.length === 0) {
    targetDb.supplyStocks = DEFAULT_SUPPLY_STOCKS.map((s) => ({ ...s }));
  }
  if (!Array.isArray(targetDb.classroomMarks)) targetDb.classroomMarks = [];
  if (!Array.isArray(targetDb.tournaments)) targetDb.tournaments = [];
  if (!Array.isArray(targetDb.staffCertificates)) targetDb.staffCertificates = [];
}

export function projectProState(db, sessionUser, ctx) {
  const { canSeeStudents, isManager, isSecurityOrSafety, canAccessPdrVault } = ctx;
  const canSeeBehavior = isManager || canAccessPdrVault;

  return {
    absenceLetters: canSeeStudents ? db.absenceLetters || [] : [],
    inspections: db.inspections || [],
    isgAssets: db.isgAssets || [],
    behaviorCases: canSeeBehavior ? db.behaviorCases || [] : [],
    adminCalendarTasks: isManager ? db.adminCalendarTasks || [] : [],
    lostItems: db.lostItems || [],
    phoneCustodyLogs: canSeeStudents || isSecurityOrSafety ? db.phoneCustodyLogs || [] : [],
    inventoryItems: db.inventoryItems || [],
    textbookStocks: canSeeStudents ? db.textbookStocks || [] : [],
    schoolTrips: canSeeStudents ? db.schoolTrips || [] : [],
    socialActivities: canSeeStudents ? db.socialActivities || [] : [],
    examOutcomeAnalyses: canSeeStudents ? db.examOutcomeAnalyses || [] : [],
    termClosureChecks: canSeeStudents ? db.termClosureChecks || [] : [],
    shiftHandovers: db.shiftHandovers || [],
    electiveChoices: canSeeStudents ? db.electiveChoices || [] : [],
    printJobs: db.printJobs || [],
    supplyStocks: db.supplyStocks || [],
    classroomMarks:
      sessionUser && canSeeStudents
        ? (db.classroomMarks || []).filter(
            (m) => isManager || m.teacherId === sessionUser.id
          )
        : [],
    tournaments: db.tournaments || [],
    staffCertificates: db.staffCertificates || [],
  };
}

export function registerProModulesRoutes({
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
  createRateLimiter,
}) {
  const publicPortalLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 30,
    message: 'Çok fazla istek yapıldı, lütfen kısa süre sonra tekrar deneyin.',
  });

  function isManagerUser(u) {
    return u && (u.role === 'principal' || u.role === 'admin');
  }

  function isBehaviorAuthorized(u) {
    if (!u) return false;
    if (u.role === 'principal' || u.role === 'admin') return true;
    const branches = Array.isArray(u.branches) && u.branches.length > 0 ? u.branches : u.branch ? [u.branch] : [];
    const branchText = `${branches.join(' ')} ${u.title || ''}`.toLocaleLowerCase('tr-TR');
    return branchText.includes('rehber') || branchText.includes('pdr') || hasPerm(u, 'pdr_manage');
  }

  function logAndSave(actor, action, entityType, entityId, summary, toast, notifyOpts) {
    storage.logAudit({
      actorId: actor?.id,
      actorName: actor?.name || 'Sistem',
      actorRole: actor?.role || 'system',
      action,
      entityType,
      entityId,
      summary,
    });
    broadcastSync(toast || null, actor?.id || null, notifyOpts);
  }

  // ==========================================================================
  // #1: ABSENCE WARNING LETTERS (5 / 10 / 15 DAY MEB RULE)
  // ==========================================================================
  app.post('/api/absence-letters', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const { studentId, thresholdDays, absentDaysAtIssue, deliveryMethod, note } = req.body || {};
    const stu = (db.students || []).find((s) => s.id === studentId);
    if (!stu) return res.status(404).json({ error: 'Öğrenci bulunamadı.' });
    const threshold = [5, 10, 15].includes(Number(thresholdDays)) ? Number(thresholdDays) : 5;
    const rec = {
      id: uid('abs'),
      studentId: stu.id,
      studentNo: stu.studentNo,
      studentName: stu.fullName,
      className: stu.className,
      thresholdDays: threshold,
      absentDaysAtIssue: Number(absentDaysAtIssue) || threshold,
      status: 'Hazırlandı',
      deliveryMethod: deliveryMethod || 'Elden',
      note: note ? String(note).trim() : undefined,
      issuedByName: req.dbUser.name,
      createdAt: new Date().toISOString(),
    };
    db.absenceLetters.unshift(rec);
    logAndSave(req.dbUser, 'CREATE', 'absence_letter', rec.id, `${stu.fullName} (${stu.className}) — ${threshold}. gün devamsızlık uyarı mektubu`);
    res.json({ letter: rec });
  });

  app.patch('/api/absence-letters/:id', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const rec = db.absenceLetters.find((x) => x.id === req.params.id);
    if (!rec) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    if (req.body.status) rec.status = req.body.status;
    if (req.body.deliveryMethod) rec.deliveryMethod = req.body.deliveryMethod;
    if (req.body.note !== undefined) rec.note = String(req.body.note || '').trim() || undefined;
    if (rec.status === 'İmzalı Teslim Alındı' && !rec.deliveredAt) rec.deliveredAt = new Date().toISOString();
    logAndSave(req.dbUser, 'UPDATE', 'absence_letter', rec.id, `${rec.studentName} mektup durumu: ${rec.status}`);
    res.json({ letter: rec });
  });

  app.delete('/api/absence-letters/:id', requireAuth, (req, res) => {
    if (!isManagerUser(req.user)) return res.status(403).json({ error: 'Yalnızca idare silebilir.' });
    const db = getDb();
    const idx = db.absenceLetters.findIndex((x) => x.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    const [removed] = db.absenceLetters.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'absence_letter', removed.id, `${removed.studentName} devamsızlık mektubu silindi`);
    res.json({ ok: true });
  });

  // ==========================================================================
  // #6 & #12: STUDENT HEALTH ALERT (RED FLAG) & KVKK MEDIA CONSENT
  // ==========================================================================
  app.patch('/api/students/:id/health-consent', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const stu = (db.students || []).find((s) => s.id === req.params.id);
    if (!stu) return res.status(404).json({ error: 'Öğrenci bulunamadı.' });
    const { healthAlert, mediaConsent } = req.body || {};
    if (healthAlert !== undefined) {
      if (healthAlert === null || !String(healthAlert.condition || '').trim()) {
        delete stu.healthAlert;
      } else {
        stu.healthAlert = {
          condition: String(healthAlert.condition).trim(),
          actionPlan: String(healthAlert.actionPlan || '').trim(),
          allowHealthPhone: Boolean(healthAlert.allowHealthPhone),
          emergencyPhone: healthAlert.emergencyPhone ? String(healthAlert.emergencyPhone).trim() : undefined,
          updatedAt: new Date().toISOString(),
        };
      }
    }
    if (mediaConsent && ['approved', 'denied', 'pending'].includes(mediaConsent)) {
      stu.mediaConsent = mediaConsent;
    }
    logAndSave(req.dbUser, 'UPDATE', 'student', stu.id, `${stu.fullName} sağlık/KVKK görsel izni güncellendi`);
    res.json({ student: stu });
  });

  // ==========================================================================
  // #2: MONTHLY INSPECTIONS (KANTİN EK-1 & SERVİS EK-6) + İSG ASSETS
  // ==========================================================================
  app.post('/api/inspections', requireAuth, (req, res) => {
    const db = getDb();
    const { kind, month, date, targetName, commissionMembers, items, overallResult, summaryNote, photoDataUrl } = req.body || {};
    if (!['kantin_ek1', 'servis_ek6'].includes(kind) || !String(targetName || '').trim()) {
      return res.status(400).json({ error: 'Denetim türü ve hedef alan zorunludur.' });
    }
    const rec = {
      id: uid('insp'),
      kind,
      month: String(month || getTurkeyDateIso().slice(0, 7)),
      date: String(date || getTurkeyDateIso()),
      targetName: String(targetName).trim(),
      commissionMembers: String(commissionMembers || req.dbUser.name).trim(),
      items: Array.isArray(items) ? items : [],
      overallResult: overallResult || 'Uygun',
      summaryNote: summaryNote ? String(summaryNote).trim() : undefined,
      photoDataUrl: photoDataUrl || undefined,
      createdByName: req.dbUser.name,
      createdAt: new Date().toISOString(),
    };
    db.inspections.unshift(rec);
    logAndSave(req.dbUser, 'CREATE', 'inspection', rec.id, `${kind === 'kantin_ek1' ? 'Kantin EK-1' : 'Servis EK-6'} denetimi: ${rec.targetName} (${rec.overallResult})`);
    res.json({ inspection: rec });
  });

  app.delete('/api/inspections/:id', requireAuth, (req, res) => {
    if (!isManagerUser(req.user)) return res.status(403).json({ error: 'Yalnızca idare silebilir.' });
    const db = getDb();
    const idx = db.inspections.findIndex((x) => x.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    db.inspections.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'inspection', req.params.id, 'Denetim tutanağı silindi');
    res.json({ ok: true });
  });

  app.post('/api/isg-assets', requireAuth, (req, res) => {
    const db = getDb();
    const { kind, name, location, lastCheckedDate, nextDueDate, responsibleName, status, note } = req.body || {};
    if (!String(name || '').trim() || !String(nextDueDate || '').trim()) {
      return res.status(400).json({ error: 'İSG öğe adı ve sonraki kontrol tarihi zorunludur.' });
    }
    const rec = {
      id: uid('isg'),
      kind: kind || 'Yangın Tüpü',
      name: String(name).trim(),
      location: String(location || 'Ana Bina').trim(),
      lastCheckedDate: String(lastCheckedDate || getTurkeyDateIso()),
      nextDueDate: String(nextDueDate),
      responsibleName: String(responsibleName || req.dbUser.name).trim(),
      status: status || 'Uygun',
      note: note ? String(note).trim() : undefined,
      createdAt: new Date().toISOString(),
    };
    db.isgAssets.unshift(rec);
    logAndSave(req.dbUser, 'CREATE', 'isg', rec.id, `İSG kaydı eklendi: ${rec.name} (${rec.location})`);
    res.json({ asset: rec });
  });

  app.patch('/api/isg-assets/:id', requireAuth, (req, res) => {
    const db = getDb();
    const rec = db.isgAssets.find((x) => x.id === req.params.id);
    if (!rec) return res.status(404).json({ error: 'İSG kaydı bulunamadı.' });
    if (req.body.lastCheckedDate) rec.lastCheckedDate = String(req.body.lastCheckedDate);
    if (req.body.nextDueDate) rec.nextDueDate = String(req.body.nextDueDate);
    if (req.body.status) rec.status = req.body.status;
    if (req.body.note !== undefined) rec.note = String(req.body.note || '').trim() || undefined;
    logAndSave(req.dbUser, 'UPDATE', 'isg', rec.id, `İSG kaydı güncellendi: ${rec.name}`);
    res.json({ asset: rec });
  });

  app.delete('/api/isg-assets/:id', requireAuth, (req, res) => {
    if (!isManagerUser(req.user)) return res.status(403).json({ error: 'Yalnızca idare silebilir.' });
    const db = getDb();
    const idx = db.isgAssets.findIndex((x) => x.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Bulunamadı.' });
    db.isgAssets.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'isg', req.params.id, 'İSG kaydı silindi');
    res.json({ ok: true });
  });

  // ==========================================================================
  // #3: ÖDDK BEHAVIOR BOARD CASES (STRICT KVKK ISOLATED)
  // ==========================================================================
  app.post('/api/behavior-cases', requireAuth, (req, res) => {
    if (!isBehaviorAuthorized(req.user)) {
      return res.status(403).json({ error: 'ÖDDK kayıtları yalnızca İdare ve Rehberlik yetkisiyle açılabilir.' });
    }
    const db = getDb();
    const { studentId, stage, incidentDate, summary, parentNotified, referToPdr } = req.body || {};
    const stu = (db.students || []).find((s) => s.id === studentId);
    if (!stu) return res.status(404).json({ error: 'Öğrenci bulunamadı.' });
    const now = new Date().toISOString();
    const rec = {
      id: uid('oddk'),
      studentId: stu.id,
      studentNo: stu.studentNo,
      studentName: stu.fullName,
      className: stu.className,
      stage: stage || 'Sözlü Uyarı (EK-1)',
      decision: 'Devam Ediyor',
      incidentDate: String(incidentDate || getTurkeyDateIso()),
      summary: String(summary || '').trim(),
      parentNotified: Boolean(parentNotified),
      referredToPdr: Boolean(referToPdr),
      createdByName: req.dbUser.name,
      createdAt: now,
      updatedAt: now,
    };
    db.behaviorCases.unshift(rec);
    if (referToPdr) {
      db.pdrReferrals.unshift({
        id: uid('pdrref'),
        studentId: stu.id,
        studentNo: stu.studentNo,
        studentName: stu.fullName,
        className: stu.className,
        category: 'Akran İlişkileri',
        urgency: 'Öncelikli',
        briefReason: `ÖDDK sürecinden rehberlik desteği yönlendirmesi (${rec.stage})`,
        referrerId: req.dbUser.id,
        referrerName: req.dbUser.name,
        status: 'Bekliyor',
        createdAt: now,
      });
    }
    logAndSave(req.dbUser, 'CREATE', 'oddk', rec.id, `ÖDDK süreci başlatıldı (${rec.className} • ${rec.stage})`);
    res.json({ behaviorCase: rec });
  });

  app.patch('/api/behavior-cases/:id', requireAuth, (req, res) => {
    if (!isBehaviorAuthorized(req.user)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const rec = db.behaviorCases.find((x) => x.id === req.params.id);
    if (!rec) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    if (req.body.stage) rec.stage = req.body.stage;
    if (req.body.decision) rec.decision = req.body.decision;
    if (req.body.parentNotified !== undefined) rec.parentNotified = Boolean(req.body.parentNotified);
    if (req.body.summary !== undefined) rec.summary = String(req.body.summary).trim();
    rec.updatedAt = new Date().toISOString();
    logAndSave(req.dbUser, 'UPDATE', 'oddk', rec.id, `ÖDDK güncellendi: ${rec.stage} (${rec.decision})`);
    res.json({ behaviorCase: rec });
  });

  app.delete('/api/behavior-cases/:id', requireAuth, (req, res) => {
    if (req.user.role !== 'principal') return res.status(403).json({ error: 'Yalnızca Okul Müdürü silebilir.' });
    const db = getDb();
    const idx = db.behaviorCases.findIndex((x) => x.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Bulunamadı.' });
    db.behaviorCases.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'oddk', req.params.id, 'ÖDDK kaydı silindi');
    res.json({ ok: true });
  });

  // ==========================================================================
  // #4: 12-MONTH MEB ADMIN CALENDAR
  // ==========================================================================
  app.post('/api/admin-calendar', requireAuth, (req, res) => {
    if (!isManagerUser(req.user)) return res.status(403).json({ error: 'Yalnızca idare.' });
    const db = getDb();
    const { month, title, category, dueDayHint, assigneeId, note } = req.body || {};
    if (!String(title || '').trim()) return res.status(400).json({ error: 'Görev başlığı zorunlu.' });
    const assignee = db.users.find((u) => u.id === assigneeId);
    const task = {
      id: uid('cal'),
      month: Math.max(1, Math.min(12, Number(month) || 9)),
      title: String(title).trim(),
      category: category || 'Mevzuat',
      dueDayHint: String(dueDayHint || 'Ay içinde').trim(),
      assigneeId: assignee?.id,
      assigneeName: assignee?.name,
      completed: false,
      note: note ? String(note).trim() : undefined,
    };
    db.adminCalendarTasks.push(task);
    logAndSave(req.dbUser, 'CREATE', 'admin_calendar', task.id, `İdare takvimi görevi: ${task.title}`);
    res.json({ task });
  });

  app.patch('/api/admin-calendar/:id', requireAuth, (req, res) => {
    if (!isManagerUser(req.user)) return res.status(403).json({ error: 'Yalnızca idare.' });
    const db = getDb();
    const task = db.adminCalendarTasks.find((t) => t.id === req.params.id);
    if (!task) return res.status(404).json({ error: 'Görev bulunamadı.' });
    if (req.body.completed !== undefined) {
      task.completed = Boolean(req.body.completed);
      task.completedAt = task.completed ? new Date().toISOString() : undefined;
    }
    if (req.body.assigneeId !== undefined) {
      const assignee = db.users.find((u) => u.id === req.body.assigneeId);
      task.assigneeId = assignee?.id;
      task.assigneeName = assignee?.name;
    }
    if (req.body.note !== undefined) task.note = String(req.body.note || '').trim() || undefined;
    logAndSave(req.dbUser, 'UPDATE', 'admin_calendar', task.id, `Takvim görevi güncellendi: ${task.title}`);
    res.json({ task });
  });

  app.delete('/api/admin-calendar/:id', requireAuth, (req, res) => {
    if (!isManagerUser(req.user)) return res.status(403).json({ error: 'Yalnızca idare.' });
    const db = getDb();
    const idx = db.adminCalendarTasks.findIndex((t) => t.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Bulunamadı.' });
    db.adminCalendarTasks.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'admin_calendar', req.params.id, 'Takvim görevi silindi');
    res.json({ ok: true });
  });

  // ==========================================================================
  // #5: LOST & FOUND (PUBLIC ON /veli) + STUDENT PHONE CUSTODY BOX
  // ==========================================================================
  app.post('/api/lost-items', requireAuth, (req, res) => {
    const db = getDb();
    const { title, category, foundLocation, foundDate, description, photoDataUrl } = req.body || {};
    if (!String(title || '').trim()) return res.status(400).json({ error: 'Eşya adı zorunludur.' });
    const item = {
      id: uid('lost'),
      title: String(title).trim(),
      category: category || 'Diğer',
      foundLocation: String(foundLocation || 'Okul Bahçesi / Koridor').trim(),
      foundDate: String(foundDate || getTurkeyDateIso()),
      description: description ? String(description).trim() : undefined,
      photoDataUrl: photoDataUrl || undefined,
      status: 'Güvenlikte Bekliyor',
      createdByName: req.dbUser.name,
      createdAt: new Date().toISOString(),
    };
    db.lostItems.unshift(item);
    logAndSave(req.dbUser, 'CREATE', 'lost_item', item.id, `Kayıp eşya kaydedildi: ${item.title} (${item.foundLocation})`);
    res.json({ item });
  });

  app.patch('/api/lost-items/:id/claim', requireAuth, (req, res) => {
    const db = getDb();
    const item = db.lostItems.find((x) => x.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    item.status = 'Teslim Edildi';
    item.claimedByName = String(req.body?.claimedByName || 'Öğrenci / Veli').trim();
    item.claimedAt = new Date().toISOString();
    logAndSave(req.dbUser, 'UPDATE', 'lost_item', item.id, `Kayıp eşya teslim edildi: ${item.title} -> ${item.claimedByName}`);
    res.json({ item });
  });

  app.delete('/api/lost-items/:id', requireAuth, (req, res) => {
    const db = getDb();
    const idx = db.lostItems.findIndex((x) => x.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Bulunamadı.' });
    db.lostItems.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'lost_item', req.params.id, 'Kayıp eşya kaydı silindi');
    res.json({ ok: true });
  });

  app.post('/api/phone-custody', requireAuth, (req, res) => {
    const db = getDb();
    const { date, shift, studentId, studentName, className, deviceLabel, kind, note } = req.body || {};
    const stu = studentId ? (db.students || []).find((s) => s.id === studentId) : null;
    const name = stu ? stu.fullName : String(studentName || '').trim();
    if (!name) return res.status(400).json({ error: 'Öğrenci adı zorunludur.' });
    const rec = {
      id: uid('phn'),
      date: String(date || getTurkeyDateIso()),
      shift: shift === 'afternoon' ? 'afternoon' : 'morning',
      studentId: stu?.id,
      studentName: name,
      className: stu ? stu.className : String(className || 'Genel').trim(),
      deviceLabel: String(deviceLabel || 'Cep Telefonu').trim(),
      kind: kind || 'Günlük Emanet',
      status: 'Teslim Alındı',
      receivedByName: req.dbUser.name,
      note: note ? String(note).trim() : undefined,
      createdAt: new Date().toISOString(),
    };
    db.phoneCustodyLogs.unshift(rec);
    logAndSave(req.dbUser, 'CREATE', 'phone_custody', rec.id, `Telefon emanet alındı: ${rec.studentName} (${rec.className})`);
    res.json({ log: rec });
  });

  app.patch('/api/phone-custody/:id/return', requireAuth, (req, res) => {
    const db = getDb();
    const rec = db.phoneCustodyLogs.find((x) => x.id === req.params.id);
    if (!rec) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    rec.status = 'İade Edildi';
    rec.returnedAt = new Date().toISOString();
    rec.returnedToName = String(req.body?.returnedToName || rec.studentName).trim();
    logAndSave(req.dbUser, 'UPDATE', 'phone_custody', rec.id, `Telefon iade edildi: ${rec.studentName} -> ${rec.returnedToName}`);
    res.json({ log: rec });
  });

  app.delete('/api/phone-custody/:id', requireAuth, (req, res) => {
    const db = getDb();
    const idx = db.phoneCustodyLogs.findIndex((x) => x.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Bulunamadı.' });
    db.phoneCustodyLogs.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'phone_custody', req.params.id, 'Telefon emanet kaydı silindi');
    res.json({ ok: true });
  });

  // ==========================================================================
  // #7: INVENTORY / SMARTBOARD (ETAP) QR ASSETS -> 1-CLICK WORK ORDER
  // ==========================================================================
  app.post('/api/inventory', requireAuth, (req, res) => {
    const db = getDb();
    const { code, name, category, location, serialNo, assignedToName, condition, note } = req.body || {};
    if (!String(name || '').trim()) return res.status(400).json({ error: 'Demirbaş adı zorunludur.' });
    const item = {
      id: uid('inv'),
      code: String(code || `TIF-${Math.floor(100000 + Math.random() * 900000)}`).trim().toUpperCase(),
      name: String(name).trim(),
      category: category || 'Etkileşimli Tahta',
      location: String(location || 'Derslik').trim(),
      serialNo: serialNo ? String(serialNo).trim() : undefined,
      assignedToName: String(assignedToName || req.dbUser.name).trim(),
      condition: condition || 'Sağlam',
      lastAuditDate: getTurkeyDateIso(),
      note: note ? String(note).trim() : undefined,
      createdAt: new Date().toISOString(),
    };
    db.inventoryItems.unshift(item);
    logAndSave(req.dbUser, 'CREATE', 'inventory', item.id, `Demirbaş eklendi: ${item.name} (${item.location} • ${item.code})`);
    res.json({ item });
  });

  app.patch('/api/inventory/:id', requireAuth, (req, res) => {
    const db = getDb();
    const item = db.inventoryItems.find((x) => x.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Demirbaş bulunamadı.' });
    if (req.body.condition) item.condition = req.body.condition;
    if (req.body.assignedToName) item.assignedToName = String(req.body.assignedToName).trim();
    if (req.body.location) item.location = String(req.body.location).trim();
    if (req.body.note !== undefined) item.note = String(req.body.note || '').trim() || undefined;
    item.lastAuditDate = getTurkeyDateIso();
    logAndSave(req.dbUser, 'UPDATE', 'inventory', item.id, `Demirbaş güncellendi: ${item.name} (${item.condition})`);
    res.json({ item });
  });

  app.post('/api/inventory/:id/report-fault', requireAuth, (req, res) => {
    const db = getDb();
    const item = db.inventoryItems.find((x) => x.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Demirbaş bulunamadı.' });
    item.condition = 'Arızalı';
    const wo = {
      id: uid('wo'),
      title: `Demirbaş Arızası: ${item.name} (${item.code})`,
      description: `${String(req.body?.description || 'Cihaz arızalı olarak bildirildi.').trim()}${item.serialNo ? ` • Seri No: ${item.serialNo}` : ''}`,
      location: item.location,
      category: item.category === 'Etkileşimli Tahta' || item.category === 'Bilgisayar / Yazıcı' ? 'Bilişim / Tahta' : 'Bakım / Onarım',
      priority: 'Öncelikli',
      status: 'Açık',
      createdById: req.dbUser.id,
      createdByName: req.dbUser.name,
      createdAt: new Date().toISOString(),
    };
    db.workOrders.unshift(wo);
    logAndSave(req.dbUser, 'CREATE', 'work_order', wo.id, `Demirbaştan arıza açıldı: ${item.name} (${item.location})`, {
      kind: 'warning',
      title: 'Demirbaş Arızası Bildirildi',
      body: `${item.name} — ${item.location}`,
    });
    res.json({ item, workOrder: wo });
  });

  app.delete('/api/inventory/:id', requireAuth, (req, res) => {
    if (!isManagerUser(req.user)) return res.status(403).json({ error: 'Yalnızca idare silebilir.' });
    const db = getDb();
    const idx = db.inventoryItems.findIndex((x) => x.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Bulunamadı.' });
    db.inventoryItems.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'inventory', req.params.id, 'Demirbaş kaydı silindi');
    res.json({ ok: true });
  });

  // ==========================================================================
  // #8: FREE MEB TEXTBOOK DISTRIBUTION & SURPLUS/DEFICIT
  // ==========================================================================
  app.post('/api/textbooks', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const { grade, subject, receivedCount, distributedCount, neededCount, note } = req.body || {};
    if (!String(subject || '').trim()) return res.status(400).json({ error: 'Ders / kitap adı zorunludur.' });
    const rec = {
      id: uid('tbk'),
      grade: grade || '5. Sınıf',
      subject: String(subject).trim(),
      receivedCount: Math.max(0, Number(receivedCount) || 0),
      distributedCount: Math.max(0, Number(distributedCount) || 0),
      neededCount: Math.max(0, Number(neededCount) || 0),
      note: note ? String(note).trim() : undefined,
      updatedAt: new Date().toISOString(),
    };
    db.textbookStocks.unshift(rec);
    logAndSave(req.dbUser, 'CREATE', 'textbook', rec.id, `Ders kitabı stoğu eklendi: ${rec.grade} ${rec.subject}`);
    res.json({ stock: rec });
  });

  app.patch('/api/textbooks/:id', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const rec = db.textbookStocks.find((x) => x.id === req.params.id);
    if (!rec) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    if (req.body.receivedCount !== undefined) rec.receivedCount = Math.max(0, Number(req.body.receivedCount) || 0);
    if (req.body.distributedCount !== undefined) rec.distributedCount = Math.max(0, Number(req.body.distributedCount) || 0);
    if (req.body.neededCount !== undefined) rec.neededCount = Math.max(0, Number(req.body.neededCount) || 0);
    if (req.body.note !== undefined) rec.note = String(req.body.note || '').trim() || undefined;
    rec.updatedAt = new Date().toISOString();
    logAndSave(req.dbUser, 'UPDATE', 'textbook', rec.id, `Kitap stoğu güncellendi: ${rec.grade} ${rec.subject}`);
    res.json({ stock: rec });
  });

  app.delete('/api/textbooks/:id', requireAuth, (req, res) => {
    if (!isManagerUser(req.user)) return res.status(403).json({ error: 'Yalnızca idare silebilir.' });
    const db = getDb();
    const idx = db.textbookStocks.findIndex((x) => x.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Bulunamadı.' });
    db.textbookStocks.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'textbook', req.params.id, 'Kitap stoğu silindi');
    res.json({ ok: true });
  });

  // ==========================================================================
  // #9: SCHOOL TRIPS & e-OKUL SOCIAL ACTIVITIES
  // ==========================================================================
  app.post('/api/trips', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const { title, destination, date, departureTime, returnTime, classNames, vehicleInfo, participantStudentIds } = req.body || {};
    if (!String(title || '').trim() || !String(destination || '').trim()) {
      return res.status(400).json({ error: 'Gezi başlığı ve gidilecek yer zorunludur.' });
    }
    const trip = {
      id: uid('trp'),
      title: String(title).trim(),
      destination: String(destination).trim(),
      date: String(date || getTurkeyDateIso()),
      departureTime: String(departureTime || '09:00'),
      returnTime: String(returnTime || '15:30'),
      leadTeacherId: req.dbUser.id,
      leadTeacherName: req.dbUser.name,
      classNames: Array.isArray(classNames) ? classNames : [],
      vehicleInfo: vehicleInfo ? String(vehicleInfo).trim() : undefined,
      participantStudentIds: Array.isArray(participantStudentIds) ? participantStudentIds : [],
      approvedConsentStudentIds: [],
      status: 'Planlanıyor',
      createdAt: new Date().toISOString(),
    };
    db.schoolTrips.unshift(trip);
    logAndSave(req.dbUser, 'CREATE', 'trip', trip.id, `Okul gezisi planlandı: ${trip.title} (${trip.date})`);
    res.json({ trip });
  });

  app.patch('/api/trips/:id', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const trip = db.schoolTrips.find((x) => x.id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Gezi bulunamadı.' });
    if (Array.isArray(req.body.approvedConsentStudentIds)) {
      trip.approvedConsentStudentIds = req.body.approvedConsentStudentIds;
    }
    if (req.body.status) trip.status = req.body.status;
    logAndSave(req.dbUser, 'UPDATE', 'trip', trip.id, `Gezi güncellendi: ${trip.title}`);
    res.json({ trip });
  });

  app.delete('/api/trips/:id', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const idx = db.schoolTrips.findIndex((x) => x.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Bulunamadı.' });
    db.schoolTrips.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'trip', req.params.id, 'Okul gezisi silindi');
    res.json({ ok: true });
  });

  app.post('/api/social-activities', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const { title, date, area, level, scope, studentNames } = req.body || {};
    if (!String(title || '').trim()) return res.status(400).json({ error: 'Etkinlik adı zorunludur.' });
    const rec = {
      id: uid('soc'),
      title: String(title).trim(),
      date: String(date || getTurkeyDateIso()),
      area: area || 'Kültürel',
      level: level || 'Katılım',
      scope: scope || 'Okul İçi',
      studentNames: String(studentNames || '').trim(),
      advisorName: req.dbUser.name,
      eOkulStatus: 'Taslak',
      createdAt: new Date().toISOString(),
    };
    db.socialActivities.unshift(rec);
    logAndSave(req.dbUser, 'CREATE', 'social_activity', rec.id, `Sosyal etkinlik kaydı: ${rec.title}`);
    res.json({ activity: rec });
  });

  app.patch('/api/social-activities/:id', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const rec = db.socialActivities.find((x) => x.id === req.params.id);
    if (!rec) return res.status(404).json({ error: 'Bulunamadı.' });
    if (req.body.eOkulStatus) rec.eOkulStatus = req.body.eOkulStatus;
    logAndSave(req.dbUser, 'UPDATE', 'social_activity', rec.id, `Sosyal etkinlik e-Okul durumu: ${rec.eOkulStatus}`);
    res.json({ activity: rec });
  });

  app.delete('/api/social-activities/:id', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const idx = db.socialActivities.findIndex((x) => x.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Bulunamadı.' });
    db.socialActivities.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'social_activity', req.params.id, 'Sosyal etkinlik silindi');
    res.json({ ok: true });
  });

  // ==========================================================================
  // #10: MAARİF MODELİ COMMON EXAM OUTCOME ANALYSIS
  // ==========================================================================
  app.post('/api/exam-outcomes', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const { title, grade, subject, term, maarifPlanNote, questions } = req.body || {};
    if (!String(title || '').trim() || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'Analiz başlığı ve en az 1 kazanım sorusu zorunludur.' });
    }
    const rec = {
      id: uid('exout'),
      title: String(title).trim(),
      grade: String(grade || '5. Sınıf'),
      subject: String(subject || 'Matematik').trim(),
      term: String(term || '1. Dönem 1. Yazılı'),
      teacherName: req.dbUser.name,
      maarifPlanNote: maarifPlanNote ? String(maarifPlanNote).trim() : undefined,
      questions: questions.map((q, i) => ({
        no: Number(q.no) || i + 1,
        outcomeText: String(q.outcomeText || `Kazanım ${i + 1}`).trim(),
        successPct: Math.max(0, Math.min(100, Number(q.successPct) || 0)),
      })),
      createdAt: new Date().toISOString(),
    };
    db.examOutcomeAnalyses.unshift(rec);
    logAndSave(req.dbUser, 'CREATE', 'exam_outcome', rec.id, `Maarif kazanım analizi: ${rec.grade} ${rec.subject}`);
    res.json({ analysis: rec });
  });

  app.delete('/api/exam-outcomes/:id', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const idx = db.examOutcomeAnalyses.findIndex((x) => x.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Bulunamadı.' });
    db.examOutcomeAnalyses.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'exam_outcome', req.params.id, 'Kazanım analizi silindi');
    res.json({ ok: true });
  });

  // ==========================================================================
  // #11: AUTO-SUBSTITUTE SMART ASSIGN FROM LEAVE / SCHEDULE
  // ==========================================================================
  app.post('/api/schedule/auto-substitute', requireAuth, (req, res) => {
    if (!isManagerUser(req.user) && !hasPerm(req.user, 'schedule_manage')) {
      return res.status(403).json({ error: 'İkame atama yetkiniz yok.' });
    }
    const db = getDb();
    const { lessonId, substituteTeacherId, note } = req.body || {};
    const lesson = (db.lessons || []).find((l) => l.id === lessonId);
    const subTeacher = (db.users || []).find((u) => u.id === substituteTeacherId && u.active);
    if (!lesson || !subTeacher) return res.status(404).json({ error: 'Ders veya öğretmen bulunamadı.' });
    lesson.substituteTeacherId = subTeacher.id;
    lesson.substitutionNote = String(note || 'İzin/Rapor kaynaklı otomatik boş ders ikamesi').trim();
    logAndSave(
      req.dbUser,
      'UPDATE',
      'lesson',
      lesson.id,
      `Otomatik ikame atandı: ${lesson.day} ${lesson.period}. Ders (${lesson.className}) -> ${subTeacher.name}`,
      { kind: 'info', title: 'Boş Ders İkamesi Atandı', body: `${lesson.className} (${lesson.period}. Ders) -> ${subTeacher.name}` }
    );
    queueWebPush([subTeacher.id], {
      title: 'Yeni Boş Ders İkame Görevi',
      body: `${lesson.day} ${lesson.period}. Ders — ${lesson.className} (${lesson.subject}) sınıfına ikame atandınız.`,
      url: '/schedule',
    });
    res.json({ lesson });
  });

  // ==========================================================================
  // #13: END-OF-TERM e-OKUL GRADE CLOSURE TRACKER
  // ==========================================================================
  app.post('/api/term-closure', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const { className, subject, exam1Done, exam2Done, participationDone, projectDone, reportCommentDone, teacherId } = req.body || {};
    if (!String(className || '').trim() || !String(subject || '').trim()) {
      return res.status(400).json({ error: 'Şube ve ders adı zorunludur.' });
    }
    const targetTeacher =
      isManagerUser(req.user) && teacherId
        ? db.users.find((u) => u.id === teacherId) || req.dbUser
        : req.dbUser;
    let rec = db.termClosureChecks.find(
      (c) =>
        c.teacherId === targetTeacher.id &&
        c.className.toLowerCase() === String(className).trim().toLowerCase() &&
        c.subject.toLowerCase() === String(subject).trim().toLowerCase()
    );
    if (!rec) {
      rec = {
        id: uid('tcl'),
        teacherId: targetTeacher.id,
        teacherName: targetTeacher.name,
        className: String(className).trim(),
        subject: String(subject).trim(),
        exam1Done: Boolean(exam1Done),
        exam2Done: Boolean(exam2Done),
        participationDone: Boolean(participationDone),
        projectDone: Boolean(projectDone),
        reportCommentDone: Boolean(reportCommentDone),
        updatedAt: new Date().toISOString(),
      };
      db.termClosureChecks.unshift(rec);
    } else {
      if (exam1Done !== undefined) rec.exam1Done = Boolean(exam1Done);
      if (exam2Done !== undefined) rec.exam2Done = Boolean(exam2Done);
      if (participationDone !== undefined) rec.participationDone = Boolean(participationDone);
      if (projectDone !== undefined) rec.projectDone = Boolean(projectDone);
      if (reportCommentDone !== undefined) rec.reportCommentDone = Boolean(reportCommentDone);
      rec.updatedAt = new Date().toISOString();
    }
    logAndSave(req.dbUser, 'UPDATE', 'term_closure', rec.id, `e-Okul kapanış güncellendi: ${rec.className} ${rec.subject}`);
    res.json({ check: rec });
  });

  app.delete('/api/term-closure/:id', requireAuth, (req, res) => {
    const db = getDb();
    const idx = db.termClosureChecks.findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Bulunamadı.' });
    if (!isManagerUser(req.user) && db.termClosureChecks[idx].teacherId !== req.dbUser.id) {
      return res.status(403).json({ error: 'Yetkiniz yok.' });
    }
    db.termClosureChecks.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'term_closure', req.params.id, 'Kapanış satırı silindi');
    res.json({ ok: true });
  });

  // ==========================================================================
  // #14: OFFICIAL TEBLİĞ-TEBELLÜĞ ACKNOWLEDGE ON ANNOUNCEMENTS
  // ==========================================================================
  app.post('/api/announcements/:id/acknowledge', requireAuth, (req, res) => {
    const db = getDb();
    const ann = (db.announcements || []).find((a) => a.id === req.params.id);
    if (!ann) return res.status(404).json({ error: 'Duyuru bulunamadı.' });
    if (!Array.isArray(ann.acknowledgedBy)) ann.acknowledgedBy = [];
    if (!ann.acknowledgedBy.some((x) => x.userId === req.dbUser.id)) {
      ann.acknowledgedBy.push({
        userId: req.dbUser.id,
        userName: req.dbUser.name,
        timestamp: new Date().toISOString(),
      });
    }
    if (!ann.readBy.includes(req.dbUser.id)) ann.readBy.push(req.dbUser.id);
    logAndSave(req.dbUser, 'UPDATE', 'announcement', ann.id, `Resmî tebliğ onaylandı: "${ann.title}" (${req.dbUser.name})`);
    res.json({ announcement: ann });
  });

  // ==========================================================================
  // #15: SHIFT HANDOVER & DUTY INCIDENT LOG (SABAHÇI -> ÖĞLECİ)
  // ==========================================================================
  app.post('/api/shift-handovers', requireAuth, (req, res) => {
    const db = getDb();
    const { date, fromShift, location, priority, note } = req.body || {};
    if (!String(note || '').trim()) return res.status(400).json({ error: 'Devir notu boş olamaz.' });
    const rec = {
      id: uid('hnd'),
      date: String(date || getTurkeyDateIso()),
      fromShift: fromShift === 'afternoon' ? 'afternoon' : 'morning',
      location: String(location || 'Genel / Koridor').trim(),
      priority: priority === 'Önemli' ? 'Önemli' : 'Normal',
      note: String(note).trim(),
      authorId: req.dbUser.id,
      authorName: req.dbUser.name,
      createdAt: new Date().toISOString(),
    };
    db.shiftHandovers.unshift(rec);
    logAndSave(req.dbUser, 'CREATE', 'shift_handover', rec.id, `Nöbet devir notu (${rec.fromShift === 'morning' ? 'Sabahçı' : 'Öğleci'}): ${rec.location}`);
    res.json({ handover: rec });
  });

  app.patch('/api/shift-handovers/:id/ack', requireAuth, (req, res) => {
    const db = getDb();
    const rec = db.shiftHandovers.find((x) => x.id === req.params.id);
    if (!rec) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    rec.acknowledgedByName = req.dbUser.name;
    logAndSave(req.dbUser, 'UPDATE', 'shift_handover', rec.id, `Devir notu teslim alındı: ${req.dbUser.name}`);
    res.json({ handover: rec });
  });

  app.post('/api/shift-handovers/:id/to-work-order', requireAuth, (req, res) => {
    const db = getDb();
    const rec = db.shiftHandovers.find((x) => x.id === req.params.id);
    if (!rec) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    const wo = {
      id: uid('wo'),
      title: `Nöbet Devir Bildirimi: ${rec.location}`,
      description: rec.note,
      location: rec.location,
      category: 'Bakım / Onarım',
      priority: rec.priority === 'Önemli' ? 'Acil' : 'Normal',
      status: 'Açık',
      createdById: req.dbUser.id,
      createdByName: req.dbUser.name,
      createdAt: new Date().toISOString(),
    };
    db.workOrders.unshift(wo);
    rec.convertedWorkOrderId = wo.id;
    logAndSave(req.dbUser, 'CREATE', 'work_order', wo.id, `Nöbet devir notu iş emrine dönüştürüldü: ${rec.location}`);
    res.json({ handover: rec, workOrder: wo });
  });

  app.delete('/api/shift-handovers/:id', requireAuth, (req, res) => {
    const db = getDb();
    const idx = db.shiftHandovers.findIndex((x) => x.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Bulunamadı.' });
    db.shiftHandovers.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'shift_handover', req.params.id, 'Devir notu silindi');
    res.json({ ok: true });
  });

  // ==========================================================================
  // #16: ELECTIVE COURSE PREFERENCES (STAFF + PUBLIC PARENT PORTAL)
  // ==========================================================================
  app.post('/api/electives', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const { studentId, targetGrade, choice1, choice2, choice3 } = req.body || {};
    const stu = (db.students || []).find((s) => s.id === studentId);
    if (!stu || !String(choice1 || '').trim()) {
      return res.status(400).json({ error: 'Öğrenci ve 1. seçmeli ders tercihi zorunludur.' });
    }
    let rec = db.electiveChoices.find((e) => e.studentId === stu.id);
    const now = new Date().toISOString();
    if (!rec) {
      rec = {
        id: uid('elc'),
        studentId: stu.id,
        studentNo: stu.studentNo,
        studentName: stu.fullName,
        className: stu.className,
        targetGrade: String(targetGrade || stu.grade || '6. Sınıf'),
        choice1: String(choice1).trim(),
        choice2: String(choice2 || '').trim(),
        choice3: String(choice3 || '').trim(),
        source: 'Sınıf Öğretmeni',
        updatedAt: now,
      };
      db.electiveChoices.unshift(rec);
    } else {
      rec.targetGrade = String(targetGrade || rec.targetGrade);
      rec.choice1 = String(choice1).trim();
      rec.choice2 = String(choice2 || '').trim();
      rec.choice3 = String(choice3 || '').trim();
      rec.source = 'Sınıf Öğretmeni';
      rec.updatedAt = now;
    }
    logAndSave(req.dbUser, 'UPDATE', 'elective', rec.id, `Seçmeli ders tercihi: ${stu.fullName} -> ${rec.choice1}`);
    res.json({ choice: rec });
  });

  app.post('/api/public/parent-portal/electives', publicPortalLimiter, (req, res) => {
    const db = getDb();
    const { code, choice1, choice2, choice3 } = req.body || {};
    const codeRec = (db.parentAccessCodes || []).find(
      (p) => p.active && p.code.toUpperCase() === String(code || '').trim().toUpperCase()
    );
    if (!codeRec) return res.status(403).json({ error: 'Geçersiz veli erişim kodu.' });
    if (!String(choice1 || '').trim()) return res.status(400).json({ error: 'En az 1. tercih seçilmelidir.' });
    const stu = (db.students || []).find((s) => s.id === codeRec.studentId);
    let rec = db.electiveChoices.find((e) => e.studentId === codeRec.studentId);
    const now = new Date().toISOString();
    if (!rec) {
      rec = {
        id: uid('elc'),
        studentId: codeRec.studentId,
        studentNo: codeRec.studentNo,
        studentName: codeRec.studentName,
        className: codeRec.className,
        targetGrade: stu?.grade || 'Ortaokul',
        choice1: String(choice1).trim(),
        choice2: String(choice2 || '').trim(),
        choice3: String(choice3 || '').trim(),
        source: 'Veli Portalı',
        updatedAt: now,
      };
      db.electiveChoices.unshift(rec);
    } else {
      rec.choice1 = String(choice1).trim();
      rec.choice2 = String(choice2 || '').trim();
      rec.choice3 = String(choice3 || '').trim();
      rec.source = 'Veli Portalı';
      rec.updatedAt = now;
    }
    logAndSave(null, 'UPDATE', 'elective', rec.id, `Veli Portalı seçmeli ders tercihi: ${rec.studentName} -> ${rec.choice1}`);
    res.json({ ok: true, choice: rec });
  });

  // ==========================================================================
  // #17: PHOTOCOPY / PRINT QUEUE & PAPER-TONER STOCK
  // ==========================================================================
  app.post('/api/print-jobs', requireAuth, (req, res) => {
    const db = getDb();
    const { title, className, copies, pagesPerCopy, duplex, fileName, fileDataUrl } = req.body || {};
    if (!String(title || '').trim()) return res.status(400).json({ error: 'Baskı başlığı zorunludur.' });
    const job = {
      id: uid('prt'),
      title: String(title).trim(),
      className: String(className || 'Genel').trim(),
      copies: Math.max(1, Number(copies) || 30),
      pagesPerCopy: Math.max(1, Number(pagesPerCopy) || 1),
      duplex: Boolean(duplex),
      fileName: fileName ? String(fileName).trim() : undefined,
      fileDataUrl: fileDataUrl || undefined,
      requesterId: req.dbUser.id,
      requesterName: req.dbUser.name,
      status: 'Sırada',
      createdAt: new Date().toISOString(),
    };
    db.printJobs.unshift(job);
    logAndSave(req.dbUser, 'CREATE', 'print_job', job.id, `Fotokopi talebi: ${job.title} (${job.copies} kopya)`);
    res.json({ job });
  });

  app.patch('/api/print-jobs/:id', requireAuth, (req, res) => {
    const db = getDb();
    const job = db.printJobs.find((j) => j.id === req.params.id);
    if (!job) return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    const nextStatus = req.body.status;
    if (nextStatus) {
      job.status = nextStatus;
      if (nextStatus === 'Hazır') {
        job.readyAt = new Date().toISOString();
        queueWebPush([job.requesterId], {
          title: 'Fotokopiniz Hazır',
          body: `"${job.title}" (${job.copies} kopya) fotokopi odasından teslim alınabilir.`,
          url: '/requests',
        });
      }
    }
    logAndSave(req.dbUser, 'UPDATE', 'print_job', job.id, `Fotokopi durumu: ${job.title} -> ${job.status}`);
    res.json({ job });
  });

  app.delete('/api/print-jobs/:id', requireAuth, (req, res) => {
    const db = getDb();
    const idx = db.printJobs.findIndex((j) => j.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Bulunamadı.' });
    db.printJobs.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'print_job', req.params.id, 'Fotokopi kaydı silindi');
    res.json({ ok: true });
  });

  app.patch('/api/supplies/:id', requireAuth, (req, res) => {
    const db = getDb();
    const stock = db.supplyStocks.find((s) => s.id === req.params.id);
    if (!stock) return res.status(404).json({ error: 'Stok bulunamadı.' });
    if (req.body.quantity !== undefined) stock.quantity = Math.max(0, Number(req.body.quantity) || 0);
    if (req.body.minThreshold !== undefined) stock.minThreshold = Math.max(0, Number(req.body.minThreshold) || 0);
    stock.updatedAt = new Date().toISOString();
    logAndSave(req.dbUser, 'UPDATE', 'supply', stock.id, `Sarf stok güncellendi: ${stock.name} = ${stock.quantity} ${stock.unit}`);
    res.json({ stock });
  });

  // ==========================================================================
  // #18: CLASSROOM QUICK MARKS (+ / - / HOMEWORK)
  // ==========================================================================
  app.post('/api/classroom-marks/bump', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const { className, subject, studentId, field, delta } = req.body || {};
    if (!studentId || !['plusCount', 'minusCount', 'homeworkDone', 'homeworkMissing'].includes(field)) {
      return res.status(400).json({ error: 'Geçersiz çetele alanı.' });
    }
    const subj = String(subject || 'Genel').trim();
    const cls = String(className || '').trim();
    let rec = db.classroomMarks.find(
      (m) => m.teacherId === req.dbUser.id && m.studentId === studentId && m.subject === subj
    );
    if (!rec) {
      rec = {
        id: uid('cmk'),
        className: cls,
        subject: subj,
        teacherId: req.dbUser.id,
        studentId,
        plusCount: 0,
        minusCount: 0,
        homeworkDone: 0,
        homeworkMissing: 0,
        updatedAt: new Date().toISOString(),
      };
      db.classroomMarks.push(rec);
    }
    rec[field] = Math.max(0, (Number(rec[field]) || 0) + (Number(delta) || 1));
    rec.updatedAt = new Date().toISOString();
    broadcastSync(null, req.dbUser.id);
    res.json({ mark: rec });
  });

  // ==========================================================================
  // #19: SCHOOL TOURNAMENTS & FIXTURES (SYNCED TO /pano TV BOARD)
  // ==========================================================================
  app.post('/api/tournaments', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const { title, category, teams } = req.body || {};
    const cleanTeams = (Array.isArray(teams) ? teams : []).map((t) => String(t).trim()).filter(Boolean);
    if (!String(title || '').trim() || cleanTeams.length < 2) {
      return res.status(400).json({ error: 'Turnuva adı ve en az 2 takım/sınıf gereklidir.' });
    }
    const matches = [];
    for (let i = 0; i < cleanTeams.length; i++) {
      for (let j = i + 1; j < cleanTeams.length; j++) {
        matches.push({
          id: uid('mtc'),
          teamA: cleanTeams[i],
          teamB: cleanTeams[j],
          played: false,
          roundLabel: `${matches.length + 1}. Maç`,
        });
      }
    }
    const tournament = {
      id: uid('trn'),
      title: String(title).trim(),
      category: category || 'Futbol',
      teams: cleanTeams,
      matches: matches.slice(0, 28),
      status: 'Aktif',
      createdByName: req.dbUser.name,
      createdAt: new Date().toISOString(),
    };
    db.tournaments.unshift(tournament);
    logAndSave(req.dbUser, 'CREATE', 'tournament', tournament.id, `Turnuva oluşturuldu: ${tournament.title} (${cleanTeams.length} takım)`);
    res.json({ tournament });
  });

  app.patch('/api/tournaments/:id/match/:matchId', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const trn = db.tournaments.find((t) => t.id === req.params.id);
    if (!trn) return res.status(404).json({ error: 'Turnuva bulunamadı.' });
    const m = trn.matches.find((x) => x.id === req.params.matchId);
    if (!m) return res.status(404).json({ error: 'Maç bulunamadı.' });
    m.scoreA = Math.max(0, Number(req.body.scoreA) || 0);
    m.scoreB = Math.max(0, Number(req.body.scoreB) || 0);
    m.played = true;
    if (req.body.champion !== undefined) trn.champion = String(req.body.champion || '').trim() || undefined;
    if (trn.matches.every((x) => x.played)) {
      trn.status = 'Tamamlandı';
    }
    logAndSave(req.dbUser, 'UPDATE', 'tournament', trn.id, `Maç skoru: ${m.teamA} ${m.scoreA} - ${m.scoreB} ${m.teamB}`);
    res.json({ tournament: trn });
  });

  app.delete('/api/tournaments/:id', requireAuth, (req, res) => {
    if (!isAcademicStaffRole(req.user.role)) return res.status(403).json({ error: 'Yetkiniz yok.' });
    const db = getDb();
    const idx = db.tournaments.findIndex((t) => t.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Bulunamadı.' });
    db.tournaments.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'tournament', req.params.id, 'Turnuva silindi');
    res.json({ ok: true });
  });

  // ==========================================================================
  // #20: STAFF CERTIFICATES (FIRST AID, İSG, ÖBA)
  // ==========================================================================
  app.post('/api/staff-certificates', requireAuth, (req, res) => {
    const db = getDb();
    const { userId, category, title, issuedDate, expiresDate, note } = req.body || {};
    const targetUser = isManagerUser(req.user) && userId
      ? db.users.find((u) => u.id === userId) || req.dbUser
      : req.dbUser;
    if (!String(title || '').trim()) return res.status(400).json({ error: 'Belge / eğitim adı zorunludur.' });
    const cert = {
      id: uid('crt'),
      userId: targetUser.id,
      userName: targetUser.name,
      category: category || 'ÖBA Seminer',
      title: String(title).trim(),
      issuedDate: String(issuedDate || getTurkeyDateIso()),
      expiresDate: expiresDate ? String(expiresDate).trim() : undefined,
      note: note ? String(note).trim() : undefined,
      createdAt: new Date().toISOString(),
    };
    db.staffCertificates.unshift(cert);
    logAndSave(req.dbUser, 'CREATE', 'certificate', cert.id, `Sertifika eklendi: ${targetUser.name} — ${cert.title}`);
    res.json({ certificate: cert });
  });

  app.delete('/api/staff-certificates/:id', requireAuth, (req, res) => {
    const db = getDb();
    const idx = db.staffCertificates.findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Bulunamadı.' });
    if (!isManagerUser(req.user) && db.staffCertificates[idx].userId !== req.dbUser.id) {
      return res.status(403).json({ error: 'Yetkiniz yok.' });
    }
    db.staffCertificates.splice(idx, 1);
    logAndSave(req.dbUser, 'DELETE', 'certificate', req.params.id, 'Sertifika silindi');
    res.json({ ok: true });
  });
}
