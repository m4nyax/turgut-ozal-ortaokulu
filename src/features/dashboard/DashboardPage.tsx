import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Megaphone,
  QrCode,
  ShieldAlert,
  UserCheck,
  UserPlus,
  Wrench,
} from 'lucide-react';
import { QrActionModal } from '@/components/qr/QrActionModal';
import { GlassBadge, GlassButton, GlassCard } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import {
  formatTrShortDate,
  getActiveExamTerm,
  getTermSlots,
  validateExamSchedule,
} from '@/utils/examScheduler';
import {
  formatRelativeTime,
  formatTurkishFullDate,
  getActualTurkishDayName,
  getTurkeyTodayIso,
  isWeekendNow,
} from '@/utils/format';
import { getRoleLabel, getUserBranches, hasPermission, isAnnouncementVisibleToUser, isManagement } from '@/utils/rbac';

export const DashboardPage: React.FC = () => {
  const { state, currentUser, updateWorkOrder, confirmAction } = useApp();
  const navigate = useNavigate();
  const [quickQrOpen, setQuickQrOpen] = useState(false);

  const activeTerm = useMemo(
    () => getActiveExamTerm(state.examPanel, state.bellSchedule),
    [state.examPanel, state.bellSchedule]
  );

  const termSlots = useMemo(
    () => getTermSlots(state.examPanel, activeTerm.id),
    [state.examPanel, activeTerm.id]
  );

  const mgmt = currentUser ? isManagement(currentUser.role) : false;

  const examReport = useMemo(
    () =>
      mgmt
        ? validateExamSchedule({
            panel: state.examPanel,
            term: activeTerm,
            users: state.users,
            lessons: state.lessons,
            duties: state.duties,
            bells: state.bellSchedule,
          })
        : { qualityScore: 0, criticalCount: 0, warningCount: 0, issues: [] },
    [mgmt, state.examPanel, activeTerm, state.users, state.lessons, state.duties, state.bellSchedule]
  );

  if (!currentUser) return null;

  const actualDay = getActualTurkishDayName();
  const weekend = isWeekendNow();
  const fullTrDate = formatTurkishFullDate();
  const todayIso = getTurkeyTodayIso();
  const canStaffManage = hasPermission(currentUser, 'staff_manage', state.rolePermissions);
  const canExamsManage = hasPermission(currentUser, 'exams_manage', state.rolePermissions);
  const userBranches = getUserBranches(currentUser);

  const visibleAnnouncements = state.announcements.filter((a) =>
    isAnnouncementVisibleToUser(a.audience, currentUser, a.targetUserIds, a.departmentName)
  );
  const totalUrgent = visibleAnnouncements.filter((a) => a.priority === 'urgent');
  const unreadUrgent = totalUrgent.filter((a) => !a.readBy.includes(currentUser.id));
  const unreadAll = visibleAnnouncements.filter((a) => !a.readBy.includes(currentUser.id));

  const openOrders = state.workOrders.filter((w) => w.status !== 'Çözüldü');
  const myOrders = state.workOrders.filter(
    (w) => w.assignedToId === currentUser.id && w.status !== 'Çözüldü'
  );
  const pendingRequests = state.requests.filter(
    (r) => r.status === 'Bekliyor' || r.status === 'İnceleniyor'
  );

  const todayDuties = weekend ? [] : state.duties.filter((d) => d.day === actualDay);
  const myTodayDuty = weekend
    ? undefined
    : state.duties.find((d) => d.userId === currentUser.id && d.day === actualDay);
  const todaySubstitutions = weekend
    ? []
    : state.lessons.filter((l) => l.day === actualDay && Boolean(l.substituteTeacherId));

  const myTodayLessons = weekend
    ? []
    : state.lessons
        .filter(
          (l) =>
            (l.teacherId === currentUser.id || l.substituteTeacherId === currentUser.id) &&
            l.day === actualDay
        )
        .sort((a, b) => a.period - b.period);

  const myFallbackLessons =
    myTodayLessons.length > 0
      ? myTodayLessons
      : state.lessons
          .filter((l) => l.teacherId === currentUser.id || l.substituteTeacherId === currentUser.id)
          .slice(0, 4);

  const myExamDuties = termSlots
    .filter((s) => {
      if (s.date < todayIso) return false;
      if ((s.invigilatorIds || []).includes(currentUser.id)) return true;
      const c = state.examPanel.courses.find((x) => x.id === s.courseId);
      return c?.ownerTeacherId === currentUser.id || (c?.teacherIds || []).includes(currentUser.id);
    })
    .sort((a, b) => (a.date !== b.date ? a.date.localeCompare(b.date) : a.time.localeCompare(b.time)));

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Welcome Banner */}
      <GlassCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
            <GlassBadge variant="lime">
              {getRoleLabel(currentUser.role, currentUser.staffType)}
            </GlassBadge>
            <GlassBadge variant="outline" className="capitalize">
              {actualDay}{weekend ? ' • Hafta Sonu' : ''}
            </GlassBadge>
            {userBranches.map((br) => (
              <GlassBadge key={br} variant="info">
                {br}
              </GlassBadge>
            ))}
            {currentUser.shift && <GlassBadge variant="default">Vardiya: {currentUser.shift}</GlassBadge>}
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Hoş geldiniz, {currentUser.name}
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            {mgmt
              ? `${fullTrDate} • Turgut Özal Ortaokulu günlük işleyiş, sınav koordinasyon ve yönetim özeti.`
              : currentUser.role === 'teacher'
              ? `${fullTrDate} • Dersleriniz, sınav görevleriniz, nöbet yeriniz ve duyurularınız.`
              : `${fullTrDate} • Size atanan görevler, vardiya bilgileriniz ve hızlı bildirim araçları.`}
          </p>
        </div>

        {/* Role-specific Quick Actions */}
        {currentUser.role === 'teacher' ? (
          <div className="w-full sm:w-72 shrink-0 flex flex-col gap-2">
            <GlassButton
              size="md"
              variant="primary"
              className="w-full"
              onClick={() => navigate('/exams')}
            >
              <ClipboardCheck className="w-4 h-4" />
              Sınav Görevlerim ({myExamDuties.length})
            </GlassButton>
            <div className="grid grid-cols-2 gap-2">
              <GlassButton
                size="sm"
                variant="secondary"
                className="w-full"
                onClick={() => navigate('/tasks')}
              >
                <Wrench className="w-3.5 h-3.5" />
                Arıza Bildir
              </GlassButton>
              <GlassButton
                size="sm"
                variant="secondary"
                className="w-full"
                onClick={() => navigate('/requests')}
              >
                <FileText className="w-3.5 h-3.5" />
                Yeni Talep
              </GlassButton>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2 shrink-0">
            {(mgmt || canExamsManage) && (
              <GlassButton size="sm" variant="primary" onClick={() => navigate('/exams')}>
                <ClipboardCheck className="w-3.5 h-3.5" />
                Sınav Panosu
              </GlassButton>
            )}
            {canStaffManage && (
              <GlassButton size="sm" variant="secondary" onClick={() => navigate('/admin')}>
                <UserPlus className="w-3.5 h-3.5" />
                Yetki & Personel
              </GlassButton>
            )}
            {mgmt && (
              <>
                <GlassButton size="sm" variant="secondary" onClick={() => navigate('/announcements')}>
                  <Megaphone className="w-3.5 h-3.5" />
                  Duyuru
                </GlassButton>
                <GlassButton size="sm" variant="secondary" onClick={() => navigate('/schedule')}>
                  <UserCheck className="w-3.5 h-3.5" />
                  Ders Programı
                </GlassButton>
              </>
            )}
            {currentUser.role === 'staff' && (
              <>
                <GlassButton size="sm" variant="primary" onClick={() => setQuickQrOpen(true)}>
                  <QrCode className="w-3.5 h-3.5" />
                  Saha / Kapı QR Okut
                </GlassButton>
                <GlassButton size="sm" variant="secondary" onClick={() => navigate('/safety')}>
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Güvenlik
                </GlassButton>
                <GlassButton size="sm" variant="secondary" onClick={() => navigate('/tasks')}>
                  <Wrench className="w-3.5 h-3.5" />
                  Görevler
                </GlassButton>
              </>
            )}
          </div>
        )}
      </GlassCard>

      {/* KPI GRID */}
      {mgmt ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 density-gap tabular-nums">
          <GlassCard onClick={() => navigate('/exams')}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Sınav Panosu</span>
              <ClipboardCheck className="w-4 h-4 text-[var(--accent-ink)]" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold">{termSlots.length}</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              {termSlots.length === 0
                ? 'Sınav henüz planlanmadı'
                : examReport.criticalCount > 0
                ? `${examReport.criticalCount} çakışma var`
                : `Kalite: ${examReport.qualityScore}/100`}
            </p>
          </GlassCard>

          <GlassCard onClick={() => navigate('/announcements')} highlighted={unreadUrgent.length > 0}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Okunmamış Acil Duyuru
              </span>
              <Megaphone className="w-4 h-4 text-[var(--semantic-danger)]" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold">{unreadUrgent.length}</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              Toplam acil: {totalUrgent.length} • Okunmamış: {unreadAll.length}
            </p>
          </GlassCard>

          <GlassCard onClick={() => navigate('/tasks')}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Açık İş Emri</span>
              <Wrench className="w-4 h-4 text-[var(--semantic-warning)]" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold">{openOrders.length}</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              {openOrders.filter((w) => w.priority === 'Acil').length} acil öncelikli
            </p>
          </GlassCard>

          <GlassCard onClick={() => navigate('/requests')}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Bekleyen Talep</span>
              <FileText className="w-4 h-4 text-[var(--semantic-info)]" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold">{pendingRequests.length}</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              Aktif ikame: {todaySubstitutions.length}
            </p>
          </GlassCard>
        </div>
      ) : currentUser.role === 'teacher' ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 density-gap tabular-nums">
          <GlassCard onClick={() => navigate('/schedule')}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Bugünkü Dersim</span>
              <CalendarDays className="w-4 h-4 text-[var(--accent-ink)]" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold">{myTodayLessons.length}</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              {weekend ? `${actualDay} (Hafta Sonu)` : `${actualDay} programı`}
            </p>
          </GlassCard>

          <GlassCard onClick={() => navigate('/exams')} highlighted={myExamDuties.length > 0}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Sınav Görevim</span>
              <ClipboardCheck className="w-4 h-4 text-[var(--semantic-info)]" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold">{myExamDuties.length}</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">Gözetmenlik & yazılı</p>
          </GlassCard>

          <GlassCard onClick={() => navigate('/schedule')}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Bugün Nöbetim</span>
              <Clock className="w-4 h-4 text-[var(--semantic-success)]" />
            </div>
            <p
              className={`${
                myTodayDuty ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'
              } font-extrabold truncate`}
            >
              {myTodayDuty ? myTodayDuty.location : 'Yok'}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              {myTodayDuty
                ? myTodayDuty.timeRange
                : weekend
                ? 'Hafta sonu nöbet görevi yok'
                : 'Bugün nöbet göreviniz yok'}
            </p>
          </GlassCard>

          <GlassCard onClick={() => navigate('/announcements')} highlighted={unreadAll.length > 0}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Okunmamış</span>
              <Megaphone className="w-4 h-4 text-[var(--semantic-warning)]" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold">{unreadAll.length}</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">Onay bekleyen duyuru</p>
          </GlassCard>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 density-gap tabular-nums">
          <GlassCard onClick={() => navigate('/tasks')} highlighted={myOrders.length > 0}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Bana Atanan</span>
              <Wrench className="w-4 h-4 text-[var(--semantic-warning)]" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold">{myOrders.length}</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">Açık / süren iş emri</p>
          </GlassCard>

          <GlassCard>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Görev & Vardiya</span>
              <Clock className="w-4 h-4 text-[var(--text-primary)]" />
            </div>
            <p className="text-sm sm:text-base font-extrabold truncate">
              {currentUser.shift || '08:00 - 17:00'}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] mt-1 truncate">
              {currentUser.room || 'Okul Kampüsü'}
            </p>
          </GlassCard>

          <GlassCard
            onClick={() => navigate('/safety')}
            className="col-span-2 lg:col-span-1 border-[var(--semantic-danger-border)]"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[var(--text-primary)]">Acil Güvenlik</span>
              <ShieldAlert className="w-4 h-4 text-[var(--semantic-danger)]" />
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              2 sn basılı tutarak idare ve güvenliğe anlık konum çağrısı gönderin.
            </p>
          </GlassCard>
        </div>
      )}

      {/* MAIN TWO-COLUMN CONTENT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <div className="lg:col-span-7 space-y-4">
          {mgmt && (
            <GlassCard>
                  <div className="flex items-center justify-between mb-3.5">
                    <h3 className="text-sm font-bold">
                      Bugünkü Nöbetçiler ({actualDay}{weekend ? ' • Hafta Sonu' : ''})
                    </h3>
                    <button
                      type="button"
                      onClick={() => navigate('/schedule')}
                      className="min-h-[36px] px-2 -mr-2 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      Tüm Çizelge <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
              {weekend ? (
                <p className="text-xs text-[var(--text-secondary)] py-4">
                  Bugün hafta sonu ({actualDay}) olduğu için günlük nöbetçi çizelgesi uygulanmamaktadır. Haftalık çizelgeye “Tüm Çizelge” üzerinden ulaşabilirsiniz.
                </p>
              ) : todayDuties.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] py-4">
                  {actualDay} günü için tanımlı nöbetçi kaydı bulunmuyor.
                </p>
              ) : (
                <div className="space-y-2">
                  {todayDuties.map((duty) => {
                    const u = state.users.find((x) => x.id === duty.userId);
                    return (
                      <div
                        key={duty.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-2xl glass-pill"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                            {u?.name || 'Atanmadı'}
                          </p>
                          <p className="text-[11px] text-[var(--text-secondary)] truncate">
                            {duty.location}
                          </p>
                        </div>
                        <GlassBadge variant="outline">{duty.timeRange}</GlassBadge>
                      </div>
                    );
                  })}
                </div>
              )}
            </GlassCard>
          )}

          {currentUser.role === 'teacher' && (
            <>
              {myExamDuties.length > 0 && (
                <GlassCard>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold">Yaklaşan Sınav & Gözetmenlik Görevlerim</h3>
                    <button
                      type="button"
                      onClick={() => navigate('/exams')}
                      className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      Tümü & Müsaitlik <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="space-y-2">
                    {myExamDuties.slice(0, 3).map((s) => {
                      const c = state.examPanel.courses.find((x) => x.id === s.courseId);
                      const isInv = (s.invigilatorIds || []).includes(currentUser.id);
                      const rms = s.roomIds
                        .map((id) => state.examPanel.rooms.find((r) => r.id === id)?.name)
                        .filter(Boolean)
                        .join(' / ');
                      return (
                        <div
                          key={s.id}
                          className="flex items-center justify-between gap-3 p-3 rounded-2xl glass-pill"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">{c?.name || 'Sınav'}</p>
                            <p className="text-[11px] text-[var(--text-secondary)] truncate tabular-nums">
                              {formatTrShortDate(s.date)} • {s.time} • {rms || 'Salon bekleniyor'}
                            </p>
                          </div>
                          <GlassBadge variant={isInv ? 'lime' : 'info'}>
                            {isInv ? 'Gözetmen' : 'Ders Sınavı'}
                          </GlassBadge>
                        </div>
                      );
                    })}
                  </div>
                </GlassCard>
              )}

              <GlassCard>
                <div className="flex items-center justify-between mb-3.5">
                  <h3 className="text-sm font-bold">Ders Akışım</h3>
                  <button
                    type="button"
                    onClick={() => navigate('/schedule')}
                    className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    Haftalık Program <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                {myFallbackLessons.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)] py-4">
                    Henüz ders programınıza eklenmiş ders bulunmuyor.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {myFallbackLessons.map((lesson) => {
                      const isSub = lesson.substituteTeacherId === currentUser.id;
                      return (
                        <div
                          key={lesson.id}
                          className="flex items-center justify-between gap-3 p-3 rounded-2xl glass-pill"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-8 h-8 rounded-xl bg-[var(--accent-color)] text-[var(--accent-contrast)] text-xs font-extrabold tabular-nums flex items-center justify-center shrink-0">
                              {lesson.period}.
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold truncate">
                                {lesson.className} • {lesson.subject}
                              </p>
                              <p className="text-[11px] text-[var(--text-secondary)] truncate tabular-nums">
                                {lesson.day} • {lesson.timeRange} • Derslik {lesson.room}
                              </p>
                            </div>
                          </div>
                          {isSub && <GlassBadge variant="warning">İKAME</GlassBadge>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </GlassCard>
            </>
          )}

          {currentUser.role === 'staff' && (
            <GlassCard>
              <div className="flex items-center justify-between mb-3.5">
                <h3 className="text-sm font-bold">Bana Atanan İş Emirleri</h3>
                <button
                  type="button"
                  onClick={() => navigate('/tasks')}
                  className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                >
                  Tümü <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {myOrders.length === 0 ? (
                <div className="text-center py-6">
                  <CheckCircle2 className="w-8 h-8 mx-auto text-[var(--semantic-success)] mb-2" />
                  <p className="text-xs font-semibold">Üzerinizde bekleyen açık iş emri yok.</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {myOrders.map((wo) => (
                    <div key={wo.id} className="p-3.5 rounded-2xl glass-pill space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[var(--text-primary)]">{wo.title}</p>
                          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                            {wo.location} • {wo.category}
                          </p>
                        </div>
                        <GlassBadge variant={wo.priority === 'Acil' ? 'danger' : 'warning'}>
                          {wo.status}
                        </GlassBadge>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {wo.status !== 'Sürüyor' && (
                          <GlassButton
                            size="sm"
                            variant="secondary"
                            onClick={() => updateWorkOrder(wo.id, { status: 'Sürüyor' })}
                          >
                            Başla (Sürüyor)
                          </GlassButton>
                        )}
                        <GlassButton
                          size="sm"
                          variant="primary"
                          onClick={async () => {
                            const ok = await confirmAction({
                              title: 'İş Emrini Çözüldü İşaretle',
                              message: `"${wo.title}" iş emri tamamlandı olarak kapatılsın mı?`,
                              confirmLabel: 'Evet, Kapat',
                            });
                            if (!ok) return;
                            await updateWorkOrder(wo.id, {
                              status: 'Çözüldü',
                              closingNote: `${currentUser.name} tarafından tamamlandı.`,
                            });
                          }}
                        >
                          Çözüldü İşaretle
                        </GlassButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          )}
        </div>

        {/* Right Column: Latest Announcements */}
        <div className="lg:col-span-5">
          <GlassCard className="h-full">
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="text-sm font-bold">Son Duyurular</h3>
              <button
                type="button"
                onClick={() => navigate('/announcements')}
                className="min-h-[36px] px-2 -mr-2 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] inline-flex items-center gap-1 cursor-pointer"
              >
                Tümü <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {visibleAnnouncements.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)] py-6 text-center">
                Henüz yayınlanmış duyuru bulunmuyor.
              </p>
            ) : (
              <div className="space-y-2.5">
                {visibleAnnouncements.slice(0, 4).map((ann) => {
                  const isRead = ann.readBy.includes(currentUser.id);
                  return (
                    <div
                      key={ann.id}
                      onClick={() => navigate('/announcements')}
                      className="p-3.5 rounded-2xl glass-pill cursor-pointer hover:bg-[var(--surface-hover)] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-1.5">
                          {ann.priority === 'urgent' && <GlassBadge variant="danger">ACİL</GlassBadge>}
                          {!isRead && <GlassBadge variant="lime">Yeni</GlassBadge>}
                        </div>
                        <span className="text-[10px] text-[var(--text-muted)]">
                          {formatRelativeTime(ann.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[var(--text-primary)] line-clamp-2">
                        {ann.title}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                        {ann.authorName}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>
        </div>
      </div>

      <QrActionModal
        open={quickQrOpen}
        onClose={() => setQuickQrOpen(false)}
        initialMode="verify"
        defaultLabel={myTodayDuty ? `Nöbet: ${myTodayDuty.location}` : 'Evrensel QR Doğrulama'}
      />
    </div>
  );
};
