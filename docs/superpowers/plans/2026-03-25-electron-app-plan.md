# Aurora Beam Electron App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reimplement the home-app (apartment cleaning fund manager) as an Electron desktop app with a fresh dark UI.

**Architecture:** Electron Forge + Vite builds a single-window app. Main process owns SQLite via better-sqlite3 + Drizzle ORM. Renderer is a React 19 SPA with shadcn/ui + Tailwind dark theme. IPC bridge connects them via typed channels. TanStack Query manages renderer-side caching.

**Tech Stack:** Electron + Forge (Vite plugin), React 19, React Router, shadcn/ui, Tailwind CSS, Lucide React, better-sqlite3, Drizzle ORM, Zod, TanStack Query, sonner, Vitest

**Reference project:** `../home-app` — read this for business logic, schema, and feature parity.

**Spec:** `docs/superpowers/specs/2026-03-25-electron-app-design.md`

---

## File Structure

```
aurora-beam/
├── package.json
├── forge.config.ts                    # Electron Forge config with Vite plugin
├── tsconfig.json
├── vite.main.config.ts               # Vite config for main process
├── vite.preload.config.ts            # Vite config for preload script
├── vite.renderer.config.ts           # Vite config for renderer
├── tailwind.config.ts                # Tailwind dark theme config
├── postcss.config.js
├── drizzle.config.ts                 # Drizzle kit config
├── index.html                        # Renderer entry HTML
├── src/
│   ├── main/
│   │   ├── index.ts                  # Electron main process entry
│   │   ├── db.ts                     # SQLite + Drizzle singleton
│   │   ├── schema.ts                 # Drizzle schema (ported from home-app)
│   │   ├── ipc/
│   │   │   ├── index.ts              # Register all IPC handlers
│   │   │   ├── apartments.ts         # Apartment IPC handlers
│   │   │   ├── tariffs.ts            # Tariff IPC handlers
│   │   │   ├── payments.ts           # Payment IPC handlers
│   │   │   ├── dashboard.ts          # Dashboard IPC handlers
│   │   │   ├── cleaner.ts            # Cleaner IPC handlers
│   │   │   ├── audit.ts              # Audit IPC handlers
│   │   │   └── data.ts               # Data import IPC handlers
│   │   └── lib/
│   │       ├── allocation.ts         # Payment allocation logic
│   │       ├── reallocate.ts         # Reallocation logic
│   │       ├── tariff-resolver.ts    # Tariff resolution logic
│   │       └── audit.ts              # Audit logging helper
│   ├── preload/
│   │   └── index.ts                  # contextBridge + typed API
│   ├── renderer/
│   │   ├── App.tsx                   # Root app with router
│   │   ├── index.tsx                 # Renderer entry point
│   │   ├── index.css                 # Tailwind imports + dark theme
│   │   ├── lib/
│   │   │   └── api.ts               # Typed wrapper around window.api
│   │   ├── components/
│   │   │   ├── ui/                   # shadcn/ui components (installed via CLI)
│   │   │   ├── Sidebar.tsx           # Icon sidebar navigation
│   │   │   ├── Layout.tsx            # Sidebar + main content layout
│   │   │   ├── FundSummaryCards.tsx   # Balance summary cards
│   │   │   ├── YearSelector.tsx       # Year navigation arrows
│   │   │   ├── YearlyTable.tsx        # Payment grid table
│   │   │   ├── PaymentForm.tsx        # New payment form
│   │   │   ├── PaymentList.tsx        # Recent payments list
│   │   │   ├── CleanerFormTabs.tsx    # Job/Advance tab toggle
│   │   │   ├── CleaningJobForm.tsx    # Cleaning job form
│   │   │   ├── AdvancePaymentForm.tsx # Advance payment form
│   │   │   ├── CleanerTransactionList.tsx # Transaction history
│   │   │   ├── CleanerCalendar.tsx    # Calendar view
│   │   │   ├── OverrideForm.tsx       # Tariff override form
│   │   │   ├── InitialBalanceInput.tsx # Inline balance editor
│   │   │   ├── AuditTable.tsx         # Audit log table
│   │   │   └── AuditDetailModal.tsx   # Audit detail modal
│   │   └── pages/
│   │       ├── DashboardPage.tsx
│   │       ├── ApartmentsPage.tsx
│   │       ├── TariffsPage.tsx
│   │       ├── PaymentsPage.tsx
│   │       ├── CleaningPage.tsx
│   │       └── AuditPage.tsx
│   └── shared/
│       ├── types.ts                  # Shared TypeScript types
│       ├── channels.ts              # IPC channel name constants
│       └── validation.ts            # Zod schemas (shared)
├── tests/
│   ├── main/
│   │   ├── allocation.test.ts
│   │   ├── reallocate.test.ts
│   │   ├── tariff-resolver.test.ts
│   │   ├── balance.test.ts
│   │   └── ipc-payments.test.ts
│   └── renderer/
│       ├── PaymentForm.test.tsx
│       └── YearlyTable.test.tsx
└── resources/
    └── icon.png                      # App icon
```

---

## Task 1: Scaffold Electron Forge + Vite Project

**Files:**
- Create: `package.json`, `forge.config.ts`, `vite.main.config.ts`, `vite.preload.config.ts`, `vite.renderer.config.ts`, `tsconfig.json`, `index.html`, `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/index.tsx`, `src/renderer/App.tsx`

- [ ] **Step 1: Initialize Electron Forge with Vite template**

```bash
cd /Users/vasiliyreys/Code/aurora-beam
npx create-electron-app@latest . --template=vite-typescript
```

If the directory is not empty, move existing files (docs, .git) out temporarily, scaffold, then move back.

- [ ] **Step 2: Verify scaffold runs**

```bash
npm start
```

Expected: An Electron window opens with the default template content. Close it with Cmd+Q.

- [ ] **Step 3: Install core dependencies**

```bash
npm install react react-dom react-router-dom @tanstack/react-query better-sqlite3 drizzle-orm zod sonner lucide-react
npm install -D @types/react @types/react-dom @types/better-sqlite3 drizzle-kit tailwindcss @tailwindcss/vite postcss autoprefixer
```

- [ ] **Step 4: Configure Vite for React in renderer**

Update `vite.renderer.config.ts`:

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@renderer': path.resolve(__dirname, 'src/renderer'),
    },
  },
});
```

Install the React Vite plugin:

```bash
npm install -D @vitejs/plugin-react
```

- [ ] **Step 5: Set up Tailwind CSS dark theme**

Create `src/renderer/index.css`:

```css
@import "tailwindcss";

