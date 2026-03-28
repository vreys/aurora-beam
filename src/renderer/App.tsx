import { HashRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { ApartmentsPage } from './pages/ApartmentsPage';
import { TariffsPage } from './pages/TariffsPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { CleaningPage } from './pages/CleaningPage';
import { AuditPage } from './pages/AuditPage';

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/apartments" element={<ApartmentsPage />} />
            <Route path="/tariffs" element={<TariffsPage />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="/cleaning" element={<CleaningPage />} />
            <Route path="/audit" element={<AuditPage />} />
          </Route>
        </Routes>
      </HashRouter>
      <Toaster theme="dark" />
    </QueryClientProvider>
  );
}
