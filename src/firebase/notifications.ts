import { PermissionsAndroid, Platform } from 'react-native';
import notifee, { AndroidImportance, AndroidStyle, EventType } from '@notifee/react-native';
import {
  AuthorizationStatus,
  FirebaseMessagingTypes,
  getInitialNotification,
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  requestPermission,
  setBackgroundMessageHandler,
  subscribeToTopic as fcmSubscribeToTopic,
  unsubscribeFromTopic as fcmUnsubscribeFromTopic,
} from '@react-native-firebase/messaging';
import {
  parseRemoteCallRequest,
  remoteCallService,
} from '../modules/calling/services/remoteCallService';

type RemoteMessage = FirebaseMessagingTypes.RemoteMessage;

const getMessagingInstance = (): FirebaseMessagingTypes.Module | null => {
  try {
    return getMessaging();
  } catch (error) {
    console.warn('[FCM] Not available or not initialized:', error);
    return null;
  }
};

/**
 * Creates the default notification channel required for Android 8.0+ (API 26+)
 * with HIGH importance so that notifications display in the notification bar
 * as a heads-up banner with sound and vibration.
 */
export const createDefaultNotificationChannel = async () => {
  try {
    await notifee.createChannel({
      id: 'default',
      name: 'LeadNest Notifications',
      description: 'Default notifications for LeadNest CRM',
      importance: AndroidImportance.HIGH,
      sound: 'default',
      vibration: true,
    });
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
      'LeadNest Notification';

    // Extract body from notification payload or custom data fields
    const body =
      message.notification?.body ||
      (data.body as string | undefined) ||
      (data.message as string | undefined) ||
      (data.description as string | undefined) ||
      (data.text as string | undefined) ||
      '';

    // Skip silent background data pings that have no title, body, or notification content
    if (
      !message.notification &&
      !data.title &&
      !data.body &&
      !data.message &&
      !data.text &&
      !data.description
    ) {
      return;
    }

    const imageUrl =
      message.notification?.android?.imageUrl ||
      (data.imageUrl as string | undefined) ||
      (data.image as string | undefined);

    await notifee.displayNotification({
      id: message.messageId || String(Date.now()),
      title,
      body,
      data: data as { [key: string]: string | number | object },
      android: {
        channelId: 'default',
        smallIcon: 'ic_notification',
        color: '#023c69',
        importance: AndroidImportance.HIGH,
        sound: 'default',
        timestamp: notificationTimestamp(message),
        showTimestamp: true,
        pressAction: {
          id: 'default',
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
    const messaging = getMessagingInstance();
    if (!messaging) return false;
    await fcmSubscribeToTopic(messaging, topic);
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
    const messaging = getMessagingInstance();
    if (!messaging) return false;
    await fcmUnsubscribeFromTopic(messaging, topic);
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
    const messaging = getMessagingInstance();
    if (!messaging) return;

    setBackgroundMessageHandler(messaging, async remoteMessage => {
      console.log('[FCM] Background message received:', remoteMessage.messageId);

      // 1. Handle remote call requests from web CRM
      const request = parseRemoteCallRequest(remoteMessage.data);
      if (request) {
        await remoteCallService.handleIncoming(request, 'background');
        return;
      }

      // 2. If it is a data-only FCM message, Android FCM SDK will not display it automatically.
      // We display it in the mobile notification bar.
      if (!remoteMessage.notification) {
        await displayNotification(remoteMessage);
      }
    });
  } catch (error) {
    console.warn('[FCM] Failed to register background message handler:', error);
  }
};

export const requestNotificationPermission = async (): Promise<boolean> => {
  try {
    if (Platform.OS === 'android') {
      // Android 12 and below grant notifications at install time.
      if (Number(Platform.Version) < 33) return true;

      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );
      return result === PermissionsAndroid.RESULTS.GRANTED;
    }

    const messaging = getMessagingInstance();
    if (!messaging) return false;

    const status = await requestPermission(messaging);
    return (
      status === AuthorizationStatus.AUTHORIZED ||
      status === AuthorizationStatus.PROVISIONAL
    );
  } catch (error) {
    console.warn('[FCM] Permission request failed:', error);
    return false;
  }
};

export const getFcmToken = async (): Promise<string | null> => {
  try {
    const messaging = getMessagingInstance();
    if (!messaging) return null;
    return await getToken(messaging);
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
  if (id) {
    if (handledOpenIds.has(id)) return;
    handledOpenIds.add(id);
  }
  if (openedHandler) openedHandler(message);
  else pendingOpened = message;
};

const fromNotifeeNotification = (notification: { id?: string; data?: { [key: string]: unknown } }) =>
  ({ data: notification.data || {}, messageId: notification.id }) as RemoteMessage;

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
  const messaging = getMessagingInstance();
  if (!messaging) {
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
      const initialMessage = await getInitialNotification(messaging);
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
  const unsubscribeToken = onTokenRefresh(messaging, onToken);

  // Listen for FCM messages while app is in foreground
  const unsubscribeMessage = onMessage(messaging, async message => {
    // 1. Check if it's a remote call trigger
    const request = parseRemoteCallRequest(message.data);
    if (request) {
      await remoteCallService.handleIncoming(request, 'foreground');
      return;
    }

    // 2. Display in the mobile's notification bar
    void displayNotification(message);

    // 3. Forward to app-level handler if provided
    onForegroundMessage?.(message);
  });

  // Listen for user tapping an FCM notification while app was in background
  const unsubscribeOpened = onNotificationOpenedApp(
    messaging,
    dispatchNotificationOpened,
  );

  // Listen for user tapping a foreground Notifee notification banner
  const unsubscribeNotifeeForeground = notifee.onForegroundEvent(({ type, detail }) => {
    if (type === EventType.PRESS && detail.notification) {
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