:root {
  color-scheme: dark;
}

body {
  @apply bg-slate-900 text-slate-200;
  margin: 0;
  font-family: system-ui, -apple-system, sans-serif;
}
```

- [ ] **Step 6: Set up minimal React entry**

Update `index.html` to mount React:

```html
<!DOCTYPE html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Aurora Beam</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/renderer/index.tsx"></script>
  </body>
</html>
```

Create `src/renderer/index.tsx`:

```tsx
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';

const root = createRoot(document.getElementById('root')!);
root.render(<App />);
```

Create `src/renderer/App.tsx`:

```tsx
export function App() {
  return <div className="p-4 text-slate-200">Aurora Beam</div>;
}
```

- [ ] **Step 7: Configure main process for native modules**

Update `forge.config.ts` to handle `better-sqlite3` as an external package. Ensure `vite.main.config.ts` has:

```typescript
import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    rollupOptions: {
      external: ['better-sqlite3'],
    },
  },
});
```

- [ ] **Step 8: Verify app starts with React**

```bash
npm start
```

Expected: Electron window shows "Aurora Beam" text on dark background.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: scaffold Electron Forge + Vite + React project"
```

---

## Task 2: Shared Types, Channels, and Validation

**Files:**
- Create: `src/shared/types.ts`, `src/shared/channels.ts`, `src/shared/validation.ts`

- [ ] **Step 1: Create shared IPC channel constants**

Create `src/shared/channels.ts`:

```typescript
export const Channels = {
  // Apartments
  APARTMENTS_GET_ALL: 'apartments:getAll',
  APARTMENTS_TOGGLE: 'apartments:toggle',
  APARTMENTS_SET_INITIAL_BALANCE: 'apartments:setInitialBalance',

  // Tariffs
  TARIFFS_GET_BASE: 'tariffs:getBase',
  TARIFFS_SET_BASE: 'tariffs:setBase',
  TARIFFS_GET_OVERRIDES: 'tariffs:getOverrides',
  TARIFFS_SET_OVERRIDE: 'tariffs:setOverride',

  // Payments
  PAYMENTS_CREATE: 'payments:create',
  PAYMENTS_UPDATE: 'payments:update',
  PAYMENTS_DELETE: 'payments:delete',
  PAYMENTS_GET_RECENT: 'payments:getRecent',
  PAYMENTS_GET_ALLOCATIONS: 'payments:getAllocations',

  // Dashboard
  DASHBOARD_GET_YEAR_DATA: 'dashboard:getYearData',
  DASHBOARD_GET_SUMMARY: 'dashboard:getSummary',

  // Cleaner
  CLEANER_ADD_JOB: 'cleaner:addJob',
  CLEANER_ADD_ADVANCE: 'cleaner:addAdvance',
  CLEANER_UPDATE_TRANSACTION: 'cleaner:updateTransaction',
  CLEANER_DELETE_TRANSACTION: 'cleaner:deleteTransaction',
  CLEANER_GET_TRANSACTIONS: 'cleaner:getTransactions',
  CLEANER_GET_BALANCE: 'cleaner:getBalance',
  CLEANER_GET_CURRENT_INFO: 'cleaner:getCurrentInfo',

  // Audit
  AUDIT_GET_PAGE: 'audit:getPage',

  // Data
  DATA_IMPORT: 'data:import',
  DATA_EXPORT_PDF: 'data:exportPdf',
} as const;
```

- [ ] **Step 2: Create shared types**

Create `src/shared/types.ts`:

```typescript
export type Apartment = {
  id: number;
  number: number;
  isActive: boolean;
  createdAt: string;
};

export type BaseTariff = {
  id: number;
  startDate: string;
  monthlyAmount: number;
  cleaningCost: number;
  cleanerName: string;
  createdAt: string;
};

export type Payment = {
  id: number;
  apartmentId: number;
  paymentDate: string;
  amount: number;
  paymentMethod: string;
  isInitial: boolean;
  createdAt: string;
};

export type PaymentWithApartment = Payment & {
  apartmentNumber: number;
};

export type PaymentAllocation = {
  id: number;
  paymentId: number;
  apartmentId: number;
  year: number;
  monthNumber: number;
  allocatedAmount: number;
};

export type CleanerTransaction = {
  id: number;
  type: 'job' | 'advance' | 'correction';
  date: string;
  amount: number;
  cost: number | null;
  note: string;
  createdAt: string;
};

export type AuditLog = {
  id: number;
  action: string;
  entityType: string;
  entityId: number | null;
  summary: string;
  details: string;
  createdAt: string;
};

export type CellData = {
  paid: number;
  required: number | null;
};

export type DashboardRow = {
  apartmentId: number;
  apartmentNumber: number;
  months: Record<number, CellData>;
  totalPaid: number;
  totalRequired: number;
  debtToDate: number;
};

export type DashboardSummary = {
  fundBalance: number;
  cleanerBalance: number;
  remainingJobs: number;
  cleanerName: string;
};

export type TariffOverride = {
  tariffId: number;
  months: Record<number, number>;
} | null;

export type CleanerCurrentInfo = {
  cleaningCost: number;
  cleanerName: string;
};

export type IpcError = {
  code: string;
  message: string;
};
```

- [ ] **Step 3: Create Zod validation schemas**

Create `src/shared/validation.ts`:

```typescript
import { z } from 'zod';

export const createPaymentSchema = z.object({
  apartmentId: z.number().int().positive(),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z.number().positive('Сумма должна быть больше 0'),
  paymentMethod: z.enum(['cash', 'mbank']),
});

export const updatePaymentSchema = z.object({
  id: z.number().int().positive(),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z.number().positive('Сумма должна быть больше 0'),
  paymentMethod: z.enum(['cash', 'mbank']),
});

export const createBaseTariffSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  monthlyAmount: z.number().positive(),
  cleaningCost: z.number().min(0),
  cleanerName: z.string(),
});

export const saveOverrideSchema = z.object({
  apartmentId: z.number().int().positive(),
  year: z.number().int().min(2000).max(2100),
  months: z.record(z.string(), z.number().min(0)),
});

export const cleanerJobSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z.number().min(0, 'Сумма не может быть отрицательной'),
  cost: z.number().min(0).optional(), // actual cleaning cost, pre-filled from tariff
  note: z.string().default(''),
});

export const cleanerAdvanceSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z.number().positive('Сумма должна быть больше 0'),
  note: z.string().default(''),
});

export const updateCleanerTransactionSchema = z.object({
  id: z.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z.number().min(0),
  cost: z.number().min(0).nullable().optional(), // only for job type
  note: z.string().default(''),
});

export const toggleApartmentSchema = z.object({
  id: z.number().int().positive(),
  isActive: z.boolean(),
});

export const setInitialBalanceSchema = z.object({
  id: z.number().int().positive(),
  amount: z.number().min(0),
});
```

