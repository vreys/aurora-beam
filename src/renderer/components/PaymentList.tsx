import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@renderer/lib/api';
import type { PaymentWithApartment } from '@/shared/types';
import { Button } from './ui/button';
import { Input } from './ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

const METHOD_LABELS: Record<string, string> = {
  cash: 'Нал.',
  mbank: 'MBank',
};

type EditState = {
  paymentDate: string;
  amount: string;
  paymentMethod: string;
};

export function PaymentList() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editState, setEditState] = useState<EditState>({
    paymentDate: '',
    amount: '',
    paymentMethod: 'cash',
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const { data: payments = [], isLoading } = useQuery<PaymentWithApartment[]>({
    queryKey: ['payments', 'recent'],
    queryFn: () => api.payments.getRecentPayments() as Promise<PaymentWithApartment[]>,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: unknown }) =>
      api.payments.updatePayment(id, data),
    onSuccess: () => {
      toast.success('Изменения сохранены');
      setEditingId(null);
      void queryClient.invalidateQueries({ queryKey: ['payments'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: unknown) => {
      const message = err instanceof Error ? err.message : 'Ошибка при сохранении';
      toast.error(message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.payments.deletePayment(id),
    onSuccess: () => {
      toast.success('Оплата удалена');
      setConfirmDeleteId(null);
      void queryClient.invalidateQueries({ queryKey: ['payments'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: unknown) => {
      const message = err instanceof Error ? err.message : 'Ошибка при удалении';
      toast.error(message);
      setConfirmDeleteId(null);
    },
  });

  const startEdit = (p: PaymentWithApartment) => {
    setEditingId(p.id);
    setEditState({
      paymentDate: p.paymentDate,
      amount: String(p.amount),
      paymentMethod: p.paymentMethod,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const handleSave = (id: number) => {
    updateMutation.mutate({
      id,
      data: {
        paymentDate: editState.paymentDate,
        amount: parseFloat(editState.amount),
        paymentMethod: editState.paymentMethod,
      },
    });
  };

  const handleConfirmDelete = () => {
    if (confirmDeleteId !== null) {
      deleteMutation.mutate(confirmDeleteId);
    }
  };

  const today = new Date().toISOString().split('T')[0];

  return (
    <>
      <div className="rounded-lg border border-slate-700 bg-slate-800/50 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-700">
          <h2 className="text-base font-semibold text-slate-100">
            Последние оплаты
          </h2>
        </div>

        {isLoading ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Загрузка...
          </div>
        ) : payments.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Оплат пока нет.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" aria-label="Последние оплаты">
              <thead>
                <tr className="border-b border-slate-700 text-xs text-slate-400">
                  <th className="px-4 py-3 text-left font-medium">Дата</th>
                  <th className="px-4 py-3 text-left font-medium">Квартира</th>
                  <th className="px-4 py-3 text-right font-medium">Сумма (сом)</th>
                  <th className="px-4 py-3 text-left font-medium">Метод</th>
                  <th className="px-4 py-3 text-right font-medium">Действия</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) =>
                  editingId === p.id ? (
                    <tr
                      key={p.id}
                      className="border-b border-slate-700/50 bg-slate-700/30"
                    >
                      <td className="px-4 py-2">
                        <Input
                          type="date"
                          value={editState.paymentDate}
                          max={today}
                          onChange={(e) =>
                            setEditState((s) => ({
                              ...s,
                              paymentDate: e.target.value,
                            }))
                          }
                          className="h-8 w-36 tabular-nums"
                          required
                        />
                      </td>
                      <td className="px-4 py-2 text-slate-300">
                        Кв. {p.apartmentNumber}
                      </td>
                      <td className="px-4 py-2">
                        <Input
                          type="number"
                          min="1"
                          step="1"
                          value={editState.amount}
                          onChange={(e) =>
                            setEditState((s) => ({
                              ...s,
                              amount: e.target.value,
                            }))
                          }
                          className="h-8 w-24 tabular-nums text-right"
                          required
                        />
                      </td>
                      <td className="px-4 py-2">
                        <Select
                          value={editState.paymentMethod}
                          onValueChange={(v) =>
                            setEditState((s) => ({ ...s, paymentMethod: v }))
                          }
                        >
                          <SelectTrigger className="h-8 w-28">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="cash">Нал.</SelectItem>
                            <SelectItem value="mbank">MBank</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-4 py-2">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            onClick={() => handleSave(p.id)}
                            disabled={updateMutation.isPending}
                            aria-busy={updateMutation.isPending}
                          >
                            {updateMutation.isPending ? 'Сохр...' : 'Сохранить'}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={cancelEdit}
                          >
                            Отмена
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <tr
                      key={p.id}
                      className="border-b border-slate-700/50 last:border-0 hover:bg-slate-700/20 transition-colors"
                    >
                      <td className="px-4 py-3 tabular-nums text-slate-300">
                        {p.paymentDate}
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        Кв. {p.apartmentNumber}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-right font-medium text-slate-100">
                        {p.amount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-slate-400">
                        {METHOD_LABELS[p.paymentMethod] ?? p.paymentMethod}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => startEdit(p)}
                            aria-label={`Редактировать оплату от ${p.paymentDate}`}
                          >
                            Изменить
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setConfirmDeleteId(p.id)}
                            disabled={deleteMutation.isPending && confirmDeleteId === p.id}
                            aria-label={`Удалить оплату от ${p.paymentDate}`}
                          >
                            Удалить
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog
        open={confirmDeleteId !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteId(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Подтверждение удаления</DialogTitle>
            <DialogDescription>
              Вы уверены, что хотите удалить эту оплату? Это действие нельзя
              отменить.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setConfirmDeleteId(null)}
              disabled={deleteMutation.isPending}
            >
              Отмена
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={deleteMutation.isPending}
              aria-busy={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? 'Удаление...' : 'Удалить'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
