import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { getDbPath, resetDb } from './db';
import { readConfig } from './config';

const SYNC_DB_NAME = 'cleaning-fund.db';

function getSyncDbPath(): string | null {
  const config = readConfig();
  if (!config.syncFolderPath) return null;
  return path.join(config.syncFolderPath, SYNC_DB_NAME);
}

function isFolderAvailable(folderPath: string): boolean {
  try {
    fs.accessSync(folderPath, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Schedule a sync after a short debounce.
 * Multiple rapid mutations only trigger one sync.
 */
let syncTimer: ReturnType<typeof setTimeout> | null = null;

export function scheduleSyncToFolder(): void {
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    syncToFolder();
  }, 1000);
}

/**
 * Push a clean copy of the working DB to the sync folder.
 * Uses VACUUM INTO for a single-file, WAL-free copy.
 */
export function syncToFolder(): void {
  try {
    const config = readConfig();
    if (!config.syncFolderPath) return;

    if (!isFolderAvailable(config.syncFolderPath)) {
      console.warn('[sync] Sync folder unavailable:', config.syncFolderPath);
      return;
    }

    const localDbPath = getDbPath();
    if (!fs.existsSync(localDbPath)) return;

    const syncPath = path.join(config.syncFolderPath, SYNC_DB_NAME);

    // VACUUM INTO creates a clean standalone copy
    const sqlite = new Database(localDbPath, { readonly: true });
    // Remove existing sync file first (VACUUM INTO won't overwrite)
    if (fs.existsSync(syncPath)) {
      fs.unlinkSync(syncPath);
    }
    sqlite.exec(`VACUUM INTO '${syncPath.replace(/'/g, "''")}'`);
    sqlite.close();

    console.log('[sync] Synced to folder');
  } catch (err) {
    console.error('[sync] Failed to sync to folder:', err);
    // Don't throw — sync failures should not break the app
  }
}

/**
 * On startup: if the sync copy is newer than the local copy, import it.
 * Returns true if the local DB was replaced.
 */
export function syncFromFolderIfNewer(): boolean {
  try {
    const config = readConfig();
    if (!config.syncFolderPath) return false;

    const syncPath = path.join(config.syncFolderPath, SYNC_DB_NAME);
    const localPath = getDbPath();

    if (!fs.existsSync(syncPath)) {
      // Sync folder is empty — push local to it after DB init
      return false;
    }

    if (!isFolderAvailable(config.syncFolderPath)) {
      console.warn('[sync] Sync folder unavailable at startup');
      return false;
    }

    const syncStat = fs.statSync(syncPath);
    const localExists = fs.existsSync(localPath);
    const localStat = localExists ? fs.statSync(localPath) : null;

    if (!localExists || syncStat.mtimeMs > localStat!.mtimeMs) {
      console.log('[sync] Sync copy is newer, importing...');
      // Backup local if it exists
      if (localExists) {
        const backupPath = localPath + `.backup.${Date.now()}`;
        fs.copyFileSync(localPath, backupPath);
      }
      fs.copyFileSync(syncPath, localPath);
      // Clean up any stale WAL/SHM from previous local sessions
      for (const ext of ['-wal', '-shm']) {
        const p = localPath + ext;
        if (fs.existsSync(p)) fs.unlinkSync(p);
      }
      return true;
    }

    console.log('[sync] Local copy is current');
    return false;
  } catch (err) {
    console.error('[sync] Failed to check/import from sync folder:', err);
    return false;
  }
}

/**
 * Get sync status for the UI.
 */
export function getSyncStatus(): { connected: boolean; lastSynced: string | null; folderPath: string | null } {
  const config = readConfig();
  if (!config.syncFolderPath) {
    return { connected: false, lastSynced: null, folderPath: null };
  }

  const syncPath = path.join(config.syncFolderPath, SYNC_DB_NAME);
  const available = isFolderAvailable(config.syncFolderPath);
  let lastSynced: string | null = null;

  if (available && fs.existsSync(syncPath)) {
    const stat = fs.statSync(syncPath);
    lastSynced = stat.mtime.toISOString();
  }

  return { connected: available, lastSynced, folderPath: config.syncFolderPath };
}