- [ ] **Step 4: Commit**

```bash
git add src/shared/
git commit -m "feat: add shared types, IPC channels, and validation schemas"
```

---

## Task 3: Database Schema and Connection

**Files:**
- Create: `src/main/schema.ts`, `src/main/db.ts`, `drizzle.config.ts`

- [ ] **Step 1: Create Drizzle schema**

Create `src/main/schema.ts` — port directly from `../home-app/src/db/schema.ts`. Copy the full schema including all tables, relations, and indexes. The file is identical except import paths don't use `@/` aliases (use relative imports within main process).

Reference: `../home-app/src/db/schema.ts` — copy the entire file contents.

- [ ] **Step 2: Create database connection singleton**

Create `src/main/db.ts`:

```typescript
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { app } from 'electron';
import path from 'path';
import fs from 'fs';
import * as schema from './schema';

let db: ReturnType<typeof drizzle<typeof schema>>;

export function getDb() {
  if (db) return db;

  const userDataPath = app.getPath('userData');
  const dbPath = path.join(userDataPath, 'cleaning-fund.db');

  // Ensure directory exists
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const sqlite = new Database(dbPath);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');

  db = drizzle(sqlite, { schema });
  return db;
}

export function getDbPath(): string {
  return path.join(app.getPath('userData'), 'cleaning-fund.db');
}
```

- [ ] **Step 3: Create Drizzle config**

Create `drizzle.config.ts`:

```typescript
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/main/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  dbCredentials: {
    url: './data/cleaning-fund-dev.db',
  },
});
```

- [ ] **Step 4: Add auto-schema creation and apartment seeding to db.ts**

In `getDb()`, after creating the sqlite instance, run `CREATE TABLE IF NOT EXISTS` statements for all tables. Then seed 26 apartments if the table is empty:

```typescript
function ensureSchema(sqlite: Database.Database) {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS apartments (id INTEGER PRIMARY KEY AUTOINCREMENT, number INTEGER NOT NULL UNIQUE, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now')));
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

function seedApartments(db: ReturnType<typeof drizzle>) {
  const count = db.select({ count: sql<number>`count(*)` }).from(apartments).get();
  if (count?.count === 0) {
    for (let i = 1; i <= 26; i++) {
      db.insert(apartments).values({ number: i }).run();
    }
  }
}
```

Call both in `getDb()` after creating the drizzle instance.

- [ ] **Step 5: Add db:push script to package.json**

Add to `scripts` in `package.json`:

```json
"db:push": "drizzle-kit push"
```

- [ ] **Step 6: Commit**

```bash
git add src/main/schema.ts src/main/db.ts drizzle.config.ts
git commit -m "feat: add database schema, connection, auto-create tables, and seed apartments"
```

---

## Task 4: Business Logic (allocation, tariff-resolver, reallocation, audit)

**Files:**
- Create: `src/main/lib/tariff-resolver.ts`, `src/main/lib/allocation.ts`, `src/main/lib/reallocate.ts`, `src/main/lib/audit.ts`
- Create: `tests/main/tariff-resolver.test.ts`, `tests/main/allocation.test.ts`, `tests/main/reallocate.test.ts`

- [ ] **Step 1: Write tariff-resolver tests**

Create `tests/main/tariff-resolver.test.ts`:

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import * as schema from '../../src/main/schema';
import { getEffectiveTariff } from '../../src/main/lib/tariff-resolver';

function createTestDb() {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  // Push schema manually for tests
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
    // Insert an apartment
    db.insert(schema.apartments).values({ number: 1 }).run();
    // Insert base tariff starting 2025-01-01
    db.insert(schema.baseTariffs).values({
      startDate: '2025-01-01',
      monthlyAmount: 200,
      cleaningCost: 500,
      cleanerName: 'Тест',
    }).run();
  });

  it('returns base tariff when no override exists', () => {
    const result = getEffectiveTariff(1, 2025, 3, db);
    expect(result).toBe(200);
  });

  it('returns null for months before any tariff', () => {
    const result = getEffectiveTariff(1, 2024, 6, db);
    expect(result).toBeNull();
  });

  it('returns override amount when override exists', () => {
    const tariff = db.insert(schema.apartmentYearTariffs)
      .values({ apartmentId: 1, year: 2025 }).returning().get();
    db.insert(schema.apartmentYearTariffMonths)
      .values({ apartmentYearTariffId: tariff.id, monthNumber: 3, amount: 150 }).run();

    const result = getEffectiveTariff(1, 2025, 3, db);
    expect(result).toBe(150);
  });

  it('falls back to base tariff for months without override', () => {
    const tariff = db.insert(schema.apartmentYearTariffs)
      .values({ apartmentId: 1, year: 2025 }).returning().get();
    db.insert(schema.apartmentYearTariffMonths)
      .values({ apartmentYearTariffId: tariff.id, monthNumber: 3, amount: 150 }).run();

    // Month 4 has no override — should use base
    const result = getEffectiveTariff(1, 2025, 4, db);
    expect(result).toBe(200);
  });
});
```

- [ ] **Step 2: Run tariff-resolver tests to see them fail**

```bash
npx vitest run tests/main/tariff-resolver.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement tariff-resolver**

Create `src/main/lib/tariff-resolver.ts` — port from `../home-app/src/lib/tariff-resolver.ts`. Replace `import { db as defaultDb } from "@/db"` with a `db` parameter (no default — always passed explicitly from IPC handlers). Keep the same query logic.

Reference: `../home-app/src/lib/tariff-resolver.ts`

