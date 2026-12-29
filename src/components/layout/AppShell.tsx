import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Building2,
  Calculator,
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FileText,
  FolderKanban,
  GraduationCap,
  HeartHandshake,
  LayoutDashboard,
  Lock,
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
  Sparkles,
  Tv,
  Users,
  UsersRound,
  Wrench,
  X,
} from 'lucide-react';
import { BellStrip } from '@/components/layout/BellStrip';
import { QrActionModal } from '@/components/qr/QrActionModal';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { GlassBadge, GlassButton, GlassConfirmModal } from '@/components/ui/GlassUI';
import { QuickSearchModal } from '@/components/ui/QuickSearchModal';
import { useApp } from '@/context/AppContext';
import { getRoleLabel, hasPermission, isAnnouncementVisibleToUser } from '@/utils/rbac';

interface NavItem {
  path: string;
  label: string;
  shortLabel: string;
  group:
    | 'Günlük Akış'
    | 'Akademik & Sınav'
    | 'Okul Yaşamı & Tesis'
    | 'Operasyon & Evrak'
    | 'İletişim'
    | 'Yönetim';
  icon: React.FC<{ className?: string }>;
  badge?: number;
  badgeTone?: 'lime' | 'danger' | 'warning';
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Genel Bakış',
  '/exams': 'Sınav Panosu',
  '/announcements': 'Duyurular & Anketler',
  '/schedule': 'Ders Programı & Nöbet',
  '/students': 'Öğrenci, LGS & Servis',
  '/campus': 'Mekan & Temiz Sınıflar',
  '/library': 'Okul Kütüphanesi',
  '/special-ed': 'Anasınıfı & Özel Eğitim',
  '/pdr': 'PDR & Rehberlik',
  '/committees': 'Kurul, Kulüp & Projeler',
  '/appointments': 'Veli Randevu Takvimi',
  '/ek-ders': 'Ek Ders & KBS Puantaj',
  '/tasks': 'Arıza & İş Emirleri',
  '/requests': 'Talep, Evrak & Şablon',
  '/meetings': 'Zümre & Toplantılar',
  '/safety': 'Güvenlik & Ziyaretçi',
  '/directory': 'Okul İçi Rehber',
  '/messages': 'Mesajlar',
  '/admin': 'Yetki, Zil & Denetim',
  '/settings': 'Ayarlar',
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
        className="glass-tooltip pointer-events-none absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 z-50 whitespace-nowrap rounded-2xl px-3 py-1.5 text-xs font-semibold opacity-0 -translate-x-1 transition-all duration-150 group-hover/tip:opacity-100 group-hover/tip:translate-x-0 flex items-center gap-1.5"
      >
        <span>{label}</span>
        {badge ? (
          <span className="px-1.5 py-0.5 rounded-full bg-[var(--accent-color)] text-[var(--accent-contrast)] text-[10px] font-bold tabular-nums">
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
    preferences,
    toasts,
    swUpdateReady,
    confirmState,
    confirmAction,
    closeConfirm,
    applySwUpdate,
    dismissToast,
    updatePreferences,
    openAdminRoleSelector,
    logout,
    updateSafetyAlert,
    setPwaModalOpen,
    setOnboardingOpen,
  } = useApp();

  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState<boolean>(preferences.sidebarDefaultCollapsed);
  const [moreDrawerOpen, setMoreDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [qrVerifyOpen, setQrVerifyOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const sheetDragControls = useDragControls();

  const isStandalonePwa = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
    );
  }, []);

