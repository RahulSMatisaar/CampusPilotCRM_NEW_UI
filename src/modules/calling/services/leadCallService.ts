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

/** The lead fields a call needs (a full Lead also fits). */
export type CallableLead =
  Pick<Lead, 'id' | 'studentMobile'> &
  Partial<Pick<Lead, 'studentName' | 'email' | 'status'>>;

export interface StartCallOptions {
  /**
   * Place the call immediately (ACTION_CALL) instead of opening the dialer for the user to
   * press call. Used for calls requested from the web CRM. Falls back to the dialer when
   * the phone permission is missing.
   */
  direct?: boolean;
}

class LeadCallService {
  async startCall(
    lead: CallableLead,
    options: StartCallOptions = {},
  ): Promise<void> {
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
        lead.id,
        lead.email,
        lead.status,
      );

      /*
       * Open the native Android dialer using
       * DialerModule.ACTION_DIAL, or place the
       * call straight away (ACTION_CALL) when
       * options.direct is set.
       *
       * The phone number is passed explicitly,
       * so the dialer should open with the
       * number populated.
       */
      const opened =
        options.direct
          ? Boolean(
              await dialerService.placeCall(
                lead.studentMobile,
              ),
            )
          : await dialerService.openDialer(
              lead.studentMobile,
            );

      if (!opened) {
        callSyncService.updateStatus(
          callId,
          'failed',
          {
            errorMessage:
              'Failed to open the phone dialer.',
          },
        );

        throw new Error(
          'Failed to open the phone dialer.',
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