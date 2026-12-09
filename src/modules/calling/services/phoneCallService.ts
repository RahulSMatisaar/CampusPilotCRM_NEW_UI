import {
  dialerService,
  type PhoneState,
  type PhoneStateEvent,
  type CallLogEntry,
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
  private unsubscribeOverlayLeadCreated: (() => void) | null = null;

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    this.unsubscribePhoneState = dialerService.subscribePhoneState(event => {
      void this.handlePhoneState(event);
    });

    this.unsubscribeOverlayLeadCreated = dialerService.subscribeLeadCreatedOnOverlay(event => {
      const phone = event?.phone;
      const leadId = event?.leadId;
      console.log('[PhoneCallService] Received lead-created-on-overlay:', { phone, leadId });
      if (phone) {
        if (leadId) {
          callSyncService.associateLeadByPhone(phone, String(leadId));
        }
        const cleanCur = this.cleanPhoneNumber(this.currentPhone);
        const cleanEvt = this.cleanPhoneNumber(phone);
        if (cleanCur && (cleanCur === cleanEvt || cleanCur.endsWith(cleanEvt) || cleanEvt.endsWith(cleanCur))) {
          if (leadId) {
            this.currentLeadId = String(leadId);
            if (this.currentCallId) {
              callSyncService.associateLead(this.currentCallId, String(leadId));
            }
          }
        }
      }
    });

    await this.ensureObserverStarted();
  }

  async ensureObserverStarted(): Promise<boolean> {
    try {
      const isStarted = await dialerService.isPhoneStateObserverStarted();
      if (!isStarted) {
        const started = await dialerService.startPhoneStateObserver();
        console.log('[PhoneCallService] Native PhoneStateObserver started:', started);
        return started;
      }
      return true;
    } catch (error) {
      console.warn('[PhoneCallService] Failed to start native PhoneStateObserver:', error);
      return false;
    }
  }

  async dispose(): Promise<void> {
    this.unsubscribePhoneState?.();
    this.unsubscribePhoneState = null;
    this.unsubscribeOverlayLeadCreated?.();
    this.unsubscribeOverlayLeadCreated = null;
    this.initialized = false;
    try {
      await dialerService.stopPhoneStateObserver();
    } catch {}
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
    if (!cleanPhone && callType === 'outgoing') {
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
      const targetPhone = cleanPhone;
      const targetCallId = this.currentCallId;
      const lead = await searchLeadByPhone(targetPhone);

      // Verify the active call is still ongoing and matches targetPhone before updating overlay
      const cleanCur = this.cleanPhoneNumber(this.currentPhone);
      const cleanTarget = this.cleanPhoneNumber(targetPhone);
      if (!this.activeCall || !cleanCur || cleanCur !== cleanTarget) {
        console.log('[PhoneCallService] Lead lookup resolved for inactive or different call, skipping overlay update:', {
          targetPhone,
          currentPhone: this.currentPhone,
          activeCall: this.activeCall,
        });
        return lead;
      }

      if (lead && lead.id) {
        this.currentLeadId = lead.id;
        if (targetCallId) {
          callSyncService.associateLead(targetCallId, lead.id);
        }

        void dialerService.showOverlay(
          targetPhone,
          callType,
          lead.studentName,
          lead.id != null ? String(lead.id) : undefined,
          lead.email || undefined,
          lead.status || undefined,
        );
        return lead;
      } else {
        void dialerService.showOverlay(targetPhone, callType);
        return null;
      }
    } catch (err) {
      console.warn('[PhoneCallService] Lead lookup error:', err);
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
        const cleanCurrent = this.currentPhone ? this.cleanPhoneNumber(this.currentPhone) : '';
        const cleanOutgoing = this.cleanPhoneNumber(existingOutgoing.phoneNumber);
        const startedAt = existingOutgoing.callStartedAtEpochMs ?? 0;
        const isRecent = startedAt > 0 && Date.now() - startedAt < 60 * 1000;

        // Adopt ONLY if phone numbers match, or if currentPhone was not known and call was initiated within 60s
        const isMatch =
          (cleanCurrent &&
            (cleanCurrent === cleanOutgoing ||
              cleanCurrent.endsWith(cleanOutgoing) ||
              cleanOutgoing.endsWith(cleanCurrent))) ||
          (!cleanCurrent && isRecent);

        if (isMatch) {
          this.currentCallId = existingOutgoing.id;
          this.currentLeadId = existingOutgoing.leadId;
          this.currentCallType = 'outgoing';
          if (!this.currentPhone) {
            this.currentPhone = existingOutgoing.phoneNumber;
          }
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

    const callStartTime = this.callStartedAtEpochMs || Date.now();
    const minCallDate = callStartTime - 10000; // allow up to 10s clock drift between system & app

    let callLogEntry: CallLogEntry | null = null;
    // Retry polling CallLog up to 3 times (0ms, 450ms, 950ms) to ensure Android Telecom has written the entry
    const callLogDelays = [0, 450, 950];
    for (const delay of callLogDelays) {
      if (delay > 0) {
        await new Promise(resolve => setTimeout(resolve, delay));
      }
      const candidate = await dialerService.getLatestCallLog(
        this.currentPhone,
        expectedDirection,
      );
      // Candidate must be for the call that just ended, NOT a stale call from earlier!
      if (candidate && candidate.callDate >= minCallDate) {
        callLogEntry = candidate;
        break;
      }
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
    const totalCallWindowSec = Math.max(
      0,
      Math.round((Date.now() - callStartTime) / 1000),
    );

    let finalDirection: CallDirection =
      callLogEntry?.direction ||
      (previousCallType === 'incoming' || this.lastState === 'ringing'
        ? 'incoming'
        : 'outgoing');

    let finalStatus: CallOutcomeStatus;
    let durationSeconds = callLogEntry
      ? Math.max(0, Math.round(callLogEntry.durationSeconds))
      : 0;

    const isRejected =
      callLogEntry?.rawType === 5 ||
      callLogEntry?.rawType === 6 ||
      callLogEntry?.callStatus === 'rejected' ||
      callLogEntry?.type === 'rejected' ||
      callLogEntry?.type === 'blocked';

    if (finalDirection === 'incoming') {
      // INCOMING CALL CLASSIFICATION
      if (isRejected) {
        finalStatus = 'rejected';
        durationSeconds = 0;
      } else if (callLogEntry?.rawType === 3 || durationSeconds === 0) {
        finalStatus = 'missed';
        durationSeconds = 0;
      } else if (durationSeconds > 0) {
        finalStatus = 'answered';
      } else {
        finalStatus = this.isAnswered ? 'answered' : 'missed';
      }
    } else {
      // OUTGOING CALL CLASSIFICATION
      if (isRejected) {
        // Candidate actively rejected / declined the call
        finalStatus = 'rejected';
        durationSeconds = 0;
      } else if (durationSeconds === 0) {
        // Call was never answered
        finalStatus = totalCallWindowSec <= 4 ? 'cancelled' : 'unanswered';
      } else if (durationSeconds <= 4) {
        // Short carrier announcement ("Number is busy", "Switched off", "Call declined")
        // The candidate did NOT receive/answer the call.
        finalStatus = totalCallWindowSec <= 5 ? 'cancelled' : 'unanswered';
        durationSeconds = 0;
      } else {
        // Real connected conversation (> 4 seconds)
        finalStatus = 'answered';
      }
    }

    // If CallLog was completely unavailable, fallback safely without assuming answered
    if (!callLogEntry) {
      if (finalDirection === 'incoming') {
        finalStatus = this.isAnswered ? 'answered' : 'missed';
      } else {
        finalStatus = totalCallWindowSec <= 4 ? 'cancelled' : 'unanswered';
        durationSeconds = 0;
      }
    }

    console.log('[PhoneCallService] System CallLog classified:', {
      phone: this.currentPhone,
      direction: finalDirection,
      status: finalStatus,
      durationSeconds,
      rawType: callLogEntry?.rawType,
      callDate: callLogEntry?.callDate,
      callStartTime,
      totalCallWindowSec,
    });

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
      (!this.currentPhone ? callSyncService.getActiveCall(finalDirection) : null);

    let targetRecord = activeCall;
    if (!targetRecord && this.currentPhone) {
      // Fallback: create call record so call is NEVER dropped, while ensuring correct phone & lead
      const fallbackCallId = Date.now() * 1000 + Math.floor(Math.random() * 1000);
      const callStartedAt = this.callStartedAt || getLocalDateTimeString();
      const callStartedAtEpochMs = this.callStartedAtEpochMs || (Date.now() - durationSeconds * 1000);

      targetRecord = callSyncService.createPendingCall({
        id: fallbackCallId,
        leadId: this.currentLeadId || '',
        phoneNumber: this.currentPhone,
        callType: finalDirection,
        callStartedAt,
        callStartedAtEpochMs,
      });
      this.currentCallId = fallbackCallId;
    }

    if (targetRecord) {
      // 6.2. If active call record still lacks leadId, check if lead was recently registered on overlay
      if (!targetRecord.leadId) {
        try {
          const lastReg = await dialerService.getLastRegisteredLead();
          if (lastReg?.leadId && lastReg?.phone) {
            const cleanReg = this.cleanPhoneNumber(lastReg.phone);
            const cleanCur = this.cleanPhoneNumber(this.currentPhone);
            if (cleanReg && cleanCur && (cleanReg === cleanCur || cleanCur.endsWith(cleanReg) || cleanReg.endsWith(cleanCur))) {
              this.currentLeadId = String(lastReg.leadId);
              callSyncService.associateLead(targetRecord.id, String(lastReg.leadId));
              targetRecord.leadId = String(lastReg.leadId);
              console.log('[PhoneCallService] Associated lead from native overlay quick-save in handleIdle:', {
                callId: targetRecord.id,
                leadId: lastReg.leadId,
              });
            }
          }
        } catch (err) {
          console.warn('[PhoneCallService] getLastRegisteredLead check in handleIdle failed:', err);
        }
      }

      // 6.5. If active call record still lacks leadId, do a live lookup before completing
      if (!targetRecord.leadId && this.currentPhone) {
        try {
          const lead = await searchLeadByPhone(this.currentPhone);
          const resolvedId = lead?.id ?? lead?.leadId ?? lead?.Id ?? lead?.LeadId;
          if (resolvedId) {
            callSyncService.associateLead(targetRecord.id, String(resolvedId));
            this.currentLeadId = String(resolvedId);
            targetRecord.leadId = String(resolvedId);
          }
        } catch (err) {
          console.warn('[PhoneCallService] Final lead lookup in handleIdle failed:', err);
        }
      }

      const callEndedAt = getLocalDateTimeString();
      const callEndedAtMs = Date.now();

      callSyncService.completeCall(
        targetRecord.id,
        callEndedAt,
        durationSeconds,
        finalStatus,
        finalDirection, // Guarantees direction is verified and preserved
        callEndedAtMs,
      );

      console.log('[PhoneCallService] Call completed and verified:', {
        callId: targetRecord.id,
        leadId: targetRecord.leadId,
        phone: targetRecord.phoneNumber,
        callType: finalDirection,
        callStatus: finalStatus,
        durationSeconds,
      });

      // 7. AUTOMATIC SYNCHRONIZATION
      const targetCallId = targetRecord.id;
      if (finalStatus === 'answered' && durationSeconds > 4) {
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
