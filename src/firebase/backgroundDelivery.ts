import { Alert, Platform, type AlertButton } from 'react-native';
import notifee, { AuthorizationStatus } from '@notifee/react-native';
import { createMMKV, type MMKV } from 'react-native-mmkv';

import { dialerService } from '../modules/calling/services/dialerService';

/*
 * Why push stops while LeadNest is closed
 * ---------------------------------------
 * The server sends every CRM notification to FCM as a high-priority message with a `notification` block, so Android
 * shows it in the tray without running any app code. FCM can only hand it over while Android lets the app receive
 * broadcasts, though. Under the default battery optimisation, and especially under OEM power managers (Xiaomi/Redmi,
 * Vivo/iQOO, Oppo/Realme, OnePlus, Huawei/Honor, Samsung "sleeping apps"), a swiped-away or idle app is stopped and
 * FCM drops or holds its messages until the user opens the app again. That is the "no notification while I'm not
 * using the app, sometimes one arrives" pattern: it depends on whether the OS has stopped the process yet.
 *
 * The app already declared REQUEST_IGNORE_BATTERY_OPTIMIZATIONS and had the native calls, but never asked. This module
 * asks (after login, re-asked a few times while still restricted) and backs the Device Settings status card.
 */

const CHANNEL_ID = 'default';

/** Re-ask while still restricted, at most this often and this many times: enough to recover a "Not now", no nagging. */
const PROMPT_INTERVAL_MS = 3 * 24 * 60 * 60 * 1000;
const MAX_PROMPTS = 3;
const LAST_PROMPT_KEY = 'backgroundDelivery.lastPromptAt';
const PROMPT_COUNT_KEY = 'backgroundDelivery.promptCount';

let storageInstance: MMKV | null = null;
const storage = (): MMKV => {
  if (!storageInstance) storageInstance = createMMKV({ id: 'campuspilot-push' });
  return storageInstance;
};

export interface BackgroundDeliveryStatus {
  /** Android 13+ POST_NOTIFICATIONS (always true below 13). */
  notificationsAllowed: boolean;
  /** The "LeadNest Notifications" channel was switched off in system settings. */
  channelBlocked: boolean;
  /** True when Android may stop the app in the background (default battery optimisation). */
  batteryOptimized: boolean;
  /** The phone has an OEM power manager / auto-start screen that can stop the app on its own. */
  hasOemPowerManager: boolean;
  manufacturer: string;
}

/** True when nothing on the phone stops a closed app from receiving push. */
export const isBackgroundDeliveryReady = (s: BackgroundDeliveryStatus) =>
  s.notificationsAllowed && !s.channelBlocked && !s.batteryOptimized;

export const getBackgroundDeliveryStatus = async (): Promise<BackgroundDeliveryStatus> => {
  const ready: BackgroundDeliveryStatus = {
    notificationsAllowed: true,
    channelBlocked: false,
    batteryOptimized: false,
    hasOemPowerManager: false,
    manufacturer: '',
  };
  if (Platform.OS !== 'android') return ready;

  const [settings, channelBlocked, ignoring, powerInfo] = await Promise.all([
    notifee.getNotificationSettings().catch(() => null),
    notifee.isChannelBlocked(CHANNEL_ID).catch(() => false),
    dialerService.isIgnoringBatteryOptimizations().catch(() => true),
    notifee.getPowerManagerInfo().catch(() => null),
  ]);

  return {
    notificationsAllowed: settings ? settings.authorizationStatus === AuthorizationStatus.AUTHORIZED : true,
    channelBlocked,
    batteryOptimized: !ignoring,
    hasOemPowerManager: Boolean(powerInfo?.activity),
    manufacturer: (powerInfo?.manufacturer || '').toString(),
  };
};

/** The system "Allow LeadNest to always run in background?" dialog. */
export const requestUnrestrictedBattery = () => dialerService.requestIgnoreBatteryOptimizations();

/** The OEM's own auto-start / power manager screen (falls back to the OEM permission editor, then app details). */
export const openOemBackgroundSettings = async (): Promise<void> => {
  try {
    const info = await notifee.getPowerManagerInfo();
    if (info.activity) {
      await notifee.openPowerManagerSettings();
      return;
    }
  } catch {
    // fall through
  }
  await dialerService.openOemPermissionSettings();
};

/** System notification settings, on the LeadNest channel when only the channel is off. */
export const openNotificationSettings = (channelBlocked: boolean) =>
  notifee.openNotificationSettings(channelBlocked ? CHANNEL_ID : undefined).catch(() => undefined);

let prompting = false;

/**
 * After login: when Android may stop LeadNest in the background, explain why and offer the fix. Asked at most
 * MAX_PROMPTS times, PROMPT_INTERVAL_MS apart, and never again once the app is unrestricted.
 */
export const maybePromptForBackgroundDelivery = async (): Promise<void> => {
  if (Platform.OS !== 'android' || prompting) return;

  let status: BackgroundDeliveryStatus;
  try {
    status = await getBackgroundDeliveryStatus();
  } catch {
    return;
  }
  if (!status.batteryOptimized) return;

  const store = storage();
  const count = store.getNumber(PROMPT_COUNT_KEY) ?? 0;
  const last = store.getNumber(LAST_PROMPT_KEY) ?? 0;
  if (count >= MAX_PROMPTS || Date.now() - last < PROMPT_INTERVAL_MS) return;

  prompting = true;
  store.set(PROMPT_COUNT_KEY, count + 1);
  store.set(LAST_PROMPT_KEY, Date.now());
  console.warn(
    `[Push] Battery optimisation is on (${status.manufacturer || 'unknown'}); asking for background access (${count + 1}/${MAX_PROMPTS}).`,
  );

  const buttons: AlertButton[] = [
    { text: 'Not now', style: 'cancel', onPress: () => { prompting = false; } },
  ];
  if (status.hasOemPowerManager) {
    buttons.push({
      text: 'Auto-start',
      onPress: () => {
        prompting = false;
        void openOemBackgroundSettings();
      },
    });
  }
  buttons.push({
    text: 'Allow',
    onPress: () => {
      prompting = false;
      void requestUnrestrictedBattery();
    },
  });

  Alert.alert(
    'Get notifications when LeadNest is closed',
    'Your phone is saving battery by stopping LeadNest in the background, so lead and follow-up notifications ' +
      'can be late or missed until you open the app.\n\nTap "Allow" to let LeadNest run in the background.' +
      (status.hasOemPowerManager
        ? `\n\nOn ${status.manufacturer || 'this phone'}, also turn on "Auto-start" for LeadNest.`
        : '') +
      '\n\nYou can change this later in Profile > Device Settings.',
    buttons,
    { cancelable: true, onDismiss: () => { prompting = false; } },
  );
};
