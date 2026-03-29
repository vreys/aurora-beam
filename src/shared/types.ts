export type Apartment = {
  id: number;
  number: number;
  isActive: boolean;
  residentName: string;
  phone: string;
  notes: string;
  residentType: 'owner' | 'renter' | null;
  createdAt: string;
  initialBalance: number;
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
