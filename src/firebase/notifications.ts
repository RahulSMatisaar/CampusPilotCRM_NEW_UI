import { PermissionsAndroid, Platform } from 'react-native';
import notifee, { AndroidImportance, EventType } from '@notifee/react-native';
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
 * with HIGH importance so that notifications display as a heads-up banner with sound.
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
 * Displays an incoming message as a native heads-up drop-down banner in the
 * Android status bar / notification shade when the app is in the foreground.
 */
export const displayForegroundNotification = async (message: RemoteMessage) => {
  try {
    const title =
      message.notification?.title ||
      (message.data?.title as string | undefined) ||
      'LeadNest Notification';
    const body =
      message.notification?.body ||
      (message.data?.body as string | undefined) ||
      '';

    await notifee.displayNotification({
      id: message.messageId || String(Date.now()),
      title,
      body,
      data: message.data || {},
      android: {
        channelId: 'default',
        smallIcon: 'ic_notification',
        color: '#023c69',
        importance: AndroidImportance.HIGH,
        pressAction: {
          id: 'default',
        },
      },
    });
  } catch (error) {
    console.warn('[Notifications] Failed to display foreground notification:', error);
  }
};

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
 * so FCM data messages are handled while the app is in the background/killed.
 */
export const registerBackgroundMessageHandler = () => {
  try {
    const messaging = getMessagingInstance();
    if (!messaging) return;

    setBackgroundMessageHandler(messaging, async remoteMessage => {
      console.log('[FCM] Background message:', remoteMessage.messageId);
    });
  } catch (error) {
    console.warn('[FCM] Failed to register background message handler:', error);
  }
};

export const requestNotificationPermission = async (): Promise<boolean> => {
  try {
    if (Platform.OS === 'android') {
      // Android 12 and below grant notifications at install time.
      if (Platform.Version < 33) return true;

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

interface NotificationHandlers {
  /** Called when the FCM registration token is available or rotated. */
  onToken: (token: string) => void;
  /** Called for messages received while the app is in the foreground. */
  onForegroundMessage: (message: RemoteMessage) => void;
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
      if (initialMessage) onNotificationOpened(initialMessage);

      // 6. Check if app was launched by tapping a Notifee local notification (killed state)
      const initialNotifee = await notifee.getInitialNotification();
      if (initialNotifee?.notification?.data) {
        onNotificationOpened({
          data: initialNotifee.notification.data,
          messageId: initialNotifee.notification.id,
        } as RemoteMessage);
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
    // Post native heads-up system banner
    void displayForegroundNotification(message);
    // Forward to app-level handler (e.g. In-app toast)
    onForegroundMessage(message);
  });

  // Listen for user tapping an FCM notification while app was in background
  const unsubscribeOpened = onNotificationOpenedApp(
    messaging,
    onNotificationOpened,
  );

  // Listen for user tapping a foreground Notifee notification banner
  const unsubscribeNotifeeForeground = notifee.onForegroundEvent(({ type, detail }) => {
    if (type === EventType.PRESS && detail.notification?.data) {
      onNotificationOpened({
        data: detail.notification.data,
        messageId: detail.notification.id,
      } as RemoteMessage);
    }
  });

  return () => {
    unsubscribeToken();
    unsubscribeMessage();
    unsubscribeOpened();
    unsubscribeNotifeeForeground();
  };
};
