import { ChevronLeft, ChevronRight } from 'lucide-react';

export function YearSelector({
  year,
  onYearChange,
}: {
  year: number;
  onYearChange: (year: number) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => onYearChange(year - 1)}
        className="flex items-center justify-center w-8 h-8 bg-gray-800 border border-gray-700 text-gray-400 hover:text-gray-200 rounded-lg transition-colors"
        aria-label="Предыдущий год"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <span className="min-w-[4rem] text-center text-slate-100 font-semibold tabular-nums select-none">
        {year}
      </span>

      <button
        type="button"
        onClick={() => onYearChange(year + 1)}
        className="flex items-center justify-center w-8 h-8 bg-gray-800 border border-gray-700 text-gray-400 hover:text-gray-200 rounded-lg transition-colors"
        aria-label="Следующий год"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}
