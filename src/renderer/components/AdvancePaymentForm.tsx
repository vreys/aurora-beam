import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@renderer/lib/api';
import { getErrorMessage } from '@renderer/lib/utils';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

export function AdvancePaymentForm() {
  const today = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (data: { date: string; amount: number; note: string }) =>
      api.cleaner.addAdvance(data),
    onSuccess: () => {
      toast.success('Аванс записан');
      setAmount('');
      setNote('');
      void queryClient.invalidateQueries({ queryKey: ['cleaner'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: unknown) => {
      toast.error(getErrorMessage(err, 'Ошибка при сохранении'));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate({
      date,
      amount: parseFloat(amount),
      note: note.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="advance-date">Дата</Label>
        <Input
          id="advance-date"
          type="date"
          value={date}
          max={today}
          onChange={(e) => setDate(e.target.value)}
          required
          className="tabular-nums"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="advance-amount">Сумма (сом)</Label>
        <Input
          id="advance-amount"
          type="number"
          min="1"
          step="1"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0"
          required
          className="tabular-nums"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="advance-note">Примечание</Label>
        <Input
          id="advance-note"
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Необязательно"
        />
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={mutation.isPending}
        aria-busy={mutation.isPending}
      >
        {mutation.isPending ? 'Сохранение...' : 'Записать аванс'}
      </Button>
    </form>
  );
}
