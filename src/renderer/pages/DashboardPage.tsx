import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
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
      <div className="flex items-center justify-between mb-5 no-print">
        <h1 className="text-xl font-semibold text-slate-100">Главная</h1>
        <div className="flex items-center gap-2">
          <YearSelector year={year} onYearChange={setYear} />
          <button
            onClick={() => api.data.exportPdf()}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 transition-colors"
            title="Экспорт в PDF"
          >
            <Download size={15} />
            PDF
          </button>
          <button
            onClick={() => api.data.print()}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 transition-colors"
            title="Печать"
          >
            <Printer size={15} />
            Печать
          </button>
        </div>
      </div>
      {summary && <FundSummaryCards summary={summary} />}
      {rows && <YearlyTable rows={rows} year={year} />}
    </div>
  );
}
