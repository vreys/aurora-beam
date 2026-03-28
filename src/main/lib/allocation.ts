import { baseTariffs, paymentAllocations } from '../schema';
import { eq, sql } from 'drizzle-orm';
import { getEffectiveTariff } from './tariff-resolver';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DbLike = any;

type AllocationRow = {
  paymentId: number;
  apartmentId: number;
  year: number;
  monthNumber: number;
  allocatedAmount: number;
};

/**
 * Allocate a payment amount across the apartment's monthly obligations.
 * Starts from the earliest unpaid month and moves forward chronologically.
 */
export function allocatePayment(
  apartmentId: number,
  paymentId: number,
  paymentAmount: number,
  db: DbLike
): AllocationRow[] {
  let remaining = paymentAmount;
  const allocations: AllocationRow[] = [];

  // Find the earliest base tariff start date as the absolute floor
  const earliest = db
    .select()
    .from(baseTariffs)
    .orderBy(baseTariffs.startDate)
    .limit(1)
    .get();

  if (!earliest) return allocations;

  const [startYearStr, startMonthStr] = earliest.startDate.split('-');
  let currentYear = parseInt(startYearStr);
  let currentMonth = parseInt(startMonthStr);

  // Get all existing allocations for this apartment, summed by year+month
  const existingRows = db
    .select({
      year: paymentAllocations.year,
      monthNumber: paymentAllocations.monthNumber,
      total: sql<number>`sum(${paymentAllocations.allocatedAmount})`,
    })
    .from(paymentAllocations)
    .where(eq(paymentAllocations.apartmentId, apartmentId))
    .groupBy(paymentAllocations.year, paymentAllocations.monthNumber)
    .all();

  const allocatedMap = new Map<string, number>();
  for (const row of existingRows) {
    allocatedMap.set(`${row.year}-${row.monthNumber}`, row.total);
  }

  // Upper bound: 2 years into the future
  const now = new Date();
  const endYear = now.getFullYear() + 2;
  const endMonth = 12;

  while (remaining > 0.001) {
    if (currentYear > endYear || (currentYear === endYear && currentMonth > endMonth)) {
      break;
    }

    const required = getEffectiveTariff(apartmentId, currentYear, currentMonth, db);

    if (required !== null && required > 0) {
      const key = `${currentYear}-${currentMonth}`;
      const alreadyPaid = allocatedMap.get(key) ?? 0;
      const owed = required - alreadyPaid;

      if (owed > 0.001) {
        const toAllocate = Math.min(remaining, owed);
        allocations.push({
          paymentId,
          apartmentId,
          year: currentYear,
          monthNumber: currentMonth,
          allocatedAmount: Math.round(toAllocate * 100) / 100,
        });
        remaining -= toAllocate;
        remaining = Math.round(remaining * 100) / 100;
      }
    }

    // Advance to next month
    currentMonth++;
    if (currentMonth > 12) {
      currentMonth = 1;
      currentYear++;
    }
  }

  // Insert all allocation rows
  if (allocations.length > 0) {
    db.insert(paymentAllocations).values(allocations).run();
  }

  return allocations;
}
