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
  'mail',
  'phone',
  'phonenumber',
  'phoneno',
  'mobile',
  'mobilenumber',
  'mobileno',
  'studentmobile',
  'parentmobile',
  'contactno',
  'contactnumber',
  'whatsapp',
  'whatsappno',
  'whatsappnumber',
  'tel',
  'telephone',
  'name',
  'fullname',
  'firstname',
  'middlename',
  'lastname',
  'displayname',
  'personname',
  'leadname',
  'studentname',
  'parentname',
  'fathername',
  'mothername',
  'contactname',
  'callername',
  'counselorname',
  'ownername',
  'password',
  'passcode',
  'secret',
  'token',
  'accesstoken',
  'refreshtoken',
  'idtoken',
  'jwt',
  'bearer',
  'authorization',
  'cookie',
  'otp',
  'address',
  'street',
]);

const SAFE_NAME_KEYS = new Set([
  'screenname',
  'statusname',
  'rolename',
  'templatename',
  'eventname',
]);

const NON_PHONE_ID_KEYS = new Set([
  'tenant_id',
  'organization_id',
  'from_status_id',
  'to_status_id',
  'communication_type_id',
]);

const EMAIL_VALUE_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const JWT_VALUE_RE = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/;
const BEARER_VALUE_RE = /^bearer\s+\S+/i;
const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
const PHONE_VALUE_RE = /^\+?(?=(?:.*\d){10,15})[\d\s().-]{10,20}$/;

const isPiiKey = (cleanKey: string): boolean => {
  const compactKey = cleanKey.replace(/[^a-z0-9]/g, '');
  if (
    PII_KEYS.has(compactKey) ||
    compactKey.includes('email') ||
    compactKey.endsWith('mail') ||
    compactKey.includes('phone') ||
    compactKey.includes('mobile') ||
    compactKey.includes('whatsapp') ||
    compactKey.includes('password') ||
    compactKey.includes('passcode') ||
    compactKey.includes('token') ||
    compactKey.includes('secret') ||
    compactKey.includes('bearer') ||
    compactKey.includes('jwt') ||
    compactKey.includes('username') ||
    compactKey.includes('fullname') ||
    compactKey.includes('firstname') ||
    compactKey.includes('lastname') ||
    compactKey.includes('middlename') ||
    compactKey.includes('personname') ||
    compactKey.includes('leadname') ||
    compactKey.includes('studentname') ||
    compactKey.includes('parentname') ||
    compactKey.includes('fathername') ||
    compactKey.includes('mothername') ||
    compactKey.includes('contactname') ||
    compactKey.includes('callername') ||
    compactKey.includes('counselorname') ||
    compactKey.includes('displayname') ||
    compactKey.includes('ownername')
  ) {
    return true;
  }
  return compactKey.endsWith('name') && !SAFE_NAME_KEYS.has(compactKey);
};

const isPiiValue = (value: string, cleanKey = ''): boolean => {
  if (EMAIL_VALUE_RE.test(value)) return true;
  if (JWT_VALUE_RE.test(value) || BEARER_VALUE_RE.test(value)) return true;
  if (
    !ISO_TIMESTAMP_RE.test(value) &&
    PHONE_VALUE_RE.test(value) &&
    !(NON_PHONE_ID_KEYS.has(cleanKey) && /^\d+$/.test(value))
  ) {
    return true;
  }
  return false;
};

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

export const sanitizeGaParams = (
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
    if (isPiiKey(cleanKey)) continue;

    if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
      if (!NON_PHONE_ID_KEYS.has(cleanKey) && PHONE_VALUE_RE.test(String(rawVal))) {
        continue;
      }
      sanitized[cleanKey] = rawVal;
    } else if (typeof rawVal === 'boolean') {
      sanitized[cleanKey] = rawVal;
    } else if (typeof rawVal === 'string') {
      const str = safeString(rawVal, 100);
      if (str !== null && !isPiiValue(str, cleanKey)) {
        sanitized[cleanKey] = str;
      }
    }
  }

  return sanitized;
};

let initialized = false;
let lastIdentifiedKey: string | null = null;
let gaQueue: Promise<void> = Promise.resolve();

const enqueueGaTask = (task: () => Promise<void>): Promise<void> => {
  const run = gaQueue.then(task, task).catch(error => {
    console.warn('[GA4] Queued analytics task failed:', error);
  });
  gaQueue = run;
  return run;
};

/** Waits for pending queued GA4 operations to settle. */
export const flushGoogleAnalyticsQueue = (): Promise<void> => gaQueue;

const ensureAnalyticsInitialized = async (): Promise<FirebaseAnalyticsTypes.Module | null> => {
  const instance = getAnalyticsInstance();
  if (!instance) return null;
  if (!initialized) {
    const disabled = process.env.EXPO_PUBLIC_DISABLE_GA?.trim().toLowerCase() === 'true';
    await instance.setAnalyticsCollectionEnabled(!disabled);
    initialized = true;
  }
  return instance;
};

/**
 * Enables Google Analytics (GA4 via Firebase) unless explicitly turned off via EXPO_PUBLIC_DISABLE_GA=true.
 * Telemetry failures are swallowed so the CRM never breaks.
 */
