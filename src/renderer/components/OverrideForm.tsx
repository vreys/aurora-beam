import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@renderer/lib/api';
import type { Apartment } from '@/shared/types';
import { BuildingSelector, type OverrideStatus } from './BuildingSelector';
import { OverrideModal } from './OverrideModal';

export function OverrideForm() {
  const currentYear = new Date().getFullYear();
  const [selectedAptNum, setSelectedAptNum] = useState<number | null>(null);

  const { data: apartments = [] } = useQuery<Apartment[]>({
    queryKey: ['apartments'],
    queryFn: () => api.apartments.getApartments(),
  });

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

  const overrideStatuses = useMemo(() => {
    const statuses = new Map<number, OverrideStatus>();
    if (!overrideYearsMap) return statuses;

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
