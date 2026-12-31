import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import {
  AlertTriangle,
  ArrowUp,
  Bell,
  BookOpen,
  Building2,
  Calculator,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  ExternalLink,
  FileText,
  FolderKanban,
  Globe,
  GraduationCap,
  HeartHandshake,
  Info,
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
  Star,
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
import { hapticTap } from '@/utils/haptics';
import { getRoleLabel, hasPermission, isAnnouncementVisibleToUser } from '@/utils/rbac';

type NavGroupId =
  | 'Günlük Akış'
  | 'Eğitim & Öğrenci'
  | 'Okul & Operasyon'
  | 'Yönetim & Kurullar';

interface NavItem {
  path: string;
  label: string;
  shortLabel: string;
  subtitle: string;
  group: NavGroupId;
  icon: React.FC<{ className?: string }>;
  badge?: number;
  badgeTone?: 'lime' | 'danger' | 'warning';
  tintClass?: string;
}

const NAV_GROUP_ORDER: NavGroupId[] = [
  'Günlük Akış',
  'Eğitim & Öğrenci',
  'Okul & Operasyon',
  'Yönetim & Kurullar',
];

const EXTERNAL_SCREENS = [
  {
    href: '/pano',
    label: 'Canlı TV Pano',
    subtitle: 'Koridor & akıllı tahta ekranı',
    icon: Tv,
  },
  {
    href: '/veli',
    label: 'Veli Portalı',
    subtitle: 'Şifresiz veli bilgilendirme',
    icon: Globe,
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Genel Bakış',
  '/exams': 'Sınav Panosu',
  '/announcements': 'Duyurular & Anketler',
  '/schedule': 'Ders Programı & Nöbet',
  '/students': 'Öğrenci, LGS & Servis',
  '/campus': 'Mekan & Temiz Sınıflar',
  '/compliance': 'Denetim, İSG & Demirbaş',
  '/classroom-tools': 'Ders Araçları & Seçmeli',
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
  const [mobileMenuQuery, setMobileMenuQuery] = useState('');
  const [mobileMenuCat, setMobileMenuCat] = useState<'all' | NavGroupId>('all');
  const [notifOpen, setNotifOpen] = useState(false);
  const [qrVerifyOpen, setQrVerifyOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const sheetDragControls = useDragControls();

  // Passive scroll listener for scroll-aware header elevation & Back-to-Top pill
  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const y = window.scrollY || 0;
        setIsScrolled(y > 12);
        setShowScrollTop(y > 540);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Calm sidebar: Core 6 routes always visible at top; secondary folders start closed unless active
  const [openGroups, setOpenGroups] = useState<Record<NavGroupId, boolean>>(() => {
    try {
      const saved = localStorage.getItem('turgutozal_nav_groups_v3');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return {
      'Günlük Akış': false,
      'Eğitim & Öğrenci': false,
      'Okul & Operasyon': false,
      'Yönetim & Kurullar': false,
    };
  });

  // User-pinned favorite shortcuts (max 4, persisted per user)
  const pinKey = currentUser ? `turgutozal_pinned_nav_${currentUser.id}` : 'turgutozal_pinned_nav';
  const [pinnedPaths, setPinnedPaths] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(pinKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(pinKey);
      setPinnedPaths(saved ? JSON.parse(saved) : []);
    } catch {
      setPinnedPaths([]);
    }
  }, [pinKey]);

  const togglePinPath = (path: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    hapticTap('light');
    setPinnedPaths((prev) => {
      const exists = prev.includes(path);
      const next = exists ? prev.filter((p) => p !== path) : [...prev, path].slice(0, 4);
      try {
        localStorage.setItem(pinKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleGroup = (group: NavGroupId) => {
    hapticTap('light');
    setOpenGroups((prev) => {
      const next = { ...prev, [group]: !prev[group] };
      try {
        localStorage.setItem('turgutozal_nav_groups_v3', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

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
    let chordKey = '';
    let chordTimer = 0;

    const isEditableTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape') {
        if (notifOpen) setNotifOpen(false);
        else if (moreDrawerOpen) setMoreDrawerOpen(false);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isEditableTarget(e.target)) return;
      if (document.querySelector('[role="dialog"]')) return;

      const key = e.key.toLowerCase();
      if (key === '/' && !quickSearchOpen) {
        e.preventDefault();
        setQuickSearchOpen(true);
        return;
      }

      if (chordKey === 'g') {
        chordKey = '';
        window.clearTimeout(chordTimer);
        const chordMap: Record<string, string> = {
          d: '/',
          s: '/exams',
          p: '/schedule',
          o: '/students',
          m: '/messages',
          a: '/announcements',
          t: '/tasks',
        };
        if (chordMap[key]) {
          e.preventDefault();
          navigate(chordMap[key]);
        }
        return;
      }

      if (key === 'g') {
        chordKey = 'g';
        window.clearTimeout(chordTimer);
        chordTimer = window.setTimeout(() => {
          chordKey = '';
        }, 700);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(chordTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [notifOpen, moreDrawerOpen, quickSearchOpen, navigate]);

  useEffect(() => {
    setMoreDrawerOpen(false);
    setMobileMenuQuery('');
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

  const pendingPdrCount = useMemo(
    () => state.pdrReferrals.filter((r) => r.status === 'Bekliyor').length,
    [state.pdrReferrals]
  );

  const pendingAppointmentsCount = useMemo(
    () => state.parentAppointments.filter((a) => a.status === 'Bekliyor').length,
    [state.parentAppointments]
  );

  const canExamsManage = currentUser
    ? hasPermission(currentUser, 'exams_manage', state.rolePermissions)
    : false;
  const showExamsNav = Boolean(currentUser && (canExamsManage || currentUser.role === 'teacher'));
  const showStudentsNav = Boolean(
    currentUser &&
      (currentUser.role === 'principal' ||
        currentUser.role === 'admin' ||
        currentUser.role === 'teacher')
  );
  const canStaffManage = currentUser
    ? hasPermission(currentUser, 'staff_manage', state.rolePermissions)
    : false;
  const canSafetyManage = Boolean(
    currentUser &&
      (hasPermission(currentUser, 'safety_manage', state.rolePermissions) ||
        (currentUser.role === 'staff' && currentUser.staffType === 'guvenlik'))
  );

  const navItems: NavItem[] = useMemo(() => {
    if (!currentUser) return [];
    return [
      {
        path: '/',
        label: 'Genel Bakış',
        shortLabel: 'Özet',
        subtitle: 'Günlük okul özeti ve hızlı aksiyonlar',
        group: 'Günlük Akış',
        icon: LayoutDashboard,
        tintClass: 'bg-[var(--accent-soft)] text-[var(--accent-ink)]',
      },
      {
        path: '/announcements',
        label: 'Duyurular & Anketler',
        shortLabel: 'Duyuru',
        subtitle: 'Resmi duyurular ve hızlı oylamalar',
        group: 'Günlük Akış',
        icon: Megaphone,
        badge: unreadAnnouncementsCount || undefined,
        badgeTone: 'lime',
        tintClass: 'bg-[var(--semantic-info-bg)] text-[var(--semantic-info)]',
      },
      {
        path: '/messages',
        label: 'Mesajlar',
        shortLabel: 'Mesaj',
        subtitle: 'Okul içi kanallar ve anlık sohbet',
        group: 'Günlük Akış',
        icon: MessageSquare,
        badge: unreadMessagesCount > 0 ? unreadMessagesCount : undefined,
        badgeTone: 'lime',
        tintClass: 'bg-[var(--semantic-success-bg)] text-[var(--semantic-success)]',
      },
      {
        path: '/directory',
        label: 'Okul İçi Rehber',
        shortLabel: 'Rehber',
        subtitle: 'Öğretmen, idare ve personel listesi',
        group: 'Günlük Akış',
        icon: Users,
        tintClass: 'bg-[var(--surface-hover)] text-[var(--text-primary)]',
      },
      ...(showExamsNav
        ? [
            {
              path: '/exams',
              label: canExamsManage ? 'Sınav Panosu' : 'Sınav Görevlerim',
              shortLabel: 'Sınav',
              subtitle: 'Ortak sınav, kelebek ve gözetmenlik',
              group: 'Eğitim & Öğrenci' as const,
              icon: ClipboardCheck,
              badge: !canExamsManage && myExamDutiesCount > 0 ? myExamDutiesCount : undefined,
              badgeTone: 'lime' as const,
              tintClass: 'bg-[var(--accent-soft)] text-[var(--accent-ink)]',
            },
          ]
        : []),
      {
        path: '/schedule',
        label: 'Ders Programı & Nöbet',
        shortLabel: 'Program',
        subtitle: 'Haftalık ders, nöbet defteri ve DYK',
        group: 'Eğitim & Öğrenci',
        icon: CalendarDays,
        tintClass: 'bg-[var(--semantic-info-bg)] text-[var(--semantic-info)]',
      },
      ...(showStudentsNav
        ? [
            {
              path: '/students',
              label: 'Öğrenci, LGS & Servis',
              shortLabel: 'Öğrenciler',
              subtitle: 'Şubeler, LGS netleri ve çıkış izni',
              group: 'Eğitim & Öğrenci' as const,
              icon: GraduationCap,
              tintClass: 'bg-[var(--semantic-success-bg)] text-[var(--semantic-success)]',
            },
            {
              path: '/classroom-tools',
              label: 'Ders Araçları & Seçmeli',
              shortLabel: 'Ders Aracı',
              subtitle: 'Akıllı tahta araçları ve seçmeli dersler',
              group: 'Eğitim & Öğrenci' as const,
              icon: Sparkles,
              tintClass: 'bg-[var(--accent-soft)] text-[var(--accent-ink)]',
            },
            {
              path: '/pdr',
              label: 'PDR & Rehberlik',
              shortLabel: 'PDR',
              subtitle: 'KVKK gizli rehberlik ve ÖDDK',
              group: 'Eğitim & Öğrenci' as const,
              icon: Lock,
              badge: pendingPdrCount || undefined,
              badgeTone: 'warning' as const,
              tintClass: 'bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)]',
            },
          ]
        : []),
      {
        path: '/special-ed',
        label: 'Anasınıfı & Özel Eğitim',
        shortLabel: 'Özel Eğt.',
        subtitle: 'BEP, kaynaştırma ve destek odası',
        group: 'Eğitim & Öğrenci',
        icon: HeartHandshake,
        tintClass: 'bg-[var(--semantic-info-bg)] text-[var(--semantic-info)]',
      },
      {
        path: '/library',
        label: 'Okul Kütüphanesi',
        shortLabel: 'Kütüphane',
        subtitle: 'Kitap ödünç, iade ve okuma sıralaması',
        group: 'Eğitim & Öğrenci',
        icon: BookOpen,
        tintClass: 'bg-[var(--semantic-success-bg)] text-[var(--semantic-success)]',
      },
      {
        path: '/appointments',
        label: 'Veli Randevu Takvimi',
        shortLabel: 'Randevu',
        subtitle: 'Veli görüşmeleri ve kapı entegrasyonu',
        group: 'Okul & Operasyon',
        icon: CalendarClock,
        badge: pendingAppointmentsCount || undefined,
        badgeTone: 'lime',
        tintClass: 'bg-[var(--accent-soft)] text-[var(--accent-ink)]',
      },
      {
        path: '/campus',
        label: 'Mekan & Temiz Sınıflar',
        shortLabel: 'Kampüs',
        subtitle: 'Alan rezervasyonu ve temizlik podyumu',
        group: 'Okul & Operasyon',
        icon: Building2,
        tintClass: 'bg-[var(--semantic-success-bg)] text-[var(--semantic-success)]',
      },
      {
        path: '/compliance',
        label: 'Denetim, İSG & Taşınır',
        shortLabel: 'Denetim',
        subtitle: 'Kantin EK-1, Servis EK-6, ETAP ve kitaplar',
        group: 'Okul & Operasyon',
        icon: ShieldCheck,
        tintClass: 'bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)]',
      },
      {
        path: '/tasks',
        label: 'Arıza & İş Emirleri',
        shortLabel: 'İş Emri',
        subtitle: 'Bakım, onarım ve görev takibi',
        group: 'Okul & Operasyon',
        icon: Wrench,
        badge: openTasksCount || undefined,
        badgeTone: 'warning',
        tintClass: 'bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)]',
      },
      {
        path: '/safety',
        label: 'Güvenlik & Ziyaretçi',
        shortLabel: 'Güvenlik',
        subtitle: 'Kapı kayıtları ve acil SOS çağrısı',
        group: 'Okul & Operasyon',
        icon: ShieldAlert,
        badge: activeSafetyAlerts.length || undefined,
        badgeTone: 'danger',
        tintClass: 'bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger)]',
      },
      {
        path: '/requests',
        label: 'Talep, Evrak & Şablon',
        shortLabel: 'Talep',
        subtitle: 'İzin, fotokopi ve hazır belgeler',
        group: 'Yönetim & Kurullar',
        icon: FileText,
        badge: pendingRequestsCount || undefined,
        badgeTone: 'warning',
        tintClass: 'bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)]',
      },
      {
        path: '/meetings',
        label: 'Zümre & Toplantılar',
        shortLabel: 'Toplantı',
        subtitle: 'Zümre, ŞÖK ve kurul tutanakları',
        group: 'Yönetim & Kurullar',
        icon: ClipboardList,
        tintClass: 'bg-[var(--semantic-info-bg)] text-[var(--semantic-info)]',
      },
      {
        path: '/committees',
        label: 'Kurul, Kulüp & Projeler',
        shortLabel: 'Projeler',
        subtitle: 'Belirli günler, kulüpler ve TÜBİTAK',
        group: 'Yönetim & Kurullar',
        icon: FolderKanban,
        tintClass: 'bg-[var(--semantic-success-bg)] text-[var(--semantic-success)]',
      },
      ...(showStudentsNav
        ? [
            {
              path: '/ek-ders',
              label: 'Ek Ders & KBS',
              shortLabel: 'Ek Ders',
              subtitle: 'Aylık puantaj ve Excel aktarımı',
              group: 'Yönetim & Kurullar' as const,
              icon: Calculator,
              tintClass: 'bg-[var(--accent-soft)] text-[var(--accent-ink)]',
            },
          ]
        : []),
      ...(canStaffManage
        ? [
            {
              path: '/admin',
              label: 'Yetki, Zil & Denetim',
              shortLabel: 'Yetki',
              subtitle: 'Personel, çift devre zil ve kayıtlar',
              group: 'Yönetim & Kurullar' as const,
              icon: ShieldCheck,
              tintClass: 'bg-[var(--semantic-info-bg)] text-[var(--semantic-info)]',
            },
          ]
        : []),
      {
        path: '/settings',
        label: 'Ayarlar',
        shortLabel: 'Ayarlar',
        subtitle: 'Tema, vurgu rengi ve bildirimler',
        group: 'Yönetim & Kurullar',
        icon: Settings,
        tintClass: 'bg-[var(--surface-hover)] text-[var(--text-primary)]',
      },
    ];
  }, [
    currentUser,
    unreadAnnouncementsCount,
    unreadMessagesCount,
    showExamsNav,
    canExamsManage,
    myExamDutiesCount,
    showStudentsNav,
    pendingPdrCount,
    pendingAppointmentsCount,
    openTasksCount,
    activeSafetyAlerts.length,
    pendingRequestsCount,
    canStaffManage,
  ]);

  const corePaths = useMemo(
    () =>
      currentUser?.role === 'staff'
        ? ['/', '/messages', '/announcements', '/tasks', '/safety']
        : ['/', '/messages', '/announcements', '/exams', '/schedule', '/students'],
    [currentUser?.role]
  );

  // Automatically expand a secondary folder ONLY if the active route lives inside it
  useEffect(() => {
    if (corePaths.includes(location.pathname) || location.pathname === '/settings') return;
    const activeItem = navItems.find((i) => i.path === location.pathname);
    if (activeItem) {
      setOpenGroups((prev) => (prev[activeItem.group] ? prev : { ...prev, [activeItem.group]: true }));
    }
  }, [location.pathname, navItems, corePaths]);

  if (!currentUser) return null;

  const coreNavItems = corePaths
    .map((p) => navItems.find((i) => i.path === p))
    .filter((i): i is NavItem => Boolean(i));

  const secondaryGroupedNav = NAV_GROUP_ORDER.map((group) => {
    const items = navItems.filter(
      (i) => i.group === group && !corePaths.includes(i.path) && i.path !== '/settings'
    );
    const totalBadge = items.reduce((acc, i) => acc + (i.badge || 0), 0);
    const hasDanger = items.some((i) => i.badge && i.badgeTone === 'danger');
    const folderLabel =
      group === 'Günlük Akış'
        ? 'Rehber'
        : group === 'Eğitim & Öğrenci'
        ? 'Eğitim & Destek'
        : group === 'Okul & Operasyon'
        ? 'Okul & Operasyon'
        : 'İdare & Kurullar';
    return { group, folderLabel, items, totalBadge, hasDanger };
  }).filter((g) => g.items.length > 0);

  const pinnedItems = pinnedPaths
    .map((p) => navItems.find((i) => i.path === p))
    .filter((i): i is NavItem => Boolean(i && !corePaths.includes(i.path) && i.path !== '/settings'));

  // Ergonomic 4 Primary Mobile Tabs + "Menü" Drawer
  const primaryMobileTabs = [
    navItems.find((i) => i.path === '/')!,
    navItems.find((i) => i.path === (showExamsNav ? '/exams' : '/tasks'))!,
    navItems.find((i) => i.path === (currentUser.role === 'staff' ? '/safety' : '/schedule'))!,
    navItems.find((i) => i.path === '/messages') || navItems.find((i) => i.path === '/announcements')!,
  ].filter(Boolean);

  const normalizedMenuQuery = mobileMenuQuery.trim().toLocaleLowerCase('tr-TR');
  const mobileFilteredItems = navItems.filter((item) => {
    if (item.path === '/settings') return false;
    if (normalizedMenuQuery) {
      return (
        item.label.toLocaleLowerCase('tr-TR').includes(normalizedMenuQuery) ||
        item.shortLabel.toLocaleLowerCase('tr-TR').includes(normalizedMenuQuery) ||
        item.subtitle.toLocaleLowerCase('tr-TR').includes(normalizedMenuQuery)
      );
    }
    if (mobileMenuCat !== 'all' && item.group !== mobileMenuCat) return false;
    return true;
  });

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
        animate={{ width: collapsed ? 88 : 276 }}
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
                    ORTAOKULU • 725531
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
                className="w-full min-h-[40px] px-3.5 rounded-2xl glass-pill flex items-center justify-between text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-[0.98] cursor-pointer transition-all"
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

          {/* Navigation Groups + Pinned Favorites + External Screens */}
          <nav className="flex-1 overflow-y-auto px-2.5 pt-1.5 pb-6 space-y-2.5">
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
                <div className="w-8 h-px bg-[var(--border-glass)] my-1.5" />
                {EXTERNAL_SCREENS.map((ext) => {
                  const ExtIcon = ext.icon;
                  return (
                    <RailTooltip key={ext.href} label={`${ext.label} (Yeni Sekme)`}>
                      <a
                        href={ext.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={ext.label}
                        className="w-11 h-11 rounded-2xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-all active:scale-[0.97]"
                      >
                        <ExtIcon className="w-[18px] h-[18px]" />
                      </a>
                    </RailTooltip>
                  );
                })}
              </div>
            ) : (
              <>
                {/* 1. Core Daily Navigation — Always visible, zero visual clutter */}
                <div className="space-y-0.5">
                  {coreNavItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = location.pathname === item.path;
                    const badgeStyle =
                      item.badgeTone === 'danger'
                        ? 'bg-[var(--semantic-danger)] text-white'
                        : item.badgeTone === 'warning'
                        ? 'bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)] border border-[var(--semantic-warning-border)]'
                        : 'bg-[var(--accent-color)] text-[var(--accent-contrast)]';

                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        onClick={() => hapticTap('light')}
                        className={`group relative min-h-[40px] flex items-center gap-2.5 px-3 py-1.5 rounded-2xl text-[13px] font-medium transition-colors duration-150 active:scale-[0.98] overflow-hidden ${
                          isActive
                            ? 'text-[var(--text-primary)] font-bold'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="desktop-nav-pill"
                            transition={{ type: 'spring', stiffness: 480, damping: 35, mass: 0.85 }}
                            className="absolute inset-0 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                          >
                            <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[var(--accent-color)]" />
                          </motion.span>
                        )}
                        <Icon
                          className={`w-[17px] h-[17px] relative z-10 shrink-0 ${
                            isActive ? 'text-[var(--accent-ink)]' : ''
                          }`}
                        />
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

                {/* 2. Pinned Favorites Strip (only when user stars a secondary module) */}
                {pinnedItems.length > 0 && (
                  <div className="space-y-0.5 pt-2.5 border-t border-[var(--border-glass)]">
                    <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--accent-ink)] flex items-center gap-1.5">
                      <Star className="w-3 h-3 fill-current" />
                      Sabitlenenler
                    </p>
                    {pinnedItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = location.pathname === item.path;
                      return (
                        <NavLink
                          key={`pin-${item.path}`}
                          to={item.path}
                          onClick={() => hapticTap('light')}
                          className={`group relative min-h-[38px] flex items-center gap-2.5 px-3 py-1.5 rounded-2xl text-[12.5px] font-medium transition-all duration-150 active:scale-[0.98] ${
                            isActive
                              ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] font-bold border border-[var(--accent-border)]'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                          }`}
                        >
                          <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[var(--accent-ink)]' : ''}`} />
                          <span className="truncate flex-1">{item.label}</span>
                          <button
                            type="button"
                            onClick={(e) => togglePinPath(item.path, e)}
                            title="Sabitlemeyi kaldır"
                            className="opacity-65 hover:opacity-100 p-1 rounded-lg cursor-pointer"
                          >
                            <Star className="w-3 h-3 fill-current" />
                          </button>
                        </NavLink>
                      );
                    })}
                  </div>
                )}

                {/* 3. Calm Collapsed-by-Default Secondary Folders */}
                <div className="pt-2.5 border-t border-[var(--border-glass)] space-y-0.5">
                  <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Diğer Modüller
                  </p>
                  {secondaryGroupedNav.map(({ group, folderLabel, items, totalBadge, hasDanger }) => {
                    const isOpen = openGroups[group] ?? false;
                    return (
                      <div key={group} className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => toggleGroup(group)}
                          className="w-full min-h-[34px] px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors cursor-pointer"
                        >
                          <span className="truncate">{folderLabel}</span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            {!isOpen && totalBadge > 0 && (
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold tabular-nums ${
                                  hasDanger
                                    ? 'bg-[var(--semantic-danger)] text-white'
                                    : 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                                }`}
                              >
                                {totalBadge}
                              </span>
                            )}
                            <span className="text-[10px] text-[var(--text-muted)] tabular-nums">
                              {items.length}
                            </span>
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform duration-200 ${
                                isOpen ? 'rotate-0' : '-rotate-90'
                              }`}
                            />
                          </span>
                        </button>

                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                              className="overflow-hidden"
                            >
                              <div className="space-y-0.5 pl-1.5 pt-0.5 pb-1">
                                {items.map((item) => {
                                  const Icon = item.icon;
                                  const isActive = location.pathname === item.path;
                                  const isPinned = pinnedPaths.includes(item.path);
                                  const badgeStyle =
                                    item.badgeTone === 'danger'
                                      ? 'bg-[var(--semantic-danger)] text-white'
                                      : item.badgeTone === 'warning'
                                      ? 'bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)] border border-[var(--semantic-warning-border)]'
                                      : 'bg-[var(--accent-color)] text-[var(--accent-contrast)]';

                                  return (
                                    <NavLink
                                      key={item.path}
                                      to={item.path}
                                      onClick={() => hapticTap('light')}
                                      className={`group relative min-h-[38px] flex items-center gap-2.5 px-2.5 py-1.5 rounded-2xl text-[12.5px] font-medium transition-colors duration-150 active:scale-[0.98] overflow-hidden ${
                                        isActive
                                          ? 'text-[var(--text-primary)] font-bold'
                                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                                      }`}
                                    >
                                      {isActive && (
                                        <motion.span
                                          layoutId="desktop-nav-pill"
                                          transition={{ type: 'spring', stiffness: 480, damping: 35, mass: 0.85 }}
                                          className="absolute inset-0 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                                        >
                                          <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[var(--accent-color)]" />
                                        </motion.span>
                                      )}
                                      <Icon
                                        className={`w-4 h-4 relative z-10 shrink-0 ${
                                          isActive ? 'text-[var(--accent-ink)]' : ''
                                        }`}
                                      />
                                      <span className="relative z-10 truncate flex-1">{item.label}</span>
                                      <button
                                        type="button"
                                        onClick={(e) => togglePinPath(item.path, e)}
                                        title={isPinned ? 'Sabitlemeyi kaldır' : 'Sık kullanılanlara ekle'}
                                        aria-label={isPinned ? 'Sabitlemeyi kaldır' : 'Sık kullanılanlara ekle'}
                                        className={`relative z-10 p-1 rounded-lg transition-opacity cursor-pointer ${
                                          isPinned
                                            ? 'opacity-85 hover:opacity-100'
                                            : 'opacity-0 group-hover:opacity-65 hover:!opacity-100'
                                        }`}
                                      >
                                        <Star
                                          className={`w-3 h-3 ${isPinned ? 'fill-current' : ''}`}
                                        />
                                      </button>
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
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>

                {/* 4. Compact Utility Strip (TV Pano • Veli • Ayarlar) */}
                <div className="pt-2.5 border-t border-[var(--border-glass)] grid grid-cols-3 gap-1.5 px-0.5">
                  {EXTERNAL_SCREENS.map((ext) => {
                    const ExtIcon = ext.icon;
                    return (
                      <a
                        key={ext.href}
                        href={ext.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`${ext.label} — ${ext.subtitle} (Yeni Sekme)`}
                        className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl glass-pill text-[10px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-[0.96] transition-all"
                      >
                        <ExtIcon className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                        <span className="truncate max-w-full">
                          {ext.href.includes('pano') || ext.href.includes('tv') ? 'TV Pano' : 'Veli'}
                        </span>
                      </a>
                    );
                  })}
                  <NavLink
                    to="/settings"
                    onClick={() => hapticTap('light')}
                    className={({ isActive }) =>
                      `flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-[10px] font-semibold active:scale-[0.96] transition-all ${
                        isActive
                          ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] shadow-sm'
                          : 'glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                      }`
                    }
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Ayarlar</span>
                  </NavLink>
                </div>
              </>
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

          {/* iOS LIQUID GLASS TOP HEADER (Scroll-aware elevation + ZERO Title Truncation!) */}
          <header className={`px-3 sm:px-6 pt-2.5 ${hasTopAlertBanner ? '' : 'safe-top'}`}>
            <div
              className={`glass-panel-strong header-bar-shell rounded-2xl px-3 sm:px-4 py-2 flex items-center justify-between gap-2 ${
                isScrolled ? 'header-scrolled' : ''
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => {
                    hapticTap('light');
                    navigate('/');
                  }}
                  className="lg:hidden shrink-0 cursor-pointer active:scale-[0.94] transition-transform rounded-xl"
                  aria-label="Ana Sayfa"
                >
                  <BrandLogo variant="tile" size="sm" />
                </button>
                <div className="min-w-0 flex-1">
                  <h1 className="text-[15px] sm:text-base font-extrabold tracking-[-0.015em] text-[var(--text-primary)] leading-tight">
                    {pageTitle}
                  </h1>
                  <div className="hidden sm:flex items-center gap-2 mt-1">
                    <BellStrip showLiveBadge />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {/* Quick Search (44px HIG touch target + / shortcut) */}
                <button
                  type="button"
                  onClick={() => {
                    hapticTap('light');
                    setQuickSearchOpen(true);
                  }}
                  aria-label="Hızlı Arama"
                  title="Hızlı Arama (⌘K veya /)"
                  className="elite-btn w-11 h-11 rounded-2xl glass-pill flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)] cursor-pointer"
                >
                  <Search className="w-[18px] h-[18px]" />
                </button>

                {/* Universal QR Action Button (44px HIG touch target) */}
                <button
                  type="button"
                  onClick={() => {
                    hapticTap('light');
                    setQrVerifyOpen(true);
                  }}
                  aria-label="QR Onay ve Okutma"
                  title="Nöbet, Toplantı, Sınav Zarfı ve Ziyaretçi QR Onayı"
                  className="elite-btn min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 px-3 rounded-2xl glass-pill hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)] text-xs font-semibold cursor-pointer"
                >
                  <QrCode className="w-[18px] h-[18px] text-[var(--accent-ink)]" />
                  <span className="hidden sm:inline">QR Onay</span>
                </button>

                {/* Notification Bell (44px HIG touch target) */}
                <button
                  type="button"
                  onClick={() => {
                    hapticTap('light');
                    setNotifOpen((v) => !v);
                  }}
                  aria-label="Duyuru Bildirimleri"
                  className="elite-btn relative w-11 h-11 rounded-2xl glass-pill flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)] cursor-pointer"
                >
                  <Bell className="w-[18px] h-[18px]" />
                  {unreadAnnouncementsCount > 0 && (
                    <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--accent-color)] text-[var(--accent-contrast)] text-[10px] font-extrabold tabular-nums flex items-center justify-center shadow-sm">
                      {unreadAnnouncementsCount}
                    </span>
                  )}
                </button>

                {/* SuperAdmin Role Perspective Switcher */}
                {currentUser.isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap('light');
                      openAdminRoleSelector();
                    }}
                    className={`elite-btn hidden md:inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-2xl text-xs font-semibold cursor-pointer border ${
                      currentUser.inPerspectivePreview
                        ? 'bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)] border-[var(--semantic-warning-border)]'
                        : 'glass-pill text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)]'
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

        {/* First-Visit Home Screen App Guide Strip (Mobile browser only, Dashboard only, hidden once installed) */}
        {!preferences.pwaGuideDismissed && !isStandalonePwa && location.pathname === '/' && (
          <div className="no-print lg:hidden px-3 pt-2">
            <div className="glass-panel rounded-2xl px-3 py-2 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-ink)] flex items-center justify-center shrink-0">
                  <Smartphone className="w-3.5 h-3.5" />
                </span>
                <p className="text-[11.5px] font-semibold text-[var(--text-primary)] truncate">
                  Ana ekrana ekleyip uygulama gibi açın
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setPwaModalOpen(true)}
                  className="px-2.5 py-1.5 rounded-xl bg-[var(--accent-color)] text-[var(--accent-contrast)] text-[11px] font-bold active:scale-[0.96] cursor-pointer"
                >
                  Nasıl?
                </button>
                <button
                  type="button"
                  onClick={() => updatePreferences({ pwaGuideDismissed: true })}
                  aria-label="Kapat"
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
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

              <div className="px-4 pb-7 pt-1.5 overflow-y-auto overscroll-contain touch-pan-y space-y-4">
                {/* Instant In-Sheet Module Search */}
                <div className="relative">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={mobileMenuQuery}
                    onChange={(e) => setMobileMenuQuery(e.target.value)}
                    placeholder="Modül veya ekran ara..."
                    className="w-full min-h-[40px] pl-10 pr-9 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] text-base sm:text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-color)]"
                  />
                  {mobileMenuQuery && (
                    <button
                      type="button"
                      onClick={() => setMobileMenuQuery('')}
                      aria-label="Aramayı Temizle"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Compact Category Filter Pills */}
                {!normalizedMenuQuery && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
                    {(
                      [
                        { id: 'all', label: 'Tümü' },
                        { id: 'Günlük Akış', label: 'Günlük' },
                        { id: 'Eğitim & Öğrenci', label: 'Eğitim' },
                        { id: 'Okul & Operasyon', label: 'Operasyon' },
                        { id: 'Yönetim & Kurullar', label: 'İdare' },
                      ] as const
                    ).map((cat) => {
                      const active = mobileMenuCat === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            hapticTap('light');
                            setMobileMenuCat(cat.id);
                          }}
                          className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer active:scale-[0.96] ${
                            active
                              ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] shadow-sm'
                              : 'bg-[var(--surface-subtle)] border border-[var(--border-glass)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Clean 3-Column iOS App-Library Grid */}
                {mobileFilteredItems.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--text-secondary)]">
                    “{mobileMenuQuery}” ile eşleşen bir ekran bulunamadı.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {mobileFilteredItems.map((item) => {
                      const Icon = item.icon;
                      const active = location.pathname === item.path;
                      return (
                        <button
                          key={item.path}
                          type="button"
                          onClick={() => {
                            hapticTap('light');
                            navigate(item.path);
                            setMoreDrawerOpen(false);
                          }}
                          className={`relative flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-2xl border text-center active:scale-[0.95] cursor-pointer transition-transform ${
                            active
                              ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/10 shadow-[0_6px_16px_-4px_var(--accent-glow)]'
                              : 'glass-pill text-[var(--text-primary)]'
                          }`}
                        >
                          {item.badge ? (
                            <span
                              className={`absolute top-2 right-2 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold tabular-nums leading-none ${
                                item.badgeTone === 'danger'
                                  ? 'bg-[var(--semantic-danger)] text-white'
                                  : active
                                  ? 'bg-[var(--accent-contrast-muted)] text-[var(--accent-contrast)]'
                                  : 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                              }`}
                            >
                              {item.badge}
                            </span>
                          ) : null}
                          <span
                            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                              active
                                ? 'bg-[var(--accent-contrast-muted)] text-[var(--accent-contrast)]'
                                : item.tintClass || 'bg-[var(--surface-hover)] text-[var(--text-primary)]'
                            }`}
                          >
                            <Icon className="w-5 h-5" />
                          </span>
                          <span className="text-[11px] font-bold leading-tight truncate max-w-full">
                            {item.shortLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Compact External Screens Row */}
                {!normalizedMenuQuery && (
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[var(--border-glass)]">
                    {EXTERNAL_SCREENS.map((ext) => {
                      const ExtIcon = ext.icon;
                      return (
                        <a
                          key={ext.href}
                          href={ext.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setMoreDrawerOpen(false)}
                          className="min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-2xl border glass-pill text-[var(--text-primary)] active:scale-[0.97] transition-transform"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <ExtIcon className="w-4 h-4 text-[var(--accent-ink)] shrink-0" />
                            <span className="text-xs font-bold truncate">
                              {ext.href.includes('pano') || ext.href.includes('tv') ? 'TV Pano' : 'Veli Portalı'}
                            </span>
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                        </a>
                      );
                    })}
                  </div>
                )}

                {/* Sleek Utility Actions */}
                <div className="space-y-2 pt-1 border-t border-[var(--border-glass)]">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        hapticTap('light');
                        setMoreDrawerOpen(false);
                        setQrVerifyOpen(true);
                      }}
                      className="min-h-[44px] flex items-center justify-center gap-2 px-3 rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] font-bold text-xs active:scale-[0.97] cursor-pointer transition-transform shadow-sm"
                    >
                      <QrCode className="w-4 h-4 shrink-0" />
                      <span>QR Okut</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        hapticTap('light');
                        setMoreDrawerOpen(false);
                        setOnboardingOpen(true);
                      }}
                      className="min-h-[44px] flex items-center justify-center gap-2 px-3 rounded-2xl border glass-pill text-[var(--text-primary)] font-semibold text-xs active:scale-[0.97] cursor-pointer transition-transform"
                    >
                      <Sparkles className="w-4 h-4 text-[var(--accent-ink)] shrink-0" />
                      <span>Rehber</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        hapticTap('light');
                        navigate('/settings');
                        setMoreDrawerOpen(false);
                      }}
                      className={`col-span-2 min-h-[44px] flex items-center justify-between gap-2 px-3.5 rounded-2xl border text-left active:scale-[0.98] cursor-pointer transition-transform ${
                        location.pathname === '/settings'
                          ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/10 font-bold'
                          : 'glass-pill text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Settings className="w-4 h-4 shrink-0" />
                        <span className="text-xs font-semibold">
                          Ayarlar, Görünüm & Bildirimler
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 opacity-60 shrink-0" />
                    </button>
                  </div>

                  <div className={`grid gap-2 ${currentUser.isSuperAdmin ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {currentUser.isSuperAdmin && (
                      <GlassButton
                        variant="secondary"
                        size="sm"
                        className="w-full"
                        onClick={() => {
                          setMoreDrawerOpen(false);
                          openAdminRoleSelector();
                        }}
                      >
                        <UsersRound className="w-4 h-4" />
                        Görev Değiştir
                      </GlassButton>
                    )}
                    <GlassButton
                      variant="danger"
                      size="sm"
                      className="w-full"
                      onClick={() => {
                        setMoreDrawerOpen(false);
                        logout();
                      }}
                    >
                      <LogOut className="w-4 h-4" />
                      Çıkış Yap
                    </GlassButton>
                  </div>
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

      {/* FLOATING BACK-TO-TOP PILL (Appears cleanly on deep scroll, zero toast collision) */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 12, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 440, damping: 32 }}
            onClick={() => {
              hapticTap('light');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label="Yukarı Çık"
            title="Yukarı Çık"
            className="no-print elite-btn fixed bottom-24 lg:bottom-6 left-4 lg:left-[calc(50%+6rem)] lg:-translate-x-1/2 z-30 min-h-[40px] px-3.5 rounded-full glass-panel-strong border border-[var(--border-strong)] text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
            <span>Yukarı</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* SWIPEABLE SEMANTIC TOASTS (Apple / Linear Toast Craft) */}
      <div className="no-print fixed bottom-24 lg:bottom-6 right-3 sm:right-5 z-[85] flex flex-col gap-2 max-w-xs w-[calc(100%-1.5rem)] sm:w-full pointer-events-none">
        <AnimatePresence mode="popLayout">
          {toasts.map((t) => {
            const tone =
              t.variant === 'danger'
                ? {
                    border: 'border-l-[var(--semantic-danger)]',
                    iconBg: 'bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger)]',
                    Icon: AlertTriangle,
                  }
                : t.variant === 'warning'
                ? {
                    border: 'border-l-[var(--semantic-warning)]',
                    iconBg: 'bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)]',
                    Icon: AlertTriangle,
                  }
                : t.variant === 'success'
                ? {
                    border: 'border-l-[var(--semantic-success)]',
                    iconBg: 'bg-[var(--semantic-success-bg)] text-[var(--semantic-success)]',
                    Icon: CheckCircle2,
                  }
                : {
                    border: 'border-l-[var(--accent-color)]',
                    iconBg: 'bg-[var(--accent-soft)] text-[var(--accent-ink)]',
                    Icon: Info,
                  };
            const ToastIcon = tone.Icon;

            return (
              <motion.div
                key={t.id}
                layout
                drag="x"
                dragConstraints={{ left: 0, right: 140 }}
                dragElastic={{ left: 0.05, right: 0.5 }}
                onDragEnd={(_, info) => {
                  if (info.offset.x > 65 || info.velocity.x > 350) {
                    hapticTap('light');
                    dismissToast(t.id);
                  }
                }}
                initial={{ opacity: 0, y: 18, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 48, scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                onClick={() => {
                  if (t.url) {
                    hapticTap('light');
                    navigate(t.url);
                    dismissToast(t.id);
                  }
                }}
                className={`pointer-events-auto glass-panel-strong rounded-2xl px-3.5 py-3 border-l-4 ${tone.border} flex items-start justify-between gap-2.5 ${
                  t.url ? 'cursor-pointer hover:brightness-105' : 'cursor-grab active:cursor-grabbing'
                }`}
              >
                <div className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${tone.iconBg}`}>
                  <ToastIcon className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[var(--text-primary)] leading-snug">{t.title}</p>
                  {t.description && (
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug line-clamp-2">
                      {t.description}
                    </p>
                  )}
                  {t.url && (
                    <span className="inline-block mt-1 text-[10px] font-bold text-[var(--accent-ink)]">
                      Açmak için dokun →
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    dismissToast(t.id);
                  }}
                  aria-label="Bildirimi Kapat"
                  className="w-7 h-7 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer shrink-0 transition-colors"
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
