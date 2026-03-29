import { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@renderer/lib/api';
import { getErrorMessage } from '@renderer/lib/utils';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

export function CleaningJobForm() {
  const today = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState('0');
  const [note, setNote] = useState('');
  const queryClient = useQueryClient();

  const { data: currentInfo } = useQuery({
    queryKey: ['cleaner', 'currentInfo'],
    queryFn: () => api.cleaner.getCleanerCurrentInfo(),
  });

  useEffect(() => {
    if (currentInfo) {
      setAmount(currentInfo.cleaningCost.toString());
    }
  }, [currentInfo]);

  const mutation = useMutation({
    mutationFn: (data: { date: string; amount: number; note: string }) =>
      api.cleaner.addCleaningJob(data),
    onSuccess: () => {
      toast.success('Уборка записана');
      setNote('');
      if (currentInfo) {
        setAmount(currentInfo.cleaningCost.toString());
      }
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
        <Label htmlFor="job-date">Дата</Label>
        <Input
          id="job-date"
          type="date"
          value={date}
          max={today}
          onChange={(e) => setDate(e.target.value)}
          required
          className="tabular-nums"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="job-amount">Сумма (сом)</Label>
        <Input
          id="job-amount"
          type="number"
          min="0"
          step="1"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
          className="tabular-nums"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="job-note">Примечание</Label>
        <Input
          id="job-note"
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
        {mutation.isPending ? 'Сохранение...' : 'Записать уборку'}
      </Button>
    </form>
  );
}
