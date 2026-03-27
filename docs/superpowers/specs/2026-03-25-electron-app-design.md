# Aurora Beam — Electron App Design Spec

Apartment Building Cleaning Fund Management System, reimplemented as a native-feeling Electron desktop app. Replaces the existing Next.js web app (`../home-app`) with identical features and a fresh dark UI.

## Reference

- Source project: `../home-app` (Next.js 16, SQLite, Drizzle ORM)
- Target project: `./` (aurora-beam)
- All UI text in Russian

## Architecture

### Tech Stack

- **Electron** with **Electron Forge** (Vite plugin) for build/packaging
- **React 19** + **React Router** (SPA in renderer process)
- **shadcn/ui** + **Tailwind CSS** + **Lucide React** icons
- **better-sqlite3** + **Drizzle ORM** (main process only)
- **Zod** for validation (shared between main/renderer)
- **TanStack Query (React Query)** for renderer-side data caching and invalidation
- **Vitest** + **React Testing Library** for tests
- **sonner** for toast notifications

### Process Model

```
Main Process              Preload (IPC Bridge)       Renderer (React SPA)
────────────────          ──────────────────         ────────────────────
SQLite/Drizzle ORM   <──  contextBridge/        <──  React 19
Zod validation             ipcRenderer/ipcMain       React Router
Print/PDF export                                     shadcn/ui + Tailwind
File system (DB)                                     TanStack Query
                                                     sonner (toasts)
```

### Data Flow

1. User action in React component
2. Component calls IPC via preload API
3. Main process handler validates input with Zod
4. Runs Drizzle query inside SQLite transaction (mutation + audit log)
5. Returns result to renderer
6. TanStack Query updates cache, invalidates related queries
7. UI re-renders

### Database

- **Engine:** SQLite with WAL mode, foreign keys enabled
- **Location:** `app.getPath('userData')/cleaning-fund.db`
- **Schema:** Same as existing home-app (see Data Models section)
- **Access:** Main process only, via better-sqlite3 + Drizzle ORM

## Navigation & Layout

### Sidebar

Fixed left sidebar, ~56px wide, background `#111827`:
- Icon buttons with tooltip on hover (Russian labels)
- Active state: blue background highlight

### Pages (top to bottom in sidebar)

1. **Dashboard** (LayoutDashboard) — Главная
2. **Apartments** (Building) — Квартиры
3. **Tariffs** (Receipt) — Тарифы (base + overrides as tabs)
4. **Payments** (Wallet) — Платежи
5. **Cleaning Journal** (CalendarCheck) — Журнал
6. **Audit Log** (FileText) — Аудит

### Main Content Area

- Background `#1e293b`, takes remaining width
- Page header with title and contextual actions
- Scrollable content below
- Native macOS title bar (no custom chrome)

## Data Models

Identical to home-app schema:

### apartments
| Column    | Type      | Notes                    |
|-----------|-----------|--------------------------|
| id        | integer   | PK, auto-increment       |
| number    | integer   | unique, 1-26             |
| isActive  | boolean   | default true             |
| createdAt | timestamp | default now              |

### baseTariffs
| Column       | Type      | Notes              |
|--------------|-----------|--------------------|
| id           | integer   | PK, auto-increment |
| startDate    | text      | date               |
| monthlyAmount| real      | monthly rate (som) |
| cleaningCost | real      | per-job cost       |
| cleanerName  | text      | current cleaner    |
| createdAt    | timestamp |                    |

### apartmentYearTariffs
| Column      | Type    | Notes                              |
|-------------|---------|------------------------------------|
| id          | integer | PK, auto-increment                 |
| apartmentId | integer | FK -> apartments.id                |
| year        | integer |                                    |
| createdAt   | timestamp |                                  |
| unique      |         | (apartmentId, year)                |

### apartmentYearTariffMonths
| Column               | Type    | Notes                                  |
|----------------------|---------|----------------------------------------|
| id                   | integer | PK, auto-increment                     |
| apartmentYearTariffId| integer | FK -> apartmentYearTariffs.id, cascade |
| monthNumber          | integer | 1-12                                   |
| amount               | real    | override amount                        |
| unique               |         | (apartmentYearTariffId, monthNumber)   |

### payments
| Column        | Type    | Notes                          |
|---------------|---------|--------------------------------|
| id            | integer | PK, auto-increment             |
| apartmentId   | integer | FK -> apartments.id            |
| paymentDate   | text    | date                           |
| amount        | real    | som                            |
| paymentMethod | text    | "cash" or "mbank"              |
| isInitial     | boolean | default false                  |
| createdAt     | timestamp |                              |

### paymentAllocations
| Column          | Type    | Notes                        |
|-----------------|---------|------------------------------|
| id              | integer | PK, auto-increment           |
| paymentId       | integer | FK -> payments.id, cascade   |
| apartmentId     | integer | FK -> apartments.id          |
| year            | integer |                              |
| monthNumber     | integer |                              |
| allocatedAmount | real    |                              |

### cleanerTransactions
| Column    | Type    | Notes                            |
|-----------|---------|----------------------------------|
| id        | integer | PK, auto-increment               |
| type      | text    | "job", "advance", or "correction"|
| date      | text    | date                             |
| amount    | real    | cash exchanged (>= 0)           |
| cost      | real    | nullable, actual cleaning cost   |
| note      | text    | default ""                       |
| createdAt | timestamp |                                |

### auditLogs
| Column     | Type    | Notes                    |
|------------|---------|--------------------------|
| id         | integer | PK, auto-increment       |
| action     | text    | e.g. "payment.create"    |
| entityType | text    | "payment", "tariff", etc |
| entityId   | integer | nullable                 |
| summary    | text    | human-readable           |
| details    | text    | JSON before/after        |
| createdAt  | timestamp |                        |

## Core Business Logic

Ported directly from `../home-app/src/lib/`:

### Payment Allocation (`allocation.ts`)
When a payment is recorded, it is allocated to unpaid months in chronological order (earliest first). For each month, the effective tariff is resolved (override > base tariff). Allocation stops when the payment amount is exhausted. Allocations are stored in `paymentAllocations` for audit. Runs inside a SQLite transaction for atomicity.

### Reallocation (`reallocate.ts`)
When a payment, initial balance, or tariff changes, all allocations for the affected apartment are deleted and re-processed. Initial balance payments are allocated first, then regular payments in chronological order by `paymentDate`. Ensures allocations stay consistent with current tariffs and amounts.

### Tariff Resolution (`tariff-resolver.ts`)
For a given apartment and month: check if the apartment has a per-month override for that year — if so, use that amount. Otherwise, find the most recent base tariff whose `startDate` is on or before the first day of the month. Returns null if no tariff covers that month.

### Balance Calculations
- **Fund Balance** = sum(all payments) - sum(cleaner job cash paid) - sum(advances paid)
- **Cleaner Balance** = sum(advances) + sum(job cash) - sum(job costs). Positive = cleaner owes us, Negative = we owe cleaner.
- **Remaining Jobs** = floor((fund balance + max(0, cleaner credit)) / current cleaning cost)

## IPC API

Typed IPC channels organized by domain:

### apartments
- `apartments:getAll` -> Apartment[]
- `apartments:toggle(id, isActive)` -> Apartment
- `apartments:setInitialBalance(id, amount)` -> void

### tariffs
- `tariffs:getBase` -> BaseTariff[]
- `tariffs:setBase(data)` -> BaseTariff
- `tariffs:getOverrides(apartmentId, year)` -> Override
- `tariffs:setOverride(apartmentId, year, months)` -> void

### payments
- `payments:create(data)` -> Payment (with allocation)
- `payments:update(id, data)` -> Payment
- `payments:delete(id)` -> void
- `payments:getRecent(limit)` -> Payment[]
- `payments:getAllocations(paymentId)` -> PaymentAllocation[]

### dashboard
- `dashboard:getYearData(year)` -> YearGrid
- `dashboard:getSummary` -> { fundBalance, cleanerBalance, remainingJobs, cleanerName }

### cleaner
- `cleaner:addJob(data)` -> CleanerTransaction
- `cleaner:addAdvance(data)` -> CleanerTransaction
- `cleaner:updateTransaction(id, data)` -> CleanerTransaction
- `cleaner:deleteTransaction(id)` -> void
- `cleaner:getTransactions(limit)` -> CleanerTransaction[]
- `cleaner:getBalance` -> { balance, description }
- `cleaner:getCurrentInfo` -> { cleaningCost, cleanerName }

### audit
- `audit:getPage(page, limit)` -> { entries, total }

### data
- `data:import(filePath)` -> void (one-time migration from home-app DB)
- `data:export` -> void (future: Google Drive backup)

## Page Designs

### Dashboard (Главная)
- Year selector (arrows + year label) in header
- 3 summary cards: Fund Balance (blue), Cleaner Balance (context-dependent: blue/positive, red/negative), Remaining Jobs (purple)
- Cleaner name displayed in summary area
- Payment grid table: apartment rows x month columns
  - Green cell: fully paid
  - Yellow cell: partially paid
  - Red cell: unpaid (past due)
  - Gray cell: future month / no tariff
  - Debt column on right (red if > 0, green if 0)
  - Footer row with per-column totals, grand total paid, grand total debt
- "Export" button: prints dashboard or saves as PDF via Electron's printToPDF
  - Print-friendly view includes report title and date header

### Apartments (Квартиры)
- List of 26 apartments with active/inactive toggle
- Inline initial balance editor per apartment
- Active count summary

### Tariffs (Тарифы)
- Two tabs: "Base Tariffs" and "Overrides"
- Base tab: list of tariffs with start date, monthly amount, cleaning cost, cleaner name. Add new form.
- Overrides tab: select apartment + year, set per-month amounts in a 12-column grid

### Payments (Платежи)
- Split view: form (left) + recent payments list (right)
- Form: apartment selector, amount, date, payment method (cash/mbank toggle)
- Allocation preview before saving
- Recent list: apartment, amount, date, method. Click to edit/delete.

### Cleaning Journal (Журнал)
- Summary cards: Fund Balance, Cleaner Balance (context-colored), Remaining Jobs, Cleaner Name
- Tab toggle: Job / Advance
- Job form: date, cost (pre-filled from current tariff via `cleaner:getCurrentInfo`), note
- Advance form: date, amount
- Transaction history list with type badges — click to edit/delete with confirmation
- Calendar view of transactions
- `correction` transaction type exists in schema but is not exposed in UI (legacy/manual-only)

### Audit Log (Аудит)
- Paginated table: timestamp, action, entity, summary
- Click row to open detail modal with before/after JSON
- 30 entries per page

## Export / Printing

- Electron's `webContents.printToPDF()` for PDF export of dashboard
- `webContents.print()` for direct printing
- Print-friendly view: white background, no sidebar, table only
- Replaces the html2canvas PNG export from home-app

## Error Handling

- IPC handlers wrapped in try/catch, errors serialized as `{ code, message }`
- Toast notifications via sonner in renderer
- SQLite transactions auto-rollback on failure
- Zod validation errors shown as form-level errors

## Testing

- **Main process:** Vitest, in-memory SQLite. Covers payment allocation, tariff resolution, reallocation, balance calculations.
- **IPC integration:** Validate input/output shapes.
- **Renderer:** Vitest + React Testing Library for payment form, dashboard table.
- No E2E tests initially.

## Data Migration

One-time import: user selects the existing `cleaning-fund.db` file via native file dialog. App validates the schema (checks expected tables exist) before copying to `app.getPath('userData')`. Handles the transition from home-app to aurora-beam.

## Out of Scope (Future)

- Google Drive backup/sync (replaces the git backup feature from home-app)
- i18n / English support
- E2E testing
- Auto-updates
- `correction` transaction type UI (schema supports it, but no UI form — manual/future use only)
