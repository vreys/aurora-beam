import { PaymentForm } from '../components/PaymentForm';
import { PaymentList } from '../components/PaymentList';

export function PaymentsPage() {
  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-100 mb-5">Платежи</h1>
      <div className="flex gap-5">
        <div className="flex-1">
          <PaymentForm />
        </div>
        <div className="flex-1">
          <PaymentList />
        </div>
      </div>
    </div>
  );
}
