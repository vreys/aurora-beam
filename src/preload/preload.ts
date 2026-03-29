import { contextBridge, ipcRenderer } from 'electron';
import { Channels } from '../shared/channels';

const api = {
  // Apartments
  apartments: {
    getApartments: () => ipcRenderer.invoke(Channels.APARTMENTS_GET_ALL),
    toggleApartment: (id: number, isActive: boolean) =>
      ipcRenderer.invoke(Channels.APARTMENTS_TOGGLE, { id, isActive }),
    setInitialBalance: (id: number, amount: number) =>
      ipcRenderer.invoke(Channels.APARTMENTS_SET_INITIAL_BALANCE, { id, amount }),
    updateInfo: (data: { id: number; residentName: string; phone: string; notes: string; residentType: string | null }) =>
      ipcRenderer.invoke(Channels.APARTMENTS_UPDATE_INFO, data),
  },

  // Tariffs
  tariffs: {
    getBaseTariffs: () => ipcRenderer.invoke(Channels.TARIFFS_GET_BASE),
    createBaseTariff: (data: unknown) =>
      ipcRenderer.invoke(Channels.TARIFFS_SET_BASE, data),
    updateBaseTariff: (data: { id: number; startDate: string; monthlyAmount: number; cleaningCost: number; cleanerName: string }) =>
      ipcRenderer.invoke(Channels.TARIFFS_UPDATE_BASE, data),
    deleteBaseTariff: (id: number) =>
      ipcRenderer.invoke(Channels.TARIFFS_DELETE_BASE, { id }),
    getAllOverrideYears: () =>
      ipcRenderer.invoke(Channels.TARIFFS_GET_ALL_OVERRIDE_YEARS),
    getOverrides: (apartmentId: number, year: number) =>
      ipcRenderer.invoke(Channels.TARIFFS_GET_OVERRIDES, { apartmentId, year }),
    saveOverride: (apartmentId: number, year: number, months: unknown) =>
      ipcRenderer.invoke(Channels.TARIFFS_SET_OVERRIDE, { apartmentId, year, months }),
  },

  // Payments
  payments: {
    createPayment: (data: unknown) =>
      ipcRenderer.invoke(Channels.PAYMENTS_CREATE, data),
    updatePayment: (id: number, data: unknown) =>
      ipcRenderer.invoke(Channels.PAYMENTS_UPDATE, { id, ...(data as object) }),
    deletePayment: (id: number) =>
      ipcRenderer.invoke(Channels.PAYMENTS_DELETE, { id }),
    getRecentPayments: (limit?: number) =>
      ipcRenderer.invoke(Channels.PAYMENTS_GET_RECENT, { limit }),
    getPaymentAllocations: (paymentId: number) =>
      ipcRenderer.invoke(Channels.PAYMENTS_GET_ALLOCATIONS, { paymentId }),
  },

  // Dashboard
  dashboard: {
    getDashboardData: (year: number) =>
      ipcRenderer.invoke(Channels.DASHBOARD_GET_YEAR_DATA, { year }),
    getDashboardSummary: () =>
      ipcRenderer.invoke(Channels.DASHBOARD_GET_SUMMARY),
  },

  // Cleaner
  cleaner: {
    addCleaningJob: (data: unknown) =>
      ipcRenderer.invoke(Channels.CLEANER_ADD_JOB, data),
    addAdvance: (data: unknown) =>
      ipcRenderer.invoke(Channels.CLEANER_ADD_ADVANCE, data),
    updateCleanerTransaction: (id: number, data: unknown) =>
      ipcRenderer.invoke(Channels.CLEANER_UPDATE_TRANSACTION, { id, ...(data as object) }),
    deleteCleanerTransaction: (id: number) =>
      ipcRenderer.invoke(Channels.CLEANER_DELETE_TRANSACTION, { id }),
    getCleanerTransactions: (limit?: number) =>
      ipcRenderer.invoke(Channels.CLEANER_GET_TRANSACTIONS, { limit }),
    getCleanerBalance: () =>
      ipcRenderer.invoke(Channels.CLEANER_GET_BALANCE),
    getCleanerCurrentInfo: () =>
      ipcRenderer.invoke(Channels.CLEANER_GET_CURRENT_INFO),
  },

  // Audit
  audit: {
    getAuditPage: (page: number, limit?: number) =>
      ipcRenderer.invoke(Channels.AUDIT_GET_PAGE, { page, limit }),
  },

  // Data
  data: {
    importDatabase: (filePath: string) =>
      ipcRenderer.invoke(Channels.DATA_IMPORT, filePath),
    exportPdf: () => ipcRenderer.invoke(Channels.DATA_EXPORT_PDF),
    exportDb: () => ipcRenderer.invoke(Channels.DATA_EXPORT_DB),
    print: () => ipcRenderer.invoke(Channels.DATA_PRINT),
  },

  // Sync
  sync: {
    getConfig: () => ipcRenderer.invoke(Channels.SYNC_GET_CONFIG),
    setFolder: () => ipcRenderer.invoke(Channels.SYNC_SET_FOLDER),
    disable: () => ipcRenderer.invoke(Channels.SYNC_DISABLE),
    getStatus: () => ipcRenderer.invoke(Channels.SYNC_GET_STATUS),
    setupComplete: () => ipcRenderer.invoke(Channels.SYNC_SETUP_COMPLETE),
  },

  // Dialogs
  dialogs: {
    showOpenDialog: () => ipcRenderer.invoke('dialog:openFile'),
  },
};

export type ElectronApi = typeof api;

contextBridge.exposeInMainWorld('api', api);
