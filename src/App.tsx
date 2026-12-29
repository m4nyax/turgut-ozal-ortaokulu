import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { OnboardingModal } from '@/components/onboarding/OnboardingModal';
import { NotificationPromptModal } from '@/components/pwa/NotificationPromptModal';
import { PwaInstallModal } from '@/components/pwa/PwaInstallModal';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { PageSkeleton } from '@/components/ui/GlassUI';
import { SplashScreen } from '@/components/ui/SplashScreen';
import { AppProvider, useApp } from '@/context/AppContext';
import { LoginScreen } from '@/features/auth/LoginScreen';
import { RoleSelectScreen } from '@/features/auth/RoleSelectScreen';

// Route-level code splitting for fast mobile 4G/LTE boot
const DashboardPage = lazy(() =>
  import('@/features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ExamsPage = lazy(() =>
  import('@/features/exams/ExamsPage').then((m) => ({ default: m.ExamsPage }))
);
const PublicExamSchedulePage = lazy(() =>
  import('@/features/exams/PublicExamSchedulePage').then((m) => ({
    default: m.PublicExamSchedulePage,
  }))
);
const AnnouncementsPage = lazy(() =>
  import('@/features/announcements/AnnouncementsPage').then((m) => ({
    default: m.AnnouncementsPage,
  }))
);
const SchedulePage = lazy(() =>
  import('@/features/schedule/SchedulePage').then((m) => ({ default: m.SchedulePage }))
);
const StudentsPage = lazy(() =>
  import('@/features/students/StudentsPage').then((m) => ({ default: m.StudentsPage }))
);
const TasksPage = lazy(() =>
  import('@/features/tasks/TasksPage').then((m) => ({ default: m.TasksPage }))
);
const RequestsPage = lazy(() =>
  import('@/features/requests/RequestsPage').then((m) => ({ default: m.RequestsPage }))
);
const MeetingsPage = lazy(() =>
  import('@/features/meetings/MeetingsPage').then((m) => ({ default: m.MeetingsPage }))
);
const SafetyPage = lazy(() =>
  import('@/features/safety/SafetyPage').then((m) => ({ default: m.SafetyPage }))
);
const DirectoryPage = lazy(() =>
  import('@/features/directory/DirectoryPage').then((m) => ({ default: m.DirectoryPage }))
);
const MessagesPage = lazy(() =>
  import('@/features/messages/MessagesPage').then((m) => ({ default: m.MessagesPage }))
);
const AdminManagementPage = lazy(() =>
  import('@/features/admin/AdminManagementPage').then((m) => ({
    default: m.AdminManagementPage,
  }))
);
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const QrDeepLinkPage = lazy(() =>
  import('@/features/qr/QrDeepLinkPage').then((m) => ({ default: m.QrDeepLinkPage }))
);
const CampusPage = lazy(() =>
  import('@/features/campus/CampusPage').then((m) => ({ default: m.CampusPage }))
);
const LibraryPage = lazy(() =>
  import('@/features/library/LibraryPage').then((m) => ({ default: m.LibraryPage }))
);
const SpecialEdPage = lazy(() =>
  import('@/features/special-ed/SpecialEdPage').then((m) => ({ default: m.SpecialEdPage }))
);
const EkDersPage = lazy(() =>
  import('@/features/ek-ders/EkDersPage').then((m) => ({ default: m.EkDersPage }))
);
const AppointmentsPage = lazy(() =>
  import('@/features/appointments/AppointmentsPage').then((m) => ({ default: m.AppointmentsPage }))
);
const PdrPage = lazy(() =>
  import('@/features/pdr/PdrPage').then((m) => ({ default: m.PdrPage }))
);
const CommitteesPage = lazy(() =>
  import('@/features/committees/CommitteesPage').then((m) => ({ default: m.CommitteesPage }))
);
const PublicTvBoardPage = lazy(() =>
  import('@/features/tv-board/PublicTvBoardPage').then((m) => ({ default: m.PublicTvBoardPage }))
);
const PublicParentPortalPage = lazy(() =>
  import('@/features/parent-portal/PublicParentPortalPage').then((m) => ({
    default: m.PublicParentPortalPage,
  }))
);
const CompliancePage = lazy(() =>
  import('@/features/compliance/CompliancePage').then((m) => ({ default: m.CompliancePage }))
);
const ClassroomToolsPage = lazy(() =>
  import('@/features/classroom-tools/ClassroomToolsPage').then((m) => ({
    default: m.ClassroomToolsPage,
  }))
);

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Beklenmeyen bir ekran hatası oluştu.' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] app-canvas flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-6 text-center space-y-4 shadow-2xl">
            <BrandLogo variant="tile" size="md" className="mx-auto" />
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Ekran Yenilenmesi Gerekiyor
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Uygulama güncellenmiş veya geçici bir bağlantı kesintisi yaşanmış olabilir.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] text-sm font-bold transition-transform active:scale-[0.98]"
            >
              Sayfayı Yenile
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const PageFallback: React.FC = () => <PageSkeleton />;

