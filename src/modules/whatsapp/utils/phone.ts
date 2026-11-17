/**
 * Normalize a phone number to E.164-ish format for wa.me.
 * Strips non-digits, prepends 91 for 10-digit Indian numbers, and turns a
 * leading 0 followed by 10 digits (0XXXXXXXXXX) into 91XXXXXXXXXX.
 * Numbers that already carry a country code (+91..., +44...) are kept as they are.
 */
export const normalizePhoneForWhatsApp = (raw: string): string => {
  let clean = String(raw || '').replace(/\D/g, '');
  if (clean.length === 11 && clean.startsWith('0')) clean = clean.slice(1);
  if (clean.length === 10) clean = `91${clean}`;
  return clean;
};