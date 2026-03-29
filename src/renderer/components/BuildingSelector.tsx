import { cn } from '@renderer/lib/utils';

const FLOORS: { floor: number; apartments: number[] }[] = [
  { floor: 9, apartments: [24, 25, 26] },
  { floor: 8, apartments: [21, 22, 23] },
  { floor: 7, apartments: [18, 19, 20] },
  { floor: 6, apartments: [15, 16, 17] },
  { floor: 5, apartments: [12, 13, 14] },
  { floor: 4, apartments: [9, 10, 11] },
  { floor: 3, apartments: [6, 7, 8] },
  { floor: 2, apartments: [3, 4, 5] },
  { floor: 1, apartments: [1, 2] },
];

export type OverrideStatus = 'none' | 'current' | 'other';

interface BuildingSelectorProps {
  selectedApartment: number | null;
  onSelect: (apartmentNumber: number) => void;
  apartmentMap: Map<number, number>;
  /** Override status per apartment number */
  overrideStatuses?: Map<number, OverrideStatus>;
}

function getBaseStyle(status: OverrideStatus): string {
  switch (status) {
    case 'current':
      return 'bg-emerald-800/60 text-emerald-200 border border-emerald-600/40 hover:bg-emerald-700/60 hover:text-white';
    case 'other':
      return 'bg-amber-900/40 text-amber-300/80 border border-amber-600/30 hover:bg-amber-800/50 hover:text-amber-200';
    default:
      return 'bg-slate-700 text-slate-200 hover:bg-slate-600 hover:text-white';
  }
}

export function BuildingSelector({ selectedApartment, onSelect, apartmentMap, overrideStatuses }: BuildingSelectorProps) {
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-6">
      <div className="text-sm text-slate-400 text-center mb-4 uppercase tracking-wider">
        Выберите квартиру
      </div>
      <div className="space-y-2">
        {FLOORS.map(({ floor, apartments }) => (
          <div key={floor} className="flex items-center gap-3">
            <span className="text-xs text-slate-500 w-6 text-right tabular-nums shrink-0 font-medium">
              {floor}
            </span>
            <div className="flex gap-2 flex-1 justify-center">
              {apartments.map((aptNum) => {
                const isSelected = selectedApartment === aptNum;
                const exists = apartmentMap.has(aptNum);
                const status = overrideStatuses?.get(aptNum) ?? 'none';
                return (
                  <button
                    key={aptNum}
                    type="button"
                    onClick={() => exists && onSelect(aptNum)}
                    disabled={!exists}
                    className={cn(
                      'w-16 h-12 rounded-lg text-sm font-semibold tabular-nums transition-all hover:scale-105',
                      isSelected
                        ? 'bg-blue-600 text-white ring-2 ring-blue-400 shadow-lg shadow-blue-500/20'
                        : exists
                          ? getBaseStyle(status)
                          : 'bg-slate-800 text-slate-600 cursor-not-allowed',
                    )}
                  >
                    {aptNum}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-center gap-5 mt-4 text-[11px] text-slate-500">
        <span className="text-slate-600">этаж</span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-slate-700 inline-block" /> без индивид.
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-emerald-800/60 border border-emerald-600/40 inline-block" /> текущий год
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-amber-900/40 border border-amber-600/30 inline-block" /> другой год
        </span>
      </div>
    </div>
  );
}
