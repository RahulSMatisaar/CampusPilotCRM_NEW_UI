import { PermissionsAndroid, Platform } from 'react-native';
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
} from '@react-native-firebase/messaging';

type RemoteMessage = FirebaseMessagingTypes.RemoteMessage;

const messaging = getMessaging();

/**
 * Must be called from index.ts, before the root component is registered,
 * so FCM data messages are handled while the app is in the background/killed.
 */
export const registerBackgroundMessageHandler = () => {
  setBackgroundMessageHandler(messaging, async remoteMessage => {
    console.log('[FCM] Background message:', remoteMessage.messageId);
  });
};

export const requestNotificationPermission = async (): Promise<boolean> => {
  if (Platform.OS === 'android') {
    // Android 12 and below grant notifications at install time.
    if (Platform.Version < 33) return true;

    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
    return result === PermissionsAndroid.RESULTS.GRANTED;
  }

  const status = await requestPermission(messaging);
  return (
    status === AuthorizationStatus.AUTHORIZED ||
    status === AuthorizationStatus.PROVISIONAL
  );
};

export const getFcmToken = async (): Promise<string | null> => {
  try {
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
 * Requests permission, fetches the token and subscribes to messaging events.
 * Returns a cleanup function.
 */
export const initNotifications = ({
  onToken,
  onForegroundMessage,
  onNotificationOpened,
}: NotificationHandlers) => {
  const init = async () => {
    try {
      const granted = await requestNotificationPermission();
      if (!granted) {
        console.log('[FCM] Notification permission not granted');
      }

      const token = await getFcmToken();
      if (token) onToken(token);

      // App was launched from a killed state by tapping a notification
      const initialMessage = await getInitialNotification(messaging);
      if (initialMessage) onNotificationOpened(initialMessage);
    } catch (error) {
      console.warn('[FCM] Failed to initialize notifications:', error);
    }
  };

  void init();

  const unsubscribeToken = onTokenRefresh(messaging, onToken);
  const unsubscribeMessage = onMessage(messaging, async message => {
    onForegroundMessage(message);
  });
  const unsubscribeOpened = onNotificationOpenedApp(
    messaging,
    onNotificationOpened,
  );

  return () => {
    unsubscribeToken();
    unsubscribeMessage();
    unsubscribeOpened();
  };
};
