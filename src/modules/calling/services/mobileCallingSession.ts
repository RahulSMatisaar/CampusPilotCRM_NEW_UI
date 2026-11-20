import {
  AppState,
  type NativeEventSubscription,
} from 'react-native';

import {
  deviceHeartbeatApi,
  registerDeviceApi,
  unregisterDeviceApi,
} from '../../../api/mobileCallingApi';

import { callingHubClient } from '../../../realtime/signalr';

import {
  describeDevice,
  getInstallationId,
} from './deviceIdentity';

import { pushNotificationService } from './pushNotificationService';

import {
  parseRemoteCallRequest,
  remoteCallService,
} from './remoteCallService';

import type { DeviceRegistration } from '../types/remoteCall.types';

/** How often a failed registration (API down or unreachable) is retried while logged in. */
const ENSURE_RETRY_MS = 30000;

/*
 * Makes this phone available for Click-to-Call from the web CRM while the user is logged in:
 *   login  -> register the device (with its FCM token) and connect to CallingHub
 *   active -> heartbeat, reconnect, re-register if the server dropped the device
 *   logout -> unregister (the web then shows "mobile not available") and disconnect
 */
class MobileCallingSession {
  private active = false;

  private getAccessToken: () => string | null = () => null;

  private registration: DeviceRegistration | null = null;

  private pushToken: string | null = null;

  private subscriptions: Array<() => void> = [];

  private appStateSubscription: NativeEventSubscription | null = null;

  private ensuring: Promise<void> | null = null;

  private ensureRetryTimer: ReturnType<typeof setTimeout> | null = null;

  async start(
    getAccessToken: () => string | null,
  ): Promise<void> {
    if (this.active) {
      return;
    }

    this.active = true;
    this.getAccessToken = getAccessToken;

    this.subscriptions.push(
      pushNotificationService.subscribeTokenRefresh(token => {
        this.pushToken = token;
        this.registration = null;
        void this.ensure();
      }),
      // Foreground FCM call requests are handled by initNotifications (src/firebase/notifications.ts),
      // which is active whenever the app runs; a second onMessage listener here would handle each twice.
    );

    this.appStateSubscription =
      AppState.addEventListener('change', state => {
        if (state === 'active') {
          void this.onForeground();
        }
      });

    this.pushToken =
      await pushNotificationService.getTokenWithPermission();

    await this.ensure();
  }

  /**
   * @param unregister true on an explicit logout (needs the still-valid session token):
   *   the server stops routing calls to this phone. false when the session just ends locally.
   */
  async stop(
    { unregister }: { unregister: boolean },
  ): Promise<void> {
    if (!this.active) {
      return;
    }

    this.active = false;
    if (this.ensureRetryTimer) {
      clearTimeout(this.ensureRetryTimer);
      this.ensureRetryTimer = null;
    }
    this.subscriptions.forEach(unsubscribe => unsubscribe());
    this.subscriptions = [];
    this.appStateSubscription?.remove();
    this.appStateSubscription = null;
    this.registration = null;

    await callingHubClient.stop();

    if (unregister) {
      try {
        await unregisterDeviceApi(getInstallationId());
      } catch (error) {
        console.warn('[MobileCalling] Unregister failed:', error);
      }
    }
  }

  /**
   * Updates the push token and triggers backend re-registration if active.
   */
  updatePushToken(token: string): void {
    if (!token) return;
    if (this.pushToken !== token) {
      console.warn(`[MobileCalling] Updating push token (length: ${token.length})`);
      this.pushToken = token;
      this.registration = null;
      if (this.active) {
        void this.ensure();
      }
    }
  }

  /** Registers the device and connects the hub if either is missing. Safe to call repeatedly. */
  private ensure(): Promise<void> {
    if (!this.ensuring) {
      this.ensuring = this.doEnsure().finally(() => {
        this.ensuring = null;
      });
    }
    return this.ensuring;
  }

  private async doEnsure(): Promise<void> {
    if (!this.active) {
      return;
    }

    try {
      const deviceId = getInstallationId();

      if (!this.registration) {
        console.warn(
          `[MobileCalling] Registering device token with backend: deviceId=${deviceId}, hasToken=${Boolean(
            this.pushToken,
          )}`,
        );
        this.registration = await registerDeviceApi({
          deviceId,
          pushToken: this.pushToken,
          ...describeDevice(),
        });
        console.warn(
          `[MobileCalling] Device registered successfully with backend. Push enabled: ${this.registration?.pushEnabled}`,
        );
      }

      if (!this.active) {
        return;
      }

      if (callingHubClient.isStarted) {
        return;
      }

      await callingHubClient.start({
        deviceId,
        getAccessToken: this.getAccessToken,
        heartbeatIntervalSeconds: this.registration.heartbeatIntervalSeconds,
        onTriggerCall: data => {
          const request = parseRemoteCallRequest(data);
          if (request) {
            void remoteCallService.handleIncoming(request, 'foreground');
          }
        },
      });
    } catch (error) {
      // API down or unreachable: keep trying, so the phone becomes available as soon as it is back.
      console.warn(
        `[MobileCalling] Device registration failed; retrying in ${ENSURE_RETRY_MS / 1000}s:`,
        error,
      );
      this.scheduleEnsureRetry();
    }
  }

  private scheduleEnsureRetry(): void {
    if (this.ensureRetryTimer || !this.active) {
      return;
    }

    this.ensureRetryTimer = setTimeout(() => {
      this.ensureRetryTimer = null;
      void this.ensure();
    }, ENSURE_RETRY_MS);
  }

  private async onForeground(): Promise<void> {
    if (!this.active) {
      return;
    }

    if (this.registration) {
      try {
        await deviceHeartbeatApi(getInstallationId(), this.pushToken);
      } catch (error: any) {
        // 404: the server dropped this device (e.g. another login on it): register again.
        if (error?.response?.status === 404) {
          this.registration = null;
        }
      }
    }

    await callingHubClient.reconnectNow();
    await this.ensure();
  }
}

export const mobileCallingSession =
  new MobileCallingSession();
