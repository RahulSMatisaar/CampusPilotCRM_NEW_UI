import { Mixpanel } from 'mixpanel-react-native';
import {
  identifyGoogleAnalyticsUser,
  resetGoogleAnalyticsUser,
  trackGoogleAnalyticsEvent,
} from '../firebase/analytics';

const token = process.env.EXPO_PUBLIC_MIXPANEL_TOKEN?.trim() ?? '';
const serverURL =
  process.env.EXPO_PUBLIC_MIXPANEL_SERVER_URL?.trim() ||
  'https://api-in.mixpanel.com';

// Do not instantiate or send anything when no token is configured.
// Mixpanel project tokens are public client identifiers; use a test token for QA builds.
const mixpanel = token ? new Mixpanel(token, false) : null;

if (__DEV__) {
  // Only log whether a token exists. Never print the token itself.
  console.log('[Mixpanel] token loaded:', Boolean(token));
  // Mixpanel SDK diagnostic logs are available in the Android/iOS native console.
  mixpanel?.setLoggingEnabled(true);
}

let initialization: Promise<void> | null = null;
let identifiedInternalId: string | null = null;
let identifiedUsername: string | null = null;

export type AnalyticsEventName =
  | 'Screen Viewed'
  | 'User Login'
  | 'User Login Failed'
  | 'User Logout'
  | 'Lead Created'
  | 'Lead Updated'
  | 'Lead Status Changed'
  | 'Lead Assigned'
  | 'Follow Up Created'
  | 'Follow Up Completed'
  | 'Follow Up Reopened'
  | 'Follow Up Rescheduled';

type AnalyticsProperties = Record<string, unknown>;
type SafeProperties = Record<string, string | number | boolean>;

const validInternalId = (value: unknown): string | null => {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const id = String(value).trim();
  return /^[1-9]\d{0,19}$/.test(id) ? id : null;
};

/** Username is approved for analytics; reject blank, oversized, or control-character values. */
const safeUsername = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const username = value.trim();
  if (!username || username.length > 128 || /[\u0000-\u001F\u007F]/.test(username)) return null;
  return username;
};

/** Only the app's numeric internal loginId may identify a Mixpanel user. */
export const getInternalAnalyticsId = (user: unknown): string | null => {
  if (!user || typeof user !== 'object') return null;
  return validInternalId((user as { loginId?: unknown }).loginId);
};

const safeScreenName = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  // Route names only: reject URL/path/query/record-like values.
  return /^[A-Za-z][A-Za-z0-9 _-]{0,63}$/.test(normalized)
    ? normalized
    : null;
};

const safeSmallInteger = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 999999
    ? value
    : null;

/**
 * Event-by-event property allowlist. Arbitrary properties, route params, CRM
 * payloads, passwords, tokens, phone numbers and record IDs are never forwarded.
 * The authenticated username is the only user-entered identity field approved.
 */
const sanitizeProperties = (
  eventName: AnalyticsEventName,
  properties: AnalyticsProperties,
): SafeProperties => {
  const safe: SafeProperties = {};

  switch (eventName) {
    case 'Screen Viewed': {
      const screen = safeScreenName(properties.screen_name);
      if (screen) safe.screen_name = screen;
      break;
    }
    case 'User Login': {
      safe.auth_method = 'password';
      const username = safeUsername(properties.username);
      if (username) safe.username = username;
      break;
    }
    case 'User Login Failed': {
      const category = properties.failure_category;
      if (
        category === 'invalid_credentials' ||
        category === 'network' ||
        category === 'server' ||
        category === 'other'
      ) {
        safe.failure_category = category;
      }
      break;
    }
    case 'Lead Created': {
      const entryPoint = properties.entry_point;
      if (entryPoint === 'full_form' || entryPoint === 'quick_add') {
        safe.entry_point = entryPoint;
      }
      break;
    }
    case 'Lead Updated':
      safe.source_screen = 'edit_lead';
      break;
    case 'Lead Status Changed': {
      const from = safeSmallInteger(properties.from_status_id);
      const to = safeSmallInteger(properties.to_status_id);
      if (from !== null) safe.from_status_id = from;
      if (to !== null) safe.to_status_id = to;
      break;
    }
    case 'Lead Assigned':
      safe.change_type = 'owner_assignment';
      break;
    case 'Follow Up Created': {
      const communicationTypeId = safeSmallInteger(properties.communication_type_id);
      if ([1, 2, 3, 4].includes(communicationTypeId ?? -1)) {
        safe.communication_type_id = communicationTypeId as number;
      }
      break;
    }
    case 'User Logout':
    case 'Follow Up Completed':
    case 'Follow Up Reopened':
    case 'Follow Up Rescheduled':
      break;
  }

  return safe;
};

