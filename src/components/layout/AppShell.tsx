import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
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
  Moon,
  MoreHorizontal,
  QrCode,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sun,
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
import { GlassBadge, GlassButton } from '@/components/ui/GlassUI';
import { LiquidGlassToggle } from '@/components/ui/LiquidGlassToggle';
import { useApp } from '@/context/AppContext';
import { getRoleLabel, hasPermission, isAnnouncementVisibleToUser } from '@/utils/rbac';

interface NavItem {
  path: string;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
  badge?: number;
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Genel Bakış',
  '/exams': 'Sınav Panosu',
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

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    currentUser,
    sseConnected,
    preferences,
    resolvedTheme,
    toasts,
    swUpdateReady,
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

  useEffect(() => {
    setCollapsed(preferences.sidebarDefaultCollapsed);
  }, [preferences.sidebarDefaultCollapsed]);

  if (!currentUser) return null;

  const canExams = hasPermission(currentUser, 'exams_manage', state.rolePermissions);
  const canStaffManage = hasPermission(currentUser, 'staff_manage', state.rolePermissions);
  const canSafetyManage =
    hasPermission(currentUser, 'safety_manage', state.rolePermissions) ||
    (currentUser.role === 'staff' && currentUser.staffType === 'guvenlik');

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
    ...(canExams
      ? [{ path: '/exams', label: 'Sınav Panosu', shortLabel: 'Sınav', icon: ClipboardCheck }]
      : []),
    {
      path: '/announcements',
      label: 'Duyurular',
      shortLabel: 'Duyuru',
      icon: Megaphone,
      badge: unreadAnnouncementsCount,
    },
    { path: '/schedule', label: 'Ders, Nöbet & DYK', shortLabel: 'Program', icon: CalendarDays },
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
      label: 'Güvenlik & Kapı',
      shortLabel: 'Güvenlik',
      icon: ShieldAlert,
      badge: activeSafetyAlerts.length,
    },
    { path: '/directory', label: 'Okul Rehberi', shortLabel: 'Rehber', icon: Users },
    { path: '/messages', label: 'Mesajlar', shortLabel: 'Mesaj', icon: MessageSquare },
    ...(canStaffManage
      ? [{ path: '/admin', label: 'Yetki & Personel', shortLabel: 'Yetki', icon: ShieldCheck }]
      : []),
    { path: '/settings', label: 'Ayarlar', shortLabel: 'Ayarlar', icon: Settings },
  ];

  const primaryMobileTabs = [
    navItems.find((i) => i.path === '/')!,
    navItems.find((i) => i.path === '/announcements')!,
    navItems.find((i) => i.path === (canExams ? '/exams' : '/tasks'))!,
    navItems.find((i) => i.path === '/safety')!,
  ].filter(Boolean);

  const secondaryMobileItems = navItems.filter(
    (item) => !primaryMobileTabs.some((p) => p.path === item.path)
  );

  const pageTitle = ROUTE_TITLES[location.pathname] || 'Turgut Özal Ortaokulu';
  const isDark = resolvedTheme === 'dark';

  return (
    <div className="min-h-screen app-canvas text-[var(--text-primary)] flex flex-col lg:flex-row overflow-x-clip">
      {/* DESKTOP FLOATING LIQUID GLASS SIDEBAR */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 84 : 268 }}
        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
        className="no-print hidden lg:flex flex-col shrink-0 sticky top-0 h-screen p-3 z-30"
      >
        <div className="glass-panel rounded-3xl h-full flex flex-col overflow-hidden">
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

          {/* Sidebar Footer */}
          <div className="p-2.5 border-t border-[var(--border-glass)] space-y-1.5">
            <div className={`flex items-center gap-2.5 p-2 rounded-2xl ${collapsed ? 'justify-center' : ''}`}>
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
                  className="p-1.5 rounded-xl glass-pill hover:border-[#CCFF00] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </motion.aside>

      {/* MAIN COLUMN */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <div className="no-print sticky top-0 z-30">
          {/* PERSISTENT SAFETY ALERT BANNER */}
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
                        className="px-3 py-1.5 rounded-xl bg-[#0A0A0A] text-[#FFFFFF] text-xs font-bold cursor-pointer"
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
                        className="px-3 py-1.5 rounded-xl border border-[#0A0A0A] bg-white/80 text-[#0A0A0A] text-xs font-bold cursor-pointer"
                      >
                        Çözüldü
                      </button>
                    )}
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
                  <div className="flex items-center gap-2">
                    <h1 className="text-sm sm:text-base font-bold text-[var(--text-primary)] truncate">
                      {pageTitle}
                    </h1>
                    <span
                      title={sseConnected ? 'Canlı sunucu bağlantısı aktif' : 'Yeniden bağlanıyor...'}
                      className="hidden md:inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full glass-pill text-[var(--text-secondary)]"
                    >
                      {sseConnected ? (
                        <Wifi className="w-3 h-3 text-[var(--accent-ink)]" />
                      ) : (
                        <WifiOff className="w-3 h-3" />
                      )}
                      {sseConnected ? 'Canlı Senkron' : 'Bağlanıyor'}
                    </span>
                  </div>
                  <div className="hidden sm:flex items-center gap-2 mt-0.5">
                    <BellStrip />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                {/* Quick QR Verify Button */}
                <button
                  type="button"
                  onClick={() => setQrVerifyOpen(true)}
                  aria-label="QR Okut / Onayla"
                  className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-xl glass-pill hover:border-[#CCFF00] text-xs font-semibold cursor-pointer"
                >
                  <QrCode className="w-4 h-4 text-[var(--accent-ink)]" />
                  <span className="hidden md:inline">QR Onay</span>
                </button>

                {/* Theme Liquid Glass Toggle */}
                <div className="flex items-center gap-1.5 glass-pill rounded-full px-2 py-1">
                  <Sun className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <LiquidGlassToggle
                    checked={isDark}
                    onChange={(darkOn) => updatePreferences({ theme: darkOn ? 'dark' : 'light' })}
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
                  className="relative w-9 h-9 rounded-xl glass-pill flex items-center justify-center text-[var(--text-primary)] hover:border-[#CCFF00] cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadAnnouncementsCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#CCFF00] text-[#0A0A0A] text-[10px] font-extrabold flex items-center justify-center">
                      {unreadAnnouncementsCount}
                    </span>
                  )}
                </button>

                {/* SuperAdmin Role Perspective Switcher */}
                {currentUser.isSuperAdmin && (
                  <button
                    type="button"
                    onClick={openAdminRoleSelector}
                    className="hidden sm:inline-flex items-center gap-1.5 px-3 h-9 rounded-xl glass-pill hover:border-[#CCFF00] text-xs font-semibold cursor-pointer"
                  >
                    <UsersRound className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                    <span>Rol Görünümü</span>
                  </button>
                )}
              </div>
            </div>
          </header>
        </div>

        {/* Mobile Bell Strip */}
        <div className="no-print sm:hidden px-3 pt-2.5 flex items-center justify-between gap-2">
          <BellStrip />
          <span className="text-[10px] font-semibold text-[var(--text-muted)]">
            {sseConnected ? '● Canlı' : '○ Bağlanıyor'}
          </span>
        </div>

        {/* First-Visit PWA Guide Banner */}
        {!preferences.pwaGuideDismissed && (
          <div className="no-print px-3 sm:px-6 pt-3">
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
                    iOS Safari veya Android Chrome ile ana ekrana kurun, anlık bildirim alın.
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
                  className="p-1.5 rounded-xl text-[var(--text-secondary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Service Worker Update Banner */}
        {swUpdateReady && (
          <div className="no-print px-3 sm:px-6 pt-3">
            <div className="glass-panel rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 border-[#CCFF00]">
              <p className="text-xs font-medium">Yeni uygulama sürümü hazır.</p>
              <GlassButton size="sm" variant="primary" onClick={applySwUpdate}>
                <RefreshCw className="w-3.5 h-3.5" />
                Güncelle
              </GlassButton>
            </div>
          </div>
        )}

        <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-mobile-nav lg:pb-8">
          {children}
        </main>
      </div>

      {/* MOBILE BOTTOM TAB BAR */}
      <div className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 px-3 pb-3 safe-bottom pointer-events-none">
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
              moreDrawerOpen ? 'bg-[#CCFF00] text-[#0A0A0A]' : 'text-[var(--text-secondary)]'
            }`}
          >
            <MoreHorizontal className="w-4 h-4" />
            <span className="text-[10px] font-semibold mt-1">Diğer</span>
          </button>
        </nav>
      </div>

      {/* MOBILE "DİĞER" DRAWER */}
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
                      className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left cursor-pointer ${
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

              <div className="space-y-2 border-t border-[var(--border-glass)] pt-4">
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

      {/* GLOBAL QR VERIFY MODAL */}
      <QrActionModal
        open={qrVerifyOpen}
        onClose={() => setQrVerifyOpen(false)}
        initialMode="verify"
      />

      {/* TOASTS */}
      <div className="no-print fixed bottom-24 lg:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none">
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
                aria-label="Bildirimi Kapat"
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