  useEffect(() => {
    setCollapsed(preferences.sidebarDefaultCollapsed);
  }, [preferences.sidebarDefaultCollapsed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        if (notifOpen) setNotifOpen(false);
        else if (moreDrawerOpen) setMoreDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [notifOpen, moreDrawerOpen]);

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

  const unreadMessagesCount = useMemo(() => {
    if (!currentUser) return 0;
    let total = 0;
    for (const ch of state.channels) {
      if (ch.type === 'direct') {
        if (!ch.participantIds?.includes(currentUser.id)) continue;
      } else if (
        ch.readRoles &&
        ch.readRoles.length > 0 &&
        currentUser.role !== 'principal' &&
        !ch.readRoles.includes(currentUser.role)
      ) {
        continue;
      }
      if (ch.messages.length === 0) continue;
      const lastRead = ch.lastReadBy?.[currentUser.id];
      const lastReadTs = lastRead ? new Date(lastRead).getTime() : 0;
      for (const m of ch.messages) {
        if (m.senderId !== currentUser.id && new Date(m.timestamp).getTime() > lastReadTs) {
          total++;
        }
      }
    }
    return total;
  }, [state.channels, currentUser]);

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
  const showExamsNav = canExamsManage || currentUser.role === 'teacher';
  const showStudentsNav =
    currentUser.role === 'principal' ||
    currentUser.role === 'admin' ||
    currentUser.role === 'teacher';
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
      label: 'Duyurular & Anketler',
      shortLabel: 'Duyuru',
      group: 'Günlük Akış',
      icon: Megaphone,
      badge: unreadAnnouncementsCount,
      badgeTone: 'lime',
    },
    {
      path: '/pano',
      label: 'Canlı TV Pano',
      shortLabel: 'TV Pano',
      group: 'Günlük Akış',
      icon: Tv,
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
      label: 'Ders Programı & Nöbet',
      shortLabel: 'Program',
      group: 'Akademik & Sınav',
      icon: CalendarDays,
    },
    ...(showStudentsNav
      ? [
          {
            path: '/students',
            label: 'Öğrenci, LGS & Servis',
            shortLabel: 'Öğrenciler',
            group: 'Akademik & Sınav' as const,
            icon: GraduationCap,
          },
          {
            path: '/pdr',
            label: 'PDR & Rehberlik',
            shortLabel: 'PDR',
            group: 'Akademik & Sınav' as const,
            icon: Lock,
            badge: state.pdrReferrals.filter((r) => r.status === 'Bekliyor').length || undefined,
            badgeTone: 'warning' as const,
          },
          {
            path: '/ek-ders',
            label: 'Ek Ders & KBS',
            shortLabel: 'Ek Ders',
            group: 'Operasyon & Evrak' as const,
            icon: Calculator,
          },
        ]
      : []),
    {
      path: '/campus',
      label: 'Mekan & Temiz Sınıflar',
      shortLabel: 'Kampüs',
      group: 'Okul Yaşamı & Tesis',
      icon: Building2,
    },
    {
      path: '/library',
      label: 'Okul Kütüphanesi',
      shortLabel: 'Kütüphane',
      group: 'Okul Yaşamı & Tesis',
      icon: BookOpen,
    },
    {
      path: '/special-ed',
      label: 'Anasınıfı & Özel Eğitim',
      shortLabel: 'Özel Eğt.',
      group: 'Okul Yaşamı & Tesis',
      icon: HeartHandshake,
    },
    {
      path: '/committees',
      label: 'Kurul, Kulüp & Projeler',
      shortLabel: 'Projeler',
      group: 'Okul Yaşamı & Tesis',
      icon: FolderKanban,
    },
    {
      path: '/appointments',
      label: 'Veli Randevu Takvimi',
      shortLabel: 'Randevu',
      group: 'Okul Yaşamı & Tesis',
      icon: CalendarClock,
      badge: state.parentAppointments.filter((a) => a.status === 'Bekliyor').length || undefined,
      badgeTone: 'lime',
    },
    {
      path: '/tasks',
      label: 'Arıza & İş Emirleri',
      shortLabel: 'İş Emri',
      group: 'Operasyon & Evrak',
      icon: Wrench,
      badge: openTasksCount,
      badgeTone: 'warning',
    },
    {
      path: '/requests',
      label: 'Talep, Evrak & Şablon',
      shortLabel: 'Talep',
      group: 'Operasyon & Evrak',
      icon: FileText,
      badge: pendingRequestsCount,
      badgeTone: 'warning',
    },
    {
      path: '/meetings',
      label: 'Zümre & Toplantılar',
      shortLabel: 'Toplantı',
      group: 'Operasyon & Evrak',
      icon: ClipboardList,
    },
    {
      path: '/safety',
      label: 'Güvenlik & Ziyaretçi',
      shortLabel: 'Güvenlik',
      group: 'Operasyon & Evrak',
      icon: ShieldAlert,
      badge: activeSafetyAlerts.length,
      badgeTone: 'danger',
    },
    {
      path: '/directory',
      label: 'Okul İçi Rehber',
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
      badge: unreadMessagesCount > 0 ? unreadMessagesCount : undefined,
      badgeTone: 'lime',
    },
    ...(canStaffManage
      ? [
          {
            path: '/admin',
            label: 'Yetki, Zil & Denetim',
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
    [
      'Günlük Akış',
      'Akademik & Sınav',
      'Okul Yaşamı & Tesis',
      'Operasyon & Evrak',
      'İletişim',
      'Yönetim',
    ] as const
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
    navItems.find((i) => i.path === '/messages') || navItems.find((i) => i.path === '/announcements')!,
  ].filter(Boolean);

  const secondaryMobileItems = navItems.filter(
    (item) => !primaryMobileTabs.some((p) => p.path === item.path)
  );
  const nonSettingsMobileItems = secondaryMobileItems.filter((item) => item.path !== '/settings');
  const settingsMobileItem = secondaryMobileItems.find((item) => item.path === '/settings');
  const needsSymmetryPairTile = nonSettingsMobileItems.length % 2 === 1;

  const pageTitle =
    location.pathname.startsWith('/qr/')
      ? 'QR Doğrulama'
      : location.pathname === '/exams' && !canExamsManage
      ? 'Sınav Görevlerim'
      : ROUTE_TITLES[location.pathname] || 'Turgut Özal Ortaokulu';
  const hasTopAlertBanner = activeSafetyAlerts.length > 0;

  return (
    <div className="app-shell-root min-h-[100dvh] app-canvas text-[var(--text-primary)] flex flex-col lg:flex-row overflow-x-clip">
      {/* DESKTOP iOS LIQUID GLASS SIDEBAR */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 88 : 272 }}
        transition={{ type: 'spring', stiffness: 380, damping: 34 }}
        className="no-print hidden lg:flex flex-col shrink-0 sticky top-0 h-[100dvh] p-3 z-30"
      >
        <div className="relative glass-sidebar rounded-[28px] h-full flex flex-col select-none">
          {/* Floating Edge Collapse Button */}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Menüyü Genişlet' : 'Menüyü Daralt'}
            className="absolute -right-3 top-6 z-40 w-7 h-7 rounded-full bg-[var(--bg-secondary)] text-[var(--text-primary)] shadow-[0_4px_14px_rgba(0,0,0,0.3)] border border-[var(--border-strong)] flex items-center justify-center hover:scale-110 active:scale-95 transition-transform cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronLeft className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Brand Header (High-contrast 1:1 obsidian emblem tile in both themes) */}
          <div className={`px-3.5 pt-4 pb-3 flex items-center ${collapsed ? 'justify-center' : 'gap-2.5'}`}>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group active:scale-[0.98] transition-transform"
            >
              <BrandLogo variant="tile" size="sm" />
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
                  title="Hızlı Arama (Ctrl+K)"
                  className="w-11 h-11 rounded-2xl glass-pill flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-[0.97] cursor-pointer transition-transform"
                >
                  <Search className="w-4 h-4" />
                </button>
              </RailTooltip>
            ) : (
              <button
                type="button"
                onClick={() => setQuickSearchOpen(true)}
                className="w-full min-h-[42px] px-3.5 rounded-2xl glass-pill flex items-center justify-between text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-[0.98] cursor-pointer transition-all"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Search className="w-3.5 h-3.5 shrink-0" />
                  <span>Hızlı Ara...</span>
                </span>
                <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded-lg bg-[var(--surface-hover)]">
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
                        title={item.badge ? `${item.label} (${item.badge})` : item.label}
                        aria-label={item.label}
                        className={`relative w-11 h-11 rounded-2xl flex items-center justify-center transition-all active:scale-[0.97] ${
                          isActive
                            ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] shadow-[0_6px_18px_-4px_var(--accent-glow)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        <Icon className="w-[18px] h-[18px]" />
                        {item.badge ? (
                          <span
                            className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-[var(--bg-secondary)] ${
                              item.badgeTone === 'danger'
                                ? 'bg-[var(--semantic-danger)]'
                                : 'bg-[var(--accent-color)]'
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
                        ? 'bg-[var(--accent-contrast-muted)] text-[var(--accent-contrast)]'
                        : 'bg-[var(--accent-color)] text-[var(--accent-contrast)]';

                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        className={`relative min-h-[42px] flex items-center gap-2.5 px-3 py-2 rounded-2xl text-[13px] font-medium transition-all duration-150 active:scale-[0.98] ${
                          isActive
                            ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] font-semibold shadow-[0_6px_18px_-4px_var(--accent-glow)]'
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
            <div
              className={`flex items-center gap-2 p-1.5 rounded-2xl ${
                collapsed ? 'flex-col justify-center' : ''
              }`}
            >
              <div
                title={`${currentUser.name} — ${getRoleLabel(currentUser.role, currentUser.staffType)}`}
                className="w-9 h-9 rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] font-bold text-xs flex items-center justify-center shrink-0"
              >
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
              <button
                type="button"
                onClick={logout}
                aria-label="Oturumu Kapat"
                title="Oturumu Kapat"
                className="w-9 h-9 rounded-2xl glass-pill flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--semantic-danger)] active:scale-[0.95] cursor-pointer shrink-0 transition-transform"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </motion.aside>

      {/* MAIN COLUMN */}
      <div className="flex-1 min-w-0 flex flex-col min-h-[100dvh]">
        <div className="no-print sticky top-0 z-30">
          {/* PERSISTENT SAFETY ALERT BANNER (EMERGENCY RED #FF3B30) */}
          <AnimatePresence>
            {hasTopAlertBanner && (
              <motion.div
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="bg-[#FF3B30] text-white border-b border-white/20 safe-top"
              >
                <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('/safety')}
                    className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer hover:opacity-95"
                  >
                    <span className="w-8 h-8 rounded-2xl bg-white text-[#FF3B30] flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-extrabold uppercase tracking-wide truncate flex items-center gap-1.5">
                        <span>ACİL GÜVENLİK ÇAĞRISI • {activeSafetyAlerts[0].location}</span>
                        {activeSafetyAlerts.length > 1 && (
                          <span className="px-2 py-0.5 rounded-full bg-black/30 text-[10px] font-black shrink-0">
                            +{activeSafetyAlerts.length - 1} ACİL
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] font-medium opacity-95 truncate">
                        {activeSafetyAlerts[0].triggeredByName} ({activeSafetyAlerts[0].status})
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {canSafetyManage && activeSafetyAlerts[0].status === 'Aktif' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateSafetyAlert(activeSafetyAlerts[0].id, 'Müdahale Ediliyor')
                        }
                        className="min-h-[38px] px-3.5 py-1 rounded-2xl bg-black/30 hover:bg-black/45 text-white text-xs font-bold active:scale-[0.97] cursor-pointer"
                      >
                        Müdahale Ediliyor
                      </button>
                    )}
                    {canSafetyManage && (
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirmAction({
                            title: 'Acil Durum Çağrısını Kapat',
                            message: `"${activeSafetyAlerts[0].location}" konumundaki acil güvenlik çağrısı çözüldü olarak işaretlensin mi?`,
                            confirmLabel: 'Evet, Çözüldü İşaretle',
                            danger: true,
                          });
                          if (!ok) return;
                          await updateSafetyAlert(
                            activeSafetyAlerts[0].id,
                            'Çözüldü',
                            'Durum kontrol altına alındı.'
                          );
                        }}
                        className="min-h-[38px] px-3.5 py-1 rounded-2xl bg-white text-[#FF3B30] text-xs font-bold active:scale-[0.97] cursor-pointer"
                      >
                        Çözüldü
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* iOS LIQUID GLASS TOP HEADER (Theme Switch moved exclusively to Settings -> ZERO Title Truncation!) */}
          <header className={`px-3 sm:px-6 pt-2.5 ${hasTopAlertBanner ? '' : 'safe-top'}`}>
            <div className="glass-panel-strong rounded-2xl px-3 sm:px-4 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="lg:hidden shrink-0 cursor-pointer active:scale-[0.95] transition-transform"
                  aria-label="Ana Sayfa"
                >
                  <BrandLogo variant="tile" size="sm" />
                </button>
                <div className="min-w-0 flex-1">
                  <h1 className="text-[15px] sm:text-base font-extrabold text-[var(--text-primary)] leading-tight">
                    {pageTitle}
                  </h1>
                  <div className="hidden sm:flex items-center gap-2 mt-1">
                    <BellStrip showLiveBadge />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {/* Quick Search (44px HIG touch target) */}
                <button
                  type="button"
                  onClick={() => setQuickSearchOpen(true)}
                  aria-label="Hızlı Arama"
                  className="w-11 h-11 rounded-2xl glass-pill flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-[0.97] cursor-pointer transition-transform"
                >
                  <Search className="w-[18px] h-[18px]" />
                </button>

                {/* Universal QR Action Button (44px HIG touch target) */}
                <button
                  type="button"
                  onClick={() => setQrVerifyOpen(true)}
                  aria-label="QR Onay ve Okutma"
                  title="Nöbet, Toplantı, Sınav Zarfı ve Ziyaretçi QR Onayı"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 px-3 rounded-2xl glass-pill hover:bg-[var(--surface-hover)] active:scale-[0.97] text-xs font-semibold cursor-pointer transition-transform"
                >
                  <QrCode className="w-[18px] h-[18px] text-[var(--accent-ink)]" />
                  <span className="hidden sm:inline">QR Onay</span>
                </button>

                {/* Notification Bell (44px HIG touch target) */}
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Duyuru Bildirimleri"
                  className="relative w-11 h-11 rounded-2xl glass-pill flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-[0.97] cursor-pointer transition-transform"
                >
                  <Bell className="w-[18px] h-[18px]" />
                  {unreadAnnouncementsCount > 0 && (
                    <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--accent-color)] text-[var(--accent-contrast)] text-[10px] font-extrabold tabular-nums flex items-center justify-center">
                      {unreadAnnouncementsCount}
                    </span>
                  )}
                </button>

