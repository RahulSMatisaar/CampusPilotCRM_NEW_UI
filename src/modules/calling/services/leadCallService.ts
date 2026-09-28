import type { Lead } from '../../leads/types/lead.types';

import {
  callSyncService,
} from './callSyncService';

import {
  dialerService,
} from './dialerService';

class LeadCallService {
  async startCall(
    lead: Lead,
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
const now = new Date();

const callStartedAt =
  `${now.getFullYear()}-${String(
    now.getMonth() + 1,
  ).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}T${String(
    now.getHours(),
  ).padStart(2, '0')}:${String(
    now.getMinutes(),
  ).padStart(2, '0')}:${String(
    now.getSeconds(),
  ).padStart(2, '0')}.${String(
    now.getMilliseconds(),
  ).padStart(3, '0')}`;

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
      );

      /*
       * Open the native Android dialer using
       * DialerModule.ACTION_DIAL.
       *
       * The phone number is passed explicitly,
       * so the dialer should open with the
       * number populated.
       */
      const opened =
        await dialerService.openDialer(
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