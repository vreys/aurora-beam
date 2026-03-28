import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@renderer/lib/api';
import type { CleanerTransaction } from '@/shared/types';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Input } from './ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from './ui/dialog';

const TYPE_LABELS: Record<string, string> = {
  job: 'Уборка',
  advance: 'Аванс',
  correction: 'Корректировка',
};

type BadgeVariant = 'success' | 'default' | 'secondary';

const TYPE_BADGE_VARIANT: Record<string, BadgeVariant> = {
  job: 'success',
  advance: 'default',
  correction: 'secondary',
};

type EditState = {
  date: string;
  amount: string;
  note: string;
};

export function CleanerTransactionList() {
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editState, setEditState] = useState<EditState>({ date: '', amount: '', note: '' });
  const queryClient = useQueryClient();

  const { data: transactions = [], isLoading } = useQuery<CleanerTransaction[]>({
    queryKey: ['cleaner', 'transactions'],
    queryFn: () => api.cleaner.getCleanerTransactions(50),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: { date: string; amount: number; note: string } }) =>
      api.cleaner.updateCleanerTransaction(id, data),
    onSuccess: () => {
      toast.success('Запись обновлена');
      setEditingId(null);
      void queryClient.invalidateQueries({ queryKey: ['cleaner'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: unknown) => {
      const message = err instanceof Error ? err.message : 'Ошибка при обновлении';
      toast.error(message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.cleaner.deleteCleanerTransaction(id),
    onSuccess: () => {
      toast.success('Запись удалена');
      setConfirmId(null);
      void queryClient.invalidateQueries({ queryKey: ['cleaner'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: unknown) => {
      const message = err instanceof Error ? err.message : 'Ошибка при удалении';
      toast.error(message);
      setConfirmId(null);
    },
  });

  const startEdit = (t: CleanerTransaction) => {
    setEditingId(t.id);
    setEditState({
      date: t.date,
      amount: t.amount.toString(),
      note: t.note,
    });
  };

  const handleSave = (id: number) => {
    updateMutation.mutate({
      id,
      data: {
        date: editState.date,
        amount: parseFloat(editState.amount),
        note: editState.note.trim(),
      },
    });
  };

  const handleDelete = (id: number) => {
    deleteMutation.mutate(id);
  };

  if (isLoading) {
    return (
      <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-8 text-center text-slate-400">
        Загрузка...
      </div>
    );
  }

  return (
    <>
      <div className="rounded-lg border border-slate-700 overflow-hidden">
        <table className="w-full text-sm" aria-label="История операций с уборщицей">
          <thead>
            <tr className="border-b border-slate-700 bg-slate-800">
              <th className="px-4 py-3 text-left font-medium text-slate-400">Дата</th>
              <th className="px-4 py-3 text-left font-medium text-slate-400">Тип</th>
              <th className="px-4 py-3 text-left font-medium text-slate-400">Сумма (сом)</th>
              <th className="px-4 py-3 text-left font-medium text-slate-400">Примечание</th>
              <th className="px-4 py-3 text-left font-medium text-slate-400">Действия</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((t) =>
              editingId === t.id ? (
                <tr key={t.id} className="border-b border-slate-700/50 bg-slate-700/20">
                  <td className="px-4 py-2">
                    <Input
                      type="date"
                      value={editState.date}
                      onChange={(e) => setEditState((s) => ({ ...s, date: e.target.value }))}
                      className="h-8 w-36 tabular-nums"
                      required
                    />
                  </td>
                  <td className="px-4 py-2">
                    <Badge variant={TYPE_BADGE_VARIANT[t.type] ?? 'secondary'}>
                      {TYPE_LABELS[t.type] ?? t.type}
                    </Badge>
                  </td>
                  <td className="px-4 py-2">
                    <Input
                      type="number"
                      step="1"
                      min="0"
                      value={editState.amount}
                      onChange={(e) => setEditState((s) => ({ ...s, amount: e.target.value }))}
                      className="h-8 w-24 tabular-nums"
                      required
                    />
                  </td>
                  <td className="px-4 py-2">
                    <Input
                      type="text"
                      value={editState.note}
                      onChange={(e) => setEditState((s) => ({ ...s, note: e.target.value }))}
                      placeholder="Необязательно"
                      className="h-8"
                    />
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        onClick={() => handleSave(t.id)}
                        disabled={updateMutation.isPending}
                        aria-busy={updateMutation.isPending}
                      >
                        {updateMutation.isPending ? 'Сохранение...' : 'Сохранить'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingId(null)}
                      >
                        Отмена
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : (
                <tr key={t.id} className="border-b border-slate-700/50 hover:bg-slate-700/20 transition-colors">
                  <td className="px-4 py-3 tabular-nums text-slate-300">{t.date}</td>
                  <td className="px-4 py-3">
                    <Badge variant={TYPE_BADGE_VARIANT[t.type] ?? 'secondary'}>
                      {TYPE_LABELS[t.type] ?? t.type}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 tabular-nums font-medium text-slate-100">{t.amount}</td>
                  <td className="px-4 py-3 max-w-xs truncate text-slate-400">{t.note || '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => startEdit(t)}
                      >
                        Изменить
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setConfirmId(t.id)}
                        disabled={deleteMutation.isPending && confirmId === t.id}
                      >
                        Удалить
                      </Button>
                    </div>
                  </td>
                </tr>
              )
            )}
            {transactions.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                  Записей пока нет.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={confirmId !== null} onOpenChange={(open) => { if (!open) setConfirmId(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Подтверждение удаления</DialogTitle>
            <DialogDescription>
              Вы уверены, что хотите удалить эту запись? Это действие нельзя отменить.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmId(null)}>
              Отмена
            </Button>
            <Button
              variant="destructive"
              onClick={() => confirmId !== null && handleDelete(confirmId)}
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