export const initializeMixpanel = async (): Promise<void> => {
  if (!mixpanel) return;
  if (!initialization) {
    initialization = mixpanel
      .init(false, {}, serverURL)
      .catch(() => {
        // Leave the CRM usable if analytics is unavailable; allow a later retry.
        initialization = null;
      });
  }
  await initialization;
};

export const trackAnalyticsEvent = async (
  eventName: AnalyticsEventName,
  properties: AnalyticsProperties = {},
): Promise<void> => {
  const safeProperties = sanitizeProperties(eventName, properties);

  // Forward CRM business events to GA4 regardless of whether Mixpanel is configured.
  if (eventName !== 'Screen Viewed') {
    void trackGoogleAnalyticsEvent(eventName, safeProperties);
  }

  if (!mixpanel) return;
  try {
    await initializeMixpanel();

    if (__DEV__) {
      // This confirms the wrapper reached the SDK call without logging any values.
      console.info('[Mixpanel] calling track:', {
        event: eventName,
        propertyKeys: Object.keys(safeProperties),
      });
    }

    // `track` queues the event; this call does not itself confirm server receipt.
    mixpanel.track(eventName, safeProperties);
  } catch {
    // Analytics must not interrupt CRM functionality or expose raw errors in logs.
    if (__DEV__) {
      console.warn('[Mixpanel] tracking wrapper failed before completing the track call:', eventName);
    }
  }
};

export const identifyInternalUser = async (
  internalLoginId: unknown,
  username?: unknown,
): Promise<void> => {
  if (!mixpanel) return;
  const safeId = validInternalId(internalLoginId);
  if (!safeId) return;
  try {
    await initializeMixpanel();
    if (identifiedInternalId !== safeId) {
      await mixpanel.identify(`loginId:${safeId}`);
      identifiedInternalId = safeId;
      identifiedUsername = null;
    }
    const safeName = safeUsername(username);
    if (safeName && identifiedUsername !== safeName) {
      mixpanel.getPeople().set('username', safeName);
      identifiedUsername = safeName;
    }
  } catch {
    // Never fall back from the internal ID or authenticated username to other identity data.
    if (__DEV__) {
      console.warn('[Mixpanel] internal ID identify call failed.');
    }
  }
};

/** Track logout under the current identity, then reset Mixpanel and GA4 local identity. */
export const trackLogoutAndResetIdentity = async (): Promise<void> => {
  try {
    await trackAnalyticsEvent('User Logout');
    await resetGoogleAnalyticsUser();
    if (mixpanel) {
      await initializeMixpanel();
      await mixpanel.reset();
    }
  } catch {
    // Reset failures must not interrupt logout.
    if (__DEV__) {
      console.warn('[Mixpanel] identity reset call failed during logout.');
    }
  } finally {
    identifiedInternalId = null;
    identifiedUsername = null;
  }
};

export const trackLoginAfterIdentify = async (
  internalLoginId: unknown,
  username?: unknown,
  user?: Record<string, any> | null,
  accessToken?: string | null,
): Promise<void> => {
  if (!validInternalId(internalLoginId)) return;
  await identifyInternalUser(internalLoginId, username);
  if (user) {
    await identifyGoogleAnalyticsUser(user, accessToken);
  }
  await trackAnalyticsEvent('User Login', { username });
};
