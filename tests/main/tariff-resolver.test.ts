import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from '../../src/main/schema';
import { getEffectiveTariff } from '../../src/main/lib/tariff-resolver';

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

describe('getEffectiveTariff', () => {
  let db: ReturnType<typeof createTestDb>;

  beforeEach(() => {
    db = createTestDb();
  });

  it('returns base tariff when no override exists', () => {
    db.insert(schema.baseTariffs).values({
      startDate: '2024-01-01',
      monthlyAmount: 5000,
    }).run();

    db.insert(schema.apartments).values({ number: 1 }).run();

    const result = getEffectiveTariff(1, 2024, 3, db);
    expect(result).toBe(5000);
  });

  it('returns null for months before any tariff', () => {
    db.insert(schema.baseTariffs).values({
      startDate: '2024-06-01',
      monthlyAmount: 5000,
    }).run();

    db.insert(schema.apartments).values({ number: 1 }).run();

    const result = getEffectiveTariff(1, 2024, 1, db);
    expect(result).toBeNull();
  });

  it('returns override amount when override exists', () => {
    db.insert(schema.baseTariffs).values({
      startDate: '2024-01-01',
      monthlyAmount: 5000,
    }).run();

    db.insert(schema.apartments).values({ number: 1 }).run();

    db.insert(schema.apartmentYearTariffs).values({
      apartmentId: 1,
      year: 2024,
    }).run();

    db.insert(schema.apartmentYearTariffMonths).values({
      apartmentYearTariffId: 1,
      monthNumber: 3,
      amount: 7500,
    }).run();

    const result = getEffectiveTariff(1, 2024, 3, db);
    expect(result).toBe(7500);
  });

  it('falls back to base tariff for months without override', () => {
    db.insert(schema.baseTariffs).values({
      startDate: '2024-01-01',
      monthlyAmount: 5000,
    }).run();

    db.insert(schema.apartments).values({ number: 1 }).run();

    // Override only covers month 3
    db.insert(schema.apartmentYearTariffs).values({
      apartmentId: 1,
      year: 2024,
    }).run();

    db.insert(schema.apartmentYearTariffMonths).values({
      apartmentYearTariffId: 1,
      monthNumber: 3,
      amount: 7500,
    }).run();

    // Month 5 has no override, should fall back to base tariff
    const result = getEffectiveTariff(1, 2024, 5, db);
    expect(result).toBe(5000);
  });
});