```typescript
import { baseTariffs, apartmentYearTariffs, apartmentYearTariffMonths } from '../schema';
import { eq, and, lte, desc } from 'drizzle-orm';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DbLike = any;

export function getEffectiveTariff(
  apartmentId: number,
  year: number,
  month: number,
  db: DbLike
): number | null {
  // Check apartment override
  const override = db
    .select()
    .from(apartmentYearTariffs)
    .where(
      and(
        eq(apartmentYearTariffs.apartmentId, apartmentId),
        eq(apartmentYearTariffs.year, year)
      )
    )
    .get();

  if (override) {
    const monthOverride = db
      .select()
      .from(apartmentYearTariffMonths)
      .where(
        and(
          eq(apartmentYearTariffMonths.apartmentYearTariffId, override.id),
          eq(apartmentYearTariffMonths.monthNumber, month)
        )
      )
      .get();

    if (monthOverride) {
      return monthOverride.amount;
    }
  }

  // Fall back to base tariff
  const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
  const tariff = db
    .select()
    .from(baseTariffs)
    .where(lte(baseTariffs.startDate, monthStart))
    .orderBy(desc(baseTariffs.startDate))
    .limit(1)
    .get();

  return tariff?.monthlyAmount ?? null;
}
```

- [ ] **Step 4: Run tariff-resolver tests**

```bash
npx vitest run tests/main/tariff-resolver.test.ts
```

Expected: All 4 tests PASS.

- [ ] **Step 5: Write allocation tests**

Create `tests/main/allocation.test.ts` — test that payments allocate to earliest unpaid month first, stop when exhausted, and handle partial payments. Use the same `createTestDb()` helper.

Key test cases:
- Allocates full payment to one month
- Allocates excess across multiple months
- Skips already-paid months
- Handles partial payment for a month

- [ ] **Step 6: Implement allocation**

Create `src/main/lib/allocation.ts` — port from `../home-app/src/lib/allocation.ts`. Same logic, no default db parameter.

Reference: `../home-app/src/lib/allocation.ts`

- [ ] **Step 7: Run allocation tests**

```bash
npx vitest run tests/main/allocation.test.ts
```

Expected: All PASS.

- [ ] **Step 8: Write reallocation tests**

Create `tests/main/reallocate.test.ts` — test that reallocation deletes existing allocations and re-processes all payments for an apartment (initials first, then by date).

- [ ] **Step 9: Implement reallocation**

Create `src/main/lib/reallocate.ts` — port from `../home-app/src/lib/reallocate.ts`.

Reference: `../home-app/src/lib/reallocate.ts`

- [ ] **Step 10: Run reallocation tests**

```bash
npx vitest run tests/main/reallocate.test.ts
```

Expected: All PASS.

- [ ] **Step 11: Implement audit helper**

Create `src/main/lib/audit.ts` — port from `../home-app/src/lib/audit.ts`:

```typescript
import { auditLogs } from '../schema';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DbLike = any;

export function logAudit(
  action: string,
  entityType: string,
  entityId: number | null,
  summary: string,
  details: Record<string, unknown>,
  db: DbLike
) {
  db.insert(auditLogs)
    .values({
      action,
      entityType,
      entityId,
      summary,
      details: JSON.stringify(details),
    })
    .run();
}
```

- [ ] **Step 12: Commit**

```bash
git add src/main/lib/ tests/main/
git commit -m "feat: add core business logic with tests (allocation, tariff, reallocation, audit)"
```

---

## Task 5: Preload Script and IPC Bridge

**Files:**
- Create: `src/preload/index.ts`
- Modify: `src/main/index.ts`

- [ ] **Step 1: Create the preload script**

Create `src/preload/index.ts`:

```typescript
import { contextBridge, ipcRenderer } from 'electron';
import { Channels } from '../shared/channels';

const api = {
  // Apartments
  getApartments: () => ipcRenderer.invoke(Channels.APARTMENTS_GET_ALL),
  toggleApartment: (id: number, isActive: boolean) =>
    ipcRenderer.invoke(Channels.APARTMENTS_TOGGLE, id, isActive),
  setInitialBalance: (id: number, amount: number) =>
    ipcRenderer.invoke(Channels.APARTMENTS_SET_INITIAL_BALANCE, id, amount),

  // Tariffs
  getBaseTariffs: () => ipcRenderer.invoke(Channels.TARIFFS_GET_BASE),
  createBaseTariff: (data: { startDate: string; monthlyAmount: number; cleaningCost: number; cleanerName: string }) =>
    ipcRenderer.invoke(Channels.TARIFFS_SET_BASE, data),
  getOverrides: (apartmentId: number, year: number) =>
    ipcRenderer.invoke(Channels.TARIFFS_GET_OVERRIDES, apartmentId, year),
  saveOverride: (apartmentId: number, year: number, months: Record<number, number>) =>
    ipcRenderer.invoke(Channels.TARIFFS_SET_OVERRIDE, apartmentId, year, months),

  // Payments
  createPayment: (data: { apartmentId: number; paymentDate: string; amount: number; paymentMethod: string }) =>
    ipcRenderer.invoke(Channels.PAYMENTS_CREATE, data),
  updatePayment: (id: number, data: { paymentDate: string; amount: number; paymentMethod: string }) =>
    ipcRenderer.invoke(Channels.PAYMENTS_UPDATE, id, data),
  deletePayment: (id: number) => ipcRenderer.invoke(Channels.PAYMENTS_DELETE, id),
  getRecentPayments: (limit?: number) => ipcRenderer.invoke(Channels.PAYMENTS_GET_RECENT, limit),
  getPaymentAllocations: (paymentId: number) =>
    ipcRenderer.invoke(Channels.PAYMENTS_GET_ALLOCATIONS, paymentId),

  // Dashboard
  getDashboardData: (year: number) => ipcRenderer.invoke(Channels.DASHBOARD_GET_YEAR_DATA, year),
  getDashboardSummary: () => ipcRenderer.invoke(Channels.DASHBOARD_GET_SUMMARY),

  // Cleaner
  addCleaningJob: (data: { date: string; amount: number; note: string }) =>
    ipcRenderer.invoke(Channels.CLEANER_ADD_JOB, data),
  addAdvance: (data: { date: string; amount: number; note: string }) =>
    ipcRenderer.invoke(Channels.CLEANER_ADD_ADVANCE, data),
  updateCleanerTransaction: (id: number, data: { date: string; amount: number; note: string }) =>
    ipcRenderer.invoke(Channels.CLEANER_UPDATE_TRANSACTION, id, data),
  deleteCleanerTransaction: (id: number) =>
    ipcRenderer.invoke(Channels.CLEANER_DELETE_TRANSACTION, id),
  getCleanerTransactions: (limit?: number) =>
    ipcRenderer.invoke(Channels.CLEANER_GET_TRANSACTIONS, limit),
  getCleanerBalance: () => ipcRenderer.invoke(Channels.CLEANER_GET_BALANCE),
  getCleanerCurrentInfo: () => ipcRenderer.invoke(Channels.CLEANER_GET_CURRENT_INFO),

  // Audit
  getAuditPage: (page: number, limit?: number) =>
    ipcRenderer.invoke(Channels.AUDIT_GET_PAGE, page, limit),

  // Data
  importDatabase: (filePath: string) => ipcRenderer.invoke(Channels.DATA_IMPORT, filePath),
  exportPdf: (html: string) => ipcRenderer.invoke(Channels.DATA_EXPORT_PDF, html),

  // Dialogs
  showOpenDialog: () => ipcRenderer.invoke('dialog:openFile'),
};

export type ElectronApi = typeof api;

contextBridge.exposeInMainWorld('api', api);
```

