import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { PwaInstallModal } from '@/components/pwa/PwaInstallModal';
import { BrandLogo } from '@/components/ui/BrandLogo';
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

const PageFallback: React.FC = () => (
  <div className="py-16 flex flex-col items-center justify-center gap-3">
    <BrandLogo variant="mark" size="md" />
    <p className="text-xs font-semibold text-[var(--text-secondary)]">Yükleniyor...</p>
  </div>
);

const AppRoutes: React.FC = () => {
  const { currentUser, authLoading, pendingAdminRoleSelect } = useApp();
  const location = useLocation();

  // Unauthenticated public student/parent exam schedule (/p/:publicCode)
  if (location.pathname.startsWith('/p/')) {
    return (
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/p/:publicCode" element={<PublicExamSchedulePage />} />
        </Routes>
      </Suspense>
    );
  }

  if (authLoading) {
    return (
      <div className="min-h-[100dvh] app-canvas flex flex-col items-center justify-center gap-4">
        <BrandLogo variant="mark" size="lg" />
        <p className="text-xs font-semibold text-[var(--text-secondary)]">
          Bağlanıyor...
        </p>
      </div>
    );
  }

  if (pendingAdminRoleSelect) {
    return (
      <>
        <RoleSelectScreen />
        <PwaInstallModal />
      </>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginScreen />
        <PwaInstallModal />
      </>
    );
  }

  return (
    <>
      <AppShell>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/qr/:code" element={<QrDeepLinkPage />} />
            <Route path="/exams" element={<ExamsPage />} />
            <Route path="/announcements" element={<AnnouncementsPage />} />
            <Route path="/schedule" element={<SchedulePage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/requests" element={<RequestsPage />} />
            <Route path="/meetings" element={<MeetingsPage />} />
            <Route path="/safety" element={<SafetyPage />} />
            <Route path="/directory" element={<DirectoryPage />} />
            <Route path="/messages" element={<MessagesPage />} />
            <Route path="/admin" element={<AdminManagementPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AppShell>
      <PwaInstallModal />
    </>
  );
};

export function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </BrowserRouter>
  );
}

export default App;
