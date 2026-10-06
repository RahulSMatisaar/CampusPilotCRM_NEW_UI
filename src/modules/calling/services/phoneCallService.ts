import {
  dialerService,
  type PhoneState,
  type PhoneStateEvent,
} from './dialerService';
import {
  callSyncService,
} from './callSyncService';
import {
  recordingDetector,
} from './recordingDetector';
import {
  getLocalDateTimeString,
} from '../utils/callDateUtils';
import { searchLeadByPhone } from '../../../api/leadApi';

type CallDirection =
  | 'incoming'
  | 'outgoing'
  | 'unknown';

class PhoneCallService {
  private unsubscribePhoneState:
    (() => void) | null = null;

  private initialized = false;

  private activeCall = false;

  private currentPhone = '';

  private currentCallType: CallDirection =
    'unknown';

  private lastState: PhoneState | null = null;

  private currentCallId: number | null = null;

  private currentLeadId: string | null = null;

  private callStartedAt: string | null = null;

  private callConnectedAt: string | null = null;

  private isAnswered = false;

  private leadLookupPromise: Promise<any> | null = null;

  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    this.initialized = true;

    this.unsubscribePhoneState =
      dialerService.subscribePhoneState(
        event => {
          void this.handlePhoneState(
            event,
          );
        },
      );
  }

  async dispose(): Promise<void> {
    this.unsubscribePhoneState?.();

    this.unsubscribePhoneState = null;

    this.initialized = false;

    this.resetCallState();
  }

  private async handlePhoneState(
    event: PhoneStateEvent,
  ): Promise<void> {
    const state =
      event.state;

    this.lastState =
      state;

    console.log(
      '[PhoneCallService]',
      JSON.stringify(event),
    );

    switch (state) {
      case 'ringing':
        await this.handleRinging(
          event,
        );
        break;

      case 'offhook':
        await this.handleOffhook(
          event,
        );
        break;

      case 'idle':
        await this.handleIdle();
        break;

      default:
        break;
    }
  }

  private async ensureLeadAndPendingCall(
    phoneNumber: string,
    callType: 'incoming' | 'outgoing',
  ): Promise<any> {
    let cleanPhone = phoneNumber?.trim() || '';
    if (!cleanPhone) {
      cleanPhone = (await dialerService.getLatestCallNumber()).trim();
      if (cleanPhone) {
        this.currentPhone = cleanPhone;
      }
    }

    if (!cleanPhone) {
      return null;
    }

    try {
      const lead = await searchLeadByPhone(cleanPhone);
      if (lead && lead.id) {
        this.currentLeadId = lead.id;

        // Check if an existing active record is already tracked (e.g., from leadCallService)
        if (!this.currentCallId) {
          const active = callSyncService.getActiveCall();
          if (active && (active.leadId === lead.id || active.phoneNumber.includes(cleanPhone.slice(-10)))) {
            this.currentCallId = active.id;
          } else {
            const callId =
              Date.now() * 1000 +
              Math.floor(Math.random() * 1000);
            this.currentCallId = callId;

            const startedAt =
              this.callStartedAt || getLocalDateTimeString();

            callSyncService.createPendingCall({
              id: callId,
              leadId: lead.id,
              phoneNumber: cleanPhone,
              callType,
              callStartedAt: startedAt,
            });

            console.log(
              '[PhoneCallService] Created pending call record:',
              {
                callId,
                leadId: lead.id,
                callType,
                phone: cleanPhone,
              },
            );
          }
        }

        void dialerService.showOverlay(
          cleanPhone,
          callType,
          lead.studentName,
          lead.id,
          lead.email || undefined,
          lead.status || undefined,
        );
        return lead;
      } else {
        void dialerService.showOverlay(
          cleanPhone,
          callType,
        );
        return null;
      }
    } catch (err) {
      console.warn('[PhoneCallService] Lead lookup error:', err);
      void dialerService.showOverlay(
        cleanPhone,
        callType,
      );
      return null;
    }
  }

  private async handleRinging(
    event: PhoneStateEvent,
  ): Promise<void> {
    this.currentCallType = 'incoming';
    this.callStartedAt = getLocalDateTimeString();
    this.activeCall = true;

    if (
      event.phoneNumber &&
      event.phoneNumber.trim()
    ) {
      this.currentPhone =
        event.phoneNumber.trim();
    }

    console.log(
      '[PhoneCallService] Incoming call detected',
      {
        phone: this.currentPhone,
        callType: this.currentCallType,
      },
    );

    this.leadLookupPromise = this.ensureLeadAndPendingCall(
      this.currentPhone,
      'incoming',
    );
  }

  private async handleOffhook(
    event: PhoneStateEvent,
  ): Promise<void> {
    if (
      event.phoneNumber &&
      event.phoneNumber.trim()
    ) {
      this.currentPhone =
        event.phoneNumber.trim();
    }

    if (
      this.currentCallType ===
      'unknown'
    ) {
      this.currentCallType =
        'outgoing';
    }

    this.activeCall = true;
    this.isAnswered = true;
    this.callConnectedAt = getLocalDateTimeString();

    if (!this.callStartedAt) {
      this.callStartedAt = this.callConnectedAt;
    }

    void dialerService.updateCallState('ongoing');

    // Adopt existing active call if present (e.g. created by leadCallService.startCall)
    if (!this.currentCallId) {
      const existing = callSyncService.getActiveCall();
      if (existing) {
        this.currentCallId = existing.id;
        this.currentLeadId = existing.leadId;
        this.currentCallType = existing.callType;
        if (!this.currentPhone) {
          this.currentPhone = existing.phoneNumber;
        }
      }
    }

    // If still no pending record, ensure lead lookup and pending call creation
    if (!this.currentCallId) {
      this.leadLookupPromise = this.ensureLeadAndPendingCall(
        this.currentPhone,
        this.currentCallType,
      );
    }

    console.log(
      '[PhoneCallService] Call offhook',
      {
        phone: this.currentPhone,
        callType: this.currentCallType,
        callId: this.currentCallId,
      },
    );
  }

  private async handleIdle(): Promise<void> {
    console.log(
      '[PhoneCallService] Call idle',
      {
        callId: this.currentCallId,
        leadId: this.currentLeadId,
        callType: this.currentCallType,
        isAnswered: this.isAnswered,
      },
    );

    // 1. Await in-flight lead lookup if still resolving
    if (this.leadLookupPromise) {
      try {
        await this.leadLookupPromise;
      } catch (err) {
        console.warn('[PhoneCallService] leadLookupPromise error:', err);
      }
    }

    // 2. If phone is missing, query CallLog for the latest number
    if (!this.currentPhone) {
      try {
        const latestNum = await dialerService.getLatestCallNumber();
        if (latestNum) {
          this.currentPhone = latestNum.trim();
        }
      } catch (err) {
        console.warn('[PhoneCallService] getLatestCallNumber error:', err);
      }
    }

    // 3. If no pending record created yet, resolve lead now using latest phone
    if (!this.currentCallId && this.currentPhone) {
      try {
        await this.ensureLeadAndPendingCall(
          this.currentPhone,
          this.currentCallType === 'unknown' ? 'incoming' : this.currentCallType,
        );
      } catch (err) {
        console.warn('[PhoneCallService] ensureLeadAndPendingCall in idle error:', err);
      }
    }

    // 4. Locate active call record to complete
    const activeCall =
      (this.currentCallId ? callSyncService.getRecord(this.currentCallId) : null) ??
      callSyncService.getActiveCall();

    if (activeCall) {
      const callEndedAt = getLocalDateTimeString();
      const startedAt = new Date(activeCall.callStartedAt).getTime();
      const endedAt = new Date(callEndedAt).getTime();

      let durationSeconds = 0;
      if (this.isAnswered) {
        const connectionTime = this.callConnectedAt
          ? new Date(this.callConnectedAt).getTime()
          : startedAt;
        durationSeconds = Math.max(
          0,
          Math.round((endedAt - connectionTime) / 1000),
        );
      }

      callSyncService.completeCall(
        activeCall.id,
        callEndedAt,
        durationSeconds,
      );

      console.log(
        '[PhoneCallService] Call metadata completed',
        {
          callId: activeCall.id,
          leadId: activeCall.leadId,
          phone: activeCall.phoneNumber,
          callType: activeCall.callType,
          callStartedAt: activeCall.callStartedAt,
          callEndedAt,
          durationSeconds,
          isAnswered: this.isAnswered,
        },
      );

      // Trigger immediate checks for new recording
      recordingDetector.checkNow();
    } else {
      console.log(
        '[PhoneCallService] No pending call record found to complete',
      );
    }

    void dialerService.updateCallState('ended');
    this.resetCallState();
  }

  private resetCallState(): void {
    this.activeCall = false;
    this.currentPhone = '';
    this.currentCallType = 'unknown';
    this.lastState = null;
    this.currentCallId = null;
    this.currentLeadId = null;
    this.callStartedAt = null;
    this.callConnectedAt = null;
    this.isAnswered = false;
    this.leadLookupPromise = null;
  }

  isCallActive(): boolean {
    return this.activeCall;
  }

  getCurrentPhone(): string {
    return this.currentPhone;
  }

  getCurrentCallType(): CallDirection {
    return this.currentCallType;
  }

  getLastState(): PhoneState | null {
    return this.lastState;
  }
}

export const phoneCallService =
  new PhoneCallService();