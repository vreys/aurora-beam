import { sqliteTable, text, integer, real, uniqueIndex } from "drizzle-orm/sqlite-core";
import { relations, sql } from "drizzle-orm";

export const apartments = sqliteTable("apartments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  number: integer("number").notNull().unique(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  residentName: text("resident_name").notNull().default(""),
  phone: text("phone").notNull().default(""),
  notes: text("notes").notNull().default(""),
  residentType: text("resident_type"),  // 'owner' | 'renter' | null
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
});

export const baseTariffs = sqliteTable("base_tariffs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  startDate: text("start_date").notNull(),
  monthlyAmount: real("monthly_amount").notNull(),
  cleaningCost: real("cleaning_cost").notNull().default(0),
  cleanerName: text("cleaner_name").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
});

export const apartmentYearTariffs = sqliteTable(
  "apartment_year_tariffs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    apartmentId: integer("apartment_id")
      .notNull()
      .references(() => apartments.id),
    year: integer("year").notNull(),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  },
  (table) => [
    uniqueIndex("apt_year_idx").on(table.apartmentId, table.year),
  ]
);

export const apartmentYearTariffMonths = sqliteTable(
  "apartment_year_tariff_months",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    apartmentYearTariffId: integer("apartment_year_tariff_id")
      .notNull()
      .references(() => apartmentYearTariffs.id, { onDelete: "cascade" }),
    monthNumber: integer("month_number").notNull(),
    amount: real("amount").notNull(),
  },
  (table) => [
    uniqueIndex("tariff_month_idx").on(
      table.apartmentYearTariffId,
      table.monthNumber
    ),
  ]
);

export const payments = sqliteTable("payments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  apartmentId: integer("apartment_id")
    .notNull()
    .references(() => apartments.id),
  paymentDate: text("payment_date").notNull(),
  amount: real("amount").notNull(),
  paymentMethod: text("payment_method").notNull().default("cash"),
  isInitial: integer("is_initial", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
});

export const paymentAllocations = sqliteTable("payment_allocations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  paymentId: integer("payment_id")
    .notNull()
    .references(() => payments.id, { onDelete: "cascade" }),
  apartmentId: integer("apartment_id")
    .notNull()
    .references(() => apartments.id),
  year: integer("year").notNull(),
  monthNumber: integer("month_number").notNull(),
  allocatedAmount: real("allocated_amount").notNull(),
});

export const cleanerTransactions = sqliteTable("cleaner_transactions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  type: text("type").notNull(), // 'job', 'advance', 'correction'
  date: text("date").notNull(),
  amount: real("amount").notNull(), // cash that changes hands: >= 0 for job/advance, any for correction
  cost: real("cost"), // actual cleaning cost for jobs (used for cleaner balance); null for advance/correction
  note: text("note").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`(datetime('now', 'localtime'))`),
});

export const auditLogs = sqliteTable("audit_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  action: text("action").notNull(), // e.g. "payment.create", "payment.delete", "tariff.update"
  entityType: text("entity_type").notNull(), // "payment", "tariff", "apartment", "override", "initial_balance"
  entityId: integer("entity_id"),
  summary: text("summary").notNull(),
  details: text("details").notNull(), // JSON string with before/after data
  createdAt: text("created_at").notNull().default(sql`(datetime('now', 'localtime'))`),
});

// Relations
export const apartmentsRelations = relations(apartments, ({ many }) => ({
  payments: many(payments),
  yearTariffs: many(apartmentYearTariffs),
}));

export const baseTariffsRelations = relations(baseTariffs, () => ({}));

export const apartmentYearTariffsRelations = relations(
  apartmentYearTariffs,
  ({ one, many }) => ({
    apartment: one(apartments, {
      fields: [apartmentYearTariffs.apartmentId],
      references: [apartments.id],
    }),
    months: many(apartmentYearTariffMonths),
  })
);

export const apartmentYearTariffMonthsRelations = relations(
  apartmentYearTariffMonths,
  ({ one }) => ({
    yearTariff: one(apartmentYearTariffs, {
      fields: [apartmentYearTariffMonths.apartmentYearTariffId],
      references: [apartmentYearTariffs.id],
    }),
  })
);

export const paymentsRelations = relations(payments, ({ one, many }) => ({
  apartment: one(apartments, {
    fields: [payments.apartmentId],
    references: [apartments.id],
  }),
  allocations: many(paymentAllocations),
}));

export const paymentAllocationsRelations = relations(
  paymentAllocations,
  ({ one }) => ({
    payment: one(payments, {
      fields: [paymentAllocations.paymentId],
      references: [payments.id],
    }),
    apartment: one(apartments, {
      fields: [paymentAllocations.apartmentId],
      references: [apartments.id],
    }),
  })
);
