import { payments, paymentAllocations } from '../schema';
import { eq, asc } from 'drizzle-orm';
import { allocatePayment } from './allocation';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DbLike = any;

/**
 * Recalculate all allocations for an apartment.
 * Deletes all existing allocations, then re-allocates each payment
 * in chronological order (initial payments first, then by date).
 */
export function reallocateApartment(
  apartmentId: number,
  db: DbLike
) {
  // Delete all existing allocations for this apartment
  db
    .delete(paymentAllocations)
    .where(eq(paymentAllocations.apartmentId, apartmentId))
    .run();

  // Get all payments for this apartment, ordered: initial first, then by date
  const allPayments = db
    .select()
    .from(payments)
    .where(eq(payments.apartmentId, apartmentId))
    .orderBy(asc(payments.isInitial), asc(payments.paymentDate), asc(payments.id))
    .all();

  // Initial payments should come first — sort ensures isInitial=true goes before isInitial=false
  allPayments.sort((a: typeof allPayments[number], b: typeof allPayments[number]) => {
    if (a.isInitial && !b.isInitial) return -1;
    if (!a.isInitial && b.isInitial) return 1;
    if (a.paymentDate < b.paymentDate) return -1;
    if (a.paymentDate > b.paymentDate) return 1;
    return a.id - b.id;
  });

  // Re-allocate each payment in order
  for (const payment of allPayments) {
    allocatePayment(apartmentId, payment.id, payment.amount, db);
  }
}
