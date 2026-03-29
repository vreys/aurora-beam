import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@renderer/lib/api';
import { getErrorMessage } from '@renderer/lib/utils';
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
                <TableHead className="w-24">Номер</TableHead>
                <TableHead>Начальный баланс (сом)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {apartments.map((apt) => (
                <TableRow key={apt.id}>
                  <TableCell className="font-mono font-medium tabular-nums">
                    Кв. {apt.number}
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
    </div>
  );
}
