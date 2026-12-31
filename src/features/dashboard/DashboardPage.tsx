import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BarChart2,
  CalendarClock,
  CalendarDays,
  CalendarHeart,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  DoorOpen,
  FileText,
  Megaphone,
  QrCode,
  ShieldAlert,
  Sparkles,
  UserCheck,
  UserPlus,
  Wrench,
} from 'lucide-react';
import { QrActionModal } from '@/components/qr/QrActionModal';
import { EmptyState, GlassBadge, GlassButton, GlassCard, StatCard } from '@/components/ui/GlassUI';
import { DualShiftTimelineBar } from '@/components/ui/VisualKit';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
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
import {
  getRoleLabel,
  getUserBranches,
  hasPermission,
  isAnnouncementVisibleToUser,
  isManagement,
} from '@/utils/rbac';

function daysUntilIso(dateIso: string): number {
  const [y, m, d] = (dateIso || '').split('-').map(Number);
  if (!y || !m || !d) return 999;
  const target = Date.UTC(y, m - 1, d);
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - todayUtc) / 86400000);
}

export const DashboardPage: React.FC = () => {
  const { state, currentUser, updateWorkOrder, confirmAction, runEcosystemAction } = useApp();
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

  const cleanestLeaders = useMemo(() => {
    const pickTop = (shift: 'morning' | 'afternoon') => {
      const map = new Map<string, { sum: number; count: number }>();
      for (const sc of state.cleanlinessScores) {
        if (sc.shift !== shift) continue;
        const cur = map.get(sc.className) || { sum: 0, count: 0 };
        cur.sum += sc.averageScore;
        cur.count += 1;
        map.set(sc.className, cur);
      }
      const list = Array.from(map.entries())
        .map(([className, v]) => ({ className, avg: v.sum / v.count }))
        .sort((a, b) => b.avg - a.avg);
      return list[0] || null;
    };
    return { morning: pickTop('morning'), afternoon: pickTop('afternoon') };
  }, [state.cleanlinessScores]);

  const nextSpecialDay = useMemo(() => {
    return [...state.specialDays]
      .map((sd) => ({ ...sd, daysLeft: daysUntilIso(sd.date) }))
      .filter((sd) => sd.daysLeft >= 0)
      .sort((a, b) => a.daysLeft - b.daysLeft)[0] || null;
  }, [state.specialDays]);

  if (!currentUser) return null;

  const actualDay = getActualTurkishDayName();
  const weekend = isWeekendNow();
  const fullTrDate = formatTurkishFullDate();
  const todayIso = getTurkeyTodayIso();
  const canStaffManage = hasPermission(currentUser, 'staff_manage', state.rolePermissions);
  const canExamsManage = hasPermission(currentUser, 'exams_manage', state.rolePermissions);
  const isSecurity = currentUser.role === 'staff' && currentUser.staffType === 'guvenlik';
  const userBranches = getUserBranches(currentUser);

  const visibleAnnouncements = state.announcements.filter((a) =>
    isAnnouncementVisibleToUser(a.audience, currentUser, a.targetUserIds, a.departmentName)
  );
  const totalUrgent = visibleAnnouncements.filter((a) => a.priority === 'urgent');
  const unreadUrgent = totalUrgent.filter((a) => !a.readBy.includes(currentUser.id));
  const unreadAll = visibleAnnouncements.filter((a) => !a.readBy.includes(currentUser.id));

  const activePoll = state.polls.find(
    (p) => !p.closed && isAnnouncementVisibleToUser(p.audience, currentUser)
  );

  const todayAppointments = state.parentAppointments.filter((a) => {
    if (a.date !== todayIso || a.status === 'İptal') return false;
    if (currentUser.role === 'teacher') return a.teacherId === currentUser.id;
    return true;
  });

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
    <div className="space-y-3.5 sm:space-y-4">
      {/* HERO BENTO COMMAND CARD */}
      <GlassCard className="relative overflow-hidden !p-3.5 sm:!p-4.5 space-y-3">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 w-52 h-52 rounded-full bg-[var(--accent-soft)] blur-3xl opacity-65"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
              <GlassBadge variant="lime">
                {getRoleLabel(currentUser.role, currentUser.staffType)}
              </GlassBadge>
              <GlassBadge variant="outline" className="capitalize">
                {actualDay}
                {weekend ? ' • Hafta Sonu' : ''}
              </GlassBadge>
              {userBranches.map((br) => (
                <GlassBadge key={br} variant="info">
                  {br}
                </GlassBadge>
              ))}
              {currentUser.shift && <GlassBadge variant="default">Vardiya: {currentUser.shift}</GlassBadge>}
            </div>
            <h2 className="text-[17px] sm:text-xl font-black tracking-tight text-[var(--text-primary)] leading-tight">
              Hoş geldiniz, {currentUser.name}
            </h2>
            <p className="text-[11.5px] sm:text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-1 sm:line-clamp-none">
              {mgmt
                ? `${fullTrDate} • Turgut Özal Ortaokulu canlı operasyon, sınav ve yönetim özeti.`
                : currentUser.role === 'teacher'
                ? `${fullTrDate} • Bugünkü dersleriniz, sınav görevleriniz, nöbet ve veli randevularınız.`
                : isSecurity
                ? `${fullTrDate} • Kapı kontrolü, beklenen veli randevuları ve anlık güvenlik çağrıları.`
                : `${fullTrDate} • Size atanan bakım görevleri, günlük temizlik ve hızlı bildirimler.`}
            </p>
          </div>

          {/* Role-Specific Primary Actions */}
          {currentUser.role === 'teacher' ? (
            <div className="w-full lg:w-72 shrink-0 flex flex-col gap-2">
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
            <div className="w-full lg:w-[320px] shrink-0 grid grid-cols-2 gap-2">
              {(mgmt || canExamsManage) && (
                <GlassButton
                  size="sm"
                  variant="primary"
                  className={mgmt ? 'w-full' : 'col-span-2 w-full'}
                  onClick={() => navigate('/exams')}
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  Sınav Panosu
                </GlassButton>
              )}
              {mgmt && (
                <>
                  <GlassButton
                    size="sm"
                    variant="secondary"
                    className="w-full"
                    onClick={() => navigate('/announcements')}
                  >
                    <Megaphone className="w-3.5 h-3.5" />
                    Duyuru / Anket
                  </GlassButton>
                  <GlassButton
                    size="sm"
                    variant="secondary"
                    className="w-full"
                    onClick={() => navigate('/schedule')}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Ders Programı
                  </GlassButton>
                </>
              )}
              {canStaffManage && (
                <GlassButton
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  onClick={() => navigate('/admin')}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Yetki & Zil
                </GlassButton>
              )}
              {currentUser.role === 'staff' && (
                <>
                  <GlassButton
                    size="md"
                    variant="primary"
                    className="col-span-2 w-full"
                    onClick={() => setQuickQrOpen(true)}
                  >
                    <QrCode className="w-4 h-4" />
                    Saha / Kapı QR
                  </GlassButton>
                  <GlassButton
                    size="sm"
                    variant="secondary"
                    className="w-full"
                    onClick={() => navigate('/safety')}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Güvenlik
                  </GlassButton>
                  <GlassButton
                    size="sm"
                    variant="secondary"
                    className="w-full"
                    onClick={() => navigate(isSecurity ? '/appointments' : '/campus')}
                  >
                    {isSecurity ? (
                      <>
                        <CalendarClock className="w-3.5 h-3.5" />
                        Randevular
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        Temizlik
                      </>
                    )}
                  </GlassButton>
                </>
              )}
            </div>
          )}
        </div>

        {/* Live Dual-Shift Visual Timeline Bar */}
        <div className="relative z-10">
          <DualShiftTimelineBar bellConfig={state.bellConfig} compact />
        </div>
      </GlassCard>

      {/* UNIFIED KPI STRIP */}
      {mgmt ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 density-gap">
          <StatCard
            onClick={() => navigate('/exams')}
            label="Sınav Panosu"
            value={termSlots.length}
            hint={
              termSlots.length === 0
                ? 'Henüz planlanmadı'
                : examReport.criticalCount > 0
                ? `${examReport.criticalCount} çakışma var`
                : `Kalite: ${examReport.qualityScore}/100`
            }
            icon={<ClipboardCheck className="w-4 h-4" />}
            tone="accent"
          />
          <StatCard
            onClick={() => navigate('/announcements')}
            label="Okunmamış Acil Duyuru"
            value={unreadUrgent.length}
            hint={`Toplam acil: ${totalUrgent.length} • Okunmamış: ${unreadAll.length}`}
            icon={<Megaphone className="w-4 h-4" />}
            tone={unreadUrgent.length > 0 ? 'danger' : 'info'}
          />
          <StatCard
            onClick={() => navigate('/tasks')}
            label="Açık İş Emri"
            value={openOrders.length}
            hint={`${openOrders.filter((w) => w.priority === 'Acil').length} acil öncelikli`}
            icon={<Wrench className="w-4 h-4" />}
            tone="warning"
          />
          <StatCard
            onClick={() => navigate('/requests')}
            label="Bekleyen Talep"
            value={pendingRequests.length}
            hint={`Aktif ikame: ${todaySubstitutions.length}`}
            icon={<FileText className="w-4 h-4" />}
            tone="info"
          />
        </div>
      ) : currentUser.role === 'teacher' ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 density-gap">
          <StatCard
            onClick={() => navigate('/schedule')}
            label="Bugünkü Dersim"
            value={myTodayLessons.length}
            hint={weekend ? `${actualDay} (Hafta Sonu)` : `${actualDay} programı`}
            icon={<CalendarDays className="w-4 h-4" />}
            tone="accent"
          />
          <StatCard
            onClick={() => navigate('/exams')}
            label="Sınav Görevim"
            value={myExamDuties.length}
            hint="Gözetmenlik & yazılı"
            icon={<ClipboardCheck className="w-4 h-4" />}
            tone="info"
          />
          <StatCard
            onClick={() => navigate('/schedule')}
            label="Bugün Nöbetim"
            value={myTodayDuty ? myTodayDuty.location : 'Yok'}
            hint={
              myTodayDuty
                ? myTodayDuty.timeRange
                : weekend
                ? 'Hafta sonu nöbet yok'
                : 'Bugün nöbet göreviniz yok'
            }
            icon={<Clock className="w-4 h-4" />}
            tone="success"
          />
          <StatCard
            onClick={() => navigate('/announcements')}
            label="Okunmamış"
            value={unreadAll.length}
            hint="Onay bekleyen duyuru"
            icon={<Megaphone className="w-4 h-4" />}
            tone="warning"
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 density-gap">
          <StatCard
            onClick={() => navigate('/tasks')}
            label="Bana Atanan"
            value={myOrders.length}
            hint="Açık / süren iş emri"
            icon={<Wrench className="w-4 h-4" />}
            tone="warning"
          />
          <StatCard
            label="Görev & Vardiya"
            value={currentUser.shift || '08:00–17:00'}
            hint={currentUser.room || 'Okul Kampüsü'}
            icon={<Clock className="w-4 h-4" />}
            tone="info"
          />
          <StatCard
            onClick={() => navigate('/safety')}
            label="Acil Güvenlik (SOS)"
            value="Hazır"
            hint="2 sn basılı tutarak çağrı gönderin"
            icon={<ShieldAlert className="w-4 h-4" />}
            tone="danger"
            className="col-span-2 lg:col-span-1 border-[var(--semantic-danger-border)]"
          />
        </div>
      )}

      {/* BENTO MAIN TWO-COLUMN GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <div className="lg:col-span-7 space-y-4">
          {/* Today's Expected Parent Appointments (Teacher & Security & Management) */}
          {todayAppointments.length > 0 && (
            <GlassCard className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-[var(--accent-ink)]" />
                  Bugün Beklenen Veli Randevuları ({todayAppointments.length})
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('/appointments')}
                  className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                >
                  Tümü <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-2">
                {todayAppointments.slice(0, 4).map((apt) => (
                  <div
                    key={apt.id}
                    className="p-3 rounded-2xl glass-pill flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {apt.parentName}{' '}
                        <span className="font-normal text-[var(--text-secondary)]">
                          ({apt.studentName})
                        </span>
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                        Saat <strong>{apt.time}</strong> • {apt.teacherName} • {apt.topic}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <GlassBadge variant={apt.status === 'Kapıda' ? 'lime' : 'info'}>
                        {apt.status}
                      </GlassBadge>
                      {(isSecurity || mgmt) &&
                        (apt.status === 'Onaylandı' || apt.status === 'Bekliyor') && (
                          <GlassButton
                            size="sm"
                            variant="primary"
                            onClick={() =>
                              runEcosystemAction(
                                () =>
                                  apiClient.updateParentAppointment(apt.id, {
                                    status: 'Kapıda',
                                    createVisitor: true,
                                  }),
                                { title: 'Veli Kapı Girişi İşlendi' }
                              )
                            }
                          >
                            <DoorOpen className="w-3.5 h-3.5" />
                            İçeri Al
                          </GlassButton>
                        )}
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
          )}

          {mgmt && (
            <GlassCard>
              <div className="flex items-center justify-between mb-3.5">
                <h3 className="text-sm font-bold">
                  Bugünkü Nöbetçiler ({actualDay}
                  {weekend ? ' • Hafta Sonu' : ''})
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
                <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed flex-1 min-w-[200px]">
                    Bugün hafta sonu ({actualDay}) olduğu için günlük nöbetçi çizelgesi uygulanmamaktadır.
                  </p>
                  <GlassButton size="sm" variant="secondary" onClick={() => navigate('/schedule')}>
                    Haftalık Çizelge
                  </GlassButton>
                </div>
              ) : todayDuties.length === 0 ? (
                <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                  <p className="text-xs text-[var(--text-secondary)]">
                    {actualDay} günü için tanımlı nöbetçi kaydı bulunmuyor.
                  </p>
                  <GlassButton size="sm" variant="secondary" onClick={() => navigate('/schedule')}>
                    Nöbetçi Ekle
                  </GlassButton>
                </div>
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
                  <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                    <p className="text-xs text-[var(--text-secondary)]">
                      Henüz ders programınıza eklenmiş ders bulunmuyor.
                    </p>
                    <GlassButton size="sm" variant="secondary" onClick={() => navigate('/schedule')}>
                      Programı Aç
                    </GlassButton>
                  </div>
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

          {/* Temiz Sınıflar & Yaklaşan Belirli Gün Mini-Spotlight (Dynamic 1 or 2 cols — never orphan!) */}
          {(cleanestLeaders.morning || cleanestLeaders.afternoon || nextSpecialDay) && (
            <div
              className={`grid grid-cols-1 gap-3.5 ${
                (cleanestLeaders.morning || cleanestLeaders.afternoon) && nextSpecialDay
                  ? 'sm:grid-cols-2'
                  : ''
              }`}
            >
              {(cleanestLeaders.morning || cleanestLeaders.afternoon) && (
                <GlassCard onClick={() => navigate('/campus')} className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-amber-400" />
                      Haftanın Temiz Sınıfları
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {cleanestLeaders.morning && (
                      <div className="flex-1 min-w-[110px] p-2.5 rounded-xl glass-pill">
                        <p className="text-[10px] text-[var(--text-muted)] font-semibold">Sabahçı 1.</p>
                        <p className="text-sm font-black text-[var(--text-primary)]">
                          {cleanestLeaders.morning.className}{' '}
                          <span className="text-xs text-[var(--accent-ink)]">
                            ★ {cleanestLeaders.morning.avg.toFixed(1)}
                          </span>
                        </p>
                      </div>
                    )}
                    {cleanestLeaders.afternoon && (
                      <div className="flex-1 min-w-[110px] p-2.5 rounded-xl glass-pill">
                        <p className="text-[10px] text-[var(--text-muted)] font-semibold">Öğleci 1.</p>
                        <p className="text-sm font-black text-[var(--text-primary)]">
                          {cleanestLeaders.afternoon.className}{' '}
                          <span className="text-xs text-[var(--accent-ink)]">
                            ★ {cleanestLeaders.afternoon.avg.toFixed(1)}
                          </span>
                        </p>
                      </div>
                    )}
                  </div>
                </GlassCard>
              )}

              {nextSpecialDay && (
                <GlassCard onClick={() => navigate('/committees')} className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold flex items-center gap-1.5">
                      <CalendarHeart className="w-4 h-4 text-[var(--accent-ink)]" />
                      Yaklaşan Etkinlik
                    </span>
                    <GlassBadge variant="lime">
                      {nextSpecialDay.daysLeft === 0 ? 'BUGÜN' : `${nextSpecialDay.daysLeft} gün`}
                    </GlassBadge>
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-[var(--text-primary)] line-clamp-1">
                      {nextSpecialDay.title}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      {nextSpecialDay.date} • {nextSpecialDay.category}
                    </p>
                  </div>
                </GlassCard>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: QUICK POLL + LATEST ANNOUNCEMENTS */}
        <div className="lg:col-span-5 space-y-4">
          {activePoll && (
            <GlassCard highlighted className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                  <BarChart2 className="w-4 h-4 text-[var(--accent-ink)]" />
                  Hızlı Anket
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('/announcements')}
                  className="text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                >
                  Tüm Anketler <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <p className="text-xs font-bold text-[var(--text-primary)]">{activePoll.title}</p>
              <div className="space-y-2">
                {(() => {
                  const totalVotes = activePoll.options.reduce((s, o) => s + o.voterIds.length, 0);
                  return activePoll.options.map((opt) => {
                    const voted = opt.voterIds.includes(currentUser.id);
                    const pct = totalVotes > 0 ? Math.round((opt.voterIds.length / totalVotes) * 100) : 0;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          runEcosystemAction(() => apiClient.votePoll(activePoll.id, opt.id), {
                            title: 'Oyunuz Kaydedildi',
                          })
                        }
                        className={`relative w-full overflow-hidden rounded-xl border p-2.5 text-left transition-all active:scale-[0.98] cursor-pointer ${
                          voted
                            ? 'border-[var(--accent-color)] bg-[var(--accent-soft)]'
                            : 'glass-pill hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        <div
                          style={{ width: `${pct}%` }}
                          className="absolute inset-y-0 left-0 bg-[var(--accent-color)]/20 transition-all duration-300 pointer-events-none"
                        />
                        <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold truncate">{opt.text}</span>
                          <span className="font-extrabold tabular-nums shrink-0">%{pct}</span>
                        </div>
                      </button>
                    );
                  });
                })()}
              </div>
            </GlassCard>
          )}

          <GlassCard>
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
              <EmptyState
                illustration="messages"
                title="Henüz duyuru bulunmuyor"
                description="Okul idaresi yeni duyuru yayınladığında anlık olarak burada görünür."
                action={
                  mgmt ? (
                    <GlassButton size="sm" variant="primary" onClick={() => navigate('/announcements')}>
                      <Megaphone className="w-3.5 h-3.5" />
                      İlk Duyuruyu Yayınla
                    </GlassButton>
                  ) : undefined
                }
              />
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
