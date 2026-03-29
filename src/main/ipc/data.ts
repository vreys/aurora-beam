import { ipcMain, BrowserWindow, dialog } from 'electron';
import { app } from 'electron';
import { Channels } from '../../shared/channels';
import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { resetDb } from '../db';
import { readConfig, writeConfig, configExists } from '../config';
import { syncToFolder, getSyncStatus } from '../sync';

const REQUIRED_TABLES = [
  'apartments',
  'base_tariffs',
  'apartment_year_tariffs',
  'apartment_year_tariff_months',
  'payments',
  'payment_allocations',
  'cleaner_transactions',
  'audit_logs',
];

export function registerDataHandlers() {
  ipcMain.handle(Channels.DATA_IMPORT, async (_event, raw) => {
    try {
      const sourcePath = raw as string;

      if (!sourcePath || !fs.existsSync(sourcePath)) {
        throw new Error('Source file not found');
      }

      // Validate that the source DB has the expected tables
      const srcSqlite = new Database(sourcePath, { readonly: true });
      const tables = srcSqlite
        .prepare("SELECT name FROM sqlite_master WHERE type='table'")
        .all() as { name: string }[];
      const tableNames = new Set(tables.map((t) => t.name));

      const missing = REQUIRED_TABLES.filter((t) => !tableNames.has(t));
      if (missing.length > 0) {
        srcSqlite.close();
        throw new Error(`Source database is missing required tables: ${missing.join(', ')}`);
      }
      srcSqlite.close();

      // Copy to userData path
      const userDataPath = app.getPath('userData');
      const destPath = path.join(userDataPath, 'cleaning-fund.db');

      // Backup existing db if present
      if (fs.existsSync(destPath)) {
        const backupPath = path.join(userDataPath, `cleaning-fund.backup.${Date.now()}.db`);
        fs.copyFileSync(destPath, backupPath);
      }

      fs.copyFileSync(sourcePath, destPath);
      // Also copy WAL/SHM if they exist alongside the source
      for (const ext of ['-wal', '-shm']) {
        const src = sourcePath + ext;
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, destPath + ext);
        }
      }

      // Reinitialize DB connection with the imported data
      resetDb();

      return { ok: true, destPath };
    } catch (err) {
      return { error: { code: 'DATA_IMPORT_ERROR', message: (err as Error).message } };
    }
  });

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

  ipcMain.handle(Channels.DATA_EXPORT_DB, async () => {
    try {
      const userDataPath = app.getPath('userData');
      const dbPath = path.join(userDataPath, 'cleaning-fund.db');

      if (!fs.existsSync(dbPath)) {
        throw new Error('База данных не найдена');
      }

      const win = BrowserWindow.getFocusedWindow();
      if (!win) throw new Error('No window');

      const { filePath } = await dialog.showSaveDialog(win, {
        defaultPath: `cleaning-fund-${new Date().toISOString().split('T')[0]}.db`,
        filters: [{ name: 'SQLite Database', extensions: ['db'] }],
      });

      if (!filePath) return null;

      // Use VACUUM INTO to create a clean standalone copy (no WAL/SHM files)
      const sqlite = new Database(dbPath);
      sqlite.exec(`VACUUM INTO '${filePath.replace(/'/g, "''")}'`);
      sqlite.close();

      return filePath;
    } catch (err) {
      throw err;
    }
  });

  ipcMain.handle(Channels.DATA_PRINT, async () => {
    const win = BrowserWindow.getFocusedWindow();
    if (!win) throw new Error('No window');
    win.webContents.print({ printBackground: true });
  });

  // Sync handlers
  ipcMain.handle(Channels.SYNC_GET_CONFIG, async () => {
    return { ...readConfig(), configExists: configExists() };
  });

  ipcMain.handle(Channels.SYNC_SET_FOLDER, async () => {
    const win = BrowserWindow.getFocusedWindow();
    if (!win) throw new Error('No window');

    const result = await dialog.showOpenDialog(win, {
      properties: ['openDirectory', 'createDirectory'],
      title: 'Выберите папку для синхронизации',
    });

    if (result.canceled || !result.filePaths?.[0]) return null;

    const folderPath = result.filePaths[0];
    writeConfig({ ...readConfig(), syncFolderPath: folderPath });

    // Push current DB to sync folder immediately
    syncToFolder();

    return folderPath;
  });

  ipcMain.handle(Channels.SYNC_DISABLE, async () => {
    writeConfig({ ...readConfig(), syncFolderPath: null });
    return { ok: true };
  });

  ipcMain.handle(Channels.SYNC_GET_STATUS, async () => {
    return getSyncStatus();
  });

  ipcMain.handle(Channels.SYNC_SETUP_COMPLETE, async () => {
    // Mark setup as done even if user skipped sync folder
    if (!configExists()) {
      writeConfig({ syncFolderPath: null });
    }
    return { ok: true };
  });
}
