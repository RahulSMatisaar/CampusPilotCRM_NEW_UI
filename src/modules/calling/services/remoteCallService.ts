import { AppState } from 'react-native';

import { createEncryptedMMKV } from '../../../services/storage/encryptedMMKV';

import { acknowledgeCallRequestApi } from '../../../api/mobileCallingApi';

import { dialerService } from './dialerService';

import { leadCallService } from './leadCallService';

import { registeredSimService } from './registeredSimService';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';

import type {
  RemoteCallAckStatus,
  RemoteCallRequest,
  RemoteCallSource,
} from '../types/remoteCall.types';

/*
 * Handles call requests from the web CRM ("Call" clicked in the browser).
 *
 * The same request can arrive twice (SignalR while connected + FCM push) and the app may be
 * open, in the background or closed. Every request is handled once:
 *   - App open, or "Display over other apps" granted: place the call right away (Dialing).
 *   - Otherwise Android blocks starting the call from the background, so show a heads-up
 *     "Tap to call" notification (AwaitingUser); tapping it places the call.
 * Progress is reported to the Lead API with the request's one-time ack token, which works
 * without a login session (the app may have been started by the push).
 */

const storage =
  createEncryptedMMKV('campuspilot-remote-calls');

const HANDLED_KEY =
  'campusPilot.remoteCalls.handled';

const MAX_REMEMBERED = 50;

/** Allowance for the phone's clock being behind or ahead of the server's. */
const CLOCK_SKEW_MS = 30000;

type HandledState =
  | 'received'
  | 'notified'
  | 'dialed'
  | 'closed';

type HandledMap =
  Record<string, { state: HandledState; at: number }>;

function loadHandled(): HandledMap {
  try {
    const raw = storage.getString(HANDLED_KEY);
    return raw ? (JSON.parse(raw) as HandledMap) : {};
  } catch {
    return {};
  }
}

function getHandledState(
  requestId: string,
): HandledState | undefined {
  return loadHandled()[requestId]?.state;
}

function setHandledState(
  requestId: string,
  state: HandledState,
) {
  const handled = loadHandled();
  handled[requestId] = { state, at: Date.now() };

  const newest = Object.entries(handled)
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, MAX_REMEMBERED);

  storage.set(
    HANDLED_KEY,
    JSON.stringify(Object.fromEntries(newest)),
  );
}

/** A call request from FCM data or the CallingHub "TriggerCall" event, or null if it is not one. */
export function parseRemoteCallRequest(
  data: Record<string, unknown> | null | undefined,
): RemoteCallRequest | null {
  if (!data || data.type !== 'call.trigger') {
    return null;
  }

  const read = (key: string) =>
    typeof data[key] === 'string'
      ? (data[key] as string).trim()
      : '';

  const request: RemoteCallRequest = {
    type: 'call.trigger',
    requestId: read('requestId'),
    leadId: read('leadId'),
    leadName: read('leadName'),
    phone: read('phone'),
    expiresAt: read('expiresAt'),
    ackToken: read('ackToken'),
  };

  return request.requestId && request.phone && request.ackToken
    ? request
    : null;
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
    // The web falls back to "no response" after the request expires.
    console.warn(`[RemoteCall] Could not report ${status} for ${request.requestId}:`, error);
  }
}

function msUntilExpiry(
  request: RemoteCallRequest,
): number {
  const expiresAt = Date.parse(request.expiresAt);
  return Number.isNaN(expiresAt)
    ? 60000
    : expiresAt + CLOCK_SKEW_MS - Date.now();
}

class RemoteCallService {
  private inFlight =
    new Set<string>();

  /** A request delivered by SignalR, FCM foreground or FCM background/headless. */
  async handleIncoming(
    request: RemoteCallRequest,
    source: Exclude<RemoteCallSource, 'notification-tap'>,
  ): Promise<void> {
    const { requestId } = request;

    // Second copy of the same request (SignalR + push), or already finished.
    if (getHandledState(requestId) || this.inFlight.has(requestId)) {
      return;
    }

    this.inFlight.add(requestId);

    try {
      if (msUntilExpiry(request) <= 0) {
        setHandledState(requestId, 'closed');
        await acknowledge(request, 'Expired', 'The request reached the phone after it expired.');
        return;
      }

      setHandledState(requestId, 'received');
      void acknowledge(request, 'Received');

      const canStartNow =
        AppState.currentState === 'active' ||
        (await dialerService.canDrawOverlays());

      // A failure here is not reported: the notification below is the fallback.
      if (canStartNow && (await this.placeCall(request, false))) {
        return;
      }

      // Android does not let a backgrounded app open the call screen: ask the user to tap.
      const shown =
        await dialerService.showCallRequestNotification({
          requestId,
          phone: request.phone,
          leadName: request.leadName,
          leadId: request.leadId,
          ackToken: request.ackToken,
          timeoutMs: Math.max(msUntilExpiry(request), 0),
        });

      if (shown) {
        setHandledState(requestId, 'notified');
        await acknowledge(request, 'AwaitingUser');
      } else {
        setHandledState(requestId, 'closed');
        await acknowledge(
          request,
          'Failed',
          'The phone could not start the call in the background and notifications are turned off for the app. Open the app, or allow notifications / "Display over other apps".',
        );
      }
    } finally {
      this.inFlight.delete(requestId);
    }
  }

  /** The user tapped the "Tap to call" notification (overlay action "RemoteCall"). */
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

    const state = getHandledState(event.requestId);
    if (state === 'dialed' || this.inFlight.has(event.requestId)) {
      return;
    }

    // An explicit tap is the user's own decision, so it is honoured even after the request expired.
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
      if (!(await this.placeCall(request, true))) {
        setHandledState(request.requestId, 'closed');
      }
    } finally {
      this.inFlight.delete(request.requestId);
    }
  }

  /** Runs the app's normal outgoing-call workflow (call record, overlay, dialer). */
  private async placeCall(
    request: RemoteCallRequest,
    reportFailure: boolean,
  ): Promise<boolean> {
    try {
      await dialerService.cancelCallRequestNotification(request.requestId);

      const evaluation = await registeredSimService.evaluateSimForCall();
      if (evaluation.status !== 'MATCHED') {
        const blockMessage =
          'Your registered mobile number does not match any active SIM card in this phone. Please insert your registered SIM card to make calls through LeadNest.';

        console.warn(
          `[RemoteCall] Outgoing call blocked: registered SIM not available (status: ${evaluation.status})`,
        );

        if (reportFailure && request.ackToken) {
          await acknowledge(request, 'Failed', blockMessage);
        }
        return false;
      }

      await leadCallService.startCall(
        {
          id: request.leadId,
          studentMobile: request.phone,
          studentName: request.leadName,
        },
        {
          direct: true,
          simSlotIndex: evaluation.simSlotIndex,
          subscriptionId: evaluation.subscriptionId,
        },
      );

      setHandledState(request.requestId, 'dialed');
      void trackGoogleAnalyticsEvent('remote_call_triggered', { source: 'web_click_to_call' });
      if (request.ackToken) {
        await acknowledge(request, 'Dialing');
      }
      return true;
    } catch (error) {
      const reason =
        error instanceof Error
          ? error.message
          : 'The call could not be started.';

      console.warn(`[RemoteCall] Could not start call for ${request.requestId}:`, error);
      if (reportFailure && request.ackToken) {
        await acknowledge(request, 'Failed', reason);
      }
      return false;
    }
  }
}

export const remoteCallService =
  new RemoteCallService();
