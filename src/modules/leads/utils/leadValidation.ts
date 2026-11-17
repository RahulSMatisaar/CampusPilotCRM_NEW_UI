export const STUDENT_NAME_ERROR = "Student Name can only contain letters, spaces, dots, hyphens, and apostrophes.";
export const STUDENT_MOBILE_ERROR = 'Student Mobile must contain 10 to 15 digits.';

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

/** Preserve digits and an optional leading plus, allowing international prefixes such as +91. */
export function normalizeStudentMobileInput(value: string): string {
  const input = String(value ?? '');
  const hasLeadingPlus = input.trimStart().startsWith('+');
  const digits = input.replace(/\D/g, '').slice(0, 15);
  return `${hasLeadingPlus ? '+' : ''}${digits}`;
}

/** Count digits only; the optional leading '+' is a formatting prefix, not a digit. */
export function getStudentMobileError(value: string): string | null {
  const mobile = String(value ?? '').trim();
  if (!mobile) return 'Student Mobile Number is required.';
  if (!/^\+?\d{10,15}$/.test(mobile)) return STUDENT_MOBILE_ERROR;
  return null;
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
