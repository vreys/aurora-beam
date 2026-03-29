import { ipcMain } from 'electron';
import { getDb } from '../db';
import { Channels } from '../../shared/channels';
import { logAudit } from '../lib/audit';
import { cleanerTransactions, baseTariffs, payments } from '../schema';
import { eq, desc, lte, sql } from 'drizzle-orm';
import {
  cleanerJobSchema,
  cleanerAdvanceSchema,
  updateCleanerTransactionSchema,
} from '../../shared/validation';

const TYPE_LABELS: Record<string, string> = {
  job: 'Уборка',
  advance: 'Аванс',
};

export function registerCleanerHandlers() {
  ipcMain.handle(Channels.CLEANER_ADD_JOB, async (_event, raw) => {
    try {
      const { date, amount, note } = cleanerJobSchema.parse(raw);
      const db = getDb();

      const today = new Date().toISOString().split('T')[0];
      const tariff = db
        .select()
        .from(baseTariffs)
        .where(lte(baseTariffs.startDate, today))
        .orderBy(desc(baseTariffs.startDate))
        .limit(1)
        .get();
      if (!tariff) {
        throw new Error('Сначала добавьте тариф');
      }
      const cleaningCost = tariff.cleaningCost ?? 0;

      const tx = db
        .insert(cleanerTransactions)
        .values({ type: 'job', date, amount, cost: cleaningCost, note })
        .returning()
        .get();

      logAudit(
        'cleaner.job',
        'cleaner',
        tx.id,
        `Уборка: ${amount} сом (${date})${note ? `, ${note}` : ''}`,
        { type: 'job', date, amount, note },
        db
      );

      return tx;
    } catch (err) {
      return { error: { code: 'CLEANER_ADD_JOB_ERROR', message: (err as Error).message } };
    }
  });

  ipcMain.handle(Channels.CLEANER_ADD_ADVANCE, async (_event, raw) => {
    try {
      const { date, amount, note } = cleanerAdvanceSchema.parse(raw);
      const db = getDb();

      // Must have at least one tariff
      const anyTariff = db.select().from(baseTariffs).limit(1).get();
      if (!anyTariff) {
        throw new Error('Сначала добавьте тариф');
      }

      const tx = db
        .insert(cleanerTransactions)
        .values({ type: 'advance', date, amount, note })
        .returning()
        .get();

      logAudit(
        'cleaner.advance',
        'cleaner',
        tx.id,
        `Аванс уборщице: ${amount} сом (${date})${note ? `, ${note}` : ''}`,
        { type: 'advance', date, amount, note },
        db
      );

      return tx;
    } catch (err) {
      return { error: { code: 'CLEANER_ADD_ADVANCE_ERROR', message: (err as Error).message } };
    }
  });

  ipcMain.handle(Channels.CLEANER_UPDATE_TRANSACTION, async (_event, raw) => {
    try {
      const { id, date, amount, note } = updateCleanerTransactionSchema.parse(raw);
      const db = getDb();

      const existing = db
        .select()
        .from(cleanerTransactions)
        .where(eq(cleanerTransactions.id, id))
        .get();

      if (!existing) throw new Error('Запись не найдена');

      db.update(cleanerTransactions)
        .set({ date, amount, note })
        .where(eq(cleanerTransactions.id, id))
        .run();

      logAudit(
        'cleaner.update',
        'cleaner',
        id,
        `Изменена запись (${TYPE_LABELS[existing.type] ?? existing.type}): ${existing.amount} → ${amount} сом, ${existing.date} → ${date}`,
        {
          before: { date: existing.date, amount: existing.amount, note: existing.note },
          after: { date, amount, note },
        },
        db
      );

      return { ok: true };
    } catch (err) {
      return { error: { code: 'CLEANER_UPDATE_TRANSACTION_ERROR', message: (err as Error).message } };
    }
  });

  ipcMain.handle(Channels.CLEANER_DELETE_TRANSACTION, async (_event, raw) => {
    try {
      const { id } = (raw as { id: number });
      const db = getDb();

      const tx = db
        .select()
        .from(cleanerTransactions)
        .where(eq(cleanerTransactions.id, id))
        .get();

      if (!tx) throw new Error('Запись не найдена');

      db.delete(cleanerTransactions).where(eq(cleanerTransactions.id, id)).run();

      logAudit(
        'cleaner.delete',
        'cleaner',
        id,
        `Удалена запись: ${TYPE_LABELS[tx.type] ?? tx.type} ${tx.amount} сом (${tx.date})`,
        { deleted: tx },
        db
      );

      return { ok: true };
    } catch (err) {
      return { error: { code: 'CLEANER_DELETE_TRANSACTION_ERROR', message: (err as Error).message } };
    }
  });

  ipcMain.handle(Channels.CLEANER_GET_TRANSACTIONS, async (_event, raw) => {
    try {
      const limit = (raw as { limit?: number })?.limit ?? 50;
      const db = getDb();

      return db
        .select()
        .from(cleanerTransactions)
        .orderBy(desc(cleanerTransactions.date), desc(cleanerTransactions.id))
        .limit(limit)
        .all();
    } catch (err) {
      return { error: { code: 'CLEANER_GET_TRANSACTIONS_ERROR', message: (err as Error).message } };
    }
  });

  ipcMain.handle(Channels.CLEANER_GET_BALANCE, async () => {
    try {
      const db = getDb();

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

      const balance =
        (advances?.total ?? 0) + (jobAmounts?.total ?? 0) - (jobCosts?.total ?? 0);

      const today = new Date().toISOString().split('T')[0];
      const tariff = db
        .select()
        .from(baseTariffs)
        .where(lte(baseTariffs.startDate, today))
        .orderBy(desc(baseTariffs.startDate))
        .limit(1)
        .get();

      const cleanerName = tariff?.cleanerName ?? '';
      const description =
        balance > 0
          ? `${cleanerName} переплатила ${balance} сом`
          : balance < 0
            ? `Должны ${cleanerName} ${Math.abs(balance)} сом`
            : `Баланс с ${cleanerName} нулевой`;

      return { balance, description };
    } catch (err) {
      return { error: { code: 'CLEANER_GET_BALANCE_ERROR', message: (err as Error).message } };
    }
  });

  ipcMain.handle(Channels.CLEANER_GET_CURRENT_INFO, async () => {
    try {
      const db = getDb();

      const today = new Date().toISOString().split('T')[0];
      const tariff = db
        .select()
        .from(baseTariffs)
        .where(lte(baseTariffs.startDate, today))
        .orderBy(desc(baseTariffs.startDate))
        .limit(1)
        .get();

      return {
        cleaningCost: tariff?.cleaningCost ?? 0,
        cleanerName: tariff?.cleanerName ?? '',
      };
    } catch (err) {
      return { error: { code: 'CLEANER_GET_CURRENT_INFO_ERROR', message: (err as Error).message } };
    }
  });
}
