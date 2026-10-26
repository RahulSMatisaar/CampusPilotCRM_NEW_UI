/**
 * Normalize a phone number to E.164-ish format for wa.me.
 * Strips non-digits and prepends 91 for 10-digit Indian numbers.
 */
export const normalizePhoneForWhatsApp = (raw: string): string => {
  let clean = String(raw || '').replace(/\D/g, '');
  if (clean.length === 10) clean = `91${clean}`;
  return clean;
};