import { PermissionsAndroid, Platform } from 'react-native';
import notifee, {
  AndroidGroupAlertBehavior,
  AndroidImportance,
  AndroidStyle,
  EventType,
} from '@notifee/react-native';
import messaging, {
  FirebaseMessagingTypes,
} from '@react-native-firebase/messaging';
import {
  parseRemoteCallRequest,
  remoteCallService,
} from '../modules/calling/services/remoteCallService';

const NOTIFICATION_GROUP_ID = 'leadnest_notifications';
const MIN_VALID_TIMESTAMP_MS = Date.UTC(2020, 0, 1);
const FUTURE_CLOCK_SKEW_MS = 24 * 60 * 60 * 1000;

/**
 * Normalizes a candidate timestamp (ms, sec, us, ns, or ISO/date string) into a valid
 * Unix epoch millisecond timestamp, rejecting unset (0), epoch-era, or far-future values.
 */
export const parseValidTimestampMs = (raw: unknown, nowMs = Date.now()): number | null => {
  if (raw === null || raw === undefined || typeof raw === 'boolean') return null;

  const maxValidMs = nowMs + FUTURE_CLOCK_SKEW_MS;
  const inRange = (ms: number) =>
    Number.isFinite(ms) && ms >= MIN_VALID_TIMESTAMP_MS && ms <= maxValidMs;

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return null;
    if (inRange(raw)) return Math.round(raw);
    if (inRange(raw * 1000)) return Math.round(raw * 1000);
    if (inRange(raw / 1000)) return Math.round(raw / 1000);
    if (inRange(raw / 1e6)) return Math.round(raw / 1e6);
    return null;
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;

    if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
      return parseValidTimestampMs(Number(trimmed), nowMs);
    }

    const parsed = Date.parse(trimmed);
    return inRange(parsed) ? Math.round(parsed) : null;
  }

  return null;
};

/**
 * Resolves the actual notification timestamp in milliseconds from the FCM payload,
 * falling back to `message.sentTime` and finally `Date.now()`.
 */
export const resolveNotificationTimestamp = (message: RemoteMessage, nowMs = Date.now()): number => {
  const data = message.data || {};
  const candidates: unknown[] = [
    data.timestamp,
    data.sentAt,
    data.sent_at,
    data.createdAt,
    data.created_at,
    data.occurredAt,
    data.occurred_at,
    data.eventTime,
    data.event_time,
    data.time,
    data.date,
    message.sentTime,
  ];

  for (const candidate of candidates) {
    const parsed = parseValidTimestampMs(candidate, nowMs);
    if (parsed !== null) {
      return parsed;
    }
  }

  return nowMs;
};

let summarySyncChain: Promise<void> = Promise.resolve();

/**
 * Keeps an explicit Android group summary notification synced with the latest child timestamp
 * when 2+ notifications are active, avoiding Android's auto-group summary (`when = 0` / 57y).
 */
const syncGroupSummaryNotification = (latestChildTimestamp: number, useCustomIcon: boolean) => {
  if (Platform.OS !== 'android') return Promise.resolve();

  const run = async () => {
    try {
      const displayed = await notifee.getDisplayedNotifications();
      const groupChildren = displayed.filter(item => {
        if (item.id === NOTIFICATION_GROUP_ID) return false;
        const android = item.notification?.android as
          | { groupId?: string; group?: string }
          | undefined;
        return (android?.groupId ?? android?.group) === NOTIFICATION_GROUP_ID;
      });

      if (groupChildren.length < 2) {
        if (displayed.some(item => item.id === NOTIFICATION_GROUP_ID)) {
          await notifee.cancelDisplayedNotification(NOTIFICATION_GROUP_ID);
        }
        return;
      }

      const nowMs = Date.now();
      let summaryTimestamp = latestChildTimestamp;
      for (const child of groupChildren) {
        const candidate =
          parseValidTimestampMs(child.notification?.android?.timestamp, nowMs) ??
          parseValidTimestampMs(child.date, nowMs);
        if (candidate !== null && candidate > summaryTimestamp) {
          summaryTimestamp = candidate;
        }
      }

      const displaySummary = async (withCustomIcon: boolean) => {
        await notifee.displayNotification({
          id: NOTIFICATION_GROUP_ID,
          title: 'LeadNest',
          body: `${groupChildren.length} notifications`,
          data: {
            _isGroupSummary: 'true',
          },
          android: {
            channelId: 'default',
            ...(withCustomIcon
              ? {
                  smallIcon: 'ic_notification',
                  color: '#023c69',
                }
              : {}),
            importance: AndroidImportance.HIGH,
            groupId: NOTIFICATION_GROUP_ID,
            groupSummary: true,
            groupAlertBehavior: AndroidGroupAlertBehavior.CHILDREN,
            timestamp: summaryTimestamp,
            showTimestamp: true,
            autoCancel: true,
            pressAction: {
              id: 'default',
              launchActivity: 'default',
            },
          },
        });
      };

      try {
        await displaySummary(useCustomIcon);
      } catch {
        if (useCustomIcon) {
          await displaySummary(false);
        }
      }
    } catch (error) {
      console.warn('[Notifications] Failed to sync group summary notification:', error);
    }
  };

  summarySyncChain = summarySyncChain.then(run, run);
  return summarySyncChain;
};

