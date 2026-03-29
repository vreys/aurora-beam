import { useState } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { CleaningPage } from './pages/CleaningPage';
import { SettingsPage } from './pages/SettingsPage';
import { AuditPage } from './pages/AuditPage';
import { SetupPage } from './pages/SetupPage';
import { api } from './lib/api';

const queryClient = new QueryClient();

function AppContent() {
  const [setupDone, setSetupDone] = useState(false);

  const { data: config, isLoading } = useQuery({
    queryKey: ['sync', 'config'],
    queryFn: () => api.sync.getConfig() as Promise<{ syncFolderPath: string | null; configExists: boolean }>,
  });

  if (isLoading) {
    return <div className="flex h-screen items-center justify-center bg-slate-900 text-slate-500">Загрузка...</div>;
  }

  // Show setup if config doesn't exist yet and user hasn't completed setup this session
  if (!setupDone && config && !config.configExists) {
    return <SetupPage onComplete={() => setSetupDone(true)} />;
  }

  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/cleaning" element={<CleaningPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/audit" element={<AuditPage />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
      <Toaster theme="dark" />
    </QueryClientProvider>
  );
}
