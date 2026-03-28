import {
  baseTariffs,
  apartmentYearTariffs,
  apartmentYearTariffMonths,
} from '../schema';
import { eq, and, lte, desc } from 'drizzle-orm';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DbLike = any;

/**
 * Get the effective tariff amount for an apartment in a given year/month.
 * 1. Check apartment-specific yearly override first
 * 2. Fall back to the active base tariff for that month
 * 3. Return null if no tariff covers this month
 */
export function getEffectiveTariff(
  apartmentId: number,
  year: number,
  month: number,
  db: DbLike
): number | null {
  // Check apartment override
  const override = db
    .select()
    .from(apartmentYearTariffs)
    .where(
      and(
        eq(apartmentYearTariffs.apartmentId, apartmentId),
        eq(apartmentYearTariffs.year, year)
      )
    )
    .get();

  if (override) {
    const monthOverride = db
      .select()
      .from(apartmentYearTariffMonths)
      .where(
        and(
          eq(apartmentYearTariffMonths.apartmentYearTariffId, override.id),
          eq(apartmentYearTariffMonths.monthNumber, month)
        )
      )
      .get();

    if (monthOverride) {
      return monthOverride.amount;
    }
  }

  // Fall back to base tariff
  const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
  const tariff = db
    .select()
    .from(baseTariffs)
    .where(lte(baseTariffs.startDate, monthStart))
    .orderBy(desc(baseTariffs.startDate))
    .limit(1)
    .get();

  return tariff?.monthlyAmount ?? null;
}
