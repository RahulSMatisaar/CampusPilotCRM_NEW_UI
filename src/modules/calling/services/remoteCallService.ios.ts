import { AppState } from 'react-native';
import notifee from '@notifee/react-native';

import { createEncryptedMMKV } from '../../../services/storage/encryptedMMKV';
import { acknowledgeCallRequestApi } from '../../../api/mobileCallingApi';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';
import { store } from '../../../store';
import { iosDialerService } from './iosDialerService.ios';
import { isValidDialablePhone, sanitizePhoneForTel } from '../utils/iosPhoneUtils';

import type {
  RemoteCallAckStatus,
  RemoteCallRequest,
  RemoteCallSource,
} from '../types/remoteCall.types';

const storage = createEncryptedMMKV('campuspilot-remote-calls');

const HANDLED_KEY = 'campusPilot.remoteCalls.handled';

const MAX_REMEMBERED = 50;

/** Allowance for the phone's clock being behind or ahead of the server's. */
const CLOCK_SKEW_MS = 30000;

type HandledState = 'received' | 'notified' | 'dialed' | 'closed';

type HandledMap = Record<string, { state: HandledState; at: number }>;

function loadHandled(): HandledMap {
  try {
    const raw = storage.getString(HANDLED_KEY);
    return raw ? (JSON.parse(raw) as HandledMap) : {};
  } catch {
    return {};
  }
}

function getHandledState(requestId: string): HandledState | undefined {
  return loadHandled()[requestId]?.state;
}

function setHandledState(requestId: string, state: HandledState) {
  const handled = loadHandled();
  handled[requestId] = { state, at: Date.now() };

  const newest = Object.entries(handled)
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, MAX_REMEMBERED);

  storage.set(HANDLED_KEY, JSON.stringify(Object.fromEntries(newest)));
}

/** A call request from FCM data or the CallingHub "TriggerCall" event, or null if it is not one. */
export function parseRemoteCallRequest(
  data: Record<string, unknown> | null | undefined,
): RemoteCallRequest | null {
  if (!data || data.type !== 'call.trigger') {
    return null;
  }

  const read = (key: string) =>
    typeof data[key] === 'string' ? (data[key] as string).trim() : '';

  const request: RemoteCallRequest = {
    type: 'call.trigger',
    requestId: read('requestId'),
    leadId: read('leadId'),
    leadName: read('leadName'),
    phone: read('phone'),
    expiresAt: read('expiresAt'),
    ackToken: read('ackToken'),
  };

  return request.requestId && request.phone && request.ackToken ? request : null;
}

async function acknowledge(
  request: Pick<RemoteCallRequest, 'requestId' | 'ackToken'>,
  status: RemoteCallAckStatus,
  reason?: string,
) {
  try {
    await acknowledgeCallRequestApi(
      request.requestId,
      request.ackToken,
      status,
      reason,
    );
  } catch (error) {
    console.warn(`[RemoteCall.ios] Could not report ${status} for ${request.requestId}:`, error);
  }
}

function msUntilExpiry(request: RemoteCallRequest): number {
  const expiresAt = Date.parse(request.expiresAt);
  return Number.isNaN(expiresAt) ? 60000 : expiresAt + CLOCK_SKEW_MS - Date.now();
}

/**
 * iOS remote call handler for web CRM click-to-call triggers.
 * Foreground triggers open the `tel:` confirmation sheet directly; background
 * triggers display an iOS local notification that dials when tapped.
 */
class RemoteCallService {
  private inFlight = new Set<string>();

  async handleIncoming(
    request: RemoteCallRequest,
    _source: Exclude<RemoteCallSource, 'notification-tap'>,
  ): Promise<void> {
    const { requestId } = request;

    if (getHandledState(requestId) || this.inFlight.has(requestId)) {
      return;
    }

    this.inFlight.add(requestId);

    try {
      if (msUntilExpiry(request) <= 0) {
        setHandledState(requestId, 'closed');
        await acknowledge(
          request,
          'Expired',
          'The request reached the phone after it expired.',
        );
        return;
      }

      setHandledState(requestId, 'received');
      void acknowledge(request, 'Received');

      if (AppState.currentState === 'active') {
        await this.placeCall(request, true);
        return;
      }

      // Background/inactive triggers expect data-only FCM payloads (no `aps.alert` / `notification`
      // field) so APNs does not render a duplicate system banner alongside Notifee's tap-to-call card.
      const shown = await this.displayTapToCallNotification(request);
      if (shown) {
        setHandledState(requestId, 'notified');
        await acknowledge(request, 'AwaitingUser');
      } else {
        setHandledState(requestId, 'closed');
        await acknowledge(
          request,
          'Failed',
          'Could not display call notification while the app was in the background.',
        );
      }
    } finally {
      this.inFlight.delete(requestId);
    }
  }

