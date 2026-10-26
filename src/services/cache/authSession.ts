// src/services/cache/authSession.ts

import { createMMKV, type MMKV } from 'react-native-mmkv';
import type { User } from '../../store/slices/authSlice';

let authStorageInstance: MMKV | null = null;
const authMemoryFallback = new Map<string, string>();

function getAuthStorage(): MMKV | null {
  if (authStorageInstance) return authStorageInstance;
  try {
    authStorageInstance = createMMKV({ id: 'campuspilot-auth' });
    return authStorageInstance;
  } catch (error) {
    // In environments where native MMKV is unavailable (mock, node), fallback to memory
    return null;
  }
}

const AUTH_STORAGE_KEY = 'auth_session_data';
const REMEMBERED_EMAIL_KEY = 'remembered_login_email';

export interface StoredAuthSession {
  accessToken: string;
  refreshToken: string;
  user: User;
  savedAt: number;
}

/* =========================================================
   JWT UTILITIES
========================================================= */

/**
 * Decodes base64 / base64url string safely across React Native environments.
 */
function decodeBase64(input: string): string {
  let base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4 !== 0) {
    base64 += '=';
  }

  if (typeof atob === 'function') {
    try {
      return atob(base64);
    } catch {
      // Fallback below
    }
  }

  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  let str = String(base64).replace(/=+$/, '');
  let output = '';

  for (
    let bc = 0, bs = 0, buffer, idx = 0;
    (buffer = str.charAt(idx++));
    ~buffer && ((bs = bc % 4 ? bs * 64 + buffer : buffer), bc++ % 4)
      ? (output += String.fromCharCode(255 & (bs >> ((-2 * bc) & 6))))
      : 0
  ) {
    buffer = chars.indexOf(buffer);
  }

  return output;
}

/**
 * Extracts expiration time in milliseconds from a JWT token's `exp` claim.
 * Returns null if token is invalid or does not contain `exp`.
 */
export function parseJwtExpiry(token: string): number | null {
  if (!token || typeof token !== 'string') return null;

  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;

    const payloadJson = decodeBase64(parts[1]);
    const payload = JSON.parse(payloadJson);

    if (payload && typeof payload.exp === 'number') {
      return payload.exp * 1000; // convert seconds to ms
    }
  } catch (error) {
    // Not a standard parseable JWT payload
  }

  return null;
}

/**
 * Checks whether a JWT session access token has expired.
 * Compares against current time with a safety buffer (default 15 seconds).
 */
export function isJwtSessionExpired(
  token: string | null | undefined,
  fallbackExpiryStr?: string | null,
  bufferSeconds: number = 15,
): boolean {
  if (!token) return true;

  // 1. Try decoding the standard JWT exp claim
  const expMs = parseJwtExpiry(token);
  if (expMs !== null) {
    return Date.now() >= expMs - bufferSeconds * 1000;
  }

  // 2. Fallback to API expiry timestamp string if present
  if (fallbackExpiryStr) {
    const parsed = Date.parse(fallbackExpiryStr);
    if (!Number.isNaN(parsed) && parsed > 0) {
      return Date.now() >= parsed - bufferSeconds * 1000;
    }
  }

  // If expiration cannot be determined from token or API metadata,
  // assume token is valid until the backend returns a 401 response.
  return false;
}

/**
 * Checks whether a refresh token has expired.
 * Checks the explicit API expiry string first (e.g. user.refreshTokenExpiry),
 * then falls back to JWT exp claim if the refresh token is a JWT.
 * Compares against current time with a safety buffer (default 30 seconds).
 */
export function isRefreshTokenExpired(
  refreshToken: string | null | undefined,
  fallbackExpiryStr?: string | null,
  bufferSeconds: number = 30,
): boolean {
  if (!refreshToken || typeof refreshToken !== 'string') return true;

  // 1. Check API expiry timestamp string if present (e.g. "2026-11-02T14:47:11.0516319+05:30")
  if (fallbackExpiryStr) {
    const parsed = Date.parse(fallbackExpiryStr);
    if (!Number.isNaN(parsed) && parsed > 0) {
      return Date.now() >= parsed - bufferSeconds * 1000;
    }
  }

  // 2. Try decoding JWT exp claim if refreshToken is a JWT
  const expMs = parseJwtExpiry(refreshToken);
  if (expMs !== null) {
    return Date.now() >= expMs - bufferSeconds * 1000;
  }

  // If no expiration info is available, consider it valid until backend responds with 401
  return false;
}

/* =========================================================
   SESSION PERSISTENCE (MMKV)
========================================================= */

