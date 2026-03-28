import { useQuery } from '@tanstack/react-query';
import { api } from '@renderer/lib/api';
import { FundSummaryCards } from '../components/FundSummaryCards';
import { CleanerFormTabs } from '../components/CleanerFormTabs';
import { CleanerTransactionList } from '../components/CleanerTransactionList';
import { CleanerCalendar } from '../components/CleanerCalendar';

export function CleaningPage() {
  const { data: summary } = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: () => api.dashboard.getDashboardSummary(),
  });

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-100 mb-5">Журнал уборки</h1>

      {summary && <FundSummaryCards summary={summary} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <CleanerFormTabs />
        <CleanerTransactionList />
      </div>

      <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-5">
        <h2 className="text-base font-semibold text-slate-100 mb-4">Календарь</h2>
        <CleanerCalendar />
      </div>
    </div>
  );
}
