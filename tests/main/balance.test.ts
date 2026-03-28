/**
 * Balance calculation tests — verifies the fund balance, cleaner balance,
 * and remaining jobs logic used by the dashboard:getSummary IPC handler.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { eq, sql } from 'drizzle-orm';
import * as schema from '../../src/main/schema';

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

/** Inline the balance logic from dashboard handler to keep tests self-contained */
function getFundBalance(db: ReturnType<typeof createTestDb>): number {
  const collected = db
    .select({ total: sql<number>`coalesce(sum(${schema.payments.amount}), 0)` })
    .from(schema.payments)
    .get();

  const jobsSpent = db
    .select({ total: sql<number>`coalesce(sum(${schema.cleanerTransactions.amount}), 0)` })
    .from(schema.cleanerTransactions)
    .where(eq(schema.cleanerTransactions.type, 'job'))
    .get();

  const advancesSpent = db
    .select({ total: sql<number>`coalesce(sum(${schema.cleanerTransactions.amount}), 0)` })
    .from(schema.cleanerTransactions)
    .where(eq(schema.cleanerTransactions.type, 'advance'))
    .get();

  return (collected?.total ?? 0) - (jobsSpent?.total ?? 0) - (advancesSpent?.total ?? 0);
}

function getCleanerBalance(db: ReturnType<typeof createTestDb>): number {
  const advances = db
    .select({ total: sql<number>`coalesce(sum(${schema.cleanerTransactions.amount}), 0)` })
    .from(schema.cleanerTransactions)
    .where(eq(schema.cleanerTransactions.type, 'advance'))
    .get();

  const jobAmounts = db
    .select({ total: sql<number>`coalesce(sum(${schema.cleanerTransactions.amount}), 0)` })
    .from(schema.cleanerTransactions)
    .where(eq(schema.cleanerTransactions.type, 'job'))
    .get();

  const jobCosts = db
    .select({
      total: sql<number>`coalesce(sum(coalesce(${schema.cleanerTransactions.cost}, ${schema.cleanerTransactions.amount})), 0)`,
    })
    .from(schema.cleanerTransactions)
    .where(eq(schema.cleanerTransactions.type, 'job'))
    .get();

  return (advances?.total ?? 0) + (jobAmounts?.total ?? 0) - (jobCosts?.total ?? 0);
}

function getRemainingJobs(
  db: ReturnType<typeof createTestDb>,
  cleaningCost: number
): number {
  if (cleaningCost <= 0) return 0;
  const fundBalance = getFundBalance(db);
  const cleanerBalance = getCleanerBalance(db);
  const cleanerCredit = Math.max(0, cleanerBalance);
  const available = fundBalance + cleanerCredit;
  return Math.max(0, Math.floor(available / cleaningCost));
}

describe('getFundBalance', () => {
  let db: ReturnType<typeof createTestDb>;

  beforeEach(() => {
    db = createTestDb();
    db.insert(schema.apartments).values({ number: 1 }).run();
  });

  it('returns 0 when no data', () => {
    expect(getFundBalance(db)).toBe(0);
  });

  it('equals sum of all payments when no cleaner transactions', () => {
    db.insert(schema.payments).values({ apartmentId: 1, paymentDate: '2024-01-15', amount: 10000 }).run();
    db.insert(schema.payments).values({ apartmentId: 1, paymentDate: '2024-02-15', amount: 5000 }).run();

    expect(getFundBalance(db)).toBe(15000);
  });

  it('subtracts job transaction amounts from collected payments', () => {
    db.insert(schema.payments).values({ apartmentId: 1, paymentDate: '2024-01-15', amount: 10000 }).run();
    db.insert(schema.cleanerTransactions).values({ type: 'job', date: '2024-01-20', amount: 2000 }).run();

    expect(getFundBalance(db)).toBe(8000);
  });

  it('subtracts advance transaction amounts from collected payments', () => {
    db.insert(schema.payments).values({ apartmentId: 1, paymentDate: '2024-01-15', amount: 10000 }).run();
    db.insert(schema.cleanerTransactions).values({ type: 'advance', date: '2024-01-20', amount: 3000 }).run();

    expect(getFundBalance(db)).toBe(7000);
  });

  it('subtracts both job and advance amounts', () => {
    db.insert(schema.payments).values({ apartmentId: 1, paymentDate: '2024-01-15', amount: 20000 }).run();
    db.insert(schema.cleanerTransactions).values({ type: 'job', date: '2024-01-20', amount: 2000 }).run();
    db.insert(schema.cleanerTransactions).values({ type: 'advance', date: '2024-01-25', amount: 3000 }).run();

    expect(getFundBalance(db)).toBe(15000);
  });
});

