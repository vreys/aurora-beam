# Sync Folder Feature — Design Spec

Auto-backup the database to a user-chosen cloud-synced folder (iCloud Drive, Google Drive, etc.) without risking SQLite corruption.

## Architecture

**Two-copy model:**
- **Working copy** at `app.getPath('userData')/cleaning-fund.db` — fast, WAL mode, all reads/writes go here
- **Sync copy** at `<syncFolderPath>/cleaning-fund.db` — clean single-file copy, safe for cloud sync

**Config:** `app.getPath('userData')/config.json`
```json
{ "syncFolderPath": "/path/to/cloud/folder" }
```

No sync folder configured = local-only mode (app works exactly as before).

## Sync Behavior

### After every mutation
- IPC handler completes the DB operation and returns to renderer
- Then asynchronously runs `VACUUM INTO '<syncFolderPath>/cleaning-fund.db'`
- Non-blocking: doesn't slow down the UI
- If sync folder is unavailable (unmounted, network error): log warning, don't fail the operation

### On startup
1. Read `config.json` for `syncFolderPath`
2. If no sync folder configured → normal startup
3. If sync folder has `cleaning-fund.db`:
   - Compare `mtime` of sync copy vs local copy
   - If sync is newer → copy sync file over local, then `resetDb()`
   - If local is newer or same → normal startup
4. If sync folder is empty → push local copy to sync folder via `VACUUM INTO`

### Edge cases
- Sync folder deleted/moved → app works locally, shows warning in Settings
- User changes sync folder → next mutation pushes to new location
- First launch with no DB anywhere → create local DB, seed apartments, push to sync folder

## UI

### First launch setup (SetupPage)
Shown when `config.json` doesn't exist or has no `syncFolderPath`:
- Full-screen view replacing normal layout
- "Выберите папку для синхронизации" + native folder picker button
- "Пропустить" link for local-only mode
- Brief explanation text about iCloud/Google Drive

### Settings > Данные tab
- **Sync folder section:**
  - Current path or "Не настроено"
  - "Изменить" button → native folder picker
  - "Отключить" button → removes syncFolderPath from config
  - Status: green "Синхронизировано" / yellow "Папка недоступна"
- **Manual import/export section:** stays as-is below

## IPC Channels

- `sync:getConfig` → `{ syncFolderPath: string | null }`
- `sync:setSyncFolder` → opens native folder dialog, saves to config, triggers initial sync
- `sync:disableSyncFolder` → removes syncFolderPath from config
- `sync:getStatus` → `{ connected: boolean, lastSynced: string | null }`

## Files to Create/Modify

- Create: `src/main/config.ts` — read/write config.json
- Create: `src/main/sync.ts` — syncToFolder(), syncFromFolderIfNewer()
- Modify: `src/main/ipc/data.ts` — new sync IPC handlers
- Modify: `src/shared/channels.ts` — new channel constants
- Modify: `src/preload/preload.ts` — expose sync API
- Create: `src/renderer/pages/SetupPage.tsx` — first launch folder picker
- Modify: `src/renderer/pages/SettingsPage.tsx` — rework Data tab
- Modify: `src/renderer/App.tsx` — conditional routing
- Modify: `src/main/index.ts` — startup sync check

## Out of Scope

- Real-time file watching (no fswatch/chokidar)
- Conflict resolution beyond last-write-wins (mtime)
- Multi-device simultaneous use
- Encryption of the sync copy
