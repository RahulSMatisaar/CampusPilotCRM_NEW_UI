import {
  FirebaseCrashlyticsTypes,
  getCrashlytics,
  log,
  recordError,
  setAttributes,
  setCrashlyticsCollectionEnabled,
  setUserId,
} from '@react-native-firebase/crashlytics';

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
  } catch (error) {
    console.warn('[Crashlytics] Failed to initialize:', error);
  }
};

export const setCrashlyticsUser = async (
  user: {
    loginId: number;
    username: string;
    organizationId: number;
  } | null,
) => {
  try {
    const crashlytics = getCrashlyticsInstance();
    if (!crashlytics) return;

    if (!user) {
      await setUserId(crashlytics, '');
      return;
    }

    await setUserId(crashlytics, String(user.loginId));
    await setAttributes(crashlytics, {
      username: user.username,
      organizationId: String(user.organizationId),
    });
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
 * Report a caught (non-fatal) error to Crashlytics.
 */
export const reportError = (error: unknown, context?: string) => {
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
