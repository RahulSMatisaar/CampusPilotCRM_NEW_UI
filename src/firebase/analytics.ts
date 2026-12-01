import analytics, {
  FirebaseAnalyticsTypes,
} from '@react-native-firebase/analytics';

import { resolveUserRole } from '../roles/resolveRole';
import { getTokenRoles } from '../roles/tokenRoles';
import { resolveGaScreenInfo } from './screenNames';

const getAnalyticsInstance = (): FirebaseAnalyticsTypes.Module | null => {
  try {
    return analytics();
  } catch (error) {
    console.warn('[GA4] Not available or not initialized:', error);
    return null;
  }
};

const PII_KEYS = new Set([
  'username',
  'email',
  'emailid',
  'phone',
  'phonenumber',
  'mobile',
  'mobilenumber',
  'studentmobile',
  'parentmobile',
  'name',
  'fullname',
  'firstname',
  'lastname',
  'password',
  'token',
  'accesstoken',
  'refreshtoken',
]);

/** Normalize event names to GA4 snake_case (<= 40 chars, starts with a letter). */
export const toGaEventName = (name: string): string => {
  const normalized = String(name || 'custom_event')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const prefixed = /^[a-z]/.test(normalized) ? normalized : `evt_${normalized}`;
  return prefixed.slice(0, 40) || 'custom_event';
};

const safeString = (value: unknown, maxLen: number): string | null => {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!text) return null;
  return text.slice(0, maxLen);
};

const sanitizeGaParams = (
  params: Record<string, unknown> = {},
): Record<string, string | number | boolean> => {
  const sanitized: Record<string, string | number | boolean> = {};

  for (const [rawKey, rawVal] of Object.entries(params)) {
    const cleanKey = rawKey
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40);

    if (!cleanKey || !/^[a-z]/.test(cleanKey)) continue;

    const compactKey = cleanKey.replace(/[^a-z0-9]/g, '');
    if (
      PII_KEYS.has(compactKey) ||
      compactKey.includes('email') ||
      compactKey.includes('phone') ||
      compactKey.includes('mobile') ||
      compactKey.includes('password') ||
      compactKey.includes('token')
    ) {
      continue;
    }

    if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
      sanitized[cleanKey] = rawVal;
    } else if (typeof rawVal === 'boolean') {
      sanitized[cleanKey] = rawVal;
    } else if (typeof rawVal === 'string') {
      const str = safeString(rawVal, 100);
      if (str !== null) sanitized[cleanKey] = str;
    }
  }

  return sanitized;
};

let initialized = false;
let lastIdentifiedKey: string | null = null;

/**
 * Enables Google Analytics (GA4 via Firebase) unless explicitly turned off via EXPO_PUBLIC_DISABLE_GA=true.
 * Telemetry failures are swallowed so the CRM never breaks.
 */
export const initGoogleAnalytics = async (): Promise<void> => {
  if (initialized) return;
  try {
    const instance = getAnalyticsInstance();
    if (!instance) return;
    const disabled = process.env.EXPO_PUBLIC_DISABLE_GA?.trim().toLowerCase() === 'true';
    await instance.setAnalyticsCollectionEnabled(!disabled);
    initialized = true;
  } catch (error) {
    console.warn('[GA4] Failed to initialize:', error);
  }
};

/**
 * Sends a GA4 `screen_view` event with a centralized human-readable `screen_name`
 * and preserves the raw internal React Navigation route key as `screen_class`.
 */
export const trackGoogleAnalyticsScreen = async (
  routeName: string,
  screenClass?: string,
): Promise<void> => {
  const screenInfo = resolveGaScreenInfo(routeName);
  if (!screenInfo) return;
  try {
    await initGoogleAnalytics();
    const instance = getAnalyticsInstance();
    if (!instance) return;
    await instance.logScreenView({
      screen_name: screenInfo.screenName,
      screen_class: safeString(screenClass, 100) ?? screenInfo.screenClass,
    });
  } catch (error) {
    console.warn('[GA4] Failed to track screen:', error);
  }
};

/** Attaches internal loginId and non-PII role/tenant user properties in GA4. */
export const identifyGoogleAnalyticsUser = async (
  user: Record<string, any> | null | undefined,
  accessToken?: string | null,
): Promise<void> => {
  if (!user) return;
  try {
    await initGoogleAnalytics();
    const instance = getAnalyticsInstance();
    if (!instance) return;

    const rawId = user.loginId ?? user.LoginId ?? user.id ?? user.userId;
    const idStr = rawId !== null && rawId !== undefined ? String(rawId).trim() : '';
    const userId = /^[1-9]\d{0,19}$/.test(idStr) ? idStr : null;
    if (!userId) return;

    const resolvedRole = resolveUserRole(user, getTokenRoles(accessToken));
    const tenantRaw = user.tenantId ?? user.TenantId ?? user.tenant_id;
    const orgRaw = user.organizationId ?? user.OrganizationId;

    const userRole = safeString(resolvedRole, 36);
    const tenantId = tenantRaw != null ? safeString(tenantRaw, 36) : null;
    const organizationId = orgRaw != null ? safeString(orgRaw, 36) : null;

    const identityKey = `${userId}|${userRole ?? ''}|${tenantId ?? ''}|${organizationId ?? ''}`;
    if (identityKey === lastIdentifiedKey) return;
    lastIdentifiedKey = identityKey;

    await instance.setUserId(userId);
    await instance.setUserProperties({
      user_role: userRole,
      tenant_id: tenantId,
      organization_id: organizationId,
    });
  } catch (error) {
    console.warn('[GA4] Failed to identify user:', error);
  }
};

/** Clears GA4 user ID and role/tenant properties on logout or session expiry. */
export const resetGoogleAnalyticsUser = async (): Promise<void> => {
  lastIdentifiedKey = null;
  try {
    const instance = getAnalyticsInstance();
    if (!instance) return;
    await instance.setUserId(null);
    await instance.setUserProperties({
      user_role: null,
      tenant_id: null,
      organization_id: null,
    });
  } catch (error) {
    console.warn('[GA4] Failed to reset user:', error);
  }
};

/** Logs a custom GA4 event with sanitized, PII-free parameters. */
export const trackGoogleAnalyticsEvent = async (
  eventName: string,
  params: Record<string, unknown> = {},
): Promise<void> => {
  if (!eventName) return;
  try {
    await initGoogleAnalytics();
    const instance = getAnalyticsInstance();
    if (!instance) return;
    const gaName = toGaEventName(eventName);
    const safeParams = sanitizeGaParams(params);
    await instance.logEvent(gaName, safeParams);
  } catch (error) {
    console.warn('[GA4] Failed to log event:', error);
  }
};
