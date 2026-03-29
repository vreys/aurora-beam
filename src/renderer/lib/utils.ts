import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Extract a clean error message from IPC errors.
 * Handles: Electron IPC wrappers, Zod validation JSON, and plain errors.
 */
export function getErrorMessage(err: unknown, fallback = 'Произошла ошибка'): string {
  if (!(err instanceof Error)) return fallback;
  let msg = err.message;

  // Strip Electron IPC prefix: "Error invoking remote method 'channel': Error: ..."
  const ipcMatch = msg.match(/Error invoking remote method '[^']+': (?:Error: )?(.+)/s);
  if (ipcMatch) msg = ipcMatch[1];

  // Try to parse Zod validation errors (JSON array of issues)
  const trimmed = msg.trim();
  if (trimmed.startsWith('[') && trimmed.includes('"message"')) {
    try {
      const issues = JSON.parse(trimmed) as { message: string }[];
      if (Array.isArray(issues) && issues.length > 0) {
        return issues.map((i) => i.message).join('. ');
      }
    } catch {
      // not valid JSON, fall through
    }
  }

  return msg || fallback;
}
