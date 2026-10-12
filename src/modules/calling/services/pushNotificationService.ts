import {
  PermissionsAndroid,
  Platform,
} from 'react-native';

import { getApp } from '@react-native-firebase/app';

import {
  AuthorizationStatus,
  getMessaging,
  getToken,
  onMessage,
  onTokenRefresh,
  requestPermission,
  setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';

type Messaging =
  ReturnType<typeof getMessaging>;

export type PushData =
  Record<string, string | object | undefined>;

let warned = false;

/**
 * Firebase Cloud Messaging, or null when this build has no Firebase config
 * (google-services.json missing). The app then works without push: call requests
 * arrive over SignalR while it is open.
 */
function messagingOrNull(): Messaging | null {
  try {
    return getMessaging(getApp());
  } catch (error) {
    if (!warned) {
      warned = true;
      console.warn(
        '[Push] Firebase is not configured in this build; push notifications are disabled.',
        error,
      );
    }
    return null;
  }
}

class PushNotificationService {
  isAvailable(): boolean {
    return messagingOrNull() !== null;
  }

  /**
   * Asks for notification permission (Android 13+ / iOS) and returns this device's FCM token,
   * or null when push is unavailable. Data messages are delivered even if the user declines
   * notifications; only the "Tap to call" fallback notification needs the permission.
   */
  async getTokenWithPermission(): Promise<string | null> {
    const messaging =
      messagingOrNull();

    if (!messaging) {
      return null;
    }

    try {
      if (
        Platform.OS === 'android' &&
        Number(Platform.Version) >= 33
      ) {
        await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
        );
      } else if (Platform.OS === 'ios') {
        const status =
          await requestPermission(messaging);

        if (status === AuthorizationStatus.DENIED) {
          console.warn('[Push] Notification permission denied on iOS.');
        }
      }

      return await getToken(messaging);
    } catch (error) {
      console.warn('[Push] Could not get the FCM token:', error);
      return null;
    }
  }

  subscribeTokenRefresh(
    callback: (token: string) => void,
  ): () => void {
    const messaging =
      messagingOrNull();

    return messaging
      ? onTokenRefresh(messaging, callback)
      : () => {};
  }

  /** Messages received while the app is in the foreground. */
  subscribeForegroundMessages(
    callback: (data: PushData) => void,
  ): () => void {
    const messaging =
      messagingOrNull();

    return messaging
      ? onMessage(messaging, message => callback(message.data ?? {}))
      : () => {};
  }

  /**
   * Messages received while the app is in the background or closed. Must be registered at
   * startup, outside React (index.ts), so it also runs in Android's headless JS task.
   */
  registerBackgroundHandler(
    handler: (data: PushData) => Promise<void>,
  ): void {
    const messaging =
      messagingOrNull();

    if (messaging) {
      setBackgroundMessageHandler(
        messaging,
        message => handler(message.data ?? {}),
      );
    }
  }
}

export const pushNotificationService =
  new PushNotificationService();
