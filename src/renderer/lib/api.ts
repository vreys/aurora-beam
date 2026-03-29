import type { ElectronApi } from '../../preload/preload';

declare global {
  interface Window {
    api: ElectronApi;
  }
}

export const api = window.api;
