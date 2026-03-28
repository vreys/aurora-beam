import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { eq } from 'drizzle-orm';
import * as schema from '../../src/main/schema';
import { reallocateApartment } from '../../src/main/lib/reallocate';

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

describe('reallocateApartment', () => {
  let db: ReturnType<typeof createTestDb>;

  beforeEach(() => {
    db = createTestDb();
    db.insert(schema.baseTariffs).values({
      startDate: '2024-01-01',
      monthlyAmount: 5000,
    }).run();
    db.insert(schema.apartments).values({ number: 1 }).run();
  });

  it('deletes all existing allocations for apartment', () => {
    // Insert a payment and allocate it manually
    db.insert(schema.payments).values({
      apartmentId: 1,
      paymentDate: '2024-01-15',
      amount: 5000,
    }).run();

    db.insert(schema.paymentAllocations).values({
      paymentId: 1,
      apartmentId: 1,
      year: 2024,
      monthNumber: 1,
      allocatedAmount: 5000,
    }).run();

    // Verify allocation exists
    const before = db.select().from(schema.paymentAllocations)
      .where(eq(schema.paymentAllocations.apartmentId, 1))
      .all();
    expect(before).toHaveLength(1);

    // Reallocation should clear and redo allocations
    reallocateApartment(1, db);

    // The allocation should be re-created (same net result for one payment covering one month)
    const after = db.select().from(schema.paymentAllocations)
      .where(eq(schema.paymentAllocations.apartmentId, 1))
      .all();
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ year: 2024, monthNumber: 1, allocatedAmount: 5000 });
  });

  it('re-processes payments in correct order (initials first, then by date)', () => {
    // Insert a later regular payment first (id=1), then an initial payment (id=2)
    db.insert(schema.payments).values({
      apartmentId: 1,
      paymentDate: '2024-03-01',
      amount: 5000,
      isInitial: false,
    }).run();

    db.insert(schema.payments).values({
      apartmentId: 1,
      paymentDate: '2024-01-01',
      amount: 5000,
      isInitial: true,
    }).run();

    reallocateApartment(1, db);

    const allocations = db.select().from(schema.paymentAllocations)
      .where(eq(schema.paymentAllocations.apartmentId, 1))
      .all();

    // Both payments cover separate months; initial payment (id=2) should be processed first
    // and cover month 1, regular payment (id=1) should cover month 2
    expect(allocations).toHaveLength(2);

    const byPayment = Object.fromEntries(
      allocations.map(a => [a.paymentId, a])
    );

    // The initial payment (id=2) should be allocated to the first month
    expect(byPayment[2]).toMatchObject({ monthNumber: 1 });
    // The regular payment (id=1) should be allocated to the second month
    expect(byPayment[1]).toMatchObject({ monthNumber: 2 });
  });

  it('produces correct allocations after reallocation', () => {
    db.insert(schema.payments).values({
      apartmentId: 1,
      paymentDate: '2024-01-15',
      amount: 10000,
    }).run();

    reallocateApartment(1, db);

    const allocations = db.select().from(schema.paymentAllocations)
      .where(eq(schema.paymentAllocations.apartmentId, 1))
      .all();

    expect(allocations).toHaveLength(2);
    expect(allocations[0]).toMatchObject({ year: 2024, monthNumber: 1, allocatedAmount: 5000 });
    expect(allocations[1]).toMatchObject({ year: 2024, monthNumber: 2, allocatedAmount: 5000 });
  });
});
