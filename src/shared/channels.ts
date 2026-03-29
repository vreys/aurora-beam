export const Channels = {
  // Apartments
  APARTMENTS_GET_ALL: 'apartments:getAll',
  APARTMENTS_TOGGLE: 'apartments:toggle',
  APARTMENTS_SET_INITIAL_BALANCE: 'apartments:setInitialBalance',
  APARTMENTS_UPDATE_INFO: 'apartments:updateInfo',

  // Tariffs
  TARIFFS_GET_BASE: 'tariffs:getBase',
  TARIFFS_SET_BASE: 'tariffs:setBase',
  TARIFFS_UPDATE_BASE: 'tariffs:updateBase',
  TARIFFS_DELETE_BASE: 'tariffs:deleteBase',
  TARIFFS_GET_ALL_OVERRIDE_YEARS: 'tariffs:getAllOverrideYears',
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

  // Sync
  SYNC_GET_CONFIG: 'sync:getConfig',
  SYNC_SET_FOLDER: 'sync:setFolder',
  SYNC_DISABLE: 'sync:disable',
  SYNC_GET_STATUS: 'sync:getStatus',
  SYNC_SETUP_COMPLETE: 'sync:setupComplete',

  // Data
  DATA_IMPORT: 'data:import',
  DATA_EXPORT_PDF: 'data:exportPdf',
  DATA_EXPORT_DB: 'data:exportDb',
  DATA_PRINT: 'data:print',
} as const;