const AppRoutes: React.FC = () => {
  const { currentUser, authLoading, pendingAdminRoleSelect, preferences, state } = useApp();
  const location = useLocation();

  // Unauthenticated public student/parent exam schedule (/p/:publicCode)
  if (location.pathname.startsWith('/p/')) {
    return (
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/p/:publicCode" element={<PublicExamSchedulePage />} />
          <Route path="/p/*" element={<Navigate to="/p/AKTIF" replace />} />
        </Routes>
      </Suspense>
    );
  }

  // Unauthenticated Corridor / Smartboard Digital TV Board (/pano — Module 7)
  if (location.pathname === '/pano' || location.pathname === '/tv') {
    return (
      <Suspense fallback={<PageFallback />}>
        <PublicTvBoardPage />
      </Suspense>
    );
  }

  // Unauthenticated Read-Only Parent Information Portal (/veli — Module 16)
  if (location.pathname === '/veli') {
    return (
      <Suspense fallback={<PageFallback />}>
        <PublicParentPortalPage />
      </Suspense>
    );
  }

  const isAcademic =
    currentUser?.role === 'principal' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'teacher';
  const canStaffManage = Boolean(
    currentUser &&
      (currentUser.role === 'principal' ||
        (state.rolePermissions[currentUser.role] || []).includes('staff_manage') ||
        (currentUser.extraPermissions || []).includes('staff_manage'))
  );
  const skipSplash = location.pathname.startsWith('/qr/');

  return (
    <>
      {!skipSplash && <SplashScreen reducedMotion={preferences.reducedMotion} />}

      {authLoading ? (
        <div className="min-h-[100dvh] app-canvas flex flex-col items-center justify-center gap-4">
          <BrandLogo variant="tile" size="lg" />
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            Bağlanıyor...
          </p>
        </div>
      ) : pendingAdminRoleSelect ? (
        <>
          <RoleSelectScreen />
          <PwaInstallModal />
        </>
      ) : !currentUser ? (
        <>
          <LoginScreen />
          <PwaInstallModal />
        </>
      ) : (
        <>
          <AppShell>
            <Suspense fallback={<PageFallback />}>
              <div key={location.pathname} className="page-enter">
                <Routes>
                  <Route path="/" element={<DashboardPage />} />
                  <Route path="/qr/:code" element={<QrDeepLinkPage />} />
                  <Route
                    path="/exams"
                    element={isAcademic ? <ExamsPage /> : <Navigate to="/" replace />}
                  />
                  <Route path="/announcements" element={<AnnouncementsPage />} />
                  <Route path="/schedule" element={<SchedulePage />} />
                  <Route
                    path="/students"
                    element={isAcademic ? <StudentsPage /> : <Navigate to="/" replace />}
                  />
                  <Route path="/campus" element={<CampusPage />} />
                  <Route path="/compliance" element={<CompliancePage />} />
                  <Route
                    path="/classroom-tools"
                    element={isAcademic ? <ClassroomToolsPage /> : <Navigate to="/" replace />}
                  />
                  <Route path="/library" element={<LibraryPage />} />
                  <Route path="/special-ed" element={<SpecialEdPage />} />
                  <Route
                    path="/pdr"
                    element={isAcademic ? <PdrPage /> : <Navigate to="/" replace />}
                  />
                  <Route path="/committees" element={<CommitteesPage />} />
                  <Route path="/appointments" element={<AppointmentsPage />} />
                  <Route
                    path="/ek-ders"
                    element={isAcademic ? <EkDersPage /> : <Navigate to="/" replace />}
                  />
                  <Route path="/tasks" element={<TasksPage />} />
                  <Route path="/requests" element={<RequestsPage />} />
                  <Route path="/meetings" element={<MeetingsPage />} />
                  <Route path="/safety" element={<SafetyPage />} />
                  <Route path="/directory" element={<DirectoryPage />} />
                  <Route path="/messages" element={<MessagesPage />} />
                  <Route
                    path="/admin"
                    element={canStaffManage ? <AdminManagementPage /> : <Navigate to="/" replace />}
                  />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </div>
            </Suspense>
          </AppShell>
          <OnboardingModal />
          <NotificationPromptModal />
          <PwaInstallModal />
        </>
      )}
    </>
  );
};

export function App() {
  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <AppProvider>
          <AppRoutes />
        </AppProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  );
}

export default App;