type RemoteMessage = FirebaseMessagingTypes.RemoteMessage;

const getMessagingInstance = (): FirebaseMessagingTypes.Module | null => {
  try {
    return messaging();
  } catch (error) {
    console.warn('[FCM] Not available or not initialized:', error);
    return null;
  }
};

/**
 * Creates the default notification channel required for Android 8.0+ (API 26+)
 * with HIGH importance so that notifications display in the notification bar
 * as a heads-up banner with sound, vibration, and status bar presence.
 */
export const createDefaultNotificationChannel = async () => {
  try {
    const channelId = await notifee.createChannel({
      id: 'default',
      name: 'LeadNest Notifications',
      description: 'Default notifications for LeadNest CRM',
      importance: AndroidImportance.HIGH,
      sound: 'default',
      vibration: true,
      vibrationPattern: [300, 500],
      lights: true,
      lightColor: '#023c69',
      badge: true,
    });
    console.warn(`[Notifications] Default notification channel verified: ${channelId}`);
  } catch (error) {
    console.warn('[Notifications] Failed to create notification channel:', error);
  }
};

/**
 * When the notification happened, in epoch milliseconds. Notifee does not fill this in itself: without an explicit
 * android.timestamp the notification's `when` stays at 0/unset and Android renders the age of 1970 ("57y", "2032y").
 * FCM's sentTime is the server send time; it is used only if it is a sane epoch-ms value, else the receipt time.
 */
const notificationTimestamp = (message: RemoteMessage): number => {
  const now = Date.now();
  const sent = Number(message.sentTime);
  const fiveMinutes = 5 * 60 * 1000;
  // Reject 0/undefined, second-based values (< year 2001) and clock-skewed future times.
  return Number.isFinite(sent) && sent > 978307200000 && sent <= now + fiveMinutes ? sent : now;
};

/**
 * Displays an incoming Firebase message in the mobile's notification bar
 * (Android status bar / notification drawer / heads-up banner).
 */
