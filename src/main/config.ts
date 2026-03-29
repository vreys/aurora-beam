import { app } from 'electron';
import path from 'path';
import fs from 'fs';

export interface AppConfig {
  syncFolderPath: string | null;
}

const CONFIG_PATH = path.join(app.getPath('userData'), 'config.json');

export function readConfig(): AppConfig {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf-8');
      return JSON.parse(raw);
    }
  } catch {
    console.error('[config] Failed to read config.json');
  }
  return { syncFolderPath: null };
}

export function writeConfig(config: AppConfig): void {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
  } catch (err) {
    console.error('[config] Failed to write config.json:', err);
    throw err;
  }
}

export function configExists(): boolean {
  return fs.existsSync(CONFIG_PATH);
}
