/**
 * Sanitizes a raw phone number for iOS `tel:` URLs by stripping all non-digit
 * characters while preserving at most a single leading `+`.
 */
export function sanitizePhoneForTel(raw?: string | null): string {
  if (typeof raw !== 'string') {
    return '';
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return '';
  }

  const hasLeadingPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) {
    return '';
  }

  return hasLeadingPlus ? `+${digits}` : digits;
}

/**
 * Validates that a sanitized phone string contains between 7 and 15 digits
 * (with an optional single leading `+`).
 */
export function isValidDialablePhone(cleaned?: string | null): boolean {
  if (typeof cleaned !== 'string' || !cleaned) {
    return false;
  }

  return /^\+?\d{7,15}$/.test(cleaned);
}