- [ ] **Step 2: Create renderer-side typed API wrapper**

Create `src/renderer/lib/api.ts`:

```typescript
import type { ElectronApi } from '../../preload/index';

declare global {
  interface Window {
    api: ElectronApi;
  }
}

export const api = window.api;
```

- [ ] **Step 3: Update main process entry to wire preload**

Update `src/main/index.ts` to create the BrowserWindow with the preload script path and register IPC handlers (placeholder for now):

```typescript
import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'path';
import { getDb } from './db';
import { registerAllHandlers } from './ipc';

declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string;
declare const MAIN_WINDOW_VITE_NAME: string;

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`));
  }
}

app.whenReady().then(() => {
  // Initialize database
  getDb();

  // Register IPC handlers
  registerAllHandlers();

  // File dialog handler
  ipcMain.handle('dialog:openFile', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'SQLite Database', extensions: ['db'] }],
    });
    return result.canceled ? null : result.filePaths[0];
  });

  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
```

- [ ] **Step 4: Create IPC handler registration stub**

Create `src/main/ipc/index.ts`:

```typescript
import { registerApartmentHandlers } from './apartments';
import { registerTariffHandlers } from './tariffs';
import { registerPaymentHandlers } from './payments';
import { registerDashboardHandlers } from './dashboard';
import { registerCleanerHandlers } from './cleaner';
import { registerAuditHandlers } from './audit';
import { registerDataHandlers } from './data';

export function registerAllHandlers() {
  registerApartmentHandlers();
  registerTariffHandlers();
  registerPaymentHandlers();
  registerDashboardHandlers();
  registerCleanerHandlers();
  registerAuditHandlers();
  registerDataHandlers();
}
```

Create empty stub files for each handler so the app compiles:
- `src/main/ipc/apartments.ts`
- `src/main/ipc/tariffs.ts`
- `src/main/ipc/payments.ts`
- `src/main/ipc/dashboard.ts`
- `src/main/ipc/cleaner.ts`
- `src/main/ipc/audit.ts`
- `src/main/ipc/data.ts`

Each stub exports a `register*Handlers` function that does nothing for now.

- [ ] **Step 5: Verify app still starts**

```bash
npm start
```

Expected: App starts without errors.

- [ ] **Step 6: Commit**

```bash
git add src/preload/ src/renderer/lib/api.ts src/main/index.ts src/main/ipc/
git commit -m "feat: add preload IPC bridge and typed API"
```

---

## Task 6: IPC Handlers — All Domains

**Files:**
- Modify: `src/main/ipc/apartments.ts`, `src/main/ipc/tariffs.ts`, `src/main/ipc/payments.ts`, `src/main/ipc/dashboard.ts`, `src/main/ipc/cleaner.ts`, `src/main/ipc/audit.ts`, `src/main/ipc/data.ts`
- Create: `tests/main/ipc-payments.test.ts`, `tests/main/balance.test.ts`

Each IPC handler follows this pattern:
1. Validate input with Zod
2. Call Drizzle queries (inside transaction for mutations)
3. Log audit for mutations
4. Return typed result
5. Wrap in try/catch, return `{ error: { code, message } }` on failure

- [ ] **Step 1: Implement apartments IPC handlers**

Port from `../home-app/src/actions/apartments.ts`. Handlers: `getAll`, `toggle`, `setInitialBalance`.

Reference: `../home-app/src/actions/apartments.ts` and the initial balance logic from `../home-app/src/app/apartments/page.tsx`.

- [ ] **Step 2: Implement tariffs IPC handlers**

Port from `../home-app/src/actions/tariffs.ts`. Handlers: `getBase`, `setBase`, `getOverrides`, `setOverride`.

Reference: `../home-app/src/actions/tariffs.ts`

- [ ] **Step 3: Implement payments IPC handlers**

Port from `../home-app/src/actions/payments.ts`. Handlers: `create`, `update`, `delete`, `getRecent`, `getAllocations`.

Reference: `../home-app/src/actions/payments.ts`

- [ ] **Step 4: Write payment IPC integration test**

Create `tests/main/ipc-payments.test.ts` — test the payment handler functions directly (not via IPC, but the handler logic). Test creating a payment creates allocation and audit log.

- [ ] **Step 5: Run payment tests**

```bash
npx vitest run tests/main/ipc-payments.test.ts
```

Expected: All PASS.

- [ ] **Step 6: Implement dashboard IPC handlers**

Port from `../home-app/src/actions/dashboard.ts`. Handlers: `getYearData`, `getSummary`.

Reference: `../home-app/src/actions/dashboard.ts` and the balance functions from `../home-app/src/actions/cleaner.ts`.

- [ ] **Step 7: Implement cleaner IPC handlers**

Port from `../home-app/src/actions/cleaner.ts`. Handlers: `addJob`, `addAdvance`, `updateTransaction`, `deleteTransaction`, `getTransactions`, `getBalance`, `getCurrentInfo`.

Reference: `../home-app/src/actions/cleaner.ts`

- [ ] **Step 8: Write balance calculation tests**

Create `tests/main/balance.test.ts` — test `getFundBalance`, `getCleanerBalance`, `getRemainingJobs` with various scenarios.

- [ ] **Step 9: Run balance tests**

```bash
npx vitest run tests/main/balance.test.ts
```

Expected: All PASS.

- [ ] **Step 10: Implement audit IPC handlers**

Port audit page query. Handler: `getPage(page, limit)` returns paginated audit logs.

- [ ] **Step 11: Implement data import IPC handler**

Handler: `import(filePath)` — validates the source DB has expected tables, copies to `app.getPath('userData')/cleaning-fund.db`.

- [ ] **Step 12: Commit**

```bash
git add src/main/ipc/ tests/main/
git commit -m "feat: implement all IPC handlers with tests"
```

---

## Task 7: shadcn/ui Setup and Layout Shell

**Files:**
- Create/Modify: shadcn components, `src/renderer/components/Sidebar.tsx`, `src/renderer/components/Layout.tsx`, `src/renderer/App.tsx`

- [ ] **Step 1: Initialize shadcn/ui**

```bash
npx shadcn@latest init
```

Select: TypeScript, dark theme, slate base color. Configure `components.json` to point to `src/renderer/components/ui`.

- [ ] **Step 2: Install required shadcn components**

```bash
npx shadcn@latest add button input label select tabs dialog table card toast badge tooltip
```

Also install sonner:

```bash
npm install sonner
```

- [ ] **Step 3: Create Sidebar component**

Create `src/renderer/components/Sidebar.tsx`:

Dark sidebar (~56px), 6 icon buttons using Lucide icons (LayoutDashboard, Building2, Receipt, Wallet, CalendarCheck, FileText). Active state uses `bg-blue-600` highlight. Tooltips show Russian labels on hover. Uses React Router's `useLocation` and `useNavigate`.

- [ ] **Step 4: Create Layout component**

Create `src/renderer/components/Layout.tsx`:

Flex layout with Sidebar on left, `<Outlet />` for page content on right with `bg-slate-800` background and padding.

- [ ] **Step 5: Set up React Router in App.tsx**

Update `src/renderer/App.tsx`:

```tsx
import { HashRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { ApartmentsPage } from './pages/ApartmentsPage';
import { TariffsPage } from './pages/TariffsPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { CleaningPage } from './pages/CleaningPage';
import { AuditPage } from './pages/AuditPage';

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/apartments" element={<ApartmentsPage />} />
            <Route path="/tariffs" element={<TariffsPage />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="/cleaning" element={<CleaningPage />} />
            <Route path="/audit" element={<AuditPage />} />
          </Route>
        </Routes>
      </HashRouter>
      <Toaster theme="dark" />
    </QueryClientProvider>
  );
}
```

- [ ] **Step 6: Create placeholder pages**

Create each page file in `src/renderer/pages/` with a simple heading:

```tsx
export function DashboardPage() {
  return <div><h1 className="text-xl font-semibold text-slate-100">Главная</h1></div>;
}
```

Repeat for ApartmentsPage (Квартиры), TariffsPage (Тарифы), PaymentsPage (Платежи), CleaningPage (Журнал уборки), AuditPage (Аудит).

- [ ] **Step 7: Verify layout and navigation**

```bash
npm start
```

Expected: App shows dark sidebar with 6 icons. Clicking icons navigates between placeholder pages.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: add shadcn/ui, sidebar navigation, and layout shell"
```

