import {
  PermissionsAndroid,
  Platform,
} from 'react-native';

import messaging, {
  FirebaseMessagingTypes,
} from '@react-native-firebase/messaging';

type Messaging = FirebaseMessagingTypes.Module;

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
    return messaging();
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
    const instance =
      messagingOrNull();

    if (!instance) {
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
          await instance.requestPermission();

        if (status === messaging.AuthorizationStatus.DENIED) {
          console.warn('[Push] Notification permission denied on iOS.');
        }
      }

      const token = await instance.getToken();
      if (token) {
        console.log('[Push] FCM Token:', token);
      }
      return token;
    } catch (error) {
      console.warn('[Push] Could not get the FCM token:', error);
      return null;
    }
  }

  subscribeTokenRefresh(
    callback: (token: string) => void,
  ): () => void {
    const instance =
      messagingOrNull();

    return instance
      ? instance.onTokenRefresh(callback)
      : () => {};
  }

  /** Messages received while the app is in the foreground. */
  subscribeForegroundMessages(
    callback: (data: PushData) => void,
  ): () => void {
    const instance =
      messagingOrNull();

    return instance
      ? instance.onMessage((message: FirebaseMessagingTypes.RemoteMessage) =>
          callback(message.data ?? {}),
        )
      : () => {};
  }

  /**
   * Messages received while the app is in the background or closed. Must be registered at
   * startup, outside React (index.ts), so it also runs in Android's headless JS task.
   */
  registerBackgroundHandler(
    handler: (data: PushData) => Promise<void>,
  ): void {
    const instance =
      messagingOrNull();

    if (instance) {
      instance.setBackgroundMessageHandler(
        (message: FirebaseMessagingTypes.RemoteMessage) =>
          handler(message.data ?? {}),
      );
    }
  }
}

export const pushNotificationService =
  new PushNotificationService();
