/**
 * Kyrgyzstan phone number utilities.
 *
 * Accepted formats:
 *   Internal:      0555 111 222  (10 digits starting with 0)
 *   International: +996 555 111 222
 *
 * Stored as digits only: "996555111222" (always international without +)
 */

const KG_CODE = '996';

/** Strip everything except digits and leading + */
function stripNonDigits(input: string): string {
  return input.replace(/[^\d+]/g, '');
}

/**
 * Normalize a user input to a canonical 12-digit string (996XXXXXXXXX).
 * Returns null if invalid.
 */
export function normalizePhone(input: string): string | null {
  const stripped = stripNonDigits(input);

  // International with +996
  if (stripped.startsWith('+996')) {
    const digits = stripped.slice(1); // remove +
    if (digits.length === 12) return digits;
    return null;
  }

  // International without + but starts with 996
  if (stripped.startsWith('996') && stripped.length === 12) {
    return stripped;
  }

  // Internal: starts with 0, 10 digits
  if (stripped.startsWith('0') && stripped.length === 10) {
    return KG_CODE + stripped.slice(1);
  }

  // Just 9 digits (without leading 0) — treat as local
  if (!stripped.startsWith('0') && !stripped.startsWith('+') && stripped.length === 9) {
    return KG_CODE + stripped;
  }

  // Empty is OK
  if (stripped.length === 0) return '';

  return null;
}

/**
 * Format a stored phone (12 digits) for display.
 * Returns "+996 555 111 222"
 */
export function formatPhone(stored: string): string {
  if (!stored) return '';
  if (stored.length === 12 && stored.startsWith(KG_CODE)) {
    const local = stored.slice(3); // 9 digits
    return `+996 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
  }
  // Fallback: return as-is
  return stored;
}

/**
 * Apply input mask as user types.
 * Formats towards: 0555 111 222 (internal) or +996 555 111 222 (international)
 */
export function applyPhoneMask(input: string): string {
  const raw = input.replace(/[^\d+]/g, '');

  // International mode: starts with +
  if (raw.startsWith('+')) {
    const digits = raw.slice(1).replace(/\D/g, '').slice(0, 12);
    if (digits.length <= 3) return '+' + digits;
    if (digits.length <= 6) return `+${digits.slice(0, 3)} ${digits.slice(3)}`;
    if (digits.length <= 9) return `+${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
    return `+${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 9)} ${digits.slice(9)}`;
  }

  // Internal mode: starts with 0 or digits
  const digits = raw.replace(/\D/g, '').slice(0, 10);
  if (digits.length <= 4) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
}

/**
 * Validate: returns error message or null if valid.
 */
export function validatePhone(input: string): string | null {
  if (!input.trim()) return null; // empty is OK
  const result = normalizePhone(input);
  if (result === null) {
    return 'Неверный формат. Используйте 0555 111 222 или +996 555 111 222';
  }
  return null;
}