export const displayNotification = async (message: RemoteMessage) => {
  try {
    // 1. Ensure notification channel exists on Android 8+
    await createDefaultNotificationChannel();

    // 2. Skip remote call triggers - handled by remoteCallService with heads-up "Tap to call"
    if (message.data?.type === 'call.trigger') {
      return;
    }

    const data = message.data || {};

    // Extract title from notification payload or custom data fields
    const title =
      message.notification?.title ||
      (data.title as string | undefined) ||
      (data.notification_title as string | undefined) ||
      (data.subject as string | undefined) ||
      (data.heading as string | undefined) ||
      (data.header as string | undefined) ||
      (data.leadName ? `Lead: ${data.leadName}` : undefined) ||
      'LeadNest Notification';

    // Extract body from notification payload or custom data fields
    const body =
      message.notification?.body ||
      (data.body as string | undefined) ||
      (data.message as string | undefined) ||
      (data.description as string | undefined) ||
      (data.text as string | undefined) ||
      (data.content as string | undefined) ||
      (data.msg as string | undefined) ||
      (data.summary as string | undefined) ||
      (data.alert as string | undefined) ||
      (data.type === 'notification' ? 'New notification received' : '');

    // Skip silent background data pings that have no title, body, or notification content
    const isCrmNotification =
      data.type === 'notification' ||
      Boolean(data.notificationId) ||
      Boolean(data.entityType) ||
      Boolean(data.leadId);

    if (
      !message.notification &&
      !data.title &&
      !data.body &&
      !data.message &&
      !data.text &&
      !data.description &&
      !data.content &&
      !data.msg &&
      !data.notification_title &&
      !data.subject &&
      !isCrmNotification
    ) {
      console.warn('[Notifications] Skipping data ping with no displayable text');
      return;
    }

    const imageUrl =
      message.notification?.android?.imageUrl ||
      (data.imageUrl as string | undefined) ||
      (data.image as string | undefined);

    const notificationId = message.messageId || String(Date.now());
    const timestamp = resolveNotificationTimestamp(message);
    const notificationPayloadData = {
      ...data,
      ...(message.messageId ? { messageId: message.messageId } : {}),
    };

    console.warn(`[Notifications] Displaying notification in bar: "${title}" - "${body}" (ID: ${notificationId})`);

    // Primary attempt: with custom smallIcon and styling
    let usedCustomIcon = true;
    try {
      await notifee.displayNotification({
        id: notificationId,
        title,
        body,
        data: notificationPayloadData as { [key: string]: string | number | object },
        android: {
          channelId: 'default',
          smallIcon: 'ic_notification',
          color: '#023c69',
          importance: AndroidImportance.HIGH,
          sound: 'default',
          vibrationPattern: [300, 500],
          groupId: NOTIFICATION_GROUP_ID,
          groupAlertBehavior: AndroidGroupAlertBehavior.CHILDREN,
          timestamp,
          showTimestamp: true,
          autoCancel: true,
          pressAction: {
            id: 'default',
            launchActivity: 'default',
          },
          style: imageUrl
            ? {
                type: AndroidStyle.BIGPICTURE,
                picture: imageUrl,
              }
            : body
            ? {
                type: AndroidStyle.BIGTEXT,
                text: body,
              }
            : undefined,
        },
      });
      console.warn(`[Notifications] Notification successfully displayed in bar (ID: ${notificationId})`);
    } catch (primaryErr) {
      usedCustomIcon = false;
      console.warn('[Notifications] Primary display with custom icon failed, retrying with fallback launcher icon:', primaryErr);
      // Fallback attempt: omit smallIcon (Notifee automatically falls back to app icon ic_launcher)
      await notifee.displayNotification({
        id: notificationId,
        title,
        body,
        data: notificationPayloadData as { [key: string]: string | number | object },
        android: {
          channelId: 'default',
          importance: AndroidImportance.HIGH,
          sound: 'default',
          groupId: NOTIFICATION_GROUP_ID,
          groupAlertBehavior: AndroidGroupAlertBehavior.CHILDREN,
          timestamp,
          showTimestamp: true,
          autoCancel: true,
          pressAction: {
            id: 'default',
            launchActivity: 'default',
          },
        },
      });
      console.warn(`[Notifications] Fallback notification successfully displayed in bar (ID: ${notificationId})`);
    }

    await syncGroupSummaryNotification(timestamp, usedCustomIcon);
  } catch (error) {
    console.warn('[Notifications] Failed to display notification in mobile notification bar:', error);
  }
};

/** Backwards-compatibility alias for displayNotification */
export const displayForegroundNotification = displayNotification;

/**
 * Subscribe device to an FCM topic (e.g. "all", "leads", "campaigns").
 */
export const subscribeToTopic = async (topic: string): Promise<boolean> => {
  try {
    const instance = getMessagingInstance();
    if (!instance) return false;
    await instance.subscribeToTopic(topic);
    console.log(`[FCM] Subscribed to topic: ${topic}`);
    return true;
  } catch (error) {
    console.warn(`[FCM] Failed to subscribe to topic '${topic}':`, error);
    return false;
  }
};

/**
 * Unsubscribe device from an FCM topic.
 */
export const unsubscribeFromTopic = async (topic: string): Promise<boolean> => {
  try {
    const instance = getMessagingInstance();
    if (!instance) return false;
    await instance.unsubscribeFromTopic(topic);
    console.log(`[FCM] Unsubscribed from topic: ${topic}`);
    return true;
  } catch (error) {
    console.warn(`[FCM] Failed to unsubscribe from topic '${topic}':`, error);
    return false;
  }
};

/**
 * Must be called from index.ts, before the root component is registered,
 * so FCM messages are handled while the app is in the background or killed.
 * Dispatches remote call requests and displays data-only notifications in
 * the mobile's notification bar (FCM native SDK displays messages with
 * a `notification` payload automatically).
 */
