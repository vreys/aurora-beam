import { ipcMain } from 'electron';
import { getDb } from '../db';
import { Channels } from '../../shared/channels';
import { logAudit } from '../lib/audit';
import { allocatePayment } from '../lib/allocation';
import { reallocateApartment } from '../lib/reallocate';
import { payments, paymentAllocations, apartments, baseTariffs } from '../schema';
import { eq, desc, and } from 'drizzle-orm';
import {
  createPaymentSchema,
  updatePaymentSchema,
} from '../../shared/validation';

const METHOD_LABELS: Record<string, string> = {
  cash: 'Наличные',
  mbank: 'MBank',
};

export function registerPaymentHandlers() {
  ipcMain.handle(Channels.PAYMENTS_CREATE, async (_event, raw) => {
    try {
      const { apartmentId, paymentDate, amount, paymentMethod } = createPaymentSchema.parse(raw);
      const db = getDb();

      // Must have at least one tariff before adding payments
      const anyTariff = db.select().from(baseTariffs).limit(1).get();
      if (!anyTariff) {
        throw new Error('Сначала добавьте тариф');
      }

      const today = new Date().toISOString().split('T')[0];
      if (paymentDate > today) {
        throw new Error('Нельзя добавить оплату с датой в будущем');
      }

      const apt = db.select().from(apartments).where(eq(apartments.id, apartmentId)).get();
      const aptNumber = apt?.number ?? apartmentId;

      const result = db.transaction((tx) => {
        const payment = tx
          .insert(payments)
          .values({ apartmentId, paymentDate, amount, paymentMethod })
          .returning()
          .get();

        const allocs = allocatePayment(apartmentId, payment.id, amount, tx);

        logAudit(
          'payment.create',
          'payment',
          payment.id,
          `Оплата ${amount} сом за кв. ${aptNumber} (${paymentDate}, ${METHOD_LABELS[paymentMethod] ?? paymentMethod})`,
          { payment, allocations: allocs },
          tx
        );

        return { payment, allocations: allocs };
      });

      return result;
    } catch (err) {
      return { error: { code: 'PAYMENTS_CREATE_ERROR', message: (err as Error).message } };
    }
  });

  ipcMain.handle(Channels.PAYMENTS_UPDATE, async (_event, raw) => {
    try {
      const { id: paymentId, paymentDate, amount, paymentMethod } = updatePaymentSchema.parse(raw);
      const db = getDb();

      const today = new Date().toISOString().split('T')[0];
      if (paymentDate > today) {
        throw new Error('Нельзя добавить оплату с датой в будущем');
      }

      const payment = db
        .select()
        .from(payments)
        .where(eq(payments.id, paymentId))
        .get();

      if (!payment) throw new Error('Оплата не найдена');

      const apt = db.select().from(apartments).where(eq(apartments.id, payment.apartmentId)).get();
      const aptNumber = apt?.number ?? payment.apartmentId;

      db.transaction((tx) => {
        logAudit(
          'payment.update',
          'payment',
          paymentId,
          `Изменена оплата за кв. ${aptNumber}: ${payment.amount} → ${amount} сом, ${payment.paymentDate} → ${paymentDate}`,
          {
            before: { date: payment.paymentDate, amount: payment.amount, method: payment.paymentMethod },
            after: { date: paymentDate, amount, method: paymentMethod },
          },
          tx
        );

        tx.update(payments)
          .set({ paymentDate, amount, paymentMethod })
          .where(eq(payments.id, paymentId))
          .run();

        reallocateApartment(payment.apartmentId, tx);
      });

      return { ok: true };
    } catch (err) {
      return { error: { code: 'PAYMENTS_UPDATE_ERROR', message: (err as Error).message } };
    }
  });

  ipcMain.handle(Channels.PAYMENTS_DELETE, async (_event, raw) => {
    try {
      const { id: paymentId } = (raw as { id: number });
      const db = getDb();

      const payment = db
        .select()
        .from(payments)
        .where(eq(payments.id, paymentId))
        .get();

      if (!payment) throw new Error('Оплата не найдена');

      const apt = db.select().from(apartments).where(eq(apartments.id, payment.apartmentId)).get();
      const aptNumber = apt?.number ?? payment.apartmentId;

      db.transaction((tx) => {
        logAudit(
          'payment.delete',
          'payment',
          paymentId,
          `Удалена оплата ${payment.amount} сом за кв. ${aptNumber} (${payment.paymentDate})`,
          { deletedPayment: payment },
          tx
        );

        tx.delete(payments).where(eq(payments.id, paymentId)).run();
        reallocateApartment(payment.apartmentId, tx);
      });

      return { ok: true };
    } catch (err) {
      return { error: { code: 'PAYMENTS_DELETE_ERROR', message: (err as Error).message } };
    }
  });

  ipcMain.handle(Channels.PAYMENTS_GET_RECENT, async (_event, raw) => {
    try {
      const limit = (raw as { limit?: number })?.limit ?? 20;
      const db = getDb();

      const rows = db
        .select({
          id: payments.id,
          apartmentId: payments.apartmentId,
          apartmentNumber: apartments.number,
          paymentDate: payments.paymentDate,
          amount: payments.amount,
          paymentMethod: payments.paymentMethod,
          createdAt: payments.createdAt,
        })
        .from(payments)
        .innerJoin(apartments, eq(payments.apartmentId, apartments.id))
        .where(eq(payments.isInitial, false))
        .orderBy(desc(payments.createdAt))
        .limit(limit)
        .all();

      return rows;
    } catch (err) {
      return { error: { code: 'PAYMENTS_GET_RECENT_ERROR', message: (err as Error).message } };
    }
  });

  ipcMain.handle(Channels.PAYMENTS_GET_ALLOCATIONS, async (_event, raw) => {
    try {
      const { paymentId } = (raw as { paymentId: number });
      const db = getDb();

      return db
        .select()
        .from(paymentAllocations)
        .where(eq(paymentAllocations.paymentId, paymentId))
        .orderBy(paymentAllocations.year, paymentAllocations.monthNumber)
        .all();
    } catch (err) {
      return { error: { code: 'PAYMENTS_GET_ALLOCATIONS_ERROR', message: (err as Error).message } };
    }
  });
}
