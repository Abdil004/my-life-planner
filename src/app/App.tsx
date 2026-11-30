import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppStoreProvider, useStore } from '@/store/AppStore';
import { PWAProvider } from './pwa';
import { Landing } from '@/pages/Landing';
import { ConfirmProvider } from '@/components/ui';
import { TaskEditorProvider } from '@/components/TaskForm';
import { Layout } from './Layout';
import { Dashboard } from '@/pages/Dashboard';
import { CalendarPage } from '@/pages/Calendar';
import { TasksPage } from '@/pages/Tasks';
import { GoalsPage } from '@/pages/Goals';
import { HabitsPage } from '@/pages/Habits';
import { ProjectsPage } from '@/pages/Projects';
import { FinancePage } from '@/pages/Finance';
import { BusinessPage } from '@/pages/Business';
import { NotesPage } from '@/pages/Notes';
import { AnalyticsPage } from '@/pages/Analytics';
import { ArchivePage } from '@/pages/Archive';
import { SettingsPage } from '@/pages/Settings';

export function App() {
  return (
    <AppStoreProvider>
      <PWAProvider>
        <ConfirmProvider>
          <HashRouter>
            <TaskEditorProvider>
              <Gate />
            </TaskEditorProvider>
          </HashRouter>
        </ConfirmProvider>
      </PWAProvider>
    </AppStoreProvider>
  );
}

/** Новый пользователь сначала видит приветственную страницу и знакомство. */
function Gate() {
  const { data } = useStore();
  if (!data.settings.onboarded) return <Landing />;
  return (
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<Dashboard />} />
                <Route path="calendar" element={<CalendarPage />} />
                <Route path="tasks" element={<TasksPage />} />
                <Route path="goals" element={<GoalsPage />} />
                <Route path="habits" element={<HabitsPage />} />
                <Route path="projects" element={<ProjectsPage />} />
                <Route path="finance" element={<FinancePage />} />
                <Route path="business" element={<BusinessPage />} />
                <Route path="notes" element={<NotesPage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="archive" element={<ArchivePage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
  );
}
