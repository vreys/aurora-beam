import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@renderer/lib/api';
import { cn } from '@renderer/lib/utils';
import type { Apartment } from '@/shared/types';
import { InitialBalanceInput } from '@renderer/components/InitialBalanceInput';
import { Upload } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@renderer/components/ui/table';

export function ApartmentsPage() {
  const queryClient = useQueryClient();

  const { data: apartments = [], isLoading } = useQuery<Apartment[]>({
    queryKey: ['apartments'],
    queryFn: () => api.apartments.getApartments(),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) =>
      api.apartments.toggleApartment(id, isActive),
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['apartments'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(
        variables.isActive ? 'Квартира активирована' : 'Квартира деактивирована',
      );
    },
    onError: () => {
      toast.error('Ошибка при изменении статуса квартиры');
    },
  });

  const balanceMutation = useMutation({
    mutationFn: ({ id, amount }: { id: number; amount: number }) =>
      api.apartments.setInitialBalance(id, amount),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['apartments'] });
      void queryClient.invalidateQueries({ queryKey: ['payments'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Начальный баланс сохранён');
    },
    onError: () => {
      toast.error('Ошибка при сохранении начального баланса');
    },
  });

  const activeCount = apartments.filter((a) => a.isActive).length;
  const totalCount = apartments.length;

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
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleImportDatabase}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-600 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700 hover:text-slate-100 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            Импорт БД
          </button>
          {!isLoading && totalCount > 0 && (
            <span className="text-sm text-slate-400" role="status" aria-live="polite">
              Активных:{' '}
              <span className="font-medium text-slate-200">{activeCount}</span> из{' '}
              <span className="font-medium text-slate-200">{totalCount}</span>
            </span>
          )}
        </div>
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
                <TableHead className="w-24">Номер</TableHead>
                <TableHead className="w-36">Статус</TableHead>
                <TableHead className="w-44">Начальный баланс (сом)</TableHead>
                <TableHead className="w-36">Действие</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {apartments.map((apt) => (
                <ApartmentRow
                  key={apt.id}
                  apartment={apt}
                  onToggle={(id, isActive) =>
                    toggleMutation.mutate({ id, isActive })
                  }
                  isToggling={
                    toggleMutation.isPending &&
                    toggleMutation.variables?.id === apt.id
                  }
                  onSaveBalance={(id, amount) =>
                    balanceMutation.mutate({ id, amount })
                  }
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

interface ApartmentRowProps {
  apartment: Apartment;
  onToggle: (id: number, isActive: boolean) => void;
  isToggling: boolean;
  onSaveBalance: (id: number, amount: number) => void;
}

function ApartmentRow({
  apartment,
  onToggle,
  isToggling,
  onSaveBalance,
}: ApartmentRowProps) {
  return (
    <TableRow>
      <TableCell className="font-mono font-medium tabular-nums">
        Кв. {apartment.number}
      </TableCell>

      <TableCell>
        <StatusBadge isActive={apartment.isActive} />
      </TableCell>

      <TableCell>
        <InitialBalanceInput
          apartmentId={apartment.id}
          currentBalance={apartment.initialBalance ?? 0}
          onSave={(amount) => onSaveBalance(apartment.id, amount)}
        />
      </TableCell>

      <TableCell>
        <button
          type="button"
          onClick={() => onToggle(apartment.id, !apartment.isActive)}
          disabled={isToggling}
          aria-label={`${apartment.isActive ? 'Деактивировать' : 'Активировать'} квартиру ${apartment.number}`}
          className={cn(
            'inline-flex h-8 items-center justify-center rounded-md border px-3 text-xs font-medium',
            'transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-300',
            'disabled:pointer-events-none disabled:opacity-50',
            apartment.isActive
              ? 'border-slate-600 bg-transparent text-slate-300 hover:bg-slate-700 hover:text-slate-100'
              : 'border-emerald-700 bg-emerald-700/20 text-emerald-400 hover:bg-emerald-700/40 hover:text-emerald-300',
          )}
        >
          {isToggling
            ? '...'
            : apartment.isActive
              ? 'Деактивировать'
              : 'Активировать'}
        </button>
      </TableCell>
    </TableRow>
  );
}

function StatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
        isActive
          ? 'bg-emerald-900/40 text-emerald-400'
          : 'bg-slate-700/60 text-slate-500',
      )}
      aria-label={isActive ? 'Активна' : 'Неактивна'}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          isActive ? 'bg-emerald-400' : 'bg-slate-500',
        )}
        aria-hidden="true"
      />
      {isActive ? 'Активна' : 'Неактивна'}
    </span>
  );
}
