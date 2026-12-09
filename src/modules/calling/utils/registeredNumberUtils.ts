import { store } from '../../../store';
import { AuthSessionManager, parseJwtPayload } from '../../../services/cache/authSession';

/**
 * Normalizes any phone number string into digits only.
 */
export function normalizePhoneDigits(phone?: string | null): string {
  if (!phone) return '';
  return String(phone).replace(/\D/g, '');
}

/**
 * Checks if two phone numbers match, handling international codes (+91, +1, etc.),
 * leading zeroes, spaces, and formatting variations.
 */
export function isPhoneMatch(phoneA?: string | null, phoneB?: string | null): boolean {
  if (!phoneA || !phoneB) return false;

  const cleanA = normalizePhoneDigits(phoneA);
  const cleanB = normalizePhoneDigits(phoneB);

  if (!cleanA || !cleanB) return false;

  // Exact digits match
  if (cleanA === cleanB) return true;

  // Compare last 10 digits if both numbers have at least 10 digits
  if (cleanA.length >= 10 && cleanB.length >= 10) {
    return cleanA.slice(-10) === cleanB.slice(-10);
  }

  // Suffix matching for shorter comparisons
  if (cleanA.length >= 7 && cleanB.length >= 7) {
    return cleanA.endsWith(cleanB) || cleanB.endsWith(cleanA);
  }

  return false;
}

/**
 * Retrieves the raw registered mobile string from user profile or JWT claims.
 * Supports Admin, Reporting Manager, and Counselor accounts.
 */
export function getRegisteredUserRawPhone(user?: any): string | null {
  const target =
    user ||
    store.getState()?.auth?.user ||
    AuthSessionManager.getStoredSession()?.user;

  if (!target) {
    return null;
  }

  const candidateFields = [
    target.mobile,
    target.Mobile,
    target.mobileNumber,
    target.MobileNumber,
    target.mobileNo,
    target.MobileNo,
    target.phoneNumber,
    target.PhoneNumber,
    target.phone,
    target.Phone,
    target.contactNumber,
    target.ContactNumber,
    target.contactNo,
    target.ContactNo,
    target.registeredMobile,
    target.RegisteredMobile,
    target.registeredPhone,
    target.RegisteredPhone,
  ];

  for (const val of candidateFields) {
    if (val != null) {
      const str = String(val).trim();
      const digits = normalizePhoneDigits(str);
      if (digits.length >= 5) {
        return str;
      }
    }
  }

  // Check JWT token claims if available
  const token = target.accessToken || store.getState()?.auth?.accessToken;
  if (token) {
    const payload = parseJwtPayload(token);
    if (payload) {
      const jwtClaims = [
        payload.mobilephone,
        payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/mobilephone'],
        payload.phone_number,
        payload.phoneNumber,
        payload.phone,
        payload.mobile,
      ];
      for (const claim of jwtClaims) {
        if (claim != null) {
          const str = String(claim).trim();
          const digits = normalizePhoneDigits(str);
          if (digits.length >= 5) {
            return str;
          }
        }
      }
    }
  }

  // If username itself is numeric (e.g. logged in with mobile number)
  if (target.username) {
    const cleanUser = normalizePhoneDigits(target.username);
    if (cleanUser.length >= 10) {
      return target.username.trim();
    }
  }

  return null;
}

/**
 * Extracts and normalizes the logged-in user's registered 10-digit phone number.
 */
export function getRegisteredUserPhoneNumber(user?: any): string | null {
  const raw = getRegisteredUserRawPhone(user);
  if (!raw) return null;

  const digits = normalizePhoneDigits(raw);
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits.length > 0 ? digits : null;
}

/**
 * Formats a phone number for graceful UI display with international dialing code.
 * Example: "9876543210" -> "+91 98765 43210"
 * Returns null if the number is null, undefined or empty.
 */
export function formatDisplayMobile(phone?: string | null): string | null {
  if (!phone) return null;
  const trimmed = String(phone).trim();
  if (!trimmed) return null;

  const digits = normalizePhoneDigits(trimmed);
  if (digits.length < 5) return trimmed;

  // Already starts with a '+' (e.g. "+91 9876543210")
  if (trimmed.startsWith('+')) {
    if (digits.startsWith('91') && digits.length === 12) {
      return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
    }
    return trimmed;
  }

  // 10 digits (Standard Indian mobile)
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }

  // 12 digits starting with 91
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }

  // 11 digits starting with 0
  if (digits.length === 11 && digits.startsWith('0')) {
    return `+91 ${digits.slice(1, 6)} ${digits.slice(6)}`;
  }

  return trimmed;
}