export const initGoogleAnalytics = async (): Promise<void> => {
  await enqueueGaTask(async () => {
    try {
      await ensureAnalyticsInitialized();
    } catch (error) {
      console.warn('[GA4] Failed to initialize:', error);
    }
  });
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
  const resolvedClass = safeString(screenClass, 100) ?? screenInfo.screenClass;
  if (isPiiValue(screenInfo.screenName) || isPiiValue(resolvedClass)) return;

  await enqueueGaTask(async () => {
    try {
      const instance = await ensureAnalyticsInitialized();
      if (!instance) return;
      await instance.logScreenView({
        screen_name: screenInfo.screenName,
        screen_class: resolvedClass,
      });
    } catch (error) {
      console.warn('[GA4] Failed to track screen:', error);
    }
  });
};

export interface AnalyticsUserContext {
  userId: string;
  userRole: string;
  tenantId: string | null;
  organizationId: string | null;
  accountStatus: string | null;
}

/** Resolves authoritative account status without guessing when fields are absent. */
export const resolveAccountStatus = (
  user: Record<string, any> | null | undefined,
): string | null => {
  if (!user || typeof user !== 'object') return null;

  const rawStatusName = user.statusName ?? user.StatusName;
  if (typeof rawStatusName === 'string') {
    const normalized = rawStatusName.trim().toLowerCase();
    if (normalized === 'active' || normalized === 'inactive' || normalized === 'suspended') {
      return normalized;
    }
  }

  const rawIsActive = user.isActive ?? user.IsActive;
  if (typeof rawIsActive === 'boolean') {
    return rawIsActive ? 'active' : 'inactive';
  }

  const rawNum = user.personStatus ?? user.PersonStatus ?? user.status ?? user.Status;
  if (typeof rawNum === 'number' && Number.isFinite(rawNum)) {
    if (rawNum === 1) return 'active';
    if (rawNum === 0) return 'inactive';
    if (rawNum === 2) return 'suspended';
  }

  return null;
};

const sanitizeUserProp = (
  value: unknown,
  maxLen: number,
  keyName: string,
): string | null => {
  const text = safeString(value, maxLen);
  if (text === null) return null;
  return isPiiValue(text, keyName) ? null : text;
};

/** Extracts GA4 non-PII user context from an authenticated user object using numeric loginId only. */
export const resolveAnalyticsContext = (
  user: Record<string, any> | null | undefined,
  accessToken?: string | null,
): AnalyticsUserContext | null => {
  if (!user || typeof user !== 'object') return null;

  const rawId = user.loginId ?? user.LoginId;
  const idStr =
    typeof rawId === 'number' || typeof rawId === 'string'
      ? String(rawId).trim()
      : '';
  const userId = /^[1-9]\d{0,19}$/.test(idStr) ? idStr : null;
  if (!userId) return null;

  const resolvedRole = resolveUserRole(user, getTokenRoles(accessToken));
  const tenantRaw = user.tenantId ?? user.TenantId ?? user.tenant_id;
  const orgRaw = user.organizationId ?? user.OrganizationId ?? user.organization_id;

  return {
    userId,
    userRole: sanitizeUserProp(resolvedRole, 36, 'user_role') ?? 'counselor',
    tenantId: sanitizeUserProp(tenantRaw, 36, 'tenant_id'),
    organizationId: sanitizeUserProp(orgRaw, 36, 'organization_id'),
    accountStatus: sanitizeUserProp(resolveAccountStatus(user), 36, 'account_status'),
  };
};

/** Attaches internal numeric loginId and non-PII role/tenant/org/status user properties in GA4. */
export const identifyGoogleAnalyticsUser = async (
  user: Record<string, any> | null | undefined,
  accessToken?: string | null,
): Promise<void> => {
  const ctx = resolveAnalyticsContext(user, accessToken);
  if (!ctx) return;

  const identityKey = `${ctx.userId}|${ctx.userRole}|${ctx.tenantId ?? ''}|${ctx.organizationId ?? ''}|${ctx.accountStatus ?? ''}`;

  await enqueueGaTask(async () => {
    try {
      const instance = await ensureAnalyticsInitialized();
      if (!instance) return;
      if (identityKey === lastIdentifiedKey) return;

      await instance.setUserId(ctx.userId);
      await instance.setUserProperties({
        user_role: ctx.userRole,
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
        account_status: ctx.accountStatus,
      });
      lastIdentifiedKey = identityKey;
    } catch (error) {
      console.warn('[GA4] Failed to identify user:', error);
    }
  });
};

/** Clears GA4 user ID and role/tenant/org/status properties on logout or session expiry. */
export const resetGoogleAnalyticsUser = async (): Promise<void> => {
  await enqueueGaTask(async () => {
    lastIdentifiedKey = null;
    try {
      const instance = await ensureAnalyticsInitialized();
      if (!instance) return;
      await instance.setUserId(null);
      await instance.setUserProperties({
        user_role: null,
        tenant_id: null,
        organization_id: null,
        account_status: null,
      });
    } catch (error) {
      console.warn('[GA4] Failed to reset user:', error);
    }
  });
};

/** Logs a custom GA4 event with sanitized, PII-free parameters. */
export const trackGoogleAnalyticsEvent = async (
  eventName: string,
  params: Record<string, unknown> = {},
): Promise<void> => {
  if (!eventName) return;
  const gaName = toGaEventName(eventName);
  const safeParams = sanitizeGaParams(params);

  await enqueueGaTask(async () => {
    try {
      const instance = await ensureAnalyticsInitialized();
      if (!instance) return;
      await instance.logEvent(gaName, safeParams);
    } catch (error) {
      console.warn('[GA4] Failed to log event:', error);
    }
  });
};
