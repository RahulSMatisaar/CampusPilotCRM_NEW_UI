export const STUDENT_NAME_ERROR = 'Student Name can only contain letters, spaces, and single dots, hyphens, or apostrophes.';
export const STUDENT_MOBILE_ERROR = 'Student Mobile must be a valid 10-digit number';

const UNICODE_SPACES = /[\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]/g;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Exact parity with web `validateStudentName` (nameRules.js).
 */
export function validateStudentName(name: unknown): string | null {
  if (name === null || name === undefined) {
    return 'Student Name is required.';
  }
  const val = String(name).replace(UNICODE_SPACES, ' ').trim();
  if (!val) {
    return 'Student Name is required.';
  }
  if (val.length < 2) {
    return 'Student Name must be at least 2 characters.';
  }
  if (val.length > 100) {
    return 'Student Name cannot exceed 100 characters.';
  }
  if (/\d/.test(val)) {
    return 'Student Name cannot contain numbers.';
  }
  if (!/^[\p{L}]/u.test(val)) {
    return 'Student Name must start with an alphabet letter.';
  }
  if (!/[\p{L}\p{M}.]$/u.test(val)) {
    return 'Student Name must end with an alphabet letter or dot.';
  }
  if (/[.'_-]{2,}/.test(val)) {
    return 'Student Name cannot contain consecutive dots, hyphens, or apostrophes (e.g. "..", "--").';
  }
  if (/[.'_-]\s+[.'_-]/.test(val)) {
    return 'Student Name cannot have isolated or clustered symbols (e.g. ". -", ". .").';
  }
  if (!/^[\p{L}\p{M}\s.'-]+$/u.test(val)) {
    return STUDENT_NAME_ERROR;
  }
  const letterMatches = val.match(/[\p{L}]/gu);
  if (!letterMatches || letterMatches.length < 2) {
    return 'Student Name must contain at least 2 alphabet letters.';
  }
  if (/^(na|n\/a|null|none|test|dummy|unknown|xxx)$/i.test(val)) {
    return 'Please enter a valid student name.';
  }
  return null;
}

export const isValidStudentName = (name: unknown): boolean => validateStudentName(name) === null;

export function getStudentNameError(value: string): string | null {
  return validateStudentName(value);
}

export function sanitizeQuickAddNameInput(value: string): string {
  return String(value ?? '').replace(/[^\p{L}\p{M}\s.'-]/gu, '');
}

/** Optional free text: anything, but not symbols alone. Matches web `meaningfulTextError`. */
export function meaningfulTextError(label: string, value: unknown): string | null {
  const str = typeof value === 'string' ? value : String(value ?? '');
  return str.trim() && !/[\p{L}\p{Nd}]/u.test(str)
    ? `${label} must include at least one letter or number.`
    : null;
}

/** Lead contact emails are optional; when supplied must match web's email check (`^[^\s@]+@[^\s@]+\.[^\s@]+$`, <= 250 chars). */
export function getLeadEmailError(value: string): string | null {
  const email = String(value ?? '').trim();
  if (!email) return null;
  if (email.length > 250) return 'Email cannot exceed 250 characters';
  if (!EMAIL_REGEX.test(email)) return 'Please enter a valid email address.';
  return null;
}

/**
 * Mobile numbers: exactly 10 digits only.
 * Strips country code prefix if supplied (+91) and non-digits, capped at 10 digits.
 */
export function normalizeStudentMobileInput(value: string): string {
  let input = String(value ?? '').trim();
  if (input.startsWith('+91')) {
    input = input.slice(3);
  }
  return input.replace(/\D/g, '').slice(0, 10);
}

export function isValidPhoneNumber(value: unknown): boolean {
  return /^[6-9]\d{9}$/.test(String(value ?? ''));
}

export function getStudentMobileError(value: string): string | null {
  const mobile = String(value ?? '').trim();
  if (!mobile) return 'Student Mobile Number is required.';
  if (!/^[6-9]/.test(mobile)) return 'Student Mobile number must start with 6, 7, 8, or 9';
  if (!isValidPhoneNumber(mobile)) return STUDENT_MOBILE_ERROR;
  return null;
}

/** Parent mobile is optional; when given it must start with 6-9, be 10 digits, and differ from student mobile. */
export function getParentMobileError(value: string, studentMobile?: string): string | null {
  const mobile = String(value ?? '').trim();
  if (!mobile) return null;
  if (!/^[6-9]/.test(mobile)) return "Parent's Mobile number must start with 6, 7, 8, or 9";
  if (!isValidPhoneNumber(mobile)) return "Parent's Mobile must be a valid 10-digit number";
  const studentClean = String(studentMobile ?? '').trim();
  if (mobile.length === 10 && studentClean.length === 10 && mobile === studentClean) {
    return 'Parent mobile number should be different from student mobile number';
  }
  return null;
}

export function isAdmittedLeadStatus(statusOrName: unknown): boolean {
  const raw =
    statusOrName && typeof statusOrName === 'object'
      ? (statusOrName as any).name ?? (statusOrName as any).label ?? ''
      : statusOrName;
  const name = String(raw ?? '').trim().toLowerCase();
  return name === 'admitted' || name === 'admitted lead' || name === 'admitted leads';
}

export interface QuickAddFormDataInput {
  studentName?: string;
  email?: string;
  studentMobile?: string;
  channelId?: number | string;
  sourceId?: number | string;
  programId?: number | string;
  courseId?: number | string;
  statusId?: number | string;
  subStatusId?: number | string;
  sendWelcomeEmail?: boolean;
  sendWelcomeSms?: boolean;
}

export function validateQuickAddForm(formData: QuickAddFormDataInput): {
  isValid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  const nameError = validateStudentName(formData?.studentName);
  if (nameError) {
    errors.studentName = nameError;
  }

  const mobileClean = (formData?.studentMobile || '').trim();
  if (!mobileClean) {
    errors.studentMobile = 'Student Mobile is mandatory';
  } else if (!/^[6-9]/.test(mobileClean)) {
    errors.studentMobile = 'Mobile number must start with 6, 7, 8, or 9';
  } else if (!/^[6-9]\d{9}$/.test(mobileClean)) {
    errors.studentMobile = 'Mobile number must be a 10-digit number';
  }

  if (!formData?.programId || Number(formData.programId) <= 0) {
    errors.programId = 'Program is mandatory';
  }

  if (formData?.email && formData.email.trim()) {
    const cleanEmail = formData.email.trim();
    if (cleanEmail.length > 250) {
      errors.email = 'Email cannot exceed 250 characters';
    } else if (!EMAIL_REGEX.test(cleanEmail)) {
      errors.email = 'Please enter a valid email address';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function isQuickAddFormDirty(
  formData: QuickAddFormDataInput | null | undefined,
  initialStatusId?: number | string | null,
  initialSubStatusId?: number | string | null,
): boolean {
  if (!formData) return false;
  return Boolean(
    Boolean(formData.studentName?.trim()) ||
    Boolean(formData.email?.trim()) ||
    Boolean(formData.studentMobile?.trim()) ||
    Boolean(formData.channelId) ||
    Boolean(formData.sourceId) ||
    Boolean(formData.courseId) ||
    Boolean(formData.programId) ||
    (Boolean(formData.statusId) && String(formData.statusId) !== String(initialStatusId ?? '')) ||
    (Boolean(formData.subStatusId) && String(formData.subStatusId) !== String(initialSubStatusId ?? '')) ||
    formData.sendWelcomeEmail ||
    formData.sendWelcomeSms
  );
}

/** Cleans C# exception messages from API errors, matching web. */
export function formatLeadApiError(error: any, fallback: string): string {
  const data = error?.response?.data;
  let errorMessage = '';
  if (typeof data === 'string') {
    errorMessage = data;
  } else if (data?.message) {
    errorMessage = data.message;
  } else if (data?.title) {
    errorMessage = data.title;
  } else if (data?.errors && typeof data.errors === 'object') {
    const list = Object.values(data.errors).flat().filter(Boolean);
    if (list.length > 0) errorMessage = list.join(', ');
  } else if (error?.message) {
    errorMessage = error.message;
  }

  if (typeof errorMessage === 'string' && errorMessage.trim()) {
    if (errorMessage.includes('Exception:')) {
      const lines = errorMessage.split('\n');
      const firstLine = lines.find((l) => l.includes('Exception:')) || lines[0];
      errorMessage = firstLine.substring(firstLine.indexOf('Exception:') + 10).trim();
    } else {
      errorMessage = errorMessage.split('\n')[0].trim();
    }
    errorMessage = errorMessage.replace(/^EduCore\.Application\.Exceptions\.\w+Exception:\s*/, '');
    if (errorMessage) return errorMessage;
  }

  return fallback;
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