                {/* SuperAdmin Role Perspective Switcher */}
                {currentUser.isSuperAdmin && (
                  <button
                    type="button"
                    onClick={openAdminRoleSelector}
                    className={`hidden md:inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-2xl text-xs font-semibold active:scale-[0.97] cursor-pointer border transition-transform ${
                      currentUser.inPerspectivePreview
                        ? 'bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)] border-[var(--semantic-warning-border)]'
                        : 'glass-pill text-[var(--text-primary)]'
                    }`}
                  >
                    <UsersRound className="w-4 h-4" />
                    <span>
                      {currentUser.inPerspectivePreview
                        ? `Önizleme: ${getRoleLabel(currentUser.role, currentUser.staffType)}`
                        : 'Görev Görünümü'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </header>
        </div>

        {/* Sleek Unified Mobile Status Bar (Lesson/Weekend + Pulsing Canlı Dot + Role Preview) */}
        <div className="no-print sm:hidden px-3 pt-2 flex items-center justify-between gap-2">
          <BellStrip showLiveBadge />
          {currentUser.isSuperAdmin && currentUser.inPerspectivePreview && (
            <button
              type="button"
              onClick={openAdminRoleSelector}
              className="px-2.5 py-1 rounded-full bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)] border border-[var(--semantic-warning-border)] text-[10px] font-bold shrink-0 active:scale-[0.97]"
            >
              {getRoleLabel(currentUser.role, currentUser.staffType)}
            </button>
          )}
        </div>

        {/* First-Visit Home Screen App Guide Banner (Plain Turkish, hidden if already running as installed PWA) */}
        {!preferences.pwaGuideDismissed && !isStandalonePwa && (
          <div className="no-print px-3 sm:px-6 pt-2.5">
            <div className="glass-panel rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--text-primary)]">
                    Ana Ekrana Uygulama Olarak Ekleyin
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] truncate">
                    Telefonunuzdan tam ekran açın, uygulama kapalıyken de bildirim alın.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <GlassButton size="sm" variant="primary" onClick={() => setPwaModalOpen(true)}>
                  Nasıl Eklenir?
                </GlassButton>
                <button
                  type="button"
                  onClick={() => updatePreferences({ pwaGuideDismissed: true })}
                  aria-label="Kapat"
                  className="w-10 h-10 rounded-2xl flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* New Version Banner */}
        {swUpdateReady && (
          <div className="no-print px-3 sm:px-6 pt-2.5">
            <div className="glass-panel rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 border-[var(--accent-color)]">
              <p className="text-xs font-medium">Yeni özellikler hazır. Yenileyerek hemen kullanabilirsiniz.</p>
              <GlassButton size="sm" variant="primary" onClick={applySwUpdate}>
                <RefreshCw className="w-3.5 h-3.5" />
                Yenile
              </GlassButton>
            </div>
          </div>
        )}

        {/* Page Body with pb-28 + env(safe-area-inset-bottom) so cards never hide behind Bottom Nav */}
        <main className="app-main-print flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-5 pb-28 pb-mobile-nav lg:pb-8">
          {children}
        </main>
      </div>

      {/* MOBILE HIGH-OPACITY (94%) BLUR BOTTOM NAVIGATION BAR (Zero card-text bleed-through!) */}
      <div className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 ios-bottom-nav safe-bottom">
        <nav className="px-2 py-1.5 grid grid-cols-5 gap-1 max-w-lg mx-auto">
          {primaryMobileTabs.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMoreDrawerOpen(false)}
                className={`relative min-h-[48px] flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl transition-transform active:scale-[0.96] ${
                  isActive ? 'text-[var(--accent-contrast)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-tab-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-2xl bg-[var(--accent-color)] shadow-[0_4px_14px_-2px_var(--accent-glow)]"
                  />
                )}
                <div className="relative z-10">
                  <Icon className="w-[18px] h-[18px]" />
                  {item.badge ? (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-extrabold tabular-nums flex items-center justify-center ${
                        item.badgeTone === 'danger'
                          ? 'bg-[var(--semantic-danger)] text-white'
                          : isActive
                          ? 'bg-[var(--accent-contrast-muted)] text-[var(--accent-contrast)]'
                          : 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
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
            className={`relative min-h-[48px] flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl cursor-pointer transition-all active:scale-[0.96] ${
              moreDrawerOpen
                ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <MoreHorizontal className="w-[18px] h-[18px]" />
            <span className="text-[10px] font-semibold mt-0.5">Menü</span>
          </button>
        </nav>
      </div>

      {/* MOBILE SWIPE-TO-DISMISS BOTTOM SHEET MENU (Symmetric 2-Column Grid + Full-Width Ayarlar) */}
      <AnimatePresence>
        {moreDrawerOpen && (
          <div className="no-print lg:hidden fixed inset-0 z-40 flex items-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMoreDrawerOpen(false)}
              className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Menü"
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
              className="relative z-10 w-full glass-panel-strong rounded-t-3xl max-h-[85dvh] flex flex-col overflow-hidden safe-bottom"
            >
              <div
                onPointerDown={(e) => sheetDragControls.start(e)}
                className="pt-3.5 pb-2 px-5 touch-none cursor-grab active:cursor-grabbing shrink-0"
              >
                <div className="w-11 h-1.5 rounded-full bg-[var(--border-strong)] mx-auto mb-3" />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] font-bold text-xs flex items-center justify-center shrink-0">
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
                    className="w-11 h-11 rounded-2xl glass-pill flex items-center justify-center active:scale-[0.95] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="px-5 pb-8 pt-2 overflow-y-auto overscroll-contain touch-pan-y">
                <div className="grid grid-cols-2 gap-2.5 mb-5">
                  {nonSettingsMobileItems.map((item) => {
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
                        className={`min-h-[48px] flex items-center justify-between gap-2 p-3 rounded-2xl border text-left active:scale-[0.97] cursor-pointer transition-transform ${
                          active
                            ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/10 font-bold'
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

                  {needsSymmetryPairTile && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreDrawerOpen(false);
                        setOnboardingOpen(true);
                      }}
                      className="min-h-[48px] flex items-center gap-2.5 p-3 rounded-2xl border glass-pill text-[var(--text-primary)] text-left active:scale-[0.97] cursor-pointer transition-transform"
                    >
                      <Sparkles className="w-4 h-4 text-[var(--accent-ink)] shrink-0" />
                      <span className="text-xs font-semibold truncate">Kullanım Rehberi</span>
                    </button>
                  )}

                  {settingsMobileItem && (
                    <button
                      type="button"
                      onClick={() => {
                        navigate('/settings');
                        setMoreDrawerOpen(false);
                      }}
                      className={`col-span-2 min-h-[48px] flex items-center justify-between gap-2 p-3.5 rounded-2xl border text-left active:scale-[0.98] cursor-pointer transition-transform ${
                        location.pathname === '/settings'
                          ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/10 font-bold'
                          : 'glass-pill text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Settings className="w-4 h-4 shrink-0" />
                        <span className="text-xs font-semibold">
                          Ayarlar, Görünüm & Bildirim Tercihleri
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 opacity-60 shrink-0" />
                    </button>
                  )}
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
                    QR Kod Okut / İşlem Onayla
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
                      Görev Görünümünü Değiştir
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
              className="fixed inset-0 bg-black/55 backdrop-blur-sm"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Okunmamış Duyurular"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
              className="relative z-10 w-full max-w-sm glass-panel-strong h-full p-5 flex flex-col safe-top safe-bottom"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-glass)]">
                <h3 className="text-sm font-bold">Okunmamış Duyurular</h3>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Bildirimleri Kapat"
                  className="w-10 h-10 rounded-2xl glass-pill flex items-center justify-center active:scale-[0.95] cursor-pointer"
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
                      className="w-full text-left p-3.5 rounded-2xl glass-pill hover:bg-[var(--surface-hover)] active:scale-[0.98] cursor-pointer transition-transform"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <GlassBadge variant={a.priority === 'urgent' ? 'danger' : 'info'}>
                          {a.priority === 'urgent' ? 'ACİL' : 'Duyuru'}
                        </GlassBadge>
                        <span className="text-[10px] text-[var(--text-muted)]">Yeni</span>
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
                : 'border-l-[var(--accent-color)]';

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
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0 p-1"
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
