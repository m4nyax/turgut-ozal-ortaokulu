import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileText,
  LayoutDashboard,
  LogOut,
  Megaphone,
  MessageSquare,
  Moon,
  MoreHorizontal,
  RefreshCw,
  Settings,
  ShieldAlert,
  Smartphone,
  Sun,
  Users,
  UsersRound,
  Wrench,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { GlassBadge, GlassButton } from '@/components/ui/GlassUI';
import { LiquidGlassToggle } from '@/components/ui/LiquidGlassToggle';
import { useApp } from '@/context/AppContext';
import { canManageSafetyAlert, getRoleLabel, isAnnouncementVisibleToUser } from '@/utils/rbac';

interface NavItem {
  path: string;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
  badge?: number;
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Genel Bakış',
  '/announcements': 'Duyurular',
  '/schedule': 'Ders Programı & Nöbet',
  '/tasks': 'Arıza & Bakım İş Emirleri',
  '/requests': 'Talep ve Evrak Akışı',
  '/meetings': 'Zümre, Kurul & Toplantılar',
  '/safety': 'Güvenlik ve Hızlı Çağrı',
  '/directory': 'Okul İçi Rehber',
  '/messages': 'Mesajlar',
  '/settings': 'Ayarlar & PWA Merkezi',
};

