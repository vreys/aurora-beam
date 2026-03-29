/**
 * Phone number utilities.
 *
 * Accepted formats:
 *   KG internal:   0555 111 222  (10 digits starting with 0) → stored as "996555111222"
 *   International: +X... any country  → stored as digits without +
 *
 * Stored as digits only, without +.
 */

const KG_CODE = '996';
const MIN_INTERNATIONAL_DIGITS = 7;
const MAX_INTERNATIONAL_DIGITS = 15;

/**
 * Normalize user input to stored format (digits only, no +).
 * Returns null if invalid, '' if empty.
 */
export function normalizePhone(input: string): string | null {
  const stripped = input.replace(/[^\d+]/g, '');

  if (stripped.length === 0) return '';

  // International: starts with +
  if (stripped.startsWith('+')) {
    const digits = stripped.slice(1);
    if (digits.length >= MIN_INTERNATIONAL_DIGITS && digits.length <= MAX_INTERNATIONAL_DIGITS) {
      return digits;
    }
    return null;
  }

  // KG internal: starts with 0, 10 digits
  if (stripped.startsWith('0') && stripped.length === 10) {
    return KG_CODE + stripped.slice(1);
  }

  // 9 digits without leading 0 — treat as KG local
  if (stripped.length === 9 && !stripped.startsWith('0')) {
    return KG_CODE + stripped;
  }

  return null;
}

/**
 * Format stored phone (digits) for display.
 */
export function formatPhone(stored: string): string {
  if (!stored) return '';

  // KG: 996XXXXXXXXX (12 digits) → +996 XXX XXX XXX
  if (stored.startsWith('996') && stored.length === 12) {
    const local = stored.slice(3);
    return `+996 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
  }

  // Russia: 7XXXXXXXXXX (11 digits) → +7 XXX XXX XX XX
  if (stored.startsWith('7') && stored.length === 11) {
    const n = stored.slice(1);
    return `+7 ${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6, 8)} ${n.slice(8)}`;
  }

  // US/Canada: 1XXXXXXXXXX (11 digits) → +1 XXX XXX XXXX
  if (stored.startsWith('1') && stored.length === 11) {
    const n = stored.slice(1);
    return `+1 ${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
  }

  // Generic: +digits with spaces every 3
  let result = '+';
  for (let i = 0; i < stored.length; i++) {
    if (i > 0 && i % 3 === 0) result += ' ';
    result += stored[i];
  }
  return result;
}

/**
 * Apply input mask as user types.
 * +... → international grouping
 * 0... → KG internal format (0XXX XXX XXX)
 */
export function applyPhoneMask(input: string): string {
  const raw = input.replace(/[^\d+]/g, '');

  // International mode: starts with +
  if (raw.startsWith('+')) {
    const digits = raw.slice(1).replace(/\D/g, '').slice(0, MAX_INTERNATIONAL_DIGITS);
    // Group: +CCC XXX XXX XXX...
    let result = '+';
    for (let i = 0; i < digits.length; i++) {
      if (i > 0 && i % 3 === 0) result += ' ';
      result += digits[i];
    }
    return result;
  }

  // KG internal: starts with 0 or just digits
  const digits = raw.replace(/\D/g, '').slice(0, 10);
  if (digits.length <= 4) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
}

/**
 * Validate: returns error message or null if valid.
 */
export function validatePhone(input: string): string | null {
  if (!input.trim()) return null;
  const result = normalizePhone(input);
  if (result === null) {
    return 'Неверный формат. Используйте 0555 111 222 или +код номер';
  }
  return null;
}
