import type { DashboardRow } from '@/shared/types';
import { cn } from '@renderer/lib/utils';

const MONTH_HEADERS = [
  'Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн',
  'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек',
];

function getCellClass(paid: number, required: number | null, isPast: boolean): string {
  if (required === null) return 'bg-slate-800 border border-slate-700 text-slate-500';
  if (paid >= required) return 'bg-green-900/60 text-green-300';
  if (paid > 0) return 'bg-yellow-900/60 text-yellow-300';
  if (isPast) return 'bg-red-900/60 text-red-400';
  return 'bg-slate-800 border border-slate-700 text-slate-500';
}

function getStatusLabel(paid: number, required: number | null, isPast: boolean): string {
  if (required === null) return 'Нет тарифа';
  if (paid >= required) return 'Оплачено';
  if (paid > 0) return 'Частично оплачено';
  if (isPast) return 'Не оплачено';
  return 'Предстоит';
}

export function YearlyTable({ rows, year }: { rows: DashboardRow[]; year: number }) {
  const now = new Date();
  const currentMonth =
    now.getFullYear() === year
      ? now.getMonth() + 1
      : now.getFullYear() > year
        ? 13
        : 0;

  const colTotals: number[] = new Array(12).fill(0);
  let grandTotalPaid = 0;
  let grandTotalDebt = 0;

  for (const row of rows) {
    for (let m = 1; m <= 12; m++) {
      colTotals[m - 1] += row.months[m].paid;
    }
    grandTotalPaid += row.totalPaid;
    grandTotalDebt += row.debtToDate;
  }

  return (
    <div>
      {/* Print-only header elements */}
      <div className="hidden print:block mb-4">
        <div className="print-header text-lg font-bold text-slate-900">
          Отчёт за {year} год
        </div>
        <div className="print-date text-sm text-slate-600">
          {new Date().toLocaleDateString('ru-RU')}
        </div>
      </div>

      <div className="rounded-xl border border-slate-700/60 bg-slate-800/30 overflow-hidden">
        <div className="overflow-x-auto">
          <table
            className="w-full text-sm"
            aria-label={`Сводка взносов за ${year} год`}
          >
            <thead>
              <tr className="border-b border-slate-700">
                <th className="sticky left-0 z-10 bg-slate-800 text-left px-3 py-2.5 text-slate-400 font-semibold text-xs uppercase tracking-wide min-w-[3rem]">
                  Кв.
                </th>
                {MONTH_HEADERS.map((m, i) => (
                  <th
                    key={m}
                    className={cn(
                      'text-center px-2 py-2.5 text-slate-400 font-semibold text-xs uppercase tracking-wide min-w-[4.5rem]',
                      i + 1 === currentMonth
                        ? 'bg-slate-700/60 text-slate-200'
                        : 'bg-slate-800',
                    )}
                  >
                    {m}
                  </th>
                ))}
                <th className="text-center px-3 py-2.5 bg-slate-800 text-slate-400 font-semibold text-xs uppercase tracking-wide min-w-[4rem]">
                  Итого
                </th>
                <th className="text-center px-3 py-2.5 bg-slate-800 text-slate-400 font-semibold text-xs uppercase tracking-wide min-w-[4rem]">
                  Долг
                </th>
              </tr>
            </thead>

            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.apartmentId}
                  className="border-b border-slate-700/50 hover:bg-slate-700/20 transition-colors"
                >
                  <th className="sticky left-0 z-10 bg-slate-800/80 text-left px-3 py-2 font-mono tabular-nums font-semibold text-slate-200 text-sm">
                    {row.apartmentNumber}
                  </th>

                  {Array.from({ length: 12 }, (_, i) => {
                    const m = i + 1;
                    const cell = row.months[m];
                    const isPast = m < currentMonth;
                    const statusLabel = getStatusLabel(cell.paid, cell.required, isPast);
                    const isCurrentMonth = m === currentMonth;

                    return (
                      <td
                        key={m}
                        className={cn(
                          'text-center text-xs tabular-nums px-1 py-1.5',
                          getCellClass(cell.paid, cell.required, isPast),
                          isCurrentMonth && 'ring-1 ring-inset ring-slate-500',
                        )}
                        title={`Кв. ${row.apartmentNumber}, ${MONTH_HEADERS[i]} ${year}: ${statusLabel}`}
                        aria-label={`${statusLabel}: ${cell.paid} из ${cell.required ?? 0}`}
                      >
                        {cell.required !== null ? (
                          <span>
                            <span className="font-medium">{cell.paid}</span>
                            <span className="opacity-50">/{cell.required}</span>
                          </span>
                        ) : (
                          <span>—</span>
                        )}
                      </td>
                    );
                  })}

                  <td className="text-center text-xs font-semibold tabular-nums px-3 py-1.5 text-slate-200">
                    {row.totalPaid}
                  </td>
                  <td
                    className={cn(
                      'text-center text-xs font-semibold tabular-nums px-3 py-1.5',
                      row.debtToDate > 0 ? 'text-red-400' : 'text-green-400',
                    )}
                  >
                    {row.debtToDate > 0 ? row.debtToDate : 0}
                  </td>
                </tr>
              ))}
            </tbody>

            <tfoot>
              <tr className="border-t border-slate-600 bg-slate-800/60">
                <th className="sticky left-0 z-10 bg-slate-800 text-left px-3 py-2.5 text-slate-300 font-semibold text-xs">
                  Всего
                </th>
                {colTotals.map((total, i) => (
                  <td
                    key={i}
                    className="text-center text-xs font-semibold tabular-nums px-1 py-2.5 text-slate-300 bg-slate-800/60"
                  >
                    {total}
                  </td>
                ))}
                <td className="text-center text-xs font-bold tabular-nums px-3 py-2.5 text-slate-200 bg-slate-800/60">
                  {grandTotalPaid}
                </td>
                <td
                  className={cn(
                    'text-center text-xs font-bold tabular-nums px-3 py-2.5 bg-slate-800/60',
                    grandTotalDebt > 0 ? 'text-red-400' : 'text-green-400',
                  )}
                >
                  {grandTotalDebt > 0 ? grandTotalDebt : 0}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
