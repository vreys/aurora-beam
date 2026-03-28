import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@renderer/lib/api';
import type { CleanerTransaction } from '@/shared/types';
import { Button } from './ui/button';

const MONTH_NAMES = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

const DAY_NAMES = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

/** Monday-based day of week: 0=Mon, 6=Sun */
function getStartDayOfWeek(year: number, month: number) {
  const day = new Date(year, month, 1).getDay();
  return (day + 6) % 7;
}

export function CleanerCalendar() {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());

  const { data: transactions = [] } = useQuery<CleanerTransaction[]>({
    queryKey: ['cleaner', 'transactions'],
    queryFn: () => api.cleaner.getCleanerTransactions(50),
  });

  const filtered = transactions.filter((t) => t.type === 'job' || t.type === 'advance');

  const byDate = new Map<string, CleanerTransaction[]>();
  for (const t of filtered) {
    const existing = byDate.get(t.date);
    if (existing) {
      existing.push(t);
    } else {
      byDate.set(t.date, [t]);
    }
  }

  const daysInMonth = getDaysInMonth(year, month);
  const startDay = getStartDayOfWeek(year, month);

  const goToPrev = () => {
    if (month === 0) {
      setYear(year - 1);
      setMonth(11);
    } else {
      setMonth(month - 1);
    }
  };

  const goToNext = () => {
    if (month === 11) {
      setYear(year + 1);
      setMonth(0);
    } else {
      setMonth(month + 1);
    }
  };

  const goToToday = () => {
    setYear(today.getFullYear());
    setMonth(today.getMonth());
  };

  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const cells: (number | null)[] = [];
  for (let i = 0; i < startDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div>
      {/* Navigation */}
      <div className="flex items-center justify-between mb-4">
        <Button variant="ghost" size="sm" onClick={goToPrev} aria-label="Предыдущий месяц">
          &#8592;
        </Button>
        <div className="flex items-center gap-2">
          <h3 className="text-base font-semibold text-slate-100">
            {MONTH_NAMES[month]} {year}
          </h3>
          <Button variant="outline" size="sm" onClick={goToToday}>
            Сегодня
          </Button>
        </div>
        <Button variant="ghost" size="sm" onClick={goToNext} aria-label="Следующий месяц">
          &#8594;
        </Button>
      </div>

      {/* Legend */}
      <div className="flex gap-4 mb-3 text-xs text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-sm bg-green-700" />
          Уборка
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-sm bg-blue-600" />
          Аванс
        </span>
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 border border-slate-700 rounded-lg overflow-hidden">
        {/* Header */}
        {DAY_NAMES.map((name) => (
          <div
            key={name}
            className="bg-slate-800 text-center text-xs font-semibold py-2 border-b border-slate-700 text-slate-400"
          >
            {name}
          </div>
        ))}

        {/* Day cells */}
        {cells.map((day, i) => {
          if (day === null) {
            return (
              <div
                key={`empty-${i}`}
                className="bg-slate-900/30 border-b border-r border-slate-700/50 min-h-16"
              />
            );
          }

          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const dayTransactions = byDate.get(dateStr) ?? [];
          const isToday = dateStr === todayStr;

          return (
            <div
              key={dateStr}
              className={`border-b border-r border-slate-700/50 min-h-16 p-1 ${
                isToday ? 'bg-blue-950/40' : 'bg-slate-900/20'
              }`}
            >
              <div
                className={`text-xs mb-1 font-medium ${
                  isToday ? 'text-blue-400' : 'text-slate-500'
                }`}
              >
                {day}
              </div>
              <div className="flex flex-col gap-0.5">
                {dayTransactions.map((t) => (
                  <div
                    key={t.id}
                    className={`text-xs rounded px-1 py-0.5 truncate ${
                      t.type === 'job'
                        ? 'bg-green-900/50 text-green-300'
                        : 'bg-blue-900/50 text-blue-300'
                    }`}
                    title={`${t.type === 'job' ? 'Уборка' : 'Аванс'}: ${t.amount} сом${t.note ? ` — ${t.note}` : ''}`}
                  >
                    {t.amount}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
