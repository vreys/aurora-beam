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
  monthlyAmount: z.number().positive('Сумма в месяц должна быть больше 0'),
  cleaningCost: z.number().positive('Стоимость уборки должна быть больше 0'),
  cleanerName: z.string(),
});

export const updateBaseTariffSchema = z.object({
  id: z.number().int().positive(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  monthlyAmount: z.number().positive('Сумма в месяц должна быть больше 0'),
  cleaningCost: z.number().positive('Стоимость уборки должна быть больше 0'),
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
  cost: z.number().min(0).optional(),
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
  cost: z.number().min(0).nullable().optional(),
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
