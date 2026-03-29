import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { app } from 'electron';
import path from 'path';
import fs from 'fs';
import { sql } from 'drizzle-orm';
import * as schema from './schema';
import { apartments } from './schema';

let db: ReturnType<typeof drizzle<typeof schema>>;
let sqliteInstance: Database.Database | null = null;

function ensureSchema(sqlite: Database.Database) {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS apartments (id INTEGER PRIMARY KEY AUTOINCREMENT, number INTEGER NOT NULL UNIQUE, is_active INTEGER NOT NULL DEFAULT 1, resident_name TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', resident_type TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS base_tariffs (id INTEGER PRIMARY KEY AUTOINCREMENT, start_date TEXT NOT NULL, monthly_amount REAL NOT NULL, cleaning_cost REAL NOT NULL DEFAULT 0, cleaner_name TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS apartment_year_tariffs (id INTEGER PRIMARY KEY AUTOINCREMENT, apartment_id INTEGER NOT NULL REFERENCES apartments(id), year INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE UNIQUE INDEX IF NOT EXISTS apt_year_idx ON apartment_year_tariffs(apartment_id, year);
    CREATE TABLE IF NOT EXISTS apartment_year_tariff_months (id INTEGER PRIMARY KEY AUTOINCREMENT, apartment_year_tariff_id INTEGER NOT NULL REFERENCES apartment_year_tariffs(id) ON DELETE CASCADE, month_number INTEGER NOT NULL, amount REAL NOT NULL);
    CREATE UNIQUE INDEX IF NOT EXISTS tariff_month_idx ON apartment_year_tariff_months(apartment_year_tariff_id, month_number);
    CREATE TABLE IF NOT EXISTS payments (id INTEGER PRIMARY KEY AUTOINCREMENT, apartment_id INTEGER NOT NULL REFERENCES apartments(id), payment_date TEXT NOT NULL, amount REAL NOT NULL, payment_method TEXT NOT NULL DEFAULT 'cash', is_initial INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS payment_allocations (id INTEGER PRIMARY KEY AUTOINCREMENT, payment_id INTEGER NOT NULL REFERENCES payments(id) ON DELETE CASCADE, apartment_id INTEGER NOT NULL REFERENCES apartments(id), year INTEGER NOT NULL, month_number INTEGER NOT NULL, allocated_amount REAL NOT NULL);
    CREATE TABLE IF NOT EXISTS cleaner_transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, date TEXT NOT NULL, amount REAL NOT NULL, cost REAL, note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')));
    CREATE TABLE IF NOT EXISTS audit_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id INTEGER, summary TEXT NOT NULL, details TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')));
  `);
}

function seedApartments(instance: ReturnType<typeof drizzle<typeof schema>>) {
  const count = instance.select({ count: sql<number>`count(*)` }).from(apartments).get();
  if (count?.count === 0) {
    for (let i = 1; i <= 26; i++) {
      instance.insert(apartments).values({ number: i }).run();
    }
  }
}

export function getDb() {
  if (db) return db;

  const userDataPath = app.getPath('userData');
  const dbPath = path.join(userDataPath, 'cleaning-fund.db');
  console.log('[db] Initializing database at:', dbPath);

  try {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });

    sqliteInstance = new Database(dbPath);
    const sqlite = sqliteInstance;
    sqlite.pragma('journal_mode = WAL');
    sqlite.pragma('foreign_keys = ON');

    ensureSchema(sqlite);
    // Migrate: add new apartment columns if missing
    try {
      sqlite.exec(`ALTER TABLE apartments ADD COLUMN resident_name TEXT NOT NULL DEFAULT ''`);
    } catch { /* column already exists */ }
    try {
      sqlite.exec(`ALTER TABLE apartments ADD COLUMN phone TEXT NOT NULL DEFAULT ''`);
    } catch { /* column already exists */ }
    try {
      sqlite.exec(`ALTER TABLE apartments ADD COLUMN notes TEXT NOT NULL DEFAULT ''`);
    } catch { /* column already exists */ }
    try {
      sqlite.exec(`ALTER TABLE apartments ADD COLUMN resident_type TEXT`);
    } catch { /* column already exists */ }
    console.log('[db] Schema ensured');

    db = drizzle(sqlite, { schema });

    seedApartments(db);
    console.log('[db] Database ready');

    return db;
  } catch (err) {
    console.error('[db] FATAL - Failed to initialize database:', err);
    throw err;
  }
}

export function getDbPath(): string {
  return path.join(app.getPath('userData'), 'cleaning-fund.db');
}

/** Close current connection and reinitialize from disk. */
export function resetDb() {
  if (sqliteInstance) {
    try { sqliteInstance.close(); } catch { /* ignore */ }
    sqliteInstance = null;
  }
  db = undefined as any;
  return getDb();
}