  async handleNotificationTap(event: {
    requestId?: string;
    phone?: string;
    name?: string;
    leadId?: string;
    ackToken?: string;
  }): Promise<void> {
    if (!event.requestId || !event.phone) {
      return;
    }

    if (!store.getState().auth.isAuthenticated) {
      try {
        await notifee.cancelDisplayedNotification(event.requestId);
      } catch {
        // Ignore if already dismissed.
      }
      return;
    }

    const state = getHandledState(event.requestId);
    if (state === 'dialed' || this.inFlight.has(event.requestId)) {
      return;
    }

    const request: RemoteCallRequest = {
      type: 'call.trigger',
      requestId: event.requestId,
      phone: event.phone,
      leadName: event.name ?? '',
      leadId: event.leadId ?? '',
      ackToken: event.ackToken ?? '',
      expiresAt: '',
    };

    this.inFlight.add(request.requestId);
    try {
      await this.waitForForeground();
      if (!(await this.placeCall(request, true))) {
        setHandledState(request.requestId, 'closed');
      }
    } finally {
      this.inFlight.delete(request.requestId);
    }
  }

  private async displayTapToCallNotification(
    request: RemoteCallRequest,
  ): Promise<boolean> {
    try {
      const cleaned = sanitizePhoneForTel(request.phone);
      const displayPhone = cleaned || request.phone;
      const title = request.leadName
        ? `Call ${request.leadName}`
        : 'Call Request';
      const body = request.leadName
        ? `Tap to call ${request.leadName} (${displayPhone})`
        : `Tap to call ${displayPhone}`;

      await notifee.displayNotification({
        id: request.requestId,
        title,
        body,
        data: {
          action: 'RemoteCall',
          requestId: request.requestId,
          phone: request.phone,
          name: request.leadName || '',
          leadId: request.leadId || '',
          ackToken: request.ackToken || '',
        },
        ios: {
          sound: 'default',
          interruptionLevel: 'active',
          foregroundPresentationOptions: {
            banner: true,
            list: true,
            sound: true,
          },
        },
      });

      return true;
    } catch (error) {
      console.warn('[RemoteCall.ios] Failed to display local notification:', error);
      return false;
    }
  }

  private async waitForForeground(timeoutMs = 1500): Promise<void> {
    if (AppState.currentState === 'active') {
      return;
    }

    await new Promise<void>(resolve => {
      let settled = false;
      const finish = () => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        subscription.remove();
        resolve();
      };
      const timer = setTimeout(finish, timeoutMs);
      const subscription = AppState.addEventListener('change', nextState => {
        if (nextState === 'active') {
          finish();
        }
      });
    });
  }

  private async placeCall(
    request: RemoteCallRequest,
    reportFailure: boolean,
  ): Promise<boolean> {
    try {
      try {
        await notifee.cancelDisplayedNotification(request.requestId);
      } catch {
        // Already dismissed or not displayed.
      }

      const cleaned = sanitizePhoneForTel(request.phone);
      if (!isValidDialablePhone(cleaned)) {
        setHandledState(request.requestId, 'closed');
        if (reportFailure && request.ackToken) {
          await acknowledge(request, 'Failed', 'The requested phone number is invalid.');
        }
        return false;
      }

      const started = await iosDialerService.startLeadCall(
        {
          id: request.leadId,
          studentMobile: cleaned,
          studentName: request.leadName,
        },
        'remote',
      );

      if (!started) {
        setHandledState(request.requestId, 'closed');
        if (reportFailure && request.ackToken) {
          await acknowledge(
            request,
            'Failed',
            'The iPhone could not open the dialer for this call.',
          );
        }
        return false;
      }

      setHandledState(request.requestId, 'dialed');
      void trackGoogleAnalyticsEvent('remote_call_triggered', { source: 'web_click_to_call' });
      if (request.ackToken) {
        await acknowledge(request, 'Dialing');
      }
      return true;
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : 'The call could not be started.';

      console.warn(`[RemoteCall.ios] Could not start call for ${request.requestId}:`, error);
      setHandledState(request.requestId, 'closed');
      if (reportFailure && request.ackToken) {
        await acknowledge(request, 'Failed', reason);
      }
      return false;
    }
  }
}

export const remoteCallService = new RemoteCallService();