export const registerBackgroundMessageHandler = () => {
  try {
    const instance = getMessagingInstance();
    if (!instance) return;

    instance.setBackgroundMessageHandler(async (remoteMessage: RemoteMessage) => {
      console.warn(
        '[FCM] Background message received:',
        remoteMessage.messageId,
        'hasNotification:',
        Boolean(remoteMessage.notification),
        'dataType:',
        remoteMessage.data?.type || 'unknown',
      );

      // 1. Handle remote call requests from web CRM
      const request = parseRemoteCallRequest(remoteMessage.data);
      if (request) {
        console.warn('[FCM] Remote call trigger detected in background handler');
        await remoteCallService.handleIncoming(request, 'background');
        return;
      }

      // 2. If it is a data-only FCM message, Android FCM SDK will not display it automatically.
      // We display it in the mobile notification bar.
      if (!remoteMessage.notification) {
        console.warn('[FCM] Data-only message received in background/killed state - invoking Notifee display');
        await displayNotification(remoteMessage);
      } else {
        console.warn('[FCM] Message contains native notification payload; Android system tray will render it');
      }
    });
    console.warn('[FCM] Background message handler registered successfully');
  } catch (error) {
    console.warn('[FCM] Failed to register background message handler:', error);
  }
};

/**
 * Checks whether the app has notification permissions granted without prompting.
 */
export const checkNotificationPermission = async (): Promise<boolean> => {
  try {
    if (Platform.OS === 'android') {
      if (Number(Platform.Version) < 33) return true;
      const settings = await notifee.getNotificationSettings();
      return settings.authorizationStatus === 1; // 1 = AUTHORIZED
    }

    const instance = getMessagingInstance();
    if (!instance) return false;
    const hasPerm = await instance.hasPermission();
    return (
      hasPerm === messaging.AuthorizationStatus.AUTHORIZED ||
      hasPerm === messaging.AuthorizationStatus.PROVISIONAL
    );
  } catch (error) {
    console.warn('[FCM] Permission status check failed:', error);
    return false;
  }
};

export const requestNotificationPermission = async (): Promise<boolean> => {
  try {
    if (Platform.OS === 'android') {
      // Android 12 and below grant notifications at install time.
      if (Number(Platform.Version) < 33) {
        console.warn('[FCM] Android < 13: notification permission granted at install time');
        return true;
      }

      // First check if already granted
      const settings = await notifee.getNotificationSettings();
      if (settings.authorizationStatus === 1) {
        console.warn('[FCM] Notification permission already authorized');
        return true;
      }

      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );
      const isGranted = result === PermissionsAndroid.RESULTS.GRANTED;
      console.warn(`[FCM] Android 13+ POST_NOTIFICATIONS permission request result: ${result}`);
      return isGranted;
    }

    const instance = getMessagingInstance();
    if (!instance) return false;

    const status = await instance.requestPermission();
    const isGranted =
      status === messaging.AuthorizationStatus.AUTHORIZED ||
      status === messaging.AuthorizationStatus.PROVISIONAL;
    console.warn(`[FCM] iOS notification permission request status: ${status} (granted: ${isGranted})`);
    return isGranted;
  } catch (error) {
    console.warn('[FCM] Permission request failed:', error);
    return false;
  }
};

export const getFcmToken = async (): Promise<string | null> => {
  try {
    const instance = getMessagingInstance();
    if (!instance) return null;
    const token = await instance.getToken();
    if (token) {
      console.log('================ [FCM TOKEN] ================');
      console.log('[FCM] Device registration token:', token);
      console.log('==============================================');
    } else {
      console.warn('[FCM] Device registration token returned null');
    }
    return token;
  } catch (error) {
    console.warn('[FCM] Failed to get token:', error);
    return null;
  }
};

/**
 * One tap can arrive through several paths (FCM getInitialNotification, Notifee getInitialNotification,
 * Notifee background/foreground PRESS), so taps are de-duplicated by message id. A tap that arrives before
 * initNotifications has registered the app's handler (Notifee background event on cold start) is kept and
 * handed over on registration.
 */
const handledOpenIds = new Set<string>();
let openedHandler: ((message: RemoteMessage) => void) | null = null;
let pendingOpened: RemoteMessage | null = null;

const dispatchNotificationOpened = (message: RemoteMessage) => {
  const id = message.messageId;
  if (id && id !== NOTIFICATION_GROUP_ID) {
    if (handledOpenIds.has(id)) return;
    handledOpenIds.add(id);
  }
  if (openedHandler) openedHandler(message);
  else pendingOpened = message;
};

const fromNotifeeNotification = (notification: { id?: string; data?: { [key: string]: unknown } }) =>
  ({
    data: {
      ...(notification.data || {}),
      _notifeeId: notification.id,
    },
    messageId: (notification.data?.messageId as string) || notification.id,
  }) as unknown as RemoteMessage;