---

## Task 8: Dashboard Page

**Files:**
- Create: `src/renderer/components/FundSummaryCards.tsx`, `src/renderer/components/YearSelector.tsx`, `src/renderer/components/YearlyTable.tsx`
- Modify: `src/renderer/pages/DashboardPage.tsx`

- [ ] **Step 1: Create FundSummaryCards component**

Port design from `../home-app/src/components/FundSummaryCards.tsx`. Three cards:
- Fund Balance (blue accent `bg-blue-950/50 border-blue-500/20`)
- Cleaner Balance (context-dependent: blue if positive, red if negative, green if zero)
- Remaining Jobs (purple accent)

Plus cleaner name display. Use shadcn Card component as base.

- [ ] **Step 2: Create YearSelector component**

Port from `../home-app/src/components/YearSelector.tsx`. Left/right arrows with year display. Uses state, calls `onYearChange` callback.

- [ ] **Step 3: Create YearlyTable component**

Port from `../home-app/src/components/YearlyTable.tsx`. This is the largest component:
- Table with apartment rows x month columns
- Color-coded cells: green (paid), yellow (partial), red (unpaid/past-due), gray (future/no tariff)
- Footer row with per-column totals
- Current month column highlighted
- Debt column on right

Use dark theme colors from the spec mockup (see `docs/superpowers/specs/2026-03-25-electron-app-design.md` dashboard section).

Reference: `../home-app/src/components/YearlyTable.tsx` for the logic.

- [ ] **Step 4: Wire up DashboardPage**

Update `src/renderer/pages/DashboardPage.tsx` to use TanStack Query:

```tsx
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { FundSummaryCards } from '../components/FundSummaryCards';
import { YearSelector } from '../components/YearSelector';
import { YearlyTable } from '../components/YearlyTable';
import { useState } from 'react';

export function DashboardPage() {
  const [year, setYear] = useState(new Date().getFullYear());

  const { data: summary } = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: () => api.getDashboardSummary(),
  });

  const { data: rows } = useQuery({
    queryKey: ['dashboard', 'yearData', year],
    queryFn: () => api.getDashboardData(year),
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-xl font-semibold text-slate-100">Главная</h1>
        <YearSelector year={year} onYearChange={setYear} />
      </div>
      {summary && <FundSummaryCards summary={summary} />}
      {rows && <YearlyTable rows={rows} year={year} />}
    </div>
  );
}
```

- [ ] **Step 5: Write YearlyTable test**

Create `tests/renderer/YearlyTable.test.tsx` — test that the table renders correct color-coded cells for paid/partial/unpaid/future states, renders the footer totals row, and displays debt correctly.

- [ ] **Step 6: Run YearlyTable test**

```bash
npx vitest run tests/renderer/YearlyTable.test.tsx
```

Expected: All PASS.

- [ ] **Step 7: Verify dashboard renders**

```bash
npm start
```

Expected: Dashboard page shows summary cards (with zeros/defaults) and the year table.

- [ ] **Step 8: Commit**

```bash
git add src/renderer/components/FundSummaryCards.tsx src/renderer/components/YearSelector.tsx src/renderer/components/YearlyTable.tsx src/renderer/pages/DashboardPage.tsx tests/renderer/YearlyTable.test.tsx
git commit -m "feat: implement dashboard page with summary cards and yearly table"
```

---

## Task 9: Payments Page

**Files:**
- Create: `src/renderer/components/PaymentForm.tsx`, `src/renderer/components/PaymentList.tsx`
- Modify: `src/renderer/pages/PaymentsPage.tsx`
- Create: `tests/renderer/PaymentForm.test.tsx`

- [ ] **Step 1: Create PaymentForm component**

Split view left side. Fields:
- Apartment selector (dropdown of active apartments)
- Amount input
- Date input (default today)
- Payment method toggle (cash/mbank)
- Allocation preview (shown after amount entered — calls `getPaymentAllocations` or computes locally)
- Submit button

