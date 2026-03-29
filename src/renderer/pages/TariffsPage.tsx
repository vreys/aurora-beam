import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@renderer/lib/api';
import { getErrorMessage } from '@renderer/lib/utils';
import type { BaseTariff } from '@/shared/types';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@renderer/components/ui/tabs';
import { Button } from '@renderer/components/ui/button';
import { Input } from '@renderer/components/ui/input';
import { Label } from '@renderer/components/ui/label';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@renderer/components/ui/table';
import { OverrideForm } from '@renderer/components/OverrideForm';
import { Pencil, X, Check, Trash2 } from 'lucide-react';

function BaseTariffsTab() {
  const today = new Date().toISOString().split('T')[0];
  const queryClient = useQueryClient();

  const [startDate, setStartDate] = useState('');
  const [monthlyAmount, setMonthlyAmount] = useState('');
  const [cleaningCost, setCleaningCost] = useState('');
  const [cleanerName, setCleanerName] = useState('');

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editData, setEditData] = useState({ startDate: '', monthlyAmount: '', cleaningCost: '', cleanerName: '' });

  const { data: tariffs = [], isLoading } = useQuery<BaseTariff[]>({
    queryKey: ['baseTariffs'],
    queryFn: () => api.tariffs.getBaseTariffs(),
  });

  const createMutation = useMutation({
    mutationFn: (data: {
      startDate: string;
      monthlyAmount: number;
      cleaningCost: number;
      cleanerName: string;
    }) => api.tariffs.createBaseTariff(data),
    onSuccess: () => {
      toast.success('Тариф создан');
      void queryClient.invalidateQueries({ queryKey: ['baseTariffs'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setStartDate('');
      setMonthlyAmount('');
      setCleaningCost('');
      setCleanerName('');
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Ошибка при создании тарифа'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: {
      id: number;
      startDate: string;
      monthlyAmount: number;
      cleaningCost: number;
      cleanerName: string;
    }) => api.tariffs.updateBaseTariff(data),
    onSuccess: () => {
      toast.success('Тариф обновлён');
      void queryClient.invalidateQueries({ queryKey: ['baseTariffs'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['payments'] });
      setEditingId(null);
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Ошибка при обновлении тарифа'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.tariffs.deleteBaseTariff(id),
    onSuccess: () => {
      toast.success('Тариф удалён');
      void queryClient.invalidateQueries({ queryKey: ['baseTariffs'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['payments'] });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Ошибка при удалении тарифа'));
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      startDate,
      monthlyAmount: parseFloat(monthlyAmount),
      cleaningCost: parseFloat(cleaningCost),
      cleanerName: cleanerName.trim(),
    });
  };

  const startEditing = (t: BaseTariff) => {
    setEditingId(t.id);
    setEditData({
      startDate: t.startDate,
      monthlyAmount: String(t.monthlyAmount),
      cleaningCost: String(t.cleaningCost),
      cleanerName: t.cleanerName,
    });
  };

  const handleUpdate = () => {
    if (editingId === null) return;
    updateMutation.mutate({
      id: editingId,
      startDate: editData.startDate,
      monthlyAmount: parseFloat(editData.monthlyAmount),
      cleaningCost: parseFloat(editData.cleaningCost),
      cleanerName: editData.cleanerName.trim(),
    });
  };

  const getTariffStatus = (tariff: BaseTariff, index: number): 'future' | 'current' | 'past' => {
    const todayStr = new Date().toISOString().split('T')[0];
    const isFuture = tariff.startDate > todayStr;
    const isCurrent = !isFuture && (index === 0 || tariffs[index - 1]!.startDate > todayStr);
    if (isFuture) return 'future';
    if (isCurrent) return 'current';
    return 'past';
  };

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-5">
        <h2 className="mb-4 text-base font-semibold text-slate-100">Новый базовый тариф</h2>
        <form onSubmit={handleCreate} className="flex flex-wrap gap-4 items-end">
          <div className="space-y-1.5 w-full sm:w-auto">
            <Label htmlFor="tariff-start-date">Дата начала</Label>
            <Input
              id="tariff-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
              className="tabular-nums"
            />
          </div>
          <div className="space-y-1.5 w-full sm:w-auto">
            <Label htmlFor="tariff-monthly-amount">Сумма в месяц (сом)</Label>
            <Input
              id="tariff-monthly-amount"
              type="number"
              min="1"
              step="1"
              value={monthlyAmount}
              onChange={(e) => setMonthlyAmount(e.target.value)}
              placeholder="0"
              required
              className="tabular-nums w-full sm:w-36"
            />
          </div>
          <div className="space-y-1.5 w-full sm:w-auto">
            <Label htmlFor="tariff-cleaning-cost">За 1 уборку (сом)</Label>
            <Input
              id="tariff-cleaning-cost"
              type="number"
              min="1"
              step="1"
              value={cleaningCost}
              onChange={(e) => setCleaningCost(e.target.value)}
              placeholder="0"
              required
              className="tabular-nums w-full sm:w-36"
            />
          </div>
          <div className="space-y-1.5 w-full sm:w-auto">
            <Label htmlFor="tariff-cleaner-name">Уборщица</Label>
            <Input
              id="tariff-cleaner-name"
              type="text"
              value={cleanerName}
              onChange={(e) => setCleanerName(e.target.value)}
              placeholder="Имя"
              required
              className="w-full sm:w-40"
            />
          </div>
          <Button
            type="submit"
            disabled={createMutation.isPending}
            aria-busy={createMutation.isPending}
            className="w-full sm:w-auto"
          >
            {createMutation.isPending ? 'Создание...' : 'Создать'}
          </Button>
        </form>
      </div>

      <div className="rounded-lg border border-slate-700 overflow-hidden">
        <Table aria-label="История тарифов">
          <TableHeader>
            <TableRow>
              <TableHead>Дата начала</TableHead>
              <TableHead>В месяц (сом)</TableHead>
              <TableHead>За уборку (сом)</TableHead>
              <TableHead>Уборщица</TableHead>
              <TableHead>Статус</TableHead>
              <TableHead className="w-20"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-slate-400 py-8">
                  Загрузка...
                </TableCell>
              </TableRow>
            ) : tariffs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-slate-400 py-8">
                  Тарифы ещё не заданы.
                </TableCell>
              </TableRow>
            ) : (
              tariffs.map((t, i) => {
                const status = getTariffStatus(t, i);
                const isEditing = editingId === t.id;

                if (isEditing) {
                  return (
                    <TableRow key={t.id}>
                      <TableCell>
                        <Input
                          type="date"
                          value={editData.startDate}
                          onChange={(e) => setEditData({ ...editData, startDate: e.target.value })}
                          className="tabular-nums h-8 w-36"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min="1"
                          step="1"
                          value={editData.monthlyAmount}
                          onChange={(e) => setEditData({ ...editData, monthlyAmount: e.target.value })}
                          className="tabular-nums h-8 w-24"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min="1"
                          step="1"
                          value={editData.cleaningCost}
                          onChange={(e) => setEditData({ ...editData, cleaningCost: e.target.value })}
                          className="tabular-nums h-8 w-24"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="text"
                          value={editData.cleanerName}
                          onChange={(e) => setEditData({ ...editData, cleanerName: e.target.value })}
                          className="h-8 w-32"
                        />
                      </TableCell>
                      <TableCell></TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <button
                            onClick={handleUpdate}
                            disabled={updateMutation.isPending}
                            className="p-1 rounded text-green-400 hover:bg-green-500/20"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1 rounded text-slate-400 hover:bg-slate-500/20"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                }

                return (
                  <TableRow key={t.id}>
                    <TableCell className="tabular-nums">{t.startDate}</TableCell>
                    <TableCell className="tabular-nums font-medium">{t.monthlyAmount}</TableCell>
                    <TableCell className="tabular-nums">{t.cleaningCost}</TableCell>
                    <TableCell>{t.cleanerName}</TableCell>
                    <TableCell>
                      {status === 'future' && (
                        <span className="inline-flex items-center rounded-full bg-blue-500/15 px-2 py-0.5 text-xs font-medium text-blue-400">
                          Будущий
                        </span>
                      )}
                      {status === 'current' && (
                        <span className="inline-flex items-center rounded-full bg-green-500/15 px-2 py-0.5 text-xs font-medium text-green-400">
                          Текущий
                        </span>
                      )}
                      {status === 'past' && (
                        <span className="inline-flex items-center rounded-full bg-slate-500/15 px-2 py-0.5 text-xs font-medium text-slate-400">
                          Прошлый
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <button
                          onClick={() => startEditing(t)}
                          className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-700"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {status !== 'current' && (
                          <button
                            onClick={() => {
                              if (confirm('Удалить этот тариф?')) {
                                deleteMutation.mutate(t.id);
                              }
                            }}
                            disabled={deleteMutation.isPending}
                            className="p-1 rounded text-slate-400 hover:text-red-400 hover:bg-red-500/20"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export function TariffsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-100">Тарифы</h1>
      <Tabs defaultValue="base">
        <TabsList>
          <TabsTrigger value="base">Базовые тарифы</TabsTrigger>
          <TabsTrigger value="overrides">Индивидуальные</TabsTrigger>
        </TabsList>
        <TabsContent value="base" className="mt-4">
          <BaseTariffsTab />
        </TabsContent>
        <TabsContent value="overrides" className="mt-4">
          <OverrideForm />
        </TabsContent>
      </Tabs>
    </div>
  );
}
