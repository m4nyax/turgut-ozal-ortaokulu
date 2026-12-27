import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FileText,
  LayoutDashboard,
  LogOut,
  Megaphone,
  MessageSquare,
  MoreHorizontal,
  QrCode,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Users,
  UsersRound,
  Wifi,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import { BellStrip } from '@/components/layout/BellStrip';
import { QrActionModal } from '@/components/qr/QrActionModal';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { GlassBadge, GlassButton, GlassConfirmModal } from '@/components/ui/GlassUI';
import { QuickSearchModal } from '@/components/ui/QuickSearchModal';
import { SolarEclipseToggle } from '@/components/ui/SolarEclipseToggle';
import { useApp } from '@/context/AppContext';
import { getRoleLabel, hasPermission, isAnnouncementVisibleToUser } from '@/utils/rbac';

interface NavItem {
  path: string;
  label: string;
  shortLabel: string;
  group: 'Günlük Akış' | 'Akademik & Sınav' | 'Operasyon & Evrak' | 'İletişim' | 'Yönetim';
  icon: React.FC<{ className?: string }>;
  badge?: number;
  badgeTone?: 'lime' | 'danger' | 'warning';
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Genel Bakış',
  '/exams': 'Sınav Panosu & Görev Merkezi',
  '/announcements': 'Duyurular',
  '/schedule': 'Ders Programı, Nöbet & DYK',
  '/tasks': 'Arıza & Bakım İş Emirleri',
  '/requests': 'Talep ve Evrak Akışı',
  '/meetings': 'Zümre, Kurul & Toplantılar',
  '/safety': 'Güvenlik & Ziyaretçi Kaydı',
  '/directory': 'Okul İçi Rehber',
  '/messages': 'Mesajlar',
  '/admin': 'Personel & Yetki Yönetimi',
  '/settings': 'Ayarlar & PWA Merkezi',
};

