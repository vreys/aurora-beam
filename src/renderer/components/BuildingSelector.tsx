import { cn } from '@renderer/lib/utils';

/**
 * Building floor layout:
 * Floor 9: [24] [25] [26]
 * Floor 8: [21] [22] [23]
 * ...
 * Floor 2: [3]  [4]  [5]
 * Floor 1: [1]  [2]
 */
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

interface BuildingSelectorProps {
  selectedApartment: number | null;
  onSelect: (apartmentNumber: number) => void;
  /** Map of apartment number → apartment id */
  apartmentMap: Map<number, number>;
}

export function BuildingSelector({ selectedApartment, onSelect, apartmentMap }: BuildingSelectorProps) {
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
      <div className="text-xs text-slate-500 text-center mb-2 uppercase tracking-wider">Выберите квартиру</div>
      <div className="space-y-1">
        {FLOORS.map(({ floor, apartments }) => (
          <div key={floor} className="flex items-center gap-1">
            <span className="text-[10px] text-slate-500 w-4 text-right tabular-nums shrink-0">
              {floor}
            </span>
            <div className="flex gap-1 flex-1 justify-center">
              {apartments.map((aptNum) => {
                const isSelected = selectedApartment === aptNum;
                const exists = apartmentMap.has(aptNum);
                return (
                  <button
                    key={aptNum}
                    type="button"
                    onClick={() => exists && onSelect(aptNum)}
                    disabled={!exists}
                    className={cn(
                      'w-10 h-8 rounded text-xs font-medium tabular-nums transition-colors',
                      isSelected
                        ? 'bg-blue-600 text-white ring-1 ring-blue-400'
                        : exists
                          ? 'bg-slate-700 text-slate-300 hover:bg-slate-600 hover:text-slate-100'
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
    </div>
  );
}
