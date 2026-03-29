import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Extract a clean error message from IPC errors.
 * Electron wraps them as: "Error invoking remote method 'channel': Error: actual message"
 */
export function getErrorMessage(err: unknown, fallback = 'Произошла ошибка'): string {
  if (!(err instanceof Error)) return fallback;
  const msg = err.message;
  const match = msg.match(/Error invoking remote method '[^']+': Error: (.+)/);
  return match?.[1] ?? msg;
}
