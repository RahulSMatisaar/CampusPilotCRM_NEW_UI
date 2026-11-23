import {
  FirebaseCrashlyticsTypes,
  getCrashlytics,
  log,
  recordError,
  setAttributes,
  setCrashlyticsCollectionEnabled,
  setUserId,
} from '@react-native-firebase/crashlytics';
import { trackPulseError } from '../monitoring/pulse';

const getCrashlyticsInstance = (): FirebaseCrashlyticsTypes.Module | null => {
  try {
    return getCrashlytics();
  } catch (error) {
    console.warn('[Crashlytics] Not available or not initialized:', error);
    return null;
  }
};

/**
 * Crash reports are only sent from release builds so development
 * crashes don't pollute the Firebase console.
 */
export const initCrashlytics = async () => {
  try {
    const crashlytics = getCrashlyticsInstance();
    if (!crashlytics) return;
    await setCrashlyticsCollectionEnabled(crashlytics, !__DEV__);
    trackUnhandledRejections();
  } catch (error) {
    console.warn('[Crashlytics] Failed to initialize:', error);
  }
};

/**
 * Release builds drop unhandled promise rejections silently (React Native only tracks them in development,
 * for LogBox), so report them as non-fatals. Left alone in development to keep the LogBox warnings.
 */
const trackUnhandledRejections = () => {
  if (__DEV__) return;
  const hermes = (globalThis as any).HermesInternal;
  hermes?.enablePromiseRejectionTracker?.({
    allRejections: true,
    onUnhandled: (_id: number, rejection: unknown) => {
      reportError(rejection, '[Crashlytics] Unhandled promise rejection');
    },
  });
};

export const setCrashlyticsUser = async (
  user: {
    loginId?: number | string | null;
    username?: string | null;
    organizationId?: number | null;
  } | null,
) => {
  try {
    const crashlytics = getCrashlyticsInstance();
    if (!crashlytics) return;

    if (!user) {
      await setUserId(crashlytics, '');
      await setAttributes(crashlytics, { username: '', organizationId: '' });
      return;
    }

    if (user.loginId != null) {
      await setUserId(crashlytics, String(user.loginId));
    }

    const attributes: Record<string, string> = {};
    if (user.username) attributes.username = user.username;
    if (user.organizationId != null) attributes.organizationId = String(user.organizationId);
    if (Object.keys(attributes).length > 0) {
      await setAttributes(crashlytics, attributes);
    }
  } catch (error) {
    console.warn('[Crashlytics] Failed to set user:', error);
  }
};

export const logCrashlytics = (message: string) => {
  try {
    const crashlytics = getCrashlyticsInstance();
    if (!crashlytics) return;
    log(crashlytics, message);
  } catch (error) {
    console.warn('[Crashlytics] Failed to log:', error);
  }
};

/**
 * Report a caught (non-fatal) error to Crashlytics, and to Matisaar Pulse (grouped into issues there next to the
 * server's and the web CRM's errors).
 */
export const reportError = (error: unknown, context?: string) => {
  trackPulseError(error, context);
  try {
    const crashlytics = getCrashlyticsInstance();
    if (!crashlytics) return;

    const err = error instanceof Error ? error : new Error(String(error));

    if (context) {
      log(crashlytics, context);
    }

    recordError(crashlytics, err);
  } catch (error) {
    console.warn('[Crashlytics] Failed to report error:', error);
  }
};
