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
      pushNotificationService.subscribeForegroundMessages(data => {
        const request = parseRemoteCallRequest(data);
        if (request) {
          void remoteCallService.handleIncoming(request, 'foreground');
        }
      }),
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
        this.registration = await registerDeviceApi({
          deviceId,
          pushToken: this.pushToken,
          ...describeDevice(),
        });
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
      // Retried on the next foreground.
      console.warn('[MobileCalling] Device registration failed:', error);
    }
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

    callingHubClient.ensureConnected();
    await this.ensure();
  }
}

export const mobileCallingSession =
  new MobileCallingSession();
