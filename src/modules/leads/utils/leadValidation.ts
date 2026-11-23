import { validateEmail } from '../../../utils/emailValidation';

export const STUDENT_NAME_ERROR = "Student Name can only contain letters, spaces, dots, hyphens, and apostrophes.";
export const STUDENT_MOBILE_ERROR = 'Student Mobile must contain 10 to 15 digits.';
export const STUDENT_MOBILE_START_ERROR = 'Student Mobile must start with 0, 6, 7, 8, or 9.';

const STUDENT_NAME_PATTERN = /^[\p{L}\p{M}\s.'-]+$/u;
const STUDENT_LETTER_PATTERN = /\p{L}/u;

export function getStudentNameError(value: string): string | null {
  const name = String(value ?? '').trim();
  if (!name) return 'Student Name is required.';
  if (!STUDENT_NAME_PATTERN.test(name) || !STUDENT_LETTER_PATTERN.test(name)) {
    return STUDENT_NAME_ERROR;
  }
  return null;
}

/** Lead contact emails are optional, but when supplied must be valid Gmail addresses. */
export function getLeadEmailError(value: string): string | null {
  const email = String(value ?? '').trim();
  if (!email) return null;

  const formatError = validateEmail(email);
  if (formatError) return formatError;

  const domain = email.slice(email.lastIndexOf('@') + 1);
  if (domain !== 'gmail.com') return 'Email must use a Gmail address ending in @gmail.com.';
  return null;
}

/**
 * Mobile numbers: up to 15 digits, with an optional leading "+" (for example +91...).
 * Nothing is removed or rewritten while typing (no change to a "91" or "0" at the start);
 * the number is only checked when the form is saved.
 */
export function normalizeStudentMobileInput(value: string): string {
  const input = String(value ?? '').trim();
  const digits = input.replace(/\D/g, '').slice(0, 15);
  return `${input.startsWith('+') ? '+' : ''}${digits}`;
}

/**
 * Checked on save:
 *  - 10 to 15 digits (the optional leading "+" is not counted);
 *  - without a "+": must start with 0, 6, 7, 8 or 9 (0 = trunk prefix, 6-9 = Indian mobiles);
 *  - with a "+": any country code is accepted, only the length is checked.
 * Returns null when the number is valid.
 */
function getMobileFormatError(mobile: string, label: string): string | null {
  if (!/^\+?\d{10,15}$/.test(mobile)) return `${label} must contain 10 to 15 digits.`;
  if (!mobile.startsWith('+') && !/^[06789]/.test(mobile)) {
    return `${label} must start with 0, 6, 7, 8, or 9.`;
  }
  return null;
}

export function getStudentMobileError(value: string): string | null {
  const mobile = String(value ?? '').trim();
  if (!mobile) return 'Student Mobile Number is required.';
  return getMobileFormatError(mobile, 'Student Mobile');
}

/** Parent mobile is optional; when given it follows the same rules. */
export function getParentMobileError(value: string): string | null {
  const mobile = String(value ?? '').trim();
  if (!mobile) return null;
  return getMobileFormatError(mobile, 'Parent Mobile');
}

/** Progressive age display matching the web CRM's Lead Age formatting. */
export function formatLeadAge(createdDateValue?: unknown, fallbackDays?: unknown): string {
  if (createdDateValue !== null && createdDateValue !== undefined && String(createdDateValue).trim()) {
    const createdAt = new Date(String(createdDateValue));
    if (!Number.isNaN(createdAt.getTime())) {
      const diffMs = Math.max(0, Date.now() - createdAt.getTime());
      const totalMinutes = Math.floor(diffMs / 60_000);
      const totalHours = Math.floor(totalMinutes / 60);
      const totalDays = Math.floor(totalHours / 24);
      if (totalMinutes < 1) return 'Just now';
      if (totalMinutes < 60) return `${totalMinutes} ${totalMinutes === 1 ? 'min' : 'mins'}`;
      if (totalHours < 24) return `${totalHours} ${totalHours === 1 ? 'hour' : 'hours'}`;
      if (totalDays < 30) return `${totalDays} ${totalDays === 1 ? 'day' : 'days'}`;
      if (totalDays < 365) {
        const months = Math.floor(totalDays / 30);
        const remainingDays = totalDays % 30;
        const monthLabel = `${months} ${months === 1 ? 'month' : 'months'}`;
        return remainingDays ? `${monthLabel} ${remainingDays} ${remainingDays === 1 ? 'day' : 'days'}` : monthLabel;
      }
      const years = Math.floor(totalDays / 365);
      const remainingMonths = Math.floor((totalDays % 365) / 30);
      const yearLabel = `${years} ${years === 1 ? 'year' : 'years'}`;
      return remainingMonths ? `${yearLabel} ${remainingMonths} ${remainingMonths === 1 ? 'month' : 'months'}` : yearLabel;
    }
  }

  if (fallbackDays !== null && fallbackDays !== undefined && String(fallbackDays).trim() !== '' && Number.isFinite(Number(fallbackDays))) {
    const days = Math.max(0, Number(fallbackDays));
    if (days === 0) return 'Today';
    if (days < 30) return `${days} ${days === 1 ? 'day' : 'days'}`;
    if (days < 365) {
      const months = Math.floor(days / 30);
      const remainingDays = days % 30;
      return remainingDays ? `${months} ${months === 1 ? 'month' : 'months'} ${remainingDays} ${remainingDays === 1 ? 'day' : 'days'}` : `${months} ${months === 1 ? 'month' : 'months'}`;
    }
    const years = Math.floor(days / 365);
    const remainingMonths = Math.floor((days % 365) / 30);
    return remainingMonths ? `${years} ${years === 1 ? 'year' : 'years'} ${remainingMonths} ${remainingMonths === 1 ? 'month' : 'months'}` : `${years} ${years === 1 ? 'year' : 'years'}`;
  }
  return '—';
}

export function leadCreatedAt(lead: any): unknown {
  return lead?.createdAt ?? lead?.CreatedAt ?? lead?.createdDate ?? lead?.CreatedDate ?? lead?.creationDate ?? lead?.createdOn ?? lead?.createdDateTime ?? lead?.leadCreatedAt ?? lead?.LeadCreatedAt;
}
