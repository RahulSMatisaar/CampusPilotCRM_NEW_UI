import {
  PermissionsAndroid,
  Platform,
} from 'react-native';

import messaging, {
  FirebaseMessagingTypes,
} from '@react-native-firebase/messaging';

import { syncIosTopicSubscription } from '../../../firebase/notifications';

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
  private inFlightPromise: Promise<string | null> | null = null;

  isAvailable(): boolean {
    return messagingOrNull() !== null;
  }

  /**
   * Asks for notification permission (Android 13+ / iOS) and returns this device's FCM token,
   * or null when push is unavailable. Data messages are delivered even if the user declines
   * notifications; only the "Tap to call" fallback notification needs the permission.
   */
  async getTokenWithPermission(): Promise<string | null> {
    if (this.inFlightPromise) {
      return this.inFlightPromise;
    }

    const run = async (): Promise<string | null> => {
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
          const currentStatus =
            await instance.hasPermission();

          if (currentStatus === messaging.AuthorizationStatus.NOT_DETERMINED) {
            const status =
              await instance.requestPermission();

            if (status === messaging.AuthorizationStatus.DENIED) {
              console.warn('[Push] Notification permission denied on iOS.');
            }
          } else if (currentStatus === messaging.AuthorizationStatus.DENIED) {
            console.warn('[Push] Notification permission previously denied on iOS.');
          }

          if (!instance.isDeviceRegisteredForRemoteMessages) {
            await instance.registerDeviceForRemoteMessages();
          }
        }

        const token = await instance.getToken();
        if (token) {
          console.log('[Push] FCM Token:', token);
          if (Platform.OS === 'ios') {
            void syncIosTopicSubscription();
          }
        }
        return token;
      } catch (error) {
        if (Platform.OS === 'ios') {
          console.warn(
            '[Push] iOS FCM token unavailable right now (simulator or pending APNs registration):',
            error instanceof Error ? error.message : error,
          );
        } else {
          console.warn('[Push] Could not get the FCM token:', error);
        }
        return null;
      }
    };

    this.inFlightPromise = run().finally(() => {
      this.inFlightPromise = null;
    });

    return this.inFlightPromise;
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
