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

interface BuildingSelectorProps {
  selectedApartment: number | null;
  onSelect: (apartmentNumber: number) => void;
  apartmentMap: Map<number, number>;
}

export function BuildingSelector({ selectedApartment, onSelect, apartmentMap }: BuildingSelectorProps) {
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
                return (
                  <button
                    key={aptNum}
                    type="button"
                    onClick={() => exists && onSelect(aptNum)}
                    disabled={!exists}
                    className={cn(
                      'w-16 h-12 rounded-lg text-sm font-semibold tabular-nums transition-all',
                      isSelected
                        ? 'bg-blue-600 text-white ring-2 ring-blue-400 shadow-lg shadow-blue-500/20'
                        : exists
                          ? 'bg-slate-700 text-slate-200 hover:bg-slate-600 hover:text-white hover:scale-105'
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
      <div className="text-[10px] text-slate-600 text-center mt-3">этаж</div>
    </div>
  );
}
