import type { Lead } from '../../leads/types/lead.types';

import {
  callSyncService,
} from './callSyncService';

import {
  dialerService,
} from './dialerService';

import {
  getLocalDateTimeString,
} from '../utils/callDateUtils';
import { trackAction } from '../../../monitoring/pulse';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';

/** The lead fields a call needs (a full Lead also fits). */
export type CallableLead =
  Pick<Lead, 'id' | 'studentMobile'> &
  Partial<Pick<Lead, 'studentName' | 'email' | 'status'>>;

export interface StartCallOptions {
  /**
   * Place the call immediately (ACTION_CALL) instead of opening the dialer for the user to
   * press call. Defaults to true so clicking call never goes to dialer.
   */
  direct?: boolean;
  /**
   * Verified SIM slot index (0 for SIM 1, 1 for SIM 2).
   */
  simSlotIndex?: number;
  /**
   * Verified Android Telephony Subscription ID.
   */
  subscriptionId?: number;
}

class LeadCallService {
  async startCall(
    lead: CallableLead,
    options: StartCallOptions = {},
  ): Promise<void> {
    // Mobile only: a call to a lead started from the app (a Pulse action).
    trackAction('call.dial');
    void trackGoogleAnalyticsEvent('call_initiated', { channel: 'dialer' });
    if (!lead.id) {
      throw new Error(
        'Cannot start call: lead ID is missing.',
      );
    }

    if (!lead.studentMobile) {
      throw new Error(
        'Cannot start call: lead phone number is missing.',
      );
    }

    // Critical Rule: Never place a call without a verified matching SIM subscription.
    // Never fall back to Android default SIM.
    if (
      typeof options.simSlotIndex !== 'number' &&
      typeof options.subscriptionId !== 'number'
    ) {
      throw new Error(
        'Outgoing call blocked: A verified registered SIM is required to make calls through LeadNest.',
      );
    }

  const callId =
  Date.now() * 1000 +
  Math.floor(
    Math.random() * 1000,
  );

const callStartedAt = getLocalDateTimeString();

    /*
     * Create the local call record BEFORE
     * opening the Android dialer.
     */
    callSyncService.createPendingCall({
      id: callId,
      leadId: lead.id,
      phoneNumber:
        lead.studentMobile,
      callType:
        'outgoing',
      callStartedAt,
    });

    try {
      /*
       * Trigger the floating overlay over the OEM dialer with
       * the lead's pre-matched details.
       */
      void dialerService.showOverlay(
        lead.studentMobile,
        'outgoing',
        lead.studentName,
        lead.id != null ? String(lead.id) : undefined,
        lead.email,
        lead.status,
      );

      /*
       * Place the call directly (ACTION_CALL) strictly using the explicitly matched SIM subscription.
       * NEVER delegate SIM selection or fall back to default SIM.
       */
      const opened = Boolean(
        await dialerService.placeCall(
          lead.studentMobile,
          options.simSlotIndex,
          options.subscriptionId,
        ),
      );

      if (!opened) {
        callSyncService.updateStatus(
          callId,
          'failed',
          {
            errorMessage:
              'Failed to place the phone call.',
          },
        );

        throw new Error(
          'Failed to place the phone call.',
        );
      }

    } catch (error) {
      /*
       * Avoid replacing our more specific
       * error message if the dialer already
       * reported a failure.
       */
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Failed to open phone dialer.';

      callSyncService.updateStatus(
        callId,
        'failed',
        {
          errorMessage,
        },
      );

      throw error;
    }
  }
}

export const leadCallService =
  new LeadCallService();