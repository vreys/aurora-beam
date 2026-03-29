import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@renderer/lib/api';
import { getErrorMessage } from '@renderer/lib/utils';
import { formatPhone, applyPhoneMask, normalizePhone, validatePhone } from '@renderer/lib/phone';
import type { Apartment } from '@/shared/types';
import { InitialBalanceInput } from '@renderer/components/InitialBalanceInput';
import { Upload } from 'lucide-react';
import { OverrideModal } from '@renderer/components/OverrideModal';
import { Input } from '@renderer/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@renderer/components/ui/table';

function InlineTextInput({
  value,
  placeholder,
  onSave,
}: {
  value: string;
  placeholder: string;
  onSave: (val: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const commit = () => {
    setEditing(false);
    if (draft.trim() !== value) {
      onSave(draft.trim());
    }
  };

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => { setDraft(value); setEditing(true); }}
        className="text-left text-sm text-slate-300 hover:text-slate-100 min-w-[60px] min-h-[28px] rounded px-1 -mx-1 hover:bg-slate-700/50 transition-colors"
      >
        {value || <span className="text-slate-500">{placeholder}</span>}
      </button>
    );
  }

  return (
    <Input
      autoFocus
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') { setDraft(value); setEditing(false); }
      }}
      placeholder={placeholder}
      className="h-7 text-sm"
    />
  );
}

