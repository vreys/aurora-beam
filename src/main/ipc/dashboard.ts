import { ipcMain } from 'electron';
import { getDb } from '../db';
import { Channels } from '../../shared/channels';
import { getEffectiveTariff } from '../lib/tariff-resolver';
import { apartments, paymentAllocations, payments, cleanerTransactions, baseTariffs } from '../schema';
import { eq, sql, lte, desc } from 'drizzle-orm';
import type { DashboardRow, DashboardSummary } from '../../shared/types';

export function registerDashboardHandlers() {
  ipcMain.handle(Channels.DASHBOARD_GET_YEAR_DATA, async (_event, raw) => {
    try {
      const { year } = (raw as { year: number });
      const db = getDb();

      const apts = db
        .select()
        .from(apartments)
        .where(eq(apartments.isActive, true))
        .orderBy(apartments.number)
        .all();

      const allocs = db
        .select({
          apartmentId: paymentAllocations.apartmentId,
          monthNumber: paymentAllocations.monthNumber,
          total: sql<number>`sum(${paymentAllocations.allocatedAmount})`,
        })
        .from(paymentAllocations)
        .where(eq(paymentAllocations.year, year))
        .groupBy(paymentAllocations.apartmentId, paymentAllocations.monthNumber)
        .all();

      const paidMap = new Map<string, number>();
      for (const a of allocs) {
        paidMap.set(`${a.apartmentId}-${a.monthNumber}`, a.total);
      }

      const now = new Date();
      const currentMonth =
        now.getFullYear() === year
          ? now.getMonth() + 1
          : now.getFullYear() > year
            ? 12
            : 0;

      const rows: DashboardRow[] = apts.map((apt) => {
        const months: Record<number, { paid: number; required: number | null }> = {};
        let totalPaid = 0;
        let totalRequired = 0;
        let debtToDate = 0;

        for (let m = 1; m <= 12; m++) {
          const required = getEffectiveTariff(apt.id, year, m, db);
          const paid = paidMap.get(`${apt.id}-${m}`) ?? 0;
          months[m] = { paid, required };
          totalPaid += paid;
          if (required) totalRequired += required;

          if (m <= currentMonth && required !== null) {
            const unpaid = required - paid;
            if (unpaid > 0) debtToDate += unpaid;
          }
        }

        return {
          apartmentId: apt.id,
          apartmentNumber: apt.number,
          months,
          totalPaid,
          totalRequired,
          debtToDate,
        };
      });

      return rows;
    } catch (err) {
      return { error: { code: 'DASHBOARD_GET_YEAR_DATA_ERROR', message: (err as Error).message } };
    }
  });

  ipcMain.handle(Channels.DASHBOARD_GET_SUMMARY, async () => {
    try {
      const db = getDb();

      // Fund balance = sum(all payments) - sum(job amounts) - sum(advance amounts)
      const collected = db
        .select({ total: sql<number>`coalesce(sum(${payments.amount}), 0)` })
        .from(payments)
        .get();

      const jobsSpent = db
        .select({ total: sql<number>`coalesce(sum(${cleanerTransactions.amount}), 0)` })
        .from(cleanerTransactions)
        .where(eq(cleanerTransactions.type, 'job'))
        .get();

      const advancesSpent = db
        .select({ total: sql<number>`coalesce(sum(${cleanerTransactions.amount}), 0)` })
        .from(cleanerTransactions)
        .where(eq(cleanerTransactions.type, 'advance'))
        .get();

      const fundBalance =
        (collected?.total ?? 0) - (jobsSpent?.total ?? 0) - (advancesSpent?.total ?? 0);

      // Cleaner balance = (advances + job cash payments) - job costs
      const advances = db
        .select({ total: sql<number>`coalesce(sum(${cleanerTransactions.amount}), 0)` })
        .from(cleanerTransactions)
        .where(eq(cleanerTransactions.type, 'advance'))
        .get();

      const jobAmounts = db
        .select({ total: sql<number>`coalesce(sum(${cleanerTransactions.amount}), 0)` })
        .from(cleanerTransactions)
        .where(eq(cleanerTransactions.type, 'job'))
        .get();

      const jobCosts = db
        .select({
          total: sql<number>`coalesce(sum(coalesce(${cleanerTransactions.cost}, ${cleanerTransactions.amount})), 0)`,
        })
        .from(cleanerTransactions)
        .where(eq(cleanerTransactions.type, 'job'))
        .get();

      const cleanerBalance =
        (advances?.total ?? 0) + (jobAmounts?.total ?? 0) - (jobCosts?.total ?? 0);

      // Remaining jobs
      const today = new Date().toISOString().split('T')[0];
      const tariff = db
        .select()
        .from(baseTariffs)
        .where(lte(baseTariffs.startDate, today))
        .orderBy(desc(baseTariffs.startDate))
        .limit(1)
        .get();

      const cleaningCost = tariff?.cleaningCost ?? 0;
      const cleanerName = tariff?.cleanerName ?? '';

      let remainingJobs = 0;
      if (cleaningCost > 0) {
        const cleanerCredit = Math.max(0, cleanerBalance);
        const available = fundBalance + cleanerCredit;
        remainingJobs = Math.max(0, Math.floor(available / cleaningCost));
      }

      const summary: DashboardSummary = {
        fundBalance,
        cleanerBalance,
        remainingJobs,
        cleanerName,
      };

      return summary;
    } catch (err) {
      return { error: { code: 'DASHBOARD_GET_SUMMARY_ERROR', message: (err as Error).message } };
    }
  });
}