const QUICK_SWITCH_IDS = [
  'u-principal',
  'u-admin-1',
  'u-teacher-1',
  'u-staff-memur-1',
  'u-staff-hizmetli-1',
  'u-staff-guvenlik-1',
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    currentUser,
    preferences,
    resolvedTheme,
    toasts,
    swUpdateReady,
    applySwUpdate,
    dismissToast,
    updatePreferences,
    loginAsUser,
    logout,
    updateSafetyAlert,
    setPwaModalOpen,
  } = useApp();

  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState<boolean>(preferences.sidebarDefaultCollapsed);
  const [moreDrawerOpen, setMoreDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  useEffect(() => {
    setCollapsed(preferences.sidebarDefaultCollapsed);
  }, [preferences.sidebarDefaultCollapsed]);

  if (!currentUser) return null;

  const activeSafetyAlerts = useMemo(
    () => state.safetyAlerts.filter((a) => a.status !== 'Çözüldü'),
    [state.safetyAlerts]
  );

  const unreadAnnouncementsCount = useMemo(
    () =>
      state.announcements.filter(
        (a) =>
          isAnnouncementVisibleToUser(a.audience, currentUser, a.targetUserIds) &&
          !a.readBy.includes(currentUser.id)
      ).length,
    [state.announcements, currentUser]
  );

  const openTasksCount = useMemo(() => {
    if (currentUser.role === 'staff') {
      return state.workOrders.filter(
        (w) => w.assignedToId === currentUser.id && w.status !== 'Çözüldü'
      ).length;
    }
    return state.workOrders.filter((w) => w.status !== 'Çözüldü').length;
  }, [state.workOrders, currentUser]);

  const pendingRequestsCount = useMemo(
    () => state.requests.filter((r) => r.status === 'Bekliyor' || r.status === 'İnceleniyor').length,
    [state.requests]
  );

  const navItems: NavItem[] = [
    { path: '/', label: 'Genel Bakış', shortLabel: 'Özet', icon: LayoutDashboard },
    {
      path: '/announcements',
      label: 'Duyurular',
      shortLabel: 'Duyuru',
      icon: Megaphone,
      badge: unreadAnnouncementsCount,
    },
    { path: '/schedule', label: 'Ders & Nöbet', shortLabel: 'Program', icon: CalendarDays },
    {
      path: '/tasks',
      label: 'İş Emirleri',
      shortLabel: 'İş Emri',
      icon: Wrench,
      badge: openTasksCount,
    },
    {
      path: '/requests',
      label: 'Talep & Evrak',
      shortLabel: 'Talep',
      icon: FileText,
      badge: pendingRequestsCount,
    },
    { path: '/meetings', label: 'Toplantılar', shortLabel: 'Toplantı', icon: ClipboardList },
    {
      path: '/safety',
      label: 'Güvenlik Çağrısı',
      shortLabel: 'Güvenlik',
      icon: ShieldAlert,
      badge: activeSafetyAlerts.length,
    },
    { path: '/directory', label: 'Okul Rehberi', shortLabel: 'Rehber', icon: Users },
    { path: '/messages', label: 'Mesajlar', shortLabel: 'Mesaj', icon: MessageSquare },
    { path: '/settings', label: 'Ayarlar', shortLabel: 'Ayarlar', icon: Settings },
  ];

  const primaryMobileTabs = [navItems[0], navItems[1], navItems[3], navItems[6]];
  const secondaryMobileItems = navItems.filter(
    (item) => !primaryMobileTabs.some((p) => p.path === item.path)
  );

  const pageTitle = ROUTE_TITLES[location.pathname] || 'Turgut Özal Ortaokulu';
  const isDark = resolvedTheme === 'dark';

  const handleQuickThemeSwitch = (darkOn: boolean) => {
    updatePreferences({ theme: darkOn ? 'dark' : 'light' });
  };

  return (
    <div className="min-h-screen app-canvas text-[var(--text-primary)] flex flex-col lg:flex-row overflow-x-clip">
      {/* DESKTOP FLOATING LIQUID GLASS SIDEBAR (>= 1024px) */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 84 : 264 }}
        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
        className="hidden lg:flex flex-col shrink-0 sticky top-0 h-screen p-3 z-30"
      >
        <div className="glass-panel rounded-3xl h-full flex flex-col overflow-hidden">
          {/* Sidebar Brand Header */}
          <div className="px-3.5 py-4 border-b border-[var(--border-glass)] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
            >
              <BrandLogo variant="mark" size="sm" />
              {!collapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-extrabold tracking-wide uppercase truncate">
                    TURGUT ÖZAL
                  </p>
                  <p className="text-[10px] tracking-[0.14em] uppercase text-[var(--text-secondary)] truncate">
                    ORTAOKULU
                  </p>
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Menüyü Genişlet' : 'Menüyü Daralt'}
              className="w-7 h-7 rounded-xl glass-pill flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#CCFF00] transition-colors shrink-0 cursor-pointer"
            >
              {collapsed ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronLeft className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {/* Sidebar Nav Items with Shared LayoutId Pill */}
          <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  title={collapsed ? item.label : undefined}
                  className={`relative flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-medium transition-colors ${
                    collapsed ? 'justify-center' : ''
                  } ${
                    isActive
                      ? 'text-[#0A0A0A] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-active-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 rounded-2xl bg-[#CCFF00] shadow-[0_4px_18px_rgba(204,255,0,0.32)]"
                    />
                  )}
                  <Icon className="w-[18px] h-[18px] relative z-10 shrink-0" />
                  {!collapsed && (
                    <span className="relative z-10 truncate flex-1">{item.label}</span>
                  )}
                  {!collapsed && item.badge ? (
                    <span
                      className={`relative z-10 text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center ${
                        isActive
                          ? 'bg-[#0A0A0A] text-[#CCFF00]'
                          : 'bg-[#CCFF00] text-[#0A0A0A]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                  {collapsed && item.badge ? (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#CCFF00] ring-2 ring-[var(--bg-primary)] z-10" />
                  ) : null}
                </NavLink>
              );
            })}
          </nav>

          {/* Sidebar User Footer */}
          <div className="p-2.5 border-t border-[var(--border-glass)]">
            <button
              type="button"
              onClick={() => setRoleMenuOpen((v) => !v)}
              className={`w-full flex items-center gap-2.5 p-2 rounded-2xl hover:bg-[var(--surface-hover)] transition-colors cursor-pointer ${
                collapsed ? 'justify-center' : ''
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-[#CCFF00] text-[#0A0A0A] font-bold text-xs flex items-center justify-center shrink-0">
                {currentUser.avatarInitials}
              </div>
              {!collapsed && (
                <div className="min-w-0 text-left flex-1">
                  <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {currentUser.name}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] truncate">
                    {getRoleLabel(currentUser.role, currentUser.staffType)}
                  </p>
                </div>
              )}
            </button>
          </div>
        </div>
      </motion.aside>

      {/* MAIN COLUMN */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* STICKY TOP STACK: SAFETY BANNER + LIQUID GLASS HEADER (NEVER OVERLAPS) */}
        <div className="sticky top-0 z-30">
          {/* PERSISTENT HIGH-CONTRAST SAFETY ALERT BANNER */}
          <AnimatePresence>
            {activeSafetyAlerts.length > 0 && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="bg-[#CCFF00] text-[#0A0A0A] border-b-2 border-[#0A0A0A] safe-top"
              >
                <div className="max-w-7xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-xl bg-[#0A0A0A] text-[#CCFF00] flex items-center justify-center shrink-0 animate-lime-pulse">
                      <AlertTriangle className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-extrabold uppercase tracking-wide truncate">
                        ACİL GÜVENLİK ÇAĞRISI • {activeSafetyAlerts[0].location}
                      </p>
                      <p className="text-[11px] font-medium opacity-85 truncate">
                        {activeSafetyAlerts[0].triggeredByName} ({activeSafetyAlerts[0].status})
                        {activeSafetyAlerts[0].note ? ` — ${activeSafetyAlerts[0].note}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {canManageSafetyAlert(currentUser) &&
                      activeSafetyAlerts[0].status === 'Aktif' && (
                        <button
                          type="button"
                          onClick={() =>
                            updateSafetyAlert(activeSafetyAlerts[0].id, 'Müdahale Ediliyor')
                          }
                          className="px-3 py-1.5 rounded-xl bg-[#0A0A0A] text-[#FFFFFF] text-xs font-bold cursor-pointer hover:opacity-90"
                        >
                          Müdahale Ediliyor
                        </button>
                      )}
                    {canManageSafetyAlert(currentUser) && (
                      <button
                        type="button"
                        onClick={() =>
                          updateSafetyAlert(
                            activeSafetyAlerts[0].id,
                            'Çözüldü',
                            'Durum kontrol altına alındı.'
                          )
                        }
                        className="px-3 py-1.5 rounded-xl border border-[#0A0A0A] bg-white/80 text-[#0A0A0A] text-xs font-bold cursor-pointer hover:bg-white"
                      >
                        Çözüldü
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => navigate('/safety')}
                      className="px-2.5 py-1.5 rounded-xl border border-[#0A0A0A]/40 text-[#0A0A0A] text-xs font-semibold cursor-pointer hover:bg-black/10"
                    >
                      Detay
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* TOP LIQUID GLASS HEADER */}
          <header className="px-3 sm:px-6 pt-3 safe-top">
            <div className="glass-panel rounded-2xl px-3.5 sm:px-5 py-2.5 flex items-center justify-between gap-2 sm:gap-3">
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
                  <h1 className="text-sm sm:text-base font-bold text-[var(--text-primary)] truncate">
                    {pageTitle}
                  </h1>
                  <p className="hidden sm:block text-[11px] text-[var(--text-secondary)] truncate">
                    Turgut Özal Ortaokulu • {currentUser.name} ({getRoleLabel(currentUser.role, currentUser.staffType)})
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                {/* Quick Theme Liquid Glass Toggle */}
                <div className="flex items-center gap-1.5 glass-pill rounded-full px-2 py-1">
                  <Sun className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <LiquidGlassToggle
                    checked={isDark}
                    onChange={handleQuickThemeSwitch}
                    size="sm"
                    ariaLabel="Koyu / Açık Tema"
                  />
                  <Moon className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                </div>

                {/* Notification Bell */}
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Bildirimler"
                  className="relative w-9 h-9 rounded-xl glass-pill flex items-center justify-center text-[var(--text-primary)] hover:border-[#CCFF00] transition-colors cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadAnnouncementsCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#CCFF00] text-[#0A0A0A] text-[10px] font-extrabold flex items-center justify-center">
                      {unreadAnnouncementsCount}
                    </span>
                  )}
                </button>

                {/* Quick Role Switcher Button (Desktop) */}
                <button
                  type="button"
                  onClick={() => setRoleMenuOpen((v) => !v)}
                  className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl glass-pill hover:border-[#CCFF00] text-xs font-semibold cursor-pointer transition-colors"
                >
                  <UsersRound className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                  <span>Rol Değiştir</span>
                </button>
              </div>
            </div>
          </header>
        </div>

        {/* FIRST-VISIT DISMISSIBLE PWA BANNER */}
        {!preferences.pwaGuideDismissed && (
          <div className="px-3 sm:px-6 pt-3">
            <div className="glass-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-[#CCFF00]/45">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#CCFF00] text-[#0A0A0A] flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                    Telefona Uygulama Olarak Ekleyin
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    iOS Safari veya Android Chrome üzerinden ana ekranınıza tek adımda kurun.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <GlassButton size="sm" variant="primary" onClick={() => setPwaModalOpen(true)}>
                  Kurulum Rehberi
                </GlassButton>
                <button
                  type="button"
                  onClick={() => updatePreferences({ pwaGuideDismissed: true })}
                  aria-label="Kapat"
                  className="p-1.5 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SERVICE WORKER UPDATE BANNER */}
        {swUpdateReady && (
          <div className="px-3 sm:px-6 pt-3">
            <div className="glass-panel rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 border-[#CCFF00]">
              <p className="text-xs font-medium text-[var(--text-primary)]">
                Yeni uygulama sürümü hazır. Güncellemek için yeniden yükleyin.
              </p>
              <GlassButton size="sm" variant="primary" onClick={applySwUpdate}>
                <RefreshCw className="w-3.5 h-3.5" />
                Güncelle
              </GlassButton>
            </div>
          </div>
        )}

        {/* PAGE CONTENT */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-mobile-nav lg:pb-8">
          {children}
        </main>
      </div>

      {/* MOBILE FLOATING LIQUID GLASS BOTTOM TAB BAR (< 1024px) */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 px-3 pb-3 safe-bottom pointer-events-none">
        <nav className="pointer-events-auto glass-panel-strong rounded-3xl px-2 py-1.5 grid grid-cols-5 gap-1 max-w-md mx-auto">
          {primaryMobileTabs.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMoreDrawerOpen(false)}
                className={`relative flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition-colors ${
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
                  <Icon className="w-4 h-4" />
                  {item.badge ? (
                    <span
                      className={`absolute -top-1.5 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full text-[9px] font-extrabold flex items-center justify-center ${
                        isActive
                          ? 'bg-[#0A0A0A] text-[#CCFF00]'
                          : 'bg-[#CCFF00] text-[#0A0A0A]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                <span className="relative z-10 text-[10px] font-semibold mt-1 truncate max-w-full">
                  {item.shortLabel}
                </span>
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreDrawerOpen((v) => !v)}
            className={`relative flex flex-col items-center justify-center py-2 px-1 rounded-2xl cursor-pointer transition-colors ${
              moreDrawerOpen
                ? 'bg-[#CCFF00] text-[#0A0A0A]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <MoreHorizontal className="w-4 h-4" />
            <span className="text-[10px] font-semibold mt-1">Diğer</span>
          </button>
        </nav>
      </div>

      {/* MOBILE "DİĞER" LIQUID GLASS DRAWER */}
      <AnimatePresence>
        {moreDrawerOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex items-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMoreDrawerOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
              className="relative z-10 w-full glass-panel-strong rounded-t-3xl p-5 pb-8 safe-bottom max-h-[82vh] overflow-y-auto"
            >
              <div className="w-10 h-1 rounded-full bg-[var(--border-strong)] mx-auto mb-4" />
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-bold">{currentUser.name}</p>
                  <p className="text-xs text-[var(--text-secondary)]">{currentUser.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMoreDrawerOpen(false)}
                  aria-label="Çekmeceyi Kapat"
                  className="p-2 rounded-xl glass-pill cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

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
                      className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left cursor-pointer transition-all ${
                        active
                          ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00] font-bold'
                          : 'glass-pill text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="text-xs font-semibold truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-[var(--border-glass)] pt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                  Hızlı Demo Rol Değiştir
                </p>
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {QUICK_SWITCH_IDS.map((uid) => {
                    const u = state.users.find((x) => x.id === uid);
                    if (!u) return null;
                    const selected = u.id === currentUser.id;
                    return (
                      <button
                        key={uid}
                        type="button"
                        onClick={() => {
                          loginAsUser(uid);
                          setMoreDrawerOpen(false);
                        }}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
                          selected
                            ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00] font-bold'
                            : 'glass-pill text-[var(--text-secondary)]'
                        }`}
                      >
                        {getRoleLabel(u.role, u.staffType)}
                      </button>
                    );
                  })}
                </div>
                <GlassButton
                  variant="outline"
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
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ROLE SWITCHER POPOVER MODAL */}
      <AnimatePresence>
        {roleMenuOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setRoleMenuOpen(false)}
              className="fixed inset-0 bg-black/55 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="relative z-10 w-full max-w-md glass-panel-strong rounded-3xl p-5"
            >
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-sm font-bold">Aktif Rolü Değiştir</h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Demo test için farklı personel görünümüne anında geçin
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRoleMenuOpen(false)}
                  aria-label="Rol Menüsünü Kapat"
                  className="p-1.5 rounded-xl glass-pill cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 mb-4">
                {QUICK_SWITCH_IDS.map((uid) => {
                  const u = state.users.find((x) => x.id === uid);
                  if (!u) return null;
                  const active = u.id === currentUser.id;
                  return (
                    <button
                      key={uid}
                      type="button"
                      onClick={() => {
                        loginAsUser(uid);
                        setRoleMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-3 rounded-2xl border text-left cursor-pointer transition-all ${
                        active
                          ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00]'
                          : 'glass-pill hover:border-[#CCFF00]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-xl text-xs font-bold flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[#0A0A0A] text-[#CCFF00]'
                              : 'bg-[var(--surface-hover)] text-[var(--text-primary)]'
                          }`}
                        >
                          {u.avatarInitials}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{u.name}</p>
                          <p
                            className={`text-[11px] truncate ${
                              active ? 'text-[#0A0A0A]/80' : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            {u.title}
                          </p>
                        </div>
                      </div>
                      <GlassBadge variant={active ? 'inverted' : 'default'}>
                        {getRoleLabel(u.role, u.staffType)}
                      </GlassBadge>
                    </button>
                  );
                })}
              </div>

              <GlassButton
                variant="outline"
                className="w-full"
                onClick={() => {
                  setRoleMenuOpen(false);
                  logout();
                }}
              >
                <LogOut className="w-4 h-4" />
                Giriş Ekranına Dön
              </GlassButton>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* NOTIFICATIONS DRAWER */}
      <AnimatePresence>
        {notifOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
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
                <h3 className="text-sm font-bold">Bildirimler</h3>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Bildirimleri Kapat"
                  className="p-1.5 rounded-xl glass-pill cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
                {state.announcements
                  .filter(
                    (a) =>
                      isAnnouncementVisibleToUser(a.audience, currentUser, a.targetUserIds) &&
                      !a.readBy.includes(currentUser.id)
                  )
                  .map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/announcements');
                      }}
                      className="w-full text-left p-3 rounded-2xl glass-pill hover:border-[#CCFF00] cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <GlassBadge variant={a.priority === 'urgent' ? 'lime' : 'default'}>
                          {a.priority === 'urgent' ? 'ACİL' : 'Duyuru'}
                        </GlassBadge>
                        <span className="text-[10px] text-[var(--text-muted)]">Okunmadı</span>
                      </div>
                      <p className="text-xs font-semibold text-[var(--text-primary)] line-clamp-2">
                        {a.title}
                      </p>
                    </button>
                  ))}
                {unreadAnnouncementsCount === 0 && (
                  <p className="text-xs text-[var(--text-secondary)] text-center py-8">
                    Tüm duyurular okundu. Yeni bildiriminiz yok.
                  </p>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* TOAST NOTIFICATIONS */}
      <div className="fixed bottom-24 lg:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className="pointer-events-auto glass-panel-strong rounded-2xl px-4 py-3 border-l-4 border-l-[#CCFF00] flex items-start justify-between gap-2"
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
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};