export const AuthSessionManager = {
  /**
   * Save auth session to MMKV storage.
   */
  saveSession(session: {
    accessToken: string;
    refreshToken: string;
    user: User;
  }): void {
    try {
      const storage = getAuthStorage();
      const envelope: StoredAuthSession = {
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        user: session.user,
        savedAt: Date.now(),
      };
      const serialized = JSON.stringify(envelope);

      if (storage) {
        storage.set(AUTH_STORAGE_KEY, serialized);
      } else {
        authMemoryFallback.set(AUTH_STORAGE_KEY, serialized);
      }

      console.log('🔒 [AuthSession] Auth session persisted to cache successfully.');
    } catch (error) {
      console.warn('[AuthSession] Failed to persist session:', error);
    }
  },

  /**
   * Update tokens and timestamps in the stored MMKV session without losing user details.
   */
  updateTokens(tokens: {
    accessToken: string;
    refreshToken?: string;
    accessTokenExpiry?: string;
    refreshTokenExpiry?: string;
  }): void {
    try {
      const session = AuthSessionManager.getStoredSession();
      if (!session) return;

      session.accessToken = tokens.accessToken;
      if (tokens.refreshToken) {
        session.refreshToken = tokens.refreshToken;
      }
      if (session.user) {
        session.user.accessToken = tokens.accessToken;
        if (tokens.refreshToken) {
          session.user.refreshToken = tokens.refreshToken;
        }
        if (tokens.accessTokenExpiry) {
          session.user.accessTokenExpiry = tokens.accessTokenExpiry;
        }
        if (tokens.refreshTokenExpiry) {
          session.user.refreshTokenExpiry = tokens.refreshTokenExpiry;
        }
      }
      session.savedAt = Date.now();

      const storage = getAuthStorage();
      const serialized = JSON.stringify(session);
      if (storage) {
        storage.set(AUTH_STORAGE_KEY, serialized);
      } else {
        authMemoryFallback.set(AUTH_STORAGE_KEY, serialized);
      }
      console.log('🔄 [AuthSession] Auth session tokens updated in persistent cache.');
    } catch (error) {
      console.warn('[AuthSession] Failed to update session tokens in cache:', error);
    }
  },

  /**
   * Read raw stored session from MMKV storage (without expiration check).
   */
  getStoredSession(): StoredAuthSession | null {
    try {
      const storage = getAuthStorage();
      const raw = storage
        ? storage.getString(AUTH_STORAGE_KEY)
        : authMemoryFallback.get(AUTH_STORAGE_KEY);

      if (!raw) return null;
      return JSON.parse(raw);
    } catch (error) {
      console.warn('[AuthSession] Failed to read stored session:', error);
      return null;
    }
  },

  /**
   * Get valid stored session.
   * If refresh token is expired, clears storage and returns null.
   * If access token is expired but refresh token is still valid, returns session
   * so the app can start authenticated and refresh the access token smoothly.
   */
  getValidSession(): StoredAuthSession | null {
    const session = AuthSessionManager.getStoredSession();
    if (!session || !session.accessToken) {
      return null;
    }

    // Check refresh token validity first
    if (session.refreshToken) {
      const refreshExpiryStr = session.user?.refreshTokenExpiry;
      if (isRefreshTokenExpired(session.refreshToken, refreshExpiryStr)) {
        console.log('🔒 [AuthSession] Refresh token has expired. Clearing cache.');
        AuthSessionManager.clearSession();
        return null;
      }
      // Refresh token is valid: session is preserved
      return session;
    }

    // Fallback: If no refresh token exists, check access token expiration
    const accessExpiryStr = session.user?.accessTokenExpiry;
    if (isJwtSessionExpired(session.accessToken, accessExpiryStr)) {
      console.log('🔒 [AuthSession] Access token expired and no refresh token available. Clearing cache.');
      AuthSessionManager.clearSession();
      return null;
    }

    return session;
  },

  /**
   * Clear the auth session from MMKV storage.
   */
  clearSession(): void {
    try {
      const storage = getAuthStorage();
      if (storage) {
        storage.remove(AUTH_STORAGE_KEY);
      } else {
        authMemoryFallback.delete(AUTH_STORAGE_KEY);
      }
      console.log('🔒 [AuthSession] Auth session cleared from cache.');
    } catch (error) {
      console.warn('[AuthSession] Failed to clear session:', error);
    }
  },

  /**
   * Check if a valid (non-expired) session exists.
   */
  hasValidSession(): boolean {
    return AuthSessionManager.getValidSession() !== null;
  },

  /**
   * Save the remembered user email to MMKV persistent storage.
   * Only the email string is saved, never passwords or tokens.
   */
  saveRememberedEmail(email: string): void {
    try {
      const storage = getAuthStorage();
      const trimmed = (email || '').trim();
      if (!trimmed) {
        AuthSessionManager.clearRememberedEmail();
        return;
      }
      if (storage) {
        storage.set(REMEMBERED_EMAIL_KEY, trimmed);
      } else {
        authMemoryFallback.set(REMEMBERED_EMAIL_KEY, trimmed);
      }
      console.log('🔒 [AuthSession] Remembered email saved to storage.');
    } catch (error) {
      console.warn('[AuthSession] Failed to save remembered email:', error);
    }
  },

  /**
   * Retrieve the remembered user email from MMKV persistent storage.
   */
  getRememberedEmail(): string | null {
    try {
      const storage = getAuthStorage();
      const raw = storage
        ? storage.getString(REMEMBERED_EMAIL_KEY)
        : authMemoryFallback.get(REMEMBERED_EMAIL_KEY);
      return raw ? raw.trim() : null;
    } catch (error) {
      console.warn('[AuthSession] Failed to read remembered email:', error);
      return null;
    }
  },

  /**
   * Clear the remembered user email from MMKV persistent storage.
   */
  clearRememberedEmail(): void {
    try {
      const storage = getAuthStorage();
      if (storage) {
        storage.remove(REMEMBERED_EMAIL_KEY);
      } else {
        authMemoryFallback.delete(REMEMBERED_EMAIL_KEY);
      }
      console.log('🔒 [AuthSession] Remembered email removed from storage.');
    } catch (error) {
      console.warn('[AuthSession] Failed to clear remembered email:', error);
    }
  },
};