/**
 * Must be called from index.ts before the root component is registered. Handles taps on notifications that
 * Notifee displayed (all data-only CRM pushes) while the app is in the background or killed.
 */
export const registerNotifeeBackgroundHandler = () => {
  notifee.onBackgroundEvent(async ({ type, detail }) => {
    if (type === EventType.PRESS && detail.notification) {
      dispatchNotificationOpened(fromNotifeeNotification(detail.notification));
    }
  });
};

interface NotificationHandlers {
  /** Called when the FCM registration token is available or rotated. */
  onToken: (token: string) => void;
  /** Called for messages received while the app is in the foreground. */
  onForegroundMessage?: (message: RemoteMessage) => void;
  /** Called when the user taps a notification (background or killed state). */
  onNotificationOpened: (message: RemoteMessage) => void;
}

/**
 * Requests permission, creates the notification channel, fetches the token,
 * subscribes to broadcast topics, and listens to messaging events.
 * Returns a cleanup function.
 */
export const initNotifications = ({
  onToken,
  onForegroundMessage,
  onNotificationOpened,
}: NotificationHandlers) => {
  const instance = getMessagingInstance();
  if (!instance) {
    return () => {};
  }

  openedHandler = onNotificationOpened;
  if (pendingOpened) {
    const message = pendingOpened;
    pendingOpened = null;
    onNotificationOpened(message);
  }

  const init = async () => {
    try {
      // 1. Ensure Android 8+ notification channel exists
      await createDefaultNotificationChannel();

      // 2. Request permission (Android 13+ / iOS)
      const granted = await requestNotificationPermission();
      if (!granted) {
        console.log('[FCM] Notification permission not granted');
      }

      // 3. Fetch device FCM registration token
      const token = await getFcmToken();
      if (token) onToken(token);

      // 4. Subscribe to default broadcast topic for console campaigns
      void subscribeToTopic('all');

      // 5. Check if app was launched by tapping an FCM notification (killed state)
      const initialMessage = await instance.getInitialNotification();
      if (initialMessage) dispatchNotificationOpened(initialMessage);

      // 6. Check if app was launched by tapping a Notifee local notification (killed state)
      const initialNotifee = await notifee.getInitialNotification();
      if (initialNotifee?.notification) {
        dispatchNotificationOpened(fromNotifeeNotification(initialNotifee.notification));
      }
    } catch (error) {
      console.warn('[FCM] Failed to initialize notifications:', error);
    }
  };

  void init();

  // Listen for FCM token rotations
  const unsubscribeToken = instance.onTokenRefresh(token => {
    console.log('================ [FCM TOKEN REFRESHED] ================');
    console.log('[FCM] Token refreshed:', token);
    console.log('========================================================');
    onToken(token);
  });

  // Listen for FCM messages while app is in foreground
  const unsubscribeMessage = instance.onMessage(async (message: RemoteMessage) => {
    console.warn(
      '[FCM] Foreground message received:',
      message.messageId,
      'hasNotification:',
      Boolean(message.notification),
      'dataType:',
      message.data?.type || 'unknown',
    );

    // 1. Check if it's a remote call trigger
    const request = parseRemoteCallRequest(message.data);
    if (request) {
      console.warn('[FCM] Remote call trigger detected in foreground handler');
      await remoteCallService.handleIncoming(request, 'foreground');
      return;
    }

    // 2. Display in the mobile's notification bar
    console.warn('[FCM] Displaying foreground message in mobile notification bar via Notifee');
    void displayNotification(message);

    // 3. Forward to app-level handler if provided
    onForegroundMessage?.(message);
  });

  // Listen for user tapping an FCM notification while app was in background
  const unsubscribeOpened = instance.onNotificationOpenedApp((message: RemoteMessage) => {
    console.warn('[FCM] Notification opened from background via FCM:', message.messageId);
    dispatchNotificationOpened(message);
  });

  // Listen for user tapping a foreground Notifee notification banner
  const unsubscribeNotifeeForeground = notifee.onForegroundEvent(({ type, detail }) => {
    if (type === EventType.PRESS && detail.notification) {
      console.warn('[Notifications] Foreground notification banner tapped:', detail.notification.id);
      dispatchNotificationOpened(fromNotifeeNotification(detail.notification));
    }
  });

  return () => {
    openedHandler = null;
    unsubscribeToken();
    unsubscribeMessage();
    unsubscribeOpened();
    unsubscribeNotifeeForeground();
  };
};
