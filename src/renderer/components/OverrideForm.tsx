import { useState, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@renderer/lib/api';
import type { Apartment } from '@/shared/types';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { BuildingSelector, type OverrideStatus } from './BuildingSelector';

const MONTH_NAMES = [
  'Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн',
  'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек',
];

function OverrideModal({
  apartmentNum,
  apartmentId,
  open,
  onClose,
}: {
  apartmentNum: number;
  apartmentId: number;
  open: boolean;
  onClose: () => void;
}) {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [months, setMonths] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!open) return;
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
        toast.error('Ошибка при загрузке');
      })
      .finally(() => setLoading(false));
  }, [apartmentId, year, open]);

  const handleSave = async () => {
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
      void queryClient.invalidateQueries({ queryKey: ['tariffs', 'allOverrideYears'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Сохранено');
      onClose();
    } catch {
      toast.error('Ошибка при сохранении');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Индивидуальный тариф — Кв. {apartmentNum}</DialogTitle>
        </DialogHeader>

        <div className="flex items-center gap-3 mb-4">
          <Label htmlFor="modal-override-year">Год</Label>
          <Input
            id="modal-override-year"
            type="number"
            className="w-24 tabular-nums"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            min={2020}
            max={2030}
          />
        </div>

        {loading ? (
          <div className="py-8 text-center text-sm text-slate-400">Загрузка...</div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-400">
              Оставьте пустым, чтобы использовать базовый тариф.
            </p>
            <div className="grid grid-cols-4 gap-3">
              {MONTH_NAMES.map((name, idx) => {
                const monthNum = idx + 1;
                return (
                  <div key={idx} className="space-y-1">
                    <Label className="text-xs text-slate-400">{name}</Label>
                    <Input
                      type="number"
                      className="tabular-nums"
                      placeholder="базовый"
                      min="0"
                      value={months[monthNum] ?? ''}
                      onChange={(e) =>
                        setMonths((prev) => ({ ...prev, [monthNum]: e.target.value }))
                      }
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={onClose}>Отмена</Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? 'Сохранение...' : 'Сохранить'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function OverrideForm() {
  const currentYear = new Date().getFullYear();
  const [selectedAptNum, setSelectedAptNum] = useState<number | null>(null);

  const { data: apartments = [] } = useQuery<Apartment[]>({
    queryKey: ['apartments'],
    queryFn: () => api.apartments.getApartments(),
  });

  // Fetch which apartments have overrides and for which years
  const { data: overrideYearsMap } = useQuery<Record<number, number[]>>({
    queryKey: ['tariffs', 'allOverrideYears'],
    queryFn: () => api.tariffs.getAllOverrideYears(),
  });

  const apartmentMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const a of apartments) {
      map.set(a.number, a.id);
    }
    return map;
  }, [apartments]);

  const selectedAptId = selectedAptNum ? apartmentMap.get(selectedAptNum) : undefined;

  // Compute override status per apartment number
  const overrideStatuses = useMemo(() => {
    const statuses = new Map<number, OverrideStatus>();
    if (!overrideYearsMap) return statuses;

    // Build reverse map: apartmentId → apartmentNumber
    const idToNum = new Map<number, number>();
    for (const a of apartments) {
      idToNum.set(a.id, a.number);
    }

    for (const [aptIdStr, years] of Object.entries(overrideYearsMap)) {
      const aptNum = idToNum.get(Number(aptIdStr));
      if (aptNum === undefined) continue;

      if (years.includes(currentYear)) {
        statuses.set(aptNum, 'current');
      } else if (years.length > 0) {
        statuses.set(aptNum, 'other');
      }
    }
    return statuses;
  }, [overrideYearsMap, apartments, currentYear]);

  return (
    <div className="flex justify-center py-6">
      <BuildingSelector
        selectedApartment={selectedAptNum}
        onSelect={setSelectedAptNum}
        apartmentMap={apartmentMap}
        overrideStatuses={overrideStatuses}
      />

      {selectedAptNum && selectedAptId && (
        <OverrideModal
          apartmentNum={selectedAptNum}
          apartmentId={selectedAptId}
          open={true}
          onClose={() => setSelectedAptNum(null)}
        />
      )}
    </div>
  );
}