Uses `useMutation` from TanStack Query. On success, invalidates `['payments']` and `['dashboard']` queries. Shows success/error toast.

Reference: `../home-app/src/components/PaymentForm.tsx`

- [ ] **Step 2: Create PaymentList component**

Split view right side. Shows recent payments with apartment number, amount, date, method. Each row has edit/delete actions.

Reference: `../home-app/src/components/PaymentList.tsx`

- [ ] **Step 3: Wire up PaymentsPage**

Two-column layout: PaymentForm on left, PaymentList on right.

- [ ] **Step 4: Write PaymentForm test**

Create `tests/renderer/PaymentForm.test.tsx` — test that form validates required fields and calls API on submit.

- [ ] **Step 5: Run tests**

```bash
npx vitest run tests/renderer/PaymentForm.test.tsx
```

Expected: All PASS.

- [ ] **Step 6: Verify payments page works**

```bash
npm start
```

Expected: Can create a payment, see it in the list, and see it reflected on the dashboard.

- [ ] **Step 7: Commit**

```bash
git add src/renderer/components/PaymentForm.tsx src/renderer/components/PaymentList.tsx src/renderer/pages/PaymentsPage.tsx tests/renderer/
git commit -m "feat: implement payments page with form, list, and allocation preview"
```

---

## Task 10: Apartments Page

**Files:**
- Create: `src/renderer/components/InitialBalanceInput.tsx`
- Modify: `src/renderer/pages/ApartmentsPage.tsx`

- [ ] **Step 1: Create InitialBalanceInput component**

Inline editable balance input per apartment row. Shows current initial balance, click to edit, save on blur/enter.

Reference: `../home-app/src/components/InitialBalanceInput.tsx`

- [ ] **Step 2: Implement ApartmentsPage**

List of 26 apartments. Each row shows:
- Apartment number
- Active/inactive toggle (shadcn Switch)
- Initial balance (InitialBalanceInput)
- Active count summary at top

Uses TanStack Query for data fetching and mutations.

Reference: `../home-app/src/app/apartments/page.tsx`

- [ ] **Step 3: Verify apartments page**

```bash
npm start
```

Expected: Can toggle apartments and set initial balances.

- [ ] **Step 4: Commit**

```bash
git add src/renderer/components/InitialBalanceInput.tsx src/renderer/pages/ApartmentsPage.tsx
git commit -m "feat: implement apartments page with toggle and initial balance"
```

---

## Task 11: Tariffs Page (Base + Overrides Tabs)

**Files:**
- Create: `src/renderer/components/OverrideForm.tsx`
- Modify: `src/renderer/pages/TariffsPage.tsx`

- [ ] **Step 1: Implement TariffsPage with tabs**

Two tabs using shadcn Tabs component:
- **Base Tariffs tab:** List of existing tariffs + add form (start date, monthly amount, cleaning cost, cleaner name)
- **Overrides tab:** Apartment + year selector, 12-column month grid to set override amounts

Reference: `../home-app/src/app/tariffs/page.tsx` and `../home-app/src/app/tariffs/overrides/page.tsx`

- [ ] **Step 2: Create OverrideForm component**

Port from `../home-app/src/components/OverrideForm.tsx`. Apartment selector, year selector, 12 month inputs in a grid.

- [ ] **Step 3: Verify tariffs page**

```bash
npm start
```

Expected: Can create base tariffs and set per-apartment overrides.

- [ ] **Step 4: Commit**

```bash
git add src/renderer/components/OverrideForm.tsx src/renderer/pages/TariffsPage.tsx
git commit -m "feat: implement tariffs page with base tariffs and overrides tabs"
```

---

## Task 12: Cleaning Journal Page

**Files:**
- Create: `src/renderer/components/CleanerFormTabs.tsx`, `src/renderer/components/CleaningJobForm.tsx`, `src/renderer/components/AdvancePaymentForm.tsx`, `src/renderer/components/CleanerTransactionList.tsx`, `src/renderer/components/CleanerCalendar.tsx`
- Modify: `src/renderer/pages/CleaningPage.tsx`

- [ ] **Step 1: Create CleaningJobForm component**

Port from `../home-app/src/components/CleaningJobForm.tsx`. Fields: date, cost (pre-filled from `cleaner:getCurrentInfo`), note. Submit creates job via IPC.

- [ ] **Step 2: Create AdvancePaymentForm component**

Port from `../home-app/src/components/AdvancePaymentForm.tsx`. Fields: date, amount, note.

- [ ] **Step 3: Create CleanerFormTabs component**

Tab toggle between Job and Advance forms.

Reference: `../home-app/src/components/CleanerFormTabs.tsx`

- [ ] **Step 4: Create CleanerTransactionList component**

Transaction history with type badges (green for job, blue for advance). Edit/delete with confirmation dialog.

Reference: `../home-app/src/components/CleanerTransactionList.tsx`

- [ ] **Step 5: Create CleanerCalendar component**

Calendar view showing transactions by date.

Reference: `../home-app/src/components/CleanerCalendar.tsx`

- [ ] **Step 6: Wire up CleaningPage**

Layout: Summary cards at top, then form tabs + transaction list side by side, calendar below.

Reference: `../home-app/src/app/cleaning/page.tsx`

- [ ] **Step 7: Verify cleaning page**

```bash
npm start
```

Expected: Can record jobs and advances, see transaction history and calendar.

- [ ] **Step 8: Commit**

```bash
git add src/renderer/components/Cleaner* src/renderer/components/AdvancePaymentForm.tsx src/renderer/components/CleaningJobForm.tsx src/renderer/pages/CleaningPage.tsx
git commit -m "feat: implement cleaning journal page with job/advance forms, history, and calendar"
```

---

## Task 13: Audit Page

**Files:**
- Create: `src/renderer/components/AuditTable.tsx`, `src/renderer/components/AuditDetailModal.tsx`
- Modify: `src/renderer/pages/AuditPage.tsx`

- [ ] **Step 1: Create AuditTable component**

Paginated table: timestamp, action, entity type, summary. 30 rows per page. Pagination buttons.

Reference: `../home-app/src/components/AuditTable.tsx`

- [ ] **Step 2: Create AuditDetailModal component**

Click a row to open a dialog showing the full JSON details (before/after).

Reference: `../home-app/src/components/AuditDetailModal.tsx`

- [ ] **Step 3: Wire up AuditPage**

```tsx
export function AuditPage() {
  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-100 mb-5">Аудит</h1>
      <AuditTable />
    </div>
  );
}
```

- [ ] **Step 4: Verify audit page**

```bash
npm start
```

