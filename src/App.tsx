import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { PwaInstallModal } from '@/components/pwa/PwaInstallModal';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { AppProvider, useApp } from '@/context/AppContext';
import { AdminManagementPage } from '@/features/admin/AdminManagementPage';
import { AnnouncementsPage } from '@/features/announcements/AnnouncementsPage';
import { LoginScreen } from '@/features/auth/LoginScreen';
import { RoleSelectScreen } from '@/features/auth/RoleSelectScreen';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { DirectoryPage } from '@/features/directory/DirectoryPage';
import { ExamsPage } from '@/features/exams/ExamsPage';
import { MeetingsPage } from '@/features/meetings/MeetingsPage';
import { MessagesPage } from '@/features/messages/MessagesPage';
import { RequestsPage } from '@/features/requests/RequestsPage';
import { SafetyPage } from '@/features/safety/SafetyPage';
import { SchedulePage } from '@/features/schedule/SchedulePage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { TasksPage } from '@/features/tasks/TasksPage';

const AppRoutes: React.FC = () => {
  const { currentUser, authLoading, pendingAdminRoleSelect } = useApp();

  if (authLoading) {
    return (
      <div className="min-h-screen app-canvas flex flex-col items-center justify-center gap-4">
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
        <Routes>
          <Route path="/" element={<DashboardPage />} />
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
