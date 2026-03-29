import { ipcMain } from 'electron';
import { getDb } from '../db';
import { Channels } from '../../shared/channels';
import { logAudit } from '../lib/audit';
import { reallocateApartment } from '../lib/reallocate';
import { scheduleSyncToFolder } from '../sync';
import { apartments, payments, baseTariffs } from '../schema';
import { eq, and, sql } from 'drizzle-orm';
import {
  toggleApartmentSchema,
  setInitialBalanceSchema,
} from '../../shared/validation';

const INITIAL_PAYMENT_DATE = '2026-01-01';

export function registerApartmentHandlers() {
  ipcMain.handle(Channels.APARTMENTS_GET_ALL, async () => {
    try {
      const db = getDb();
      const apts = db.select().from(apartments).orderBy(apartments.number).all();

      // Get initial balances for all apartments
      const initialPayments = db
        .select({
          apartmentId: payments.apartmentId,
          amount: payments.amount,
        })
        .from(payments)
        .where(eq(payments.isInitial, true))
        .all();

      const balanceMap = new Map<number, number>();
      for (const p of initialPayments) {
        balanceMap.set(p.apartmentId, p.amount);
      }

      return apts.map((apt) => ({
        ...apt,
        initialBalance: balanceMap.get(apt.id) ?? 0,
      }));
    } catch (err) {
      throw err;
    }
  });

  ipcMain.handle(Channels.APARTMENTS_TOGGLE, async (_event, raw) => {
    try {
      const { id } = toggleApartmentSchema.parse(raw);
      const db = getDb();

      const apt = db.select().from(apartments).where(eq(apartments.id, id)).get();
      if (!apt) throw new Error('Apartment not found');

      const newStatus = !apt.isActive;

      db.update(apartments)
        .set({ isActive: newStatus })
        .where(eq(apartments.id, id))
        .run();

      logAudit(
        newStatus ? 'apartment.activate' : 'apartment.deactivate',
        'apartment',
        id,
        `Кв. ${apt.number}: ${newStatus ? 'активирована' : 'деактивирована'}`,
        { apartmentNumber: apt.number, isActive: newStatus },
        db
      );

      scheduleSyncToFolder();
      return { ok: true };
    } catch (err) {
      throw err;
    }
  });

  ipcMain.handle(Channels.APARTMENTS_SET_INITIAL_BALANCE, async (_event, raw) => {
    try {
      const { id: apartmentId, amount } = setInitialBalanceSchema.parse(raw);
      const db = getDb();

      // Must have at least one tariff before setting initial balance
      const anyTariff = db.select().from(baseTariffs).limit(1).get();
      if (!anyTariff) {
        throw new Error('Сначала добавьте тариф');
      }

      const apt = db.select().from(apartments).where(eq(apartments.id, apartmentId)).get();
      const aptNumber = apt?.number ?? apartmentId;

      db.transaction((tx) => {
        const existing = tx
          .select()
          .from(payments)
          .where(
            and(
              eq(payments.apartmentId, apartmentId),
              eq(payments.isInitial, true)
            )
          )
          .get();

        const oldAmount = existing?.amount ?? 0;

        if (existing) {
          tx.delete(payments).where(eq(payments.id, existing.id)).run();
        }

        if (amount > 0) {
          tx.insert(payments)
            .values({
              apartmentId,
              paymentDate: INITIAL_PAYMENT_DATE,
              amount,
              isInitial: true,
            })
            .run();
        }

        logAudit(
          'initial_balance.update',
          'initial_balance',
          apartmentId,
          `Начальный баланс кв. ${aptNumber}: ${oldAmount} → ${amount} сом`,
          { apartmentNumber: aptNumber, before: oldAmount, after: amount },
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

  ipcMain.handle(Channels.APARTMENTS_UPDATE_INFO, async (_event, raw) => {
    try {
      const { id, residentName, phone, notes, residentType } = raw as {
        id: number;
        residentName: string;
        phone: string;
        notes: string;
        residentType: string | null;
      };
      const db = getDb();

      const existing = db.select().from(apartments).where(eq(apartments.id, id)).get();
      if (!existing) throw new Error('Квартира не найдена');

      db.update(apartments)
        .set({ residentName, phone, notes, residentType })
        .where(eq(apartments.id, id))
        .run();

      logAudit(
        'apartment.update_info',
        'apartment',
        id,
        `Изменена информация кв. ${existing.number}`,
        {
          before: {
            residentName: existing.residentName,
            phone: existing.phone,
            notes: existing.notes,
            residentType: existing.residentType,
          },
          after: { residentName, phone, notes, residentType },
        },
        db
      );

      scheduleSyncToFolder();
      return { ok: true };
    } catch (err) {
      throw err;
    }
  });
}