Expected: Audit log shows entries with pagination and detail modal.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/components/Audit* src/renderer/pages/AuditPage.tsx
git commit -m "feat: implement audit page with paginated table and detail modal"
```

---

## Task 14: PDF Export

**Files:**
- Modify: `src/main/ipc/data.ts`, `src/renderer/pages/DashboardPage.tsx`

- [ ] **Step 1: Add PDF export IPC handler**

In `src/main/ipc/data.ts`, add handler for `data:exportPdf` that uses `mainWindow.webContents.printToPDF()`:

```typescript
ipcMain.handle(Channels.DATA_EXPORT_PDF, async () => {
  const win = BrowserWindow.getFocusedWindow();
  if (!win) throw new Error('No window');

  const { filePath } = await dialog.showSaveDialog(win, {
    defaultPath: `cleaning-fund-${new Date().toISOString().split('T')[0]}.pdf`,
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });

  if (!filePath) return null;

  const pdf = await win.webContents.printToPDF({
    printBackground: true,
    landscape: true,
  });

  fs.writeFileSync(filePath, pdf);
  return filePath;
});
```

- [ ] **Step 2: Add direct print IPC handler**

In `src/main/ipc/data.ts`, add a `data:print` handler:

```typescript
ipcMain.handle('data:print', async () => {
  const win = BrowserWindow.getFocusedWindow();
  if (!win) throw new Error('No window');
  win.webContents.print({ printBackground: true });
});
```

Add `DATA_PRINT: 'data:print'` to `src/shared/channels.ts` and `print: () => ipcRenderer.invoke(Channels.DATA_PRINT)` to preload.

- [ ] **Step 3: Add export/print buttons to DashboardPage**

Add two buttons in the header: "PDF" (saves file) and "Печать" (direct print). Before either action, the dashboard shows a print-friendly view with a report title header ("Отчёт за {year} год") and current date, white background, no sidebar.

- [ ] **Step 4: Add print-friendly CSS**

Add to `src/renderer/index.css`:

```css
@media print {
  body { background: white !important; color: black !important; }
  .sidebar { display: none !important; }
  .no-print { display: none !important; }
}

.print-header {
  display: none;
}

@media print {
  .print-header {
    display: block;
    text-align: center;
    margin-bottom: 16px;
    font-size: 18px;
    font-weight: bold;
  }
  .print-date {
    display: block;
    text-align: center;
    margin-bottom: 12px;
    font-size: 12px;
    color: #666;
  }
}
```

Add `.print-header` and `.print-date` elements to the YearlyTable component (hidden on screen, visible in print).

- [ ] **Step 5: Verify PDF export and direct print**

```bash
npm start
```

Expected: PDF button opens save dialog and saves the table with report header. Print button opens the OS print dialog.

- [ ] **Step 6: Commit**

```bash
git add src/main/ipc/data.ts src/shared/channels.ts src/preload/index.ts src/renderer/pages/DashboardPage.tsx src/renderer/components/YearlyTable.tsx src/renderer/index.css
git commit -m "feat: add PDF export and direct print for dashboard with report header"
```

---

## Task 15: Data Import (Migration from home-app)

**Files:**
- Modify: `src/main/ipc/data.ts`

- [ ] **Step 1: Implement data import handler**

In `src/main/ipc/data.ts`, handler for `data:import`:

1. User selects a `.db` file via native dialog (already in preload)
2. Open the source DB, validate it has expected tables (apartments, base_tariffs, payments, etc.)
3. Close current DB connection
4. Copy source file to `app.getPath('userData')/cleaning-fund.db`
5. Reopen DB connection
6. Return success

- [ ] **Step 2: Add import UI**

Add an "Import Database" option — could be in a settings area or as a first-run dialog when no database exists. For now, add a small import button on the Apartments page (since that's where initial setup happens).

- [ ] **Step 3: Verify import**

Copy the production DB from `../home-app/data/cleaning-fund.db`, import it via the UI, verify dashboard shows the existing data.

- [ ] **Step 4: Commit**

```bash
git add src/main/ipc/data.ts
git commit -m "feat: add database import for migration from home-app"
```

---

## Task 16: Final Polish and Packaging

**Files:**
- Modify: `forge.config.ts`, `package.json`
- Create: `resources/icon.png`

- [ ] **Step 1: Add app icon**

Create or source an app icon (`resources/icon.png`, 512x512). Configure in `forge.config.ts`.

- [ ] **Step 2: Configure Forge makers for macOS**

In `forge.config.ts`, configure the DMG maker:

```typescript
makers: [
  { name: '@electron-forge/maker-dmg', config: {} },
  { name: '@electron-forge/maker-zip', platforms: ['darwin'] },
],
```

Install maker:

```bash
npm install -D @electron-forge/maker-dmg
```

- [ ] **Step 3: Update package.json metadata**

```json
{
  "name": "aurora-beam",
  "productName": "Aurora Beam",
  "version": "1.0.0",
  "description": "Учёт фонда уборки подъезда",
  "author": "Vasiliy Reys"
}
```

- [ ] **Step 4: Build and package**

```bash
npm run make
```

Expected: Creates a distributable `.dmg` in the `out/` directory.

- [ ] **Step 5: Test the packaged app**

Open the DMG, drag app to Applications, launch it. Verify all features work.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: configure packaging and app metadata"
```

---

## Task Summary

| Task | Description | Dependencies |
|------|-------------|-------------|
| 1 | Scaffold Electron Forge + Vite + React | None |
| 2 | Shared types, channels, validation | None |
| 3 | Database schema, connection, auto-create tables, seed | Task 1 |
| 4 | Business logic (allocation, tariff, reallocation) + tests | Task 3 |
| 5 | Preload script and IPC bridge | Tasks 2, 3 |
| 6 | IPC handlers — all domains + tests | Tasks 4, 5 |
| 7 | shadcn/ui setup, sidebar, layout shell | Task 1 |
| 8 | Dashboard page + YearlyTable test | Tasks 6, 7 |
| 9 | Payments page + tests | Tasks 6, 7 |
| 10 | Apartments page | Tasks 6, 7 |
| 11 | Tariffs page | Tasks 6, 7 |
| 12 | Cleaning journal page | Tasks 6, 7 |
| 13 | Audit page | Tasks 6, 7 |
| 14 | PDF export + direct print | Task 8 |
| 15 | Data import | Task 6 |
| 16 | Polish and packaging | All above |

Tasks 8-13 can be worked on in parallel once Tasks 6 and 7 are complete.
