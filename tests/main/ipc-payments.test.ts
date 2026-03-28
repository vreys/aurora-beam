/**
 * IPC Payments tests — exercise the business logic used by payments IPC handlers
 * without going through Electron's ipcMain (which is not available in test env).
 * We call the lib functions directly, simulating what the handlers do.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { eq } from 'drizzle-orm';
import * as schema from '../../src/main/schema';
import { allocatePayment } from '../../src/main/lib/allocation';
import { reallocateApartment } from '../../src/main/lib/reallocate';
import { logAudit } from '../../src/main/lib/audit';

function createTestDb() {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  sqlite.exec(`
    CREATE TABLE apartments (id INTEGER PRIMARY KEY AUTOINCREMENT, number INTEGER NOT NULL UNIQUE, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE base_tariffs (id INTEGER PRIMARY KEY AUTOINCREMENT, start_date TEXT NOT NULL, monthly_amount REAL NOT NULL, cleaning_cost REAL NOT NULL DEFAULT 0, cleaner_name TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE apartment_year_tariffs (id INTEGER PRIMARY KEY AUTOINCREMENT, apartment_id INTEGER NOT NULL REFERENCES apartments(id), year INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE UNIQUE INDEX apt_year_idx ON apartment_year_tariffs(apartment_id, year);
    CREATE TABLE apartment_year_tariff_months (id INTEGER PRIMARY KEY AUTOINCREMENT, apartment_year_tariff_id INTEGER NOT NULL REFERENCES apartment_year_tariffs(id) ON DELETE CASCADE, month_number INTEGER NOT NULL, amount REAL NOT NULL);
    CREATE UNIQUE INDEX tariff_month_idx ON apartment_year_tariff_months(apartment_year_tariff_id, month_number);
    CREATE TABLE payments (id INTEGER PRIMARY KEY AUTOINCREMENT, apartment_id INTEGER NOT NULL REFERENCES apartments(id), payment_date TEXT NOT NULL, amount REAL NOT NULL, payment_method TEXT NOT NULL DEFAULT 'cash', is_initial INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE payment_allocations (id INTEGER PRIMARY KEY AUTOINCREMENT, payment_id INTEGER NOT NULL REFERENCES payments(id) ON DELETE CASCADE, apartment_id INTEGER NOT NULL REFERENCES apartments(id), year INTEGER NOT NULL, month_number INTEGER NOT NULL, allocated_amount REAL NOT NULL);
    CREATE TABLE cleaner_transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, date TEXT NOT NULL, amount REAL NOT NULL, cost REAL, note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')));
    CREATE TABLE audit_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id INTEGER, summary TEXT NOT NULL, details TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')));
  `);
  return db;
}

/** Simulate the payments:create handler logic */
function createPayment(
  db: ReturnType<typeof createTestDb>,
  apartmentId: number,
  paymentDate: string,
  amount: number,
  paymentMethod = 'cash'
) {
  return db.transaction((tx) => {
    const payment = tx
      .insert(schema.payments)
      .values({ apartmentId, paymentDate, amount, paymentMethod })
      .returning()
      .get();

    const allocs = allocatePayment(apartmentId, payment.id, amount, tx);

    logAudit(
      'payment.create',
      'payment',
      payment.id,
      `Оплата ${amount} сом за кв. ${apartmentId} (${paymentDate})`,
      { payment, allocations: allocs },
      tx
    );

    return { payment, allocations: allocs };
  });
}

/** Simulate the payments:delete handler logic */
function deletePayment(db: ReturnType<typeof createTestDb>, paymentId: number) {
  const payment = db
    .select()
    .from(schema.payments)
    .where(eq(schema.payments.id, paymentId))
    .get();

  if (!payment) throw new Error('Payment not found');

  db.transaction((tx) => {
    logAudit(
      'payment.delete',
      'payment',
      paymentId,
      `Удалена оплата ${payment.amount} сом (${payment.paymentDate})`,
      { deletedPayment: payment },
      tx
    );

    tx.delete(schema.payments).where(eq(schema.payments.id, paymentId)).run();
    reallocateApartment(payment.apartmentId, tx);
  });
}