function InlinePhoneInput({
  value,
  onSave,
}: {
  value: string;
  onSave: (normalized: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const startEditing = () => {
    if (value && value.startsWith('996') && value.length === 12) {
      // KG number: show as internal 0XXX XXX XXX
      setDraft(applyPhoneMask('0' + value.slice(3)));
    } else if (value) {
      // Any international: show as +digits
      setDraft(applyPhoneMask('+' + value));
    } else {
      setDraft('');
    }
    setError(null);
    setEditing(true);
  };

  const commit = () => {
    const validationError = validatePhone(draft);
    if (validationError) {
      setError(validationError);
      return;
    }
    const normalized = normalizePhone(draft);
    setEditing(false);
    setError(null);
    if (normalized !== null && normalized !== value) {
      onSave(normalized);
    }
  };

  if (!editing) {
    return (
      <button
        type="button"
        onClick={startEditing}
        className="text-left text-sm text-slate-300 hover:text-slate-100 min-w-[60px] min-h-[28px] rounded px-1 -mx-1 hover:bg-slate-700/50 transition-colors tabular-nums"
      >
        {value ? formatPhone(value) : <span className="text-slate-500">Телефон</span>}
      </button>
    );
  }

  return (
    <div>
      <Input
        autoFocus
        value={draft}
        onChange={(e) => {
          setDraft(applyPhoneMask(e.target.value));
          if (error) setError(null);
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') { setEditing(false); setError(null); }
        }}
        placeholder="0555 111 222"
        className={`h-7 text-sm tabular-nums ${error ? 'border-red-500' : ''}`}
      />
      {error && (
        <p className="text-xs text-red-400 mt-0.5">{error}</p>
      )}
    </div>
  );
}

export function ApartmentsPage() {
  const queryClient = useQueryClient();

  const currentYear = new Date().getFullYear();
  const [overrideApt, setOverrideApt] = useState<{ id: number; number: number } | null>(null);

  const { data: apartments = [], isLoading } = useQuery<Apartment[]>({
    queryKey: ['apartments'],
    queryFn: () => api.apartments.getApartments(),
  });

  const { data: overrideYearsMap } = useQuery<Record<number, number[]>>({
    queryKey: ['tariffs', 'allOverrideYears'],
    queryFn: () => api.tariffs.getAllOverrideYears(),
  });

  const hasCurrentOverride = (aptId: number): boolean => {
    const years = overrideYearsMap?.[aptId];
    return years?.includes(currentYear) ?? false;
  };

  const balanceMutation = useMutation({
    mutationFn: ({ id, amount }: { id: number; amount: number }) =>
      api.apartments.setInitialBalance(id, amount),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['apartments'] });
      void queryClient.invalidateQueries({ queryKey: ['payments'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Начальный баланс сохранён');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Ошибка при сохранении начального баланса'));
    },
  });

  const infoMutation = useMutation({
    mutationFn: (data: { id: number; residentName: string; phone: string; notes: string }) =>
      api.apartments.updateInfo(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['apartments'] });
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Ошибка при сохранении'));
    },
  });

  const updateField = (apt: Apartment, field: 'residentName' | 'phone' | 'notes', value: string) => {
    infoMutation.mutate({
      id: apt.id,
      residentName: field === 'residentName' ? value : apt.residentName,
      phone: field === 'phone' ? value : apt.phone,
      notes: field === 'notes' ? value : apt.notes,
      residentType: apt.residentType,
    });
  };

  const cycleResidentType = (apt: Apartment) => {
    const next = apt.residentType === null ? 'owner'
      : apt.residentType === 'owner' ? 'renter'
      : null;
    infoMutation.mutate({
      id: apt.id,
      residentName: apt.residentName,
      phone: apt.phone,
      notes: apt.notes,
      residentType: next,
    });
  };

  const residentTypeLabel = (type: string | null): string => {
    if (type === 'owner') return 'собственник';
    if (type === 'renter') return 'арендатор';
    return 'н/д';
  };

  const residentTypeClass = (type: string | null): string => {
    if (type === 'owner') return 'text-blue-400 bg-blue-900/30 hover:bg-blue-900/50';
    if (type === 'renter') return 'text-amber-400 bg-amber-900/30 hover:bg-amber-900/50';
    return 'text-slate-500 hover:text-slate-300 hover:bg-slate-700';
  };

  const getFloor = (aptNumber: number): number => {
    if (aptNumber <= 2) return 1;
    return Math.ceil((aptNumber - 2) / 3) + 1;
  };

  const handleImportDatabase = async () => {
    try {
      const result = await api.dialogs.showOpenDialog();
      if (result.canceled || !result.filePaths?.[0]) return;

      const importResult = await api.data.importDatabase(result.filePaths[0]);
      if (importResult?.error) {
        toast.error(importResult.error.message);
        return;
      }
      toast.success('База данных импортирована. Перезапустите приложение.');
    } catch (err) {
      toast.error('Ошибка при импорте базы данных');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-100">Квартиры</h1>
        <button
          type="button"
          onClick={handleImportDatabase}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-600 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700 hover:text-slate-100 transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          Импорт БД
        </button>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-sm text-slate-500" role="status">
          Загрузка...
        </div>
      ) : (
        <div className="rounded-lg border border-slate-700 bg-slate-800/50">
          <Table aria-label="Список квартир">
            <TableHeader>
              <TableRow>
                <TableHead className="w-20 whitespace-nowrap">Номер</TableHead>
                <TableHead className="w-14">Этаж</TableHead>
                <TableHead className="w-36">Тариф</TableHead>
                <TableHead className="w-40">Жилец</TableHead>
                <TableHead className="w-28">Статус</TableHead>
                <TableHead className="w-44">Телефон</TableHead>
                <TableHead>Заметки</TableHead>
                <TableHead className="w-36">Нач. баланс (сом)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {apartments.map((apt) => (
                <TableRow key={apt.id}>
                  <TableCell className="font-mono font-medium tabular-nums whitespace-nowrap">
                    Кв. {apt.number}
                  </TableCell>
                  <TableCell className="text-slate-400 tabular-nums">
                    {getFloor(apt.number)}
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => setOverrideApt({ id: apt.id, number: apt.number })}
                      className={`text-xs font-medium rounded px-2 py-1 transition-colors ${
                        hasCurrentOverride(apt.id)
                          ? 'text-emerald-400 bg-emerald-900/30 hover:bg-emerald-900/50'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      {hasCurrentOverride(apt.id) ? 'индивидуальный' : 'базовый'}
                    </button>
                  </TableCell>
                  <TableCell>
                    <InlineTextInput
                      value={apt.residentName}
                      placeholder="Имя"
                      onSave={(v) => updateField(apt, 'residentName', v)}
                    />
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => cycleResidentType(apt)}
                      className={`text-xs font-medium rounded px-2 py-1 transition-colors ${residentTypeClass(apt.residentType)}`}
                    >
                      {residentTypeLabel(apt.residentType)}
                    </button>
                  </TableCell>
                  <TableCell>
                    <InlinePhoneInput
                      value={apt.phone}
                      onSave={(v) => updateField(apt, 'phone', v)}
                    />
                  </TableCell>
                  <TableCell>
                    <InlineTextInput
                      value={apt.notes}
                      placeholder="Заметки"
                      onSave={(v) => updateField(apt, 'notes', v)}
                    />
                  </TableCell>
                  <TableCell>
                    <InitialBalanceInput
                      apartmentId={apt.id}
                      currentBalance={apt.initialBalance ?? 0}
                      onSave={(amount) =>
                        balanceMutation.mutate({ id: apt.id, amount })
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {overrideApt && (
        <OverrideModal
          apartmentNum={overrideApt.number}
          apartmentId={overrideApt.id}
          open={true}
          onClose={() => setOverrideApt(null)}
        />
      )}
    </div>
  );
}
