import type { DashboardSummary } from '@/shared/types';
import { cn } from '@renderer/lib/utils';

function formatNumber(value: number): string {
  return value.toLocaleString('ru-RU');
}

export function FundSummaryCards({ summary }: { summary: DashboardSummary }) {
  const { fundBalance, cleanerBalance, remainingJobs, cleanerName } = summary;

  const cleanerLabel =
    cleanerBalance > 0
      ? `${cleanerName || 'Уборщица'} должна нам`
      : cleanerBalance < 0
        ? `Долг перед ${cleanerName || 'уборщицей'}`
        : `Баланс с ${cleanerName || 'уборщицей'}`;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      {/* Fund Balance */}
      <div className="rounded-lg border border-slate-700 bg-slate-800 p-4">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-1">
          Баланс фонда
        </p>
        <p
          className={cn(
            'text-2xl font-bold tabular-nums',
            fundBalance >= 0 ? 'text-slate-100' : 'text-red-400',
          )}
        >
          {formatNumber(fundBalance)} <span className="text-base font-normal text-slate-400">сом</span>
        </p>
      </div>

      {/* Cleaner Balance */}
      <div className="rounded-lg border border-slate-700 bg-slate-800 p-4">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-1">
          {cleanerLabel}
        </p>
        <p
          className={cn(
            'text-2xl font-bold tabular-nums',
            cleanerBalance > 0
              ? 'text-blue-400'
              : cleanerBalance < 0
                ? 'text-red-400'
                : 'text-slate-100',
          )}
        >
          {formatNumber(Math.abs(cleanerBalance))} <span className="text-base font-normal text-slate-400">сом</span>
        </p>
      </div>

      {/* Remaining Jobs */}
      <div className="rounded-lg border border-slate-700 bg-slate-800 p-4">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-1">
          Осталось уборок
        </p>
        <p className="text-2xl font-bold tabular-nums text-slate-100">{remainingJobs}</p>
      </div>
    </div>
  );
}