describe('payments:create IPC logic', () => {
  let db: ReturnType<typeof createTestDb>;

  beforeEach(() => {
    db = createTestDb();
    db.insert(schema.baseTariffs).values({
      startDate: '2024-01-01',
      monthlyAmount: 5000,
    }).run();
    db.insert(schema.apartments).values({ number: 1 }).run();
  });

  it('creates a payment row and allocations within a transaction', () => {
    const { payment, allocations } = createPayment(db, 1, '2024-01-15', 10000);

    expect(payment.id).toBeGreaterThan(0);
    expect(payment.amount).toBe(10000);
    expect(payment.apartmentId).toBe(1);

    expect(allocations).toHaveLength(2);
    expect(allocations[0]).toMatchObject({ year: 2024, monthNumber: 1, allocatedAmount: 5000 });
    expect(allocations[1]).toMatchObject({ year: 2024, monthNumber: 2, allocatedAmount: 5000 });
  });

  it('persists allocation rows to the database', () => {
    const { payment } = createPayment(db, 1, '2024-01-15', 5000);

    const stored = db
      .select()
      .from(schema.paymentAllocations)
      .where(eq(schema.paymentAllocations.paymentId, payment.id))
      .all();

    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ year: 2024, monthNumber: 1, allocatedAmount: 5000 });
  });

  it('logs an audit entry after creating a payment', () => {
    createPayment(db, 1, '2024-03-01', 5000);

    const logs = db.select().from(schema.auditLogs).all();
    expect(logs).toHaveLength(1);
    expect(logs[0].action).toBe('payment.create');
    expect(logs[0].entityType).toBe('payment');
    expect(logs[0].summary).toContain('5000');
  });

  it('carries partial payment correctly to the next month', () => {
    const { allocations } = createPayment(db, 1, '2024-01-15', 7000);

    expect(allocations).toHaveLength(2);
    expect(allocations[0]).toMatchObject({ monthNumber: 1, allocatedAmount: 5000 });
    expect(allocations[1]).toMatchObject({ monthNumber: 2, allocatedAmount: 2000 });
  });
});

describe('payments:delete IPC logic', () => {
  let db: ReturnType<typeof createTestDb>;

  beforeEach(() => {
    db = createTestDb();
    db.insert(schema.baseTariffs).values({
      startDate: '2024-01-01',
      monthlyAmount: 5000,
    }).run();
    db.insert(schema.apartments).values({ number: 1 }).run();
  });

  it('removes the payment and triggers reallocation', () => {
    // Create two payments: first covers month 1, second covers month 2
    const { payment: p1 } = createPayment(db, 1, '2024-01-15', 5000);
    const { payment: p2 } = createPayment(db, 1, '2024-02-15', 5000);

    // Verify both allocations exist
    const before = db.select().from(schema.paymentAllocations).all();
    expect(before).toHaveLength(2);

    // Delete first payment
    deletePayment(db, p1.id);

    // p1 should be gone
    const remaining = db
      .select()
      .from(schema.payments)
      .where(eq(schema.payments.id, p1.id))
      .all();
    expect(remaining).toHaveLength(0);

    // After reallocation: p2 (the only surviving payment) should now cover month 1
    const allocs = db
      .select()
      .from(schema.paymentAllocations)
      .where(eq(schema.paymentAllocations.paymentId, p2.id))
      .all();
    expect(allocs).toHaveLength(1);
    expect(allocs[0]).toMatchObject({ monthNumber: 1, allocatedAmount: 5000 });
  });

  it('logs a payment.delete audit entry', () => {
    const { payment } = createPayment(db, 1, '2024-01-15', 5000);
    // Clear create log for clarity
    db.delete(schema.auditLogs).run();

    deletePayment(db, payment.id);

    const logs = db.select().from(schema.auditLogs).all();
    expect(logs).toHaveLength(1);
    expect(logs[0].action).toBe('payment.delete');
  });

  it('throws when deleting a non-existent payment', () => {
    expect(() => deletePayment(db, 9999)).toThrow('Payment not found');
  });
});
