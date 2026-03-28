import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { FundSummaryCards } from '../components/FundSummaryCards';
import { YearSelector } from '../components/YearSelector';
import { YearlyTable } from '../components/YearlyTable';

export function DashboardPage() {
  const [year, setYear] = useState(new Date().getFullYear());

  const { data: summary } = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: () => api.dashboard.getDashboardSummary(),
  });

  const { data: rows } = useQuery({
    queryKey: ['dashboard', 'yearData', year],
    queryFn: () => api.dashboard.getDashboardData(year),
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-xl font-semibold text-slate-100">Главная</h1>
        <YearSelector year={year} onYearChange={setYear} />
      </div>
      {summary && <FundSummaryCards summary={summary} />}
      {rows && <YearlyTable rows={rows} year={year} />}
    </div>
  );
}
