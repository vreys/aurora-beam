import type { DashboardSummary } from '@/shared/types';
import { cn } from '@renderer/lib/utils';

function formatNumber(value: number): string {
  return value.toLocaleString('ru-RU');
}

export function FundSummaryCards({ summary }: { summary: DashboardSummary }) {
  const { fundBalance, cleanerBalance, remainingJobs, cleanerName } = summary;

  const cleanerCardClass =
    cleanerBalance > 0
      ? 'bg-blue-950/50 border border-blue-500/20'
      : cleanerBalance < 0
        ? 'bg-red-950/50 border border-red-500/20'
        : 'bg-green-950/50 border border-green-500/20';

  const cleanerValueClass =
    cleanerBalance > 0
      ? 'text-blue-300'
      : cleanerBalance < 0
        ? 'text-red-400'
        : 'text-green-400';

  const cleanerLabelClass =
    cleanerBalance > 0
      ? 'text-blue-400'
      : cleanerBalance < 0
        ? 'text-red-400'
        : 'text-green-400';

  const cleanerLabel =
    cleanerBalance > 0
      ? `${cleanerName || 'Уборщица'} должна нам`
      : cleanerBalance < 0
        ? `Долг перед ${cleanerName || 'уборщицей'}`
        : `Баланс с ${cleanerName || 'уборщицей'}`;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      {/* Fund Balance */}
      <div className="bg-blue-950/50 border border-blue-500/20 rounded-xl p-4">
        <p className="text-sm text-blue-400 mb-1">Баланс фонда</p>
        <p
          className={cn(
            'text-2xl font-bold tabular-nums',
            fundBalance >= 0 ? 'text-white' : 'text-red-400',
          )}
        >
          {formatNumber(fundBalance)} сом
        </p>
      </div>

      {/* Cleaner Balance */}
      <div className={cn(cleanerCardClass, 'rounded-xl p-4')}>
        <p className={cn('text-sm mb-1', cleanerLabelClass)}>{cleanerLabel}</p>
        <p className={cn('text-2xl font-bold tabular-nums', cleanerValueClass)}>
          {formatNumber(Math.abs(cleanerBalance))} сом
        </p>
      </div>

      {/* Remaining Jobs */}
      <div className="bg-purple-950/50 border border-purple-500/20 rounded-xl p-4">
        <p className="text-sm text-purple-400 mb-1">Осталось уборок</p>
        <p className="text-2xl font-bold tabular-nums text-white">{remainingJobs}</p>
      </div>
    </div>
  );
}
