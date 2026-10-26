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
import type { CallDirection, CallOutcomeStatus } from '../types/callSync.types';

function toEpochMs(val: any): number {
  if (!val) return Date.now();
  if (typeof val === 'number') {
    return val > 10_000_000_000 ? val : val * 1000;
  }
  const parsed = new Date(val).getTime();
  return isNaN(parsed) ? Date.now() : parsed;
}

class PhoneCallService {
  private unsubscribePhoneState: (() => void) | null = null;
  private initialized = false;
  private activeCall = false;
  private currentPhone = '';
  private currentCallType: CallDirection | 'unknown' = 'unknown';
  private lastState: PhoneState | null = null;
  private currentCallId: number | null = null;
  private currentLeadId: string | null = null;
  private callStartedAt: string | null = null;
  private callStartedAtEpochMs: number | null = null;
  private callConnectedAt: string | null = null;
  private callConnectedAtEpochMs: number | null = null;
  private isAnswered = false;
  private leadLookupPromise: Promise<any> | null = null;

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    this.unsubscribePhoneState = dialerService.subscribePhoneState(event => {
      void this.handlePhoneState(event);
    });
  }

  async dispose(): Promise<void> {
    this.unsubscribePhoneState?.();
    this.unsubscribePhoneState = null;
    this.initialized = false;
    this.resetCallState();
  }

  private async handlePhoneState(event: PhoneStateEvent): Promise<void> {
    const state = event.state;
    this.lastState = state;

    console.log('[PhoneCallService]', JSON.stringify(event));

    switch (state) {
      case 'ringing':
        await this.handleRinging(event);
        break;

      case 'offhook':
        await this.handleOffhook(event);
        break;

      case 'idle':
        await this.handleIdle();
        break;

      default:
        break;
    }
  }

  private cleanPhoneNumber(phone?: string): string {
    if (!phone) return '';
    const digits = phone.replace(/\D/g, '');
    return digits.length >= 10 ? digits.slice(-10) : digits;
  }

  private async ensureLeadAndPendingCall(
    phoneNumber: string,
    callType: CallDirection,
  ): Promise<any> {
    let cleanPhone = phoneNumber?.trim() || '';
    if (!cleanPhone) {
      try {
        cleanPhone = (await dialerService.getLatestCallNumber()).trim();
      } catch {}
      if (cleanPhone) {
        this.currentPhone = cleanPhone;
      }
    }

    if (!cleanPhone) {
      return null;
    }

    // Ensure a pending call record exists matching BOTH phone number AND call direction
    if (!this.currentCallId) {
      const cleanSearch = this.cleanPhoneNumber(cleanPhone);
      const active = cleanSearch
        ? callSyncService.getActiveCallForPhone(cleanSearch, callType)
        : null;

      if (active) {
        this.currentCallId = active.id;
        this.currentLeadId = active.leadId || null;
      } else {
        const callId = Date.now() * 1000 + Math.floor(Math.random() * 1000);
        this.currentCallId = callId;
        const startedAt = this.callStartedAt || getLocalDateTimeString();
        const startedAtEpochMs = this.callStartedAtEpochMs || Date.now();

        callSyncService.createPendingCall({
          id: callId,
          leadId: this.currentLeadId || '',
          phoneNumber: cleanPhone,
          callType,
          callStartedAt: startedAt,
          callStartedAtEpochMs: startedAtEpochMs,
        });

        console.log('[PhoneCallService] Pre-created call record:', {
          callId,
          callType,
          phone: cleanPhone,
        });
      }
    }

    // Search lead by phone
    try {
      const lead = await searchLeadByPhone(cleanPhone);
      if (lead && lead.id) {
        this.currentLeadId = lead.id;
        if (this.currentCallId) {
          callSyncService.associateLead(this.currentCallId, lead.id);
        }

        void dialerService.showOverlay(
          cleanPhone,
          callType,
          lead.studentName,
          lead.id != null ? String(lead.id) : undefined,
          lead.email || undefined,
          lead.status || undefined,
        );
        return lead;
      } else {
        void dialerService.showOverlay(cleanPhone, callType);
        return null;
      }
    } catch (err) {
      console.warn('[PhoneCallService] Lead lookup error:', err);
      void dialerService.showOverlay(cleanPhone, callType);
      return null;
    }
  }

  private async handleRinging(event: PhoneStateEvent): Promise<void> {
    this.currentCallType = 'incoming';
    this.callStartedAt = getLocalDateTimeString();
    this.callStartedAtEpochMs = Date.now();
    this.activeCall = true;
    this.isAnswered = false;

    if (event.phoneNumber && event.phoneNumber.trim()) {
      this.currentPhone = event.phoneNumber.trim();
    }

    console.log('[PhoneCallService] Incoming call ringing:', {
      phone: this.currentPhone,
      callType: this.currentCallType,
    });

    if (this.currentPhone) {
      this.leadLookupPromise = this.ensureLeadAndPendingCall(
        this.currentPhone,
        'incoming',
      );
    }
  }

  private async handleOffhook(event: PhoneStateEvent): Promise<void> {
    if (event.phoneNumber && event.phoneNumber.trim()) {
      this.currentPhone = event.phoneNumber.trim();
    }

    // If call was already ringing or identified as incoming, keep it as incoming
    if (this.lastState === 'ringing' || this.currentCallType === 'incoming') {
      this.currentCallType = 'incoming';
      this.isAnswered = true;
    } else {
      // Offhook directly from idle -> outgoing call started dialing
      this.currentCallType = 'outgoing';
      this.isAnswered = false; // Outgoing offhook is dialing, NOT answered yet
    }

    this.activeCall = true;
    this.callConnectedAt = getLocalDateTimeString();
    this.callConnectedAtEpochMs = Date.now();

    if (!this.callStartedAt) {
      this.callStartedAt = this.callConnectedAt;
      this.callStartedAtEpochMs = this.callConnectedAtEpochMs;
    }

    void dialerService.updateCallState('ongoing');

    // Adopt existing active call ONLY if matching both phone AND direction
    if (!this.currentCallId && this.currentPhone) {
      const existing = callSyncService.getActiveCallForPhone(
        this.currentPhone,
        this.currentCallType,
      );
      if (existing) {
        this.currentCallId = existing.id;
        this.currentLeadId = existing.leadId;
        this.currentCallType = existing.callType;
      }
    } else if (!this.currentCallId && this.currentCallType === 'outgoing') {
      // For outgoing call placed from within app (leadCallService.startCall)
      const existingOutgoing = callSyncService.getActiveCall('outgoing');
      if (existingOutgoing) {
        this.currentCallId = existingOutgoing.id;
        this.currentLeadId = existingOutgoing.leadId;
        this.currentCallType = 'outgoing';
        if (!this.currentPhone) {
          this.currentPhone = existingOutgoing.phoneNumber;
        }
      }
    }

    // If still no pending record and phone is known, ensure pending record with current callType
    if (!this.currentCallId && this.currentPhone) {
      const callTypeToUse: CallDirection = this.currentCallType;
      this.leadLookupPromise = this.ensureLeadAndPendingCall(
        this.currentPhone,
        callTypeToUse,
      );
    }

    console.log('[PhoneCallService] Call offhook (active):', {
      phone: this.currentPhone,
      callType: this.currentCallType,
      callId: this.currentCallId,
    });
  }

  private async handleIdle(): Promise<void> {
    const previousCallType = this.currentCallType;
    console.log('[PhoneCallService] Call ended (idle):', {
      callId: this.currentCallId,
      leadId: this.currentLeadId,
      callType: this.currentCallType,
      phone: this.currentPhone,
      isAnswered: this.isAnswered,
    });

    // 1. Await in-flight lead lookup if still resolving
    if (this.leadLookupPromise) {
      try {
        await this.leadLookupPromise;
      } catch (err) {
        console.warn('[PhoneCallService] leadLookupPromise error:', err);
      }
    }

    // 2. Query Android system CallLog for carrier-certified ground truth
    const expectedDirection =
      this.currentCallType === 'unknown' ? undefined : this.currentCallType;

    let callLogEntry = await dialerService.getLatestCallLog(
      this.currentPhone,
      expectedDirection,
    );
    if (!callLogEntry) {
      // Telephony provider can take ~350-400ms to insert the completed call into CallLog.Calls
      await new Promise(resolve => setTimeout(resolve, 400));
      callLogEntry = await dialerService.getLatestCallLog(
        this.currentPhone,
        expectedDirection,
      );
    }

    // 3. Resolve phone if missing from CallLog
    if (!this.currentPhone && callLogEntry?.phoneNumber) {
      this.currentPhone = callLogEntry.phoneNumber.trim();
    }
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

    // 4. Determine verified Call Direction and Call Outcome Status
    let finalDirection: CallDirection;
    let finalStatus: CallOutcomeStatus;
    let durationSeconds = 0;

    if (callLogEntry) {
      durationSeconds = Math.max(0, Math.round(callLogEntry.durationSeconds));
      finalDirection = callLogEntry.direction; // Strictly 'incoming' or 'outgoing'

      if (finalDirection === 'incoming') {
        if (durationSeconds > 0) {
          finalStatus = 'answered';
        } else if (
          callLogEntry.rawType === 5 ||
          callLogEntry.rawType === 6 ||
          callLogEntry.callStatus === 'rejected'
        ) {
          finalStatus = 'rejected';
        } else {
          finalStatus = 'missed';
        }
      } else {
        // Outgoing call
        if (durationSeconds > 0) {
          finalStatus = 'answered';
        } else {
          const callDurationWindow =
            (Date.now() - (this.callStartedAtEpochMs || Date.now())) / 1000;
          if (callDurationWindow < 5) {
            finalStatus = 'cancelled';
          } else {
            finalStatus = 'unanswered';
          }
        }
      }

      console.log('[PhoneCallService] System CallLog classified:', {
        phone: callLogEntry.phoneNumber,
        direction: finalDirection,
        status: finalStatus,
        durationSeconds,
        rawType: callLogEntry.rawType,
      });
    } else {
      // Fallback if CallLog was unavailable
      finalDirection =
        previousCallType === 'incoming' || this.lastState === 'ringing'
          ? 'incoming'
          : 'outgoing';

      const startedAt = this.callStartedAtEpochMs || Date.now();
      const endedAtMs = Date.now();
      if (this.isAnswered && finalDirection === 'incoming') {
        const connTime = this.callConnectedAtEpochMs || startedAt;
        durationSeconds = Math.max(0, Math.round((endedAtMs - connTime) / 1000));
      }

      if (finalDirection === 'incoming') {
        if (durationSeconds > 0) {
          finalStatus = 'answered';
        } else if (this.lastState === 'offhook') {
          finalStatus = 'rejected';
        } else {
          finalStatus = 'missed';
        }
      } else {
        finalStatus = durationSeconds > 0 ? 'answered' : 'unanswered';
      }
    }

    // 5. Ensure pending record exists with the VERIFIED direction
    if (!this.currentCallId && this.currentPhone) {
      try {
        await this.ensureLeadAndPendingCall(this.currentPhone, finalDirection);
      } catch (err) {
        console.warn('[PhoneCallService] ensureLeadAndPendingCall error:', err);
      }
    }

    // 6. Complete active call record in callSyncService with verified direction & status
    const activeCall =
      (this.currentCallId ? callSyncService.getRecord(this.currentCallId) : null) ??
      (this.currentPhone ? callSyncService.getActiveCallForPhone(this.currentPhone, finalDirection) : null) ??
      callSyncService.getActiveCall(finalDirection);

    if (activeCall) {
      const callEndedAt = getLocalDateTimeString();
      const callEndedAtMs = Date.now();

      callSyncService.completeCall(
        activeCall.id,
        callEndedAt,
        durationSeconds,
        finalStatus,
        finalDirection, // Guarantees direction is verified and preserved
        callEndedAtMs,
      );

      console.log('[PhoneCallService] Call completed and verified:', {
        callId: activeCall.id,
        leadId: activeCall.leadId,
        phone: activeCall.phoneNumber,
        callType: finalDirection,
        callStatus: finalStatus,
        durationSeconds,
      });

      // 7. AUTOMATIC SYNCHRONIZATION
      const targetCallId = activeCall.id;
      if (finalStatus === 'answered' && durationSeconds > 0) {
        void (async () => {
          try {
            const match = await recordingDetector.probeRecordingForCall(targetCallId);
            if (!match) {
              void callSyncService.syncRecord(targetCallId);
            }
          } catch (e) {
            console.warn('[PhoneCallService] Recording probe failed; syncing call log:', e);
            void callSyncService.syncRecord(targetCallId);
          }
        })();
      } else {
        // Missed, rejected, unanswered, cancelled -> sync call log immediately!
        void callSyncService.syncRecord(targetCallId);
      }
    } else {
      console.log('[PhoneCallService] No active call record found to complete');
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
    this.callStartedAtEpochMs = null;
    this.callConnectedAt = null;
    this.callConnectedAtEpochMs = null;
    this.isAnswered = false;
    this.leadLookupPromise = null;
  }

  isCallActive(): boolean {
    return this.activeCall;
  }

  getCurrentPhone(): string {
    return this.currentPhone;
  }

  getCurrentCallType(): CallDirection | 'unknown' {
    return this.currentCallType;
  }

  getLastState(): PhoneState | null {
    return this.lastState;
  }
}

export const phoneCallService = new PhoneCallService();