describe('getCleanerBalance', () => {
  let db: ReturnType<typeof createTestDb>;

  beforeEach(() => {
    db = createTestDb();
  });

  it('returns 0 when no transactions', () => {
    expect(getCleanerBalance(db)).toBe(0);
  });

  it('positive when advance > job cost (cleaner has credit)', () => {
    // Advance 5000, one job cost 2000 with 0 cash payment
    db.insert(schema.cleanerTransactions).values({ type: 'advance', date: '2024-01-01', amount: 5000 }).run();
    db.insert(schema.cleanerTransactions).values({ type: 'job', date: '2024-01-20', amount: 0, cost: 2000 }).run();

    // balance = 5000 + 0 - 2000 = 3000
    expect(getCleanerBalance(db)).toBe(3000);
  });

  it('negative when job cost > advances (we owe cleaner)', () => {
    // One job with cost 2000, no advance, 0 cash paid
    db.insert(schema.cleanerTransactions).values({ type: 'job', date: '2024-01-20', amount: 0, cost: 2000 }).run();

    // balance = 0 + 0 - 2000 = -2000
    expect(getCleanerBalance(db)).toBe(-2000);
  });

  it('uses cost field when present, falls back to amount when cost is null', () => {
    // Old record: cost is null, use amount (2000) as cost
    db.insert(schema.cleanerTransactions).values({ type: 'job', date: '2024-01-20', amount: 2000, cost: null }).run();

    // balance = 0 + 2000 - 2000 = 0 (job cash payment offsets job cost)
    expect(getCleanerBalance(db)).toBe(0);
  });

  it('accounts for multiple transactions correctly', () => {
    // Advance 6000
    db.insert(schema.cleanerTransactions).values({ type: 'advance', date: '2024-01-01', amount: 6000 }).run();
    // Job 1: cash 0, cost 2000 — consumed from advance
    db.insert(schema.cleanerTransactions).values({ type: 'job', date: '2024-01-20', amount: 0, cost: 2000 }).run();
    // Job 2: cash 0, cost 2000 — consumed from advance
    db.insert(schema.cleanerTransactions).values({ type: 'job', date: '2024-02-10', amount: 0, cost: 2000 }).run();

    // balance = 6000 + 0 + 0 - 2000 - 2000 = 2000
    expect(getCleanerBalance(db)).toBe(2000);
  });
});

describe('getRemainingJobs', () => {
  let db: ReturnType<typeof createTestDb>;

  beforeEach(() => {
    db = createTestDb();
    db.insert(schema.apartments).values({ number: 1 }).run();
  });

  it('returns 0 when cleaning cost is 0', () => {
    db.insert(schema.payments).values({ apartmentId: 1, paymentDate: '2024-01-15', amount: 50000 }).run();
    expect(getRemainingJobs(db, 0)).toBe(0);
  });

  it('returns floor(fundBalance / cleaningCost) with no cleaner transactions', () => {
    db.insert(schema.payments).values({ apartmentId: 1, paymentDate: '2024-01-15', amount: 10000 }).run();
    // 10000 / 2000 = 5
    expect(getRemainingJobs(db, 2000)).toBe(5);
  });

  it('uses cleaner credit to increase remaining jobs', () => {
    // Fund: 10000
    db.insert(schema.payments).values({ apartmentId: 1, paymentDate: '2024-01-15', amount: 10000 }).run();
    // Advance 4000 to cleaner (reduces fund to 6000), but credit is 4000
    db.insert(schema.cleanerTransactions).values({ type: 'advance', date: '2024-01-20', amount: 4000 }).run();

    // fundBalance = 10000 - 4000 = 6000
    // cleanerBalance = 4000 (advance, no jobs yet) → cleanerCredit = 4000
    // available = 6000 + 4000 = 10000 → 10000/2000 = 5
    expect(getRemainingJobs(db, 2000)).toBe(5);
  });

  it('does not add negative cleaner balance as credit', () => {
    // Fund: 10000
    db.insert(schema.payments).values({ apartmentId: 1, paymentDate: '2024-01-15', amount: 10000 }).run();
    // Job: cash 0, cost 2000 — fund loses 0 cash, but we owe cleaner 2000
    db.insert(schema.cleanerTransactions).values({ type: 'job', date: '2024-01-20', amount: 0, cost: 2000 }).run();

    // fundBalance = 10000 - 0 = 10000
    // cleanerBalance = 0 + 0 - 2000 = -2000 → cleanerCredit = 0
    // available = 10000 → 10000/2000 = 5
    expect(getRemainingJobs(db, 2000)).toBe(5);
  });

  it('returns 0 when fund is insufficient for one job', () => {
    db.insert(schema.payments).values({ apartmentId: 1, paymentDate: '2024-01-15', amount: 1000 }).run();
    // 1000 < 2000
    expect(getRemainingJobs(db, 2000)).toBe(0);
  });
});