function RailTooltip({
  label,
  badge,
  children,
}: {
  label: string;
  badge?: number;
  children: React.ReactNode;
}) {
  return (
    <div className="relative group/tip flex items-center justify-center">
      {children}
      <div
        role="tooltip"
        className="glass-tooltip pointer-events-none absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 z-50 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold opacity-0 -translate-x-1 transition-all duration-150 group-hover/tip:opacity-100 group-hover/tip:translate-x-0 flex items-center gap-1.5"
      >
        <span>{label}</span>
        {badge ? (
          <span className="px-1.5 py-0.2 rounded-full bg-[#CCFF00] text-[#0A0A0A] text-[10px] font-bold tabular-nums">
            {badge}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    currentUser,
    sseConnected,
    preferences,
    toasts,
    swUpdateReady,
    confirmState,
    closeConfirm,
    applySwUpdate,
    dismissToast,
    updatePreferences,
    openAdminRoleSelector,
    logout,
    updateSafetyAlert,
    setPwaModalOpen,
  } = useApp();

  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState<boolean>(preferences.sidebarDefaultCollapsed);
  const [moreDrawerOpen, setMoreDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [qrVerifyOpen, setQrVerifyOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const sheetDragControls = useDragControls();

  useEffect(() => {
    setCollapsed(preferences.sidebarDefaultCollapsed);
  }, [preferences.sidebarDefaultCollapsed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    setMoreDrawerOpen(false);
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [location.pathname]);

  const activeSafetyAlerts = useMemo(
    () => state.safetyAlerts.filter((a) => a.status !== 'Çözüldü'),
    [state.safetyAlerts]
  );

  const unreadAnnouncementsCount = useMemo(() => {
    if (!currentUser) return 0;
    return state.announcements.filter(
      (a) =>
        isAnnouncementVisibleToUser(a.audience, currentUser, a.targetUserIds, a.departmentName) &&
        !a.readBy.includes(currentUser.id)
    ).length;
  }, [state.announcements, currentUser]);

  const openTasksCount = useMemo(() => {
    if (!currentUser) return 0;
    if (currentUser.role === 'staff') {
      return state.workOrders.filter(
        (w) => w.assignedToId === currentUser.id && w.status !== 'Çözüldü'
      ).length;
    }
    return state.workOrders.filter((w) => w.status !== 'Çözüldü').length;
  }, [state.workOrders, currentUser]);

  const pendingRequestsCount = useMemo(() => {
    if (!currentUser) return 0;
    const canReview = hasPermission(currentUser, 'requests_review', state.rolePermissions);
    if (!canReview) return 0;
    return state.requests.filter((r) => r.status === 'Bekliyor' || r.status === 'İnceleniyor').length;
  }, [state.requests, state.rolePermissions, currentUser]);

  const myExamDutiesCount = useMemo(() => {
    if (!currentUser) return 0;
    const activeTermId = state.examPanel.activeTermId;
    return (state.examPanel.slots || []).filter((s) => {
      if (activeTermId && s.termId && s.termId !== activeTermId) return false;
      if ((s.invigilatorIds || []).includes(currentUser.id)) return true;
      const c = state.examPanel.courses.find((x) => x.id === s.courseId);
      return c?.ownerTeacherId === currentUser.id || (c?.teacherIds || []).includes(currentUser.id);
    }).length;
  }, [state.examPanel, currentUser]);

  if (!currentUser) return null;

  const canExamsManage = hasPermission(currentUser, 'exams_manage', state.rolePermissions);
  // Sınav Panosu is open to ALL teachers (for their duties/availability/tracking) AND managers!
  const showExamsNav = canExamsManage || currentUser.role === 'teacher';
  const canStaffManage = hasPermission(currentUser, 'staff_manage', state.rolePermissions);
  const canSafetyManage =
    hasPermission(currentUser, 'safety_manage', state.rolePermissions) ||
    (currentUser.role === 'staff' && currentUser.staffType === 'guvenlik');

  const navItems: NavItem[] = [
    {
      path: '/',
      label: 'Genel Bakış',
      shortLabel: 'Özet',
      group: 'Günlük Akış',
      icon: LayoutDashboard,
    },
    {
      path: '/announcements',
      label: 'Duyurular',
      shortLabel: 'Duyuru',
      group: 'Günlük Akış',
      icon: Megaphone,
      badge: unreadAnnouncementsCount,
      badgeTone: 'lime',
    },
    ...(showExamsNav
      ? [
          {
            path: '/exams',
            label: canExamsManage ? 'Sınav Panosu' : 'Sınav Görevlerim',
            shortLabel: 'Sınav',
            group: 'Akademik & Sınav' as const,
            icon: ClipboardCheck,
            badge: !canExamsManage && myExamDutiesCount > 0 ? myExamDutiesCount : undefined,
            badgeTone: 'lime' as const,
          },
        ]
      : []),
    {
      path: '/schedule',
      label: 'Ders, Nöbet & DYK',
      shortLabel: 'Program',
      group: 'Akademik & Sınav',
      icon: CalendarDays,
    },
    {
      path: '/tasks',
      label: 'İş Emirleri',
      shortLabel: 'İş Emri',
      group: 'Operasyon & Evrak',
      icon: Wrench,
      badge: openTasksCount,
      badgeTone: 'warning',
    },
    {
      path: '/requests',
      label: 'Talep & Evrak',
      shortLabel: 'Talep',
      group: 'Operasyon & Evrak',
      icon: FileText,
      badge: pendingRequestsCount,
      badgeTone: 'warning',
    },
    {
      path: '/meetings',
      label: 'Toplantılar',
      shortLabel: 'Toplantı',
      group: 'Operasyon & Evrak',
      icon: ClipboardList,
    },
    {
      path: '/safety',
      label: 'Güvenlik & Kapı',
      shortLabel: 'Güvenlik',
      group: 'Operasyon & Evrak',
      icon: ShieldAlert,
      badge: activeSafetyAlerts.length,
      badgeTone: 'danger',
    },
    {
      path: '/directory',
      label: 'Okul Rehberi',
      shortLabel: 'Rehber',
      group: 'İletişim',
      icon: Users,
    },
    {
      path: '/messages',
      label: 'Mesajlar',
      shortLabel: 'Mesaj',
      group: 'İletişim',
      icon: MessageSquare,
    },
    ...(canStaffManage
      ? [
          {
            path: '/admin',
            label: 'Yetki & Personel',
            shortLabel: 'Yetki',
            group: 'Yönetim' as const,
            icon: ShieldCheck,
          },
        ]
      : []),
    {
      path: '/settings',
      label: 'Ayarlar',
      shortLabel: 'Ayarlar',
      group: 'Yönetim',
      icon: Settings,
    },
  ];

  const groupedNav = (
    ['Günlük Akış', 'Akademik & Sınav', 'Operasyon & Evrak', 'İletişim', 'Yönetim'] as const
  )
    .map((group) => ({
      group,
      items: navItems.filter((i) => i.group === group),
    }))
    .filter((g) => g.items.length > 0);

  // Ergonomic 4 Primary Mobile Tabs + "Menü" Drawer
  const primaryMobileTabs = [
    navItems.find((i) => i.path === '/')!,
    navItems.find((i) => i.path === (showExamsNav ? '/exams' : '/tasks'))!,
    navItems.find((i) => i.path === (currentUser.role === 'staff' ? '/safety' : '/schedule'))!,
    navItems.find((i) => i.path === '/announcements')!,
  ].filter(Boolean);

  const secondaryMobileItems = navItems.filter(
    (item) => !primaryMobileTabs.some((p) => p.path === item.path)
  );

  const pageTitle = ROUTE_TITLES[location.pathname] || 'Turgut Özal Ortaokulu';
  const hasTopAlertBanner = activeSafetyAlerts.length > 0;

  return (
    <div className="app-shell-root min-h-[100dvh] app-canvas text-[var(--text-primary)] flex flex-col lg:flex-row overflow-x-clip">
      {/* DESKTOP TRUE GLASS SIDEBAR (BIGA MYO + TURGUT OZAL FUSION) */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 86 : 272 }}
        transition={{ type: 'spring', stiffness: 380, damping: 34 }}
        className="no-print hidden lg:flex flex-col shrink-0 sticky top-0 h-[100dvh] p-3 z-30"
      >
        <div className="relative glass-sidebar rounded-[28px] h-full flex flex-col select-none">
          {/* Floating Edge Collapse Button */}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Menüyü Genişlet' : 'Menüyü Daralt'}
            className="absolute -right-3 top-6 z-40 w-6 h-6 rounded-full bg-white text-[#0D0D0F] shadow-[0_4px_14px_rgba(0,0,0,0.25)] border border-black/10 flex items-center justify-center hover:scale-110 active:scale-95 transition-transform cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronLeft className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Brand Header */}
          <div className={`px-3.5 pt-4 pb-3 flex items-center ${collapsed ? 'justify-center' : 'gap-2.5'}`}>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
            >
              <div className="w-9 h-9 rounded-2xl bg-[#CCFF00] text-[#0A0A0A] flex items-center justify-center shadow-[0_0_18px_rgba(204,255,0,0.3)] shrink-0 group-hover:scale-105 transition-transform">
                <BrandLogo variant="mark" size="sm" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-extrabold tracking-wide uppercase truncate">
                    TURGUT ÖZAL
                  </p>
                  <p className="text-[10px] tracking-[0.14em] uppercase text-[var(--text-secondary)] truncate">
                    ORTAOKULU • 2008
                  </p>
                </div>
              )}
            </button>
          </div>

          {/* Quick Search Trigger */}
          <div className="px-3 pb-2">
            {collapsed ? (
              <RailTooltip label="Hızlı Arama (Ctrl+K)">
                <button
                  type="button"
                  onClick={() => setQuickSearchOpen(true)}
                  aria-label="Hızlı Arama"
                  className="w-10 h-10 rounded-2xl glass-pill flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                </button>
              </RailTooltip>
            ) : (
              <button
                type="button"
                onClick={() => setQuickSearchOpen(true)}
                className="w-full h-9 px-3 rounded-xl glass-pill flex items-center justify-between text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Search className="w-3.5 h-3.5 shrink-0" />
                  <span>Hızlı Ara...</span>
                </span>
                <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--surface-hover)]">
                  ⌘K
                </kbd>
              </button>
            )}
          </div>

          {/* Navigation Groups */}
          <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-3">
            {collapsed ? (
              <div className="space-y-1 flex flex-col items-center">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = location.pathname === item.path;
                  return (
                    <RailTooltip key={item.path} label={item.label} badge={item.badge}>
                      <NavLink
                        to={item.path}
                        className={`relative w-10 h-10 rounded-2xl flex items-center justify-center transition-all ${
                          isActive
                            ? 'bg-[#CCFF00] text-[#0A0A0A] shadow-[0_4px_16px_rgba(204,255,0,0.3)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        <Icon className="w-[18px] h-[18px]" />
                        {item.badge ? (
                          <span
                            className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-[var(--bg-secondary)] ${
                              item.badgeTone === 'danger'
                                ? 'bg-[var(--semantic-danger)]'
                                : 'bg-[#CCFF00]'
                            }`}
                          />
                        ) : null}
                      </NavLink>
                    </RailTooltip>
                  );
                })}
              </div>
            ) : (
              groupedNav.map(({ group, items }) => (
                <div key={group} className="space-y-0.5">
                  <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    {group}
                  </p>
                  {items.map((item) => {
                    const Icon = item.icon;
                    const isActive = location.pathname === item.path;
                    const badgeStyle =
                      item.badgeTone === 'danger'
                        ? 'bg-[var(--semantic-danger)] text-white'
                        : item.badgeTone === 'warning'
                        ? 'bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)] border border-[var(--semantic-warning-border)]'
                        : isActive
                        ? 'bg-[#0A0A0A] text-[#CCFF00]'
                        : 'bg-[#CCFF00] text-[#0A0A0A]';

                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        className={`relative flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-all duration-150 ${
                          isActive
                            ? 'bg-[#CCFF00] text-[#0A0A0A] font-semibold shadow-[0_4px_16px_rgba(204,255,0,0.28)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        <Icon className="w-[17px] h-[17px] relative z-10 shrink-0" />
                        <span className="relative z-10 truncate flex-1">{item.label}</span>
                        {item.badge ? (
                          <span
                            className={`relative z-10 text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-full min-w-[20px] text-center ${badgeStyle}`}
                          >
                            {item.badge}
                          </span>
                        ) : null}
                      </NavLink>
                    );
                  })}
                </div>
              ))
            )}
          </nav>

          {/* Sidebar Footer */}
          <div className="p-2.5 border-t border-[var(--border-glass)]">
            <div className={`flex items-center gap-2.5 p-1.5 rounded-2xl ${collapsed ? 'justify-center' : ''}`}>
              <div className="w-9 h-9 rounded-xl bg-[#CCFF00] text-[#0A0A0A] font-bold text-xs flex items-center justify-center shrink-0">
                {currentUser.avatarInitials}
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {currentUser.name}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] truncate">
                    {getRoleLabel(currentUser.role, currentUser.staffType)}
                  </p>
                </div>
              )}
              {!collapsed && (
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Oturumu Kapat"
                  title="Oturumu Kapat"
                  className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--semantic-danger)] cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </motion.aside>

      {/* MAIN COLUMN */}
      <div className="flex-1 min-w-0 flex flex-col min-h-[100dvh]">
        <div className="no-print sticky top-0 z-30">
          {/* PERSISTENT SAFETY ALERT BANNER (SEMANTIC DANGER + HIGH CONTRAST) */}
          <AnimatePresence>
            {hasTopAlertBanner && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="bg-[#DC2626] text-white border-b border-white/20 safe-top"
              >
                <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-xl bg-white text-[#DC2626] flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-extrabold uppercase tracking-wide truncate">
                        ACİL GÜVENLİK ÇAĞRISI • {activeSafetyAlerts[0].location}
                      </p>
                      <p className="text-[11px] font-medium opacity-90 truncate">
                        {activeSafetyAlerts[0].triggeredByName} ({activeSafetyAlerts[0].status})
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {canSafetyManage && activeSafetyAlerts[0].status === 'Aktif' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateSafetyAlert(activeSafetyAlerts[0].id, 'Müdahale Ediliyor')
                        }
                        className="min-h-[34px] px-3 py-1 rounded-xl bg-black/30 hover:bg-black/45 text-white text-xs font-bold cursor-pointer"
                      >
                        Müdahale Ediliyor
                      </button>
                    )}
                    {canSafetyManage && (
                      <button
                        type="button"
                        onClick={() =>
                          updateSafetyAlert(
                            activeSafetyAlerts[0].id,
                            'Çözüldü',
                            'Durum kontrol altına alındı.'
                          )
                        }
                        className="min-h-[34px] px-3 py-1 rounded-xl bg-white text-[#DC2626] text-xs font-bold cursor-pointer"
                      >
                        Çözüldü
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* TOP FLOATING HEADER (ZERO DOUBLE SAFE-TOP BUG) */}
          <header className={`px-3 sm:px-6 pt-2.5 ${hasTopAlertBanner ? '' : 'safe-top'}`}>
            <div className="glass-panel-strong rounded-2xl px-3 sm:px-4 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="lg:hidden shrink-0 cursor-pointer"
                  aria-label="Ana Sayfa"
                >
                  <BrandLogo variant="mark" size="sm" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="text-sm sm:text-[15px] font-bold text-[var(--text-primary)] truncate">
                      {pageTitle}
                    </h1>
                    <span
                      title={sseConnected ? 'Canlı sunucu bağlantısı aktif' : 'Yeniden bağlanıyor...'}
                      className="hidden md:inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full glass-pill text-[var(--text-secondary)]"
                    >
                      {sseConnected ? (
                        <Wifi className="w-3 h-3 text-[var(--semantic-success)]" />
                      ) : (
                        <WifiOff className="w-3 h-3 text-[var(--semantic-warning)]" />
                      )}
                      {sseConnected ? 'Canlı' : 'Bağlanıyor'}
                    </span>
                  </div>
                  <div className="hidden sm:flex items-center gap-2 mt-0.5">
                    <BellStrip />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {/* Mobile / Header Quick Search */}
                <button
                  type="button"
                  onClick={() => setQuickSearchOpen(true)}
                  aria-label="Hızlı Arama"
                  className="w-9 h-9 rounded-xl glass-pill flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                </button>

                {/* Quick QR Verify Button */}
                <button
                  type="button"
                  onClick={() => setQrVerifyOpen(true)}
                  aria-label="QR Okut / Onayla"
                  className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-xl glass-pill hover:bg-[var(--surface-hover)] text-xs font-semibold cursor-pointer"
                >
                  <QrCode className="w-4 h-4 text-[var(--accent-ink)]" />
                  <span className="hidden md:inline">QR Onay</span>
                </button>

                {/* Biga MYO Liquid Glass Solar-Eclipse Theme Switch */}
                <SolarEclipseToggle size="sm" />

                {/* Notification Bell */}
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Bildirimler"
                  className="relative w-9 h-9 rounded-xl glass-pill flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadAnnouncementsCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#CCFF00] text-[#0A0A0A] text-[10px] font-extrabold tabular-nums flex items-center justify-center">
                      {unreadAnnouncementsCount}
                    </span>
                  )}
                </button>

                {/* SuperAdmin Role Perspective Switcher (clearly shows active preview!) */}
                {currentUser.isSuperAdmin && (
                  <button
                    type="button"
                    onClick={openAdminRoleSelector}
                    className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 h-9 rounded-xl text-xs font-semibold cursor-pointer border ${
                      currentUser.inPerspectivePreview
                        ? 'bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)] border-[var(--semantic-warning-border)]'
                        : 'glass-pill text-[var(--text-primary)]'
                    }`}
                  >
                    <UsersRound className="w-3.5 h-3.5" />
                    <span>
                      {currentUser.inPerspectivePreview
                        ? `Önizleme: ${getRoleLabel(currentUser.role, currentUser.staffType)}`
                        : 'Rol Görünümü'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </header>
        </div>

        {/* Mobile Bell Strip & Role Preview Indicator */}
        <div className="no-print sm:hidden px-3 pt-2 flex items-center justify-between gap-2">
          <BellStrip />
          <div className="flex items-center gap-1.5">
            {currentUser.isSuperAdmin && currentUser.inPerspectivePreview && (
              <button
                type="button"
                onClick={openAdminRoleSelector}
                className="px-2 py-0.5 rounded-full bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)] border border-[var(--semantic-warning-border)] text-[10px] font-bold"
              >
                {getRoleLabel(currentUser.role, currentUser.staffType)} (Değiştir)
              </button>
            )}
            <span className="text-[10px] font-semibold text-[var(--text-muted)]">
              {sseConnected ? '● Canlı' : '○ Bağlanıyor'}
            </span>
          </div>
        </div>

        {/* First-Visit PWA Guide Banner */}
        {!preferences.pwaGuideDismissed && (
          <div className="no-print px-3 sm:px-6 pt-2.5">
            <div className="glass-panel rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#CCFF00] text-[#0A0A0A] flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--text-primary)]">
                    Telefona Uygulama Olarak Ekleyin
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] truncate">
                    iPhone Safari veya Android Chrome ile tam ekran kurun, anlık bildirim alın.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <GlassButton size="sm" variant="primary" onClick={() => setPwaModalOpen(true)}>
                  Kurulum
                </GlassButton>
                <button
                  type="button"
                  onClick={() => updatePreferences({ pwaGuideDismissed: true })}
                  aria-label="Kapat"
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Service Worker Update Banner */}
        {swUpdateReady && (
          <div className="no-print px-3 sm:px-6 pt-2.5">
            <div className="glass-panel rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 border-[#CCFF00]">
              <p className="text-xs font-medium">Yeni uygulama sürümü hazır.</p>
              <GlassButton size="sm" variant="primary" onClick={applySwUpdate}>
                <RefreshCw className="w-3.5 h-3.5" />
                Güncelle
              </GlassButton>
            </div>
          </div>
        )}

        <main className="app-main-print flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-5 pb-mobile-nav lg:pb-8">
          {children}
        </main>
      </div>

      {/* MOBILE FLOATING BOTTOM DOCK (44px+ ERGONOMIC TOUCH TARGETS) */}
      <div className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 px-3 pb-2.5 safe-bottom pointer-events-none">
        <nav className="pointer-events-auto glass-panel-strong rounded-[26px] px-1.5 py-1.5 grid grid-cols-5 gap-1 max-w-md mx-auto">
          {primaryMobileTabs.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMoreDrawerOpen(false)}
                className={`relative min-h-[46px] flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl transition-colors ${
                  isActive ? 'text-[#0A0A0A]' : 'text-[var(--text-secondary)]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-tab-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-2xl bg-[#CCFF00]"
                  />
                )}
                <div className="relative z-10">
                  <Icon className="w-[17px] h-[17px]" />
                  {item.badge ? (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full text-[9px] font-extrabold tabular-nums flex items-center justify-center ${
                        item.badgeTone === 'danger'
                          ? 'bg-[var(--semantic-danger)] text-white'
                          : isActive
                          ? 'bg-[#0A0A0A] text-[#CCFF00]'
                          : 'bg-[#CCFF00] text-[#0A0A0A]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                <span className="relative z-10 text-[10px] font-semibold mt-0.5 truncate max-w-full">
                  {item.shortLabel}
                </span>
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreDrawerOpen((v) => !v)}
            className={`relative min-h-[46px] flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl cursor-pointer transition-colors ${
              moreDrawerOpen ? 'bg-[#CCFF00] text-[#0A0A0A]' : 'text-[var(--text-secondary)]'
            }`}
          >
            <MoreHorizontal className="w-[17px] h-[17px]" />
            <span className="text-[10px] font-semibold mt-0.5">Menü</span>
          </button>
        </nav>
      </div>

      {/* MOBILE SWIPE-TO-DISMISS BOTTOM SHEET MENU */}
      <AnimatePresence>
        {moreDrawerOpen && (
          <div className="no-print lg:hidden fixed inset-0 z-40 flex items-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMoreDrawerOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              drag="y"
              dragControls={sheetDragControls}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.45 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 90 || info.velocity.y > 450) {
                  setMoreDrawerOpen(false);
                }
              }}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 400, damping: 36 }}
              className="relative z-10 w-full glass-panel-strong rounded-t-3xl max-h-[84dvh] flex flex-col overflow-hidden safe-bottom"
            >
              <div
                onPointerDown={(e) => sheetDragControls.start(e)}
                className="pt-3.5 pb-2 px-5 touch-none cursor-grab active:cursor-grabbing shrink-0"
              >
                <div className="w-11 h-1.5 rounded-full bg-[var(--border-strong)] mx-auto mb-3" />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#CCFF00] text-[#0A0A0A] font-bold text-xs flex items-center justify-center shrink-0">
                      {currentUser.avatarInitials}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{currentUser.name}</p>
                      <p className="text-xs text-[var(--text-secondary)] truncate">
                        {getRoleLabel(currentUser.role, currentUser.staffType)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => setMoreDrawerOpen(false)}
                    aria-label="Menüyü Kapat"
                    className="w-9 h-9 rounded-xl glass-pill flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="px-5 pb-8 pt-2 overflow-y-auto overscroll-contain touch-pan-y">

              <div className="grid grid-cols-2 gap-2.5 mb-5">
                {secondaryMobileItems.map((item) => {
                  const Icon = item.icon;
                  const active = location.pathname === item.path;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => {
                        navigate(item.path);
                        setMoreDrawerOpen(false);
                      }}
                      className={`min-h-[46px] flex items-center justify-between gap-2 p-3 rounded-2xl border text-left cursor-pointer ${
                        active
                          ? 'bg-[#CCFF00] text-[#0A0A0A] border-black/10 font-bold'
                          : 'glass-pill text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="text-xs font-semibold truncate">{item.label}</span>
                      </span>
                      {item.badge ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-[var(--surface-hover)] text-[10px] font-bold tabular-nums">
                          {item.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

                <div className="space-y-2 border-t border-[var(--border-glass)] pt-4">
                  <GlassButton
                    variant="primary"
                    className="w-full"
                    onClick={() => {
                      setMoreDrawerOpen(false);
                      setQrVerifyOpen(true);
                    }}
                  >
                    <QrCode className="w-4 h-4" />
                    Evrensel QR Okut / Doğrula
                  </GlassButton>
                  {currentUser.isSuperAdmin && (
                    <GlassButton
                      variant="secondary"
                      className="w-full"
                      onClick={() => {
                        setMoreDrawerOpen(false);
                        openAdminRoleSelector();
                      }}
                    >
                      <UsersRound className="w-4 h-4" />
                      Rol Görünümünü Değiştir
                    </GlassButton>
                  )}
                  <GlassButton
                    variant="danger"
                    className="w-full"
                    onClick={() => {
                      setMoreDrawerOpen(false);
                      logout();
                    }}
                  >
                    <LogOut className="w-4 h-4" />
                    Oturumu Kapat
                  </GlassButton>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* NOTIFICATIONS DRAWER */}
      <AnimatePresence>
        {notifOpen && (
          <div className="no-print fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setNotifOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
              className="relative z-10 w-full max-w-sm glass-panel-strong h-full p-5 flex flex-col safe-top safe-bottom"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-glass)]">
                <h3 className="text-sm font-bold">Okunmamış Bildirimler</h3>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Bildirimleri Kapat"
                  className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
                {state.announcements
                  .filter(
                    (a) =>
                      isAnnouncementVisibleToUser(
                        a.audience,
                        currentUser,
                        a.targetUserIds,
                        a.departmentName
                      ) && !a.readBy.includes(currentUser.id)
                  )
                  .map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/announcements');
                      }}
                      className="w-full text-left p-3 rounded-2xl glass-pill hover:bg-[var(--surface-hover)] cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <GlassBadge variant={a.priority === 'urgent' ? 'danger' : 'info'}>
                          {a.priority === 'urgent' ? 'ACİL' : 'Duyuru'}
                        </GlassBadge>
                        <span className="text-[10px] text-[var(--text-muted)]">Okunmadı</span>
                      </div>
                      <p className="text-xs font-semibold line-clamp-2">{a.title}</p>
                    </button>
                  ))}
                {unreadAnnouncementsCount === 0 && (
                  <p className="text-xs text-[var(--text-secondary)] text-center py-8">
                    Okunmamış duyurunuz bulunmuyor.
                  </p>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* GLOBAL MODALS */}
      <QrActionModal
        open={qrVerifyOpen}
        onClose={() => setQrVerifyOpen(false)}
        initialMode="verify"
      />
      <QuickSearchModal
        open={quickSearchOpen}
        onClose={() => setQuickSearchOpen(false)}
      />
      <GlassConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title || 'Onay'}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel}
        cancelLabel={confirmState?.cancelLabel}
        danger={confirmState?.danger}
        onConfirm={() => closeConfirm(true)}
        onCancel={() => closeConfirm(false)}
      />

      {/* SEMANTIC TOASTS */}
      <div className="no-print fixed bottom-24 lg:bottom-6 right-3 sm:right-5 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => {
            const borderLeft =
              t.variant === 'danger'
                ? 'border-l-[var(--semantic-danger)]'
                : t.variant === 'warning'
                ? 'border-l-[var(--semantic-warning)]'
                : t.variant === 'success'
                ? 'border-l-[var(--semantic-success)]'
                : 'border-l-[#CCFF00]';

            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                className={`pointer-events-auto glass-panel-strong rounded-2xl px-4 py-3 border-l-4 ${borderLeft} flex items-start justify-between gap-2`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--text-primary)]">{t.title}</p>
                  {t.description && (
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      {t.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  aria-label="Bildirimi Kapat"
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
};
