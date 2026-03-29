import { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@renderer/lib/api';
import type { Apartment } from '@/shared/types';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { BuildingSelector } from './BuildingSelector';

const MONTH_NAMES = [
  'Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн',
  'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек',
];

export function OverrideForm() {
  const currentYear = new Date().getFullYear();
  const [selectedAptNum, setSelectedAptNum] = useState<number | null>(null);
  const [year, setYear] = useState(currentYear);
  const [months, setMonths] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: apartments = [] } = useQuery<Apartment[]>({
    queryKey: ['apartments'],
    queryFn: () => api.apartments.getApartments(),
  });

  // Map apartment number → apartment id
  const apartmentMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const a of apartments) {
      map.set(a.number, a.id);
    }
    return map;
  }, [apartments]);

  const apartmentId = selectedAptNum ? apartmentMap.get(selectedAptNum) : undefined;

  useEffect(() => {
    if (!apartmentId) {
      const empty: Record<number, string> = {};
      for (let i = 1; i <= 12; i++) empty[i] = '';
      setMonths(empty);
      return;
    }

    setLoading(true);
    api.tariffs.getOverrides(apartmentId, year)
      .then((override) => {
        const m: Record<number, string> = {};
        for (let i = 1; i <= 12; i++) {
          m[i] = override?.months[i]?.toString() ?? '';
        }
        setMonths(m);
      })
      .catch(() => {
        const empty: Record<number, string> = {};
        for (let i = 1; i <= 12; i++) empty[i] = '';
        setMonths(empty);
        toast.error('Ошибка при загрузке переопределений');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [apartmentId, year]);

  const handleSave = async () => {
    if (!apartmentId) return;
    setSaving(true);
    const parsed: Record<number, number> = {};
    for (let i = 1; i <= 12; i++) {
      const val = parseFloat(months[i] ?? '');
      if (!isNaN(val) && val >= 0) {
        parsed[i] = val;
      }
    }
    try {
      await api.tariffs.saveOverride(apartmentId, year, parsed);
      toast.success('Сохранено');
    } catch {
      toast.error('Ошибка при сохранении');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex gap-5">
      {/* Building selector */}
      <div className="shrink-0">
        <BuildingSelector
          selectedApartment={selectedAptNum}
          onSelect={setSelectedAptNum}
          apartmentMap={apartmentMap}
        />
      </div>

      {/* Month overrides */}
      <div className="flex-1 space-y-4">
        <div className="flex items-end gap-4">
          {selectedAptNum ? (
            <div>
              <span className="text-sm text-slate-400">Квартира </span>
              <span className="text-sm font-medium text-slate-100">{selectedAptNum}</span>
            </div>
          ) : (
            <span className="text-sm text-slate-400">Выберите квартиру на схеме</span>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="override-year">Год</Label>
            <Input
              id="override-year"
              type="number"
              className="w-28 tabular-nums"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              min={2020}
              max={2030}
            />
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-8">
            <span className="text-sm text-slate-400">Загрузка...</span>
          </div>
        ) : (
          <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-5 space-y-4">
            <p className="text-sm text-slate-400">
              Оставьте пустым, чтобы использовать базовый тариф за этот месяц.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {MONTH_NAMES.map((name, idx) => {
                const monthNum = idx + 1;
                const inputId = `override-month-${monthNum}`;
                return (
                  <div key={idx} className="space-y-1.5">
                    <Label htmlFor={inputId} className="text-xs text-slate-400">
                      {name}
                    </Label>
                    <Input
                      id={inputId}
                      type="number"
                      className="tabular-nums"
                      placeholder="базовый"
                      min="0"
                      value={months[monthNum] ?? ''}
                      onChange={(e) =>
                        setMonths((prev) => ({
                          ...prev,
                          [monthNum]: e.target.value,
                        }))
                      }
                      disabled={!apartmentId}
                    />
                  </div>
                );
              })}
            </div>
            <Button
              onClick={handleSave}
              disabled={saving || !apartmentId}
              aria-busy={saving}
            >
              {saving ? 'Сохранение...' : 'Сохранить'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
