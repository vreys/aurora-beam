import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@renderer/lib/api';
import { cn } from '@renderer/lib/utils';
import type { Apartment, Payment, PaymentAllocation } from '@/shared/types';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';

const MONTH_NAMES = [
  '', 'Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн',
  'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек',
];

export function PaymentForm() {
  const today = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(today);
  const [apartmentId, setApartmentId] = useState<string>('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'cash' | 'mbank'>('cash');
  const [allocations, setAllocations] = useState<PaymentAllocation[] | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const { data: apartments = [] } = useQuery<Apartment[]>({
    queryKey: ['apartments'],
    queryFn: () => api.apartments.getApartments(),
  });

  const activeApartments = apartments.filter((a) => a.isActive);

  const mutation = useMutation({
    mutationFn: (data: {
      apartmentId: number;
      paymentDate: string;
      amount: number;
      paymentMethod: string;
    }) => api.payments.createPayment(data),
    onSuccess: async (result) => {
      const payment = result as Payment;
      toast.success('Оплата сохранена');
      void queryClient.invalidateQueries({ queryKey: ['payments'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      try {
        const allocs = await api.payments.getPaymentAllocations(payment.id);
        setAllocations(allocs);
      } catch {
        setAllocations(null);
      }
      setAmount('');
      amountRef.current?.focus();
    },
    onError: (err: unknown) => {
      const message =
        err instanceof Error ? err.message : 'Ошибка при сохранении';
      toast.error(message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!apartmentId) return;
    setAllocations(null);
    mutation.mutate({
      apartmentId: Number(apartmentId),
      paymentDate: date,
      amount: parseFloat(amount),
      paymentMethod: method,
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-5">
        <h2 className="mb-4 text-base font-semibold text-slate-100">
          Внести оплату
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="payment-apartment">Квартира</Label>
            <Select value={apartmentId} onValueChange={setApartmentId}>
              <SelectTrigger id="payment-apartment">
                <SelectValue placeholder="Выберите квартиру" />
              </SelectTrigger>
              <SelectContent>
                {activeApartments.map((a) => (
                  <SelectItem key={a.id} value={String(a.id)}>
                    Кв. {a.number}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="payment-amount">Сумма (сом)</Label>
            <Input
              ref={amountRef}
              id="payment-amount"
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
            <Label htmlFor="payment-date">Дата</Label>
            <Input
              id="payment-date"
              type="date"
              value={date}
              max={today}
              onChange={(e) => setDate(e.target.value)}
              required
              className="tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Способ оплаты</Label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMethod('cash')}
                className={cn(
                  'flex-1 rounded-md border px-3 py-2 text-sm font-medium transition-colors',
                  method === 'cash'
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-slate-600 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-slate-100'
                )}
              >
                Нал.
              </button>
              <button
                type="button"
                onClick={() => setMethod('mbank')}
                className={cn(
                  'flex-1 rounded-md border px-3 py-2 text-sm font-medium transition-colors',
                  method === 'mbank'
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-slate-600 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-slate-100'
                )}
              >
                MBank
              </button>
            </div>
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={mutation.isPending || !apartmentId}
            aria-busy={mutation.isPending}
          >
            {mutation.isPending ? 'Сохранение...' : 'Сохранить'}
          </Button>
        </form>
      </div>

      {allocations !== null && allocations.length > 0 && (
        <div
          className="rounded-lg border border-green-700/50 bg-green-900/20 p-4"
          role="status"
        >
          <p className="mb-2 text-sm font-semibold text-green-400">
            Оплата распределена:
          </p>
          <ul className="space-y-1">
            {allocations.map((a, i) => (
              <li key={i} className="text-sm tabular-nums text-slate-300">
                {MONTH_NAMES[a.monthNumber]} {a.year}:{' '}
                <span className="font-medium text-slate-100">
                  {a.allocatedAmount}
                </span>{' '}
                сом
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
