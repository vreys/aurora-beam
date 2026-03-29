import { ipcMain } from 'electron';
import { getDb } from '../db';
import { Channels } from '../../shared/channels';
import { logAudit } from '../lib/audit';
import { reallocateApartment } from '../lib/reallocate';
import { scheduleSyncToFolder } from '../sync';
import {
  baseTariffs,
  apartmentYearTariffs,
  apartmentYearTariffMonths,
  apartments,
} from '../schema';
import { eq, and, desc, lte } from 'drizzle-orm';
import {
  createBaseTariffSchema,
  updateBaseTariffSchema,
  saveOverrideSchema,
} from '../../shared/validation';

export function registerTariffHandlers() {
  ipcMain.handle(Channels.TARIFFS_GET_BASE, async () => {
    try {
      const db = getDb();
      return db.select().from(baseTariffs).orderBy(desc(baseTariffs.startDate)).all();
    } catch (err) {
      throw err;
    }
  });

  // Returns { apartmentId, years[] } for all apartments that have overrides
  ipcMain.handle(Channels.TARIFFS_GET_ALL_OVERRIDE_YEARS, async () => {
    try {
      const db = getDb();
      const rows = db
        .select({
          apartmentId: apartmentYearTariffs.apartmentId,
          year: apartmentYearTariffs.year,
        })
        .from(apartmentYearTariffs)
        .all();

      // Group by apartmentId
      const map: Record<number, number[]> = {};
      for (const r of rows) {
        if (!map[r.apartmentId]) map[r.apartmentId] = [];
        map[r.apartmentId].push(r.year);
      }
      return map;
    } catch (err) {
      throw err;
    }
  });

  ipcMain.handle(Channels.TARIFFS_SET_BASE, async (_event, raw) => {
    try {
      const { startDate, monthlyAmount, cleaningCost, cleanerName } = createBaseTariffSchema.parse(raw);
      const db = getDb();

      // If the new tariff is in the future, there must be a current tariff already
      const today = new Date().toISOString().split('T')[0];
      if (startDate > today) {
        const currentTariff = db
          .select()
          .from(baseTariffs)
          .where(lte(baseTariffs.startDate, today))
          .limit(1)
          .get();
        if (!currentTariff) {
          throw new Error('Нельзя создать будущий тариф без текущего. Сначала создайте тариф с сегодняшней или прошлой датой.');
        }
      }

      const tariff = db
        .insert(baseTariffs)
        .values({ startDate, monthlyAmount, cleaningCost, cleanerName })
        .returning()
        .get();

      logAudit(
        'tariff.create',
        'tariff',
        tariff.id,
        `Новый базовый тариф: ${monthlyAmount} сом/мес, ${cleaningCost} сом/уборка, уборщица: ${cleanerName}, с ${startDate}`,
        { startDate, monthlyAmount, cleaningCost, cleanerName },
        db
      );

      scheduleSyncToFolder();
      return tariff;
    } catch (err) {
      throw err;
    }
  });

  ipcMain.handle(Channels.TARIFFS_UPDATE_BASE, async (_event, raw) => {
    try {
      const { id, startDate, monthlyAmount, cleaningCost, cleanerName } = updateBaseTariffSchema.parse(raw);
      const db = getDb();

      const existing = db.select().from(baseTariffs).where(eq(baseTariffs.id, id)).get();
      if (!existing) throw new Error('Тариф не найден');

      // If moving this tariff to the future, check there's still a current tariff without it
      const today = new Date().toISOString().split('T')[0];
      if (startDate > today) {
        const currentTariffs = db
          .select()
          .from(baseTariffs)
          .where(lte(baseTariffs.startDate, today))
          .all()
          .filter((t) => t.id !== id);

        if (currentTariffs.length === 0) {
          throw new Error('Нельзя перенести тариф в будущее — не останется текущего тарифа');
        }
      }

      db.update(baseTariffs)
        .set({ startDate, monthlyAmount, cleaningCost, cleanerName })
        .where(eq(baseTariffs.id, id))
        .run();

      logAudit(
        'tariff.update',
        'tariff',
        id,
        `Изменён тариф: ${existing.monthlyAmount} → ${monthlyAmount} сом/мес, ${existing.cleaningCost} → ${cleaningCost} сом/уборка`,
        {
          before: { startDate: existing.startDate, monthlyAmount: existing.monthlyAmount, cleaningCost: existing.cleaningCost, cleanerName: existing.cleanerName },
          after: { startDate, monthlyAmount, cleaningCost, cleanerName },
        },
        db
      );

      // Reallocate all apartments since tariff change affects everyone
      const allApts = db.select().from(apartments).all();
      for (const apt of allApts) {
        reallocateApartment(apt.id, db);
      }

      scheduleSyncToFolder();
      return { ok: true };
    } catch (err) {
      throw err;
    }
  });

  ipcMain.handle(Channels.TARIFFS_DELETE_BASE, async (_event, raw) => {
    try {
      const { id } = raw as { id: number };
      const db = getDb();

      const tariff = db.select().from(baseTariffs).where(eq(baseTariffs.id, id)).get();
      if (!tariff) throw new Error('Тариф не найден');

      // Check if this is the current tariff
      const today = new Date().toISOString().split('T')[0];
      const allTariffs = db
        .select()
        .from(baseTariffs)
        .where(lte(baseTariffs.startDate, today))
        .orderBy(desc(baseTariffs.startDate))
        .all();

      if (allTariffs.length > 0 && allTariffs[0].id === id) {
        throw new Error('Нельзя удалить текущий тариф');
      }

      db.delete(baseTariffs).where(eq(baseTariffs.id, id)).run();

      logAudit(
        'tariff.delete',
        'tariff',
        id,
        `Удалён тариф: ${tariff.monthlyAmount} сом/мес с ${tariff.startDate}`,
        { deleted: tariff },
        db
      );

      // Reallocate all apartments
      const allApts = db.select().from(apartments).all();
      for (const apt of allApts) {
        reallocateApartment(apt.id, db);
      }

      scheduleSyncToFolder();
      return { ok: true };
    } catch (err) {
      throw err;
    }
  });

  ipcMain.handle(Channels.TARIFFS_GET_OVERRIDES, async (_event, raw) => {
    try {
      const { apartmentId, year } = (raw as { apartmentId: number; year: number });
      const db = getDb();

      const tariff = db
        .select()
        .from(apartmentYearTariffs)
        .where(
          and(
            eq(apartmentYearTariffs.apartmentId, apartmentId),
            eq(apartmentYearTariffs.year, year)
          )
        )
        .get();

      if (!tariff) return null;

      const months = db
        .select()
        .from(apartmentYearTariffMonths)
        .where(eq(apartmentYearTariffMonths.apartmentYearTariffId, tariff.id))
        .orderBy(apartmentYearTariffMonths.monthNumber)
        .all();

      const monthMap: Record<number, number> = {};
      for (const m of months) {
        monthMap[m.monthNumber] = m.amount;
      }

      return { tariffId: tariff.id, months: monthMap };
    } catch (err) {
      throw err;
    }
  });

  ipcMain.handle(Channels.TARIFFS_SET_OVERRIDE, async (_event, raw) => {
    try {
      const { apartmentId, year, months } = saveOverrideSchema.parse(raw);
      const db = getDb();

      const apt = db.select().from(apartments).where(eq(apartments.id, apartmentId)).get();
      const aptNumber = apt?.number ?? apartmentId;

      // Convert string keys from Zod record to numbers
      const monthsNumeric: Record<number, number> = {};
      for (const [k, v] of Object.entries(months)) {
        monthsNumeric[parseInt(k)] = v;
      }

      db.transaction((tx) => {
        const existing = tx
          .select()
          .from(apartmentYearTariffs)
          .where(
            and(
              eq(apartmentYearTariffs.apartmentId, apartmentId),
              eq(apartmentYearTariffs.year, year)
            )
          )
          .get();

        let oldMonths: Record<number, number> = {};
        if (existing) {
          const oldRows = tx
            .select()
            .from(apartmentYearTariffMonths)
            .where(eq(apartmentYearTariffMonths.apartmentYearTariffId, existing.id))
            .all();
          for (const r of oldRows) {
            oldMonths[r.monthNumber] = r.amount;
          }

          tx.delete(apartmentYearTariffMonths)
            .where(eq(apartmentYearTariffMonths.apartmentYearTariffId, existing.id))
            .run();
          tx.delete(apartmentYearTariffs)
            .where(eq(apartmentYearTariffs.id, existing.id))
            .run();
        }

        const tariff = tx
          .insert(apartmentYearTariffs)
          .values({ apartmentId, year })
          .returning()
          .get();

        const monthRows = Object.entries(monthsNumeric).map(([monthStr, amount]) => ({
          apartmentYearTariffId: tariff.id,
          monthNumber: parseInt(monthStr),
          amount,
        }));

        if (monthRows.length > 0) {
          tx.insert(apartmentYearTariffMonths).values(monthRows).run();
        }

        logAudit(
          'override.update',
          'override',
          tariff.id,
          `Индивидуальный тариф кв. ${aptNumber} за ${year} г.`,
          { apartmentNumber: aptNumber, year, before: oldMonths, after: monthsNumeric },
          tx
        );

        reallocateApartment(apartmentId, tx);
      });

      scheduleSyncToFolder();
      return { ok: true };
    } catch (err) {
      throw err;
    }
  });
}
