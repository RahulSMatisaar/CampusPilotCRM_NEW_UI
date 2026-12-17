import { getLocalDateTimeString } from '../utils/callDateUtils';
import { sanitizePhoneForTel } from '../utils/iosPhoneUtils';

export type IosCallSource = 'lead_action' | 'remote' | 'followup' | 'manual' | 'unknown';

export interface ManualDispositionLeadInput {
  id: string | number;
  studentName?: string | null;
  studentMobile?: string | null;
}

export interface PendingIosCall {
  callId: number;
  leadId: string;
  leadName?: string;
  phoneNumber: string;
  callStartedAt: string;
  startedAtMs: number;
  source: IosCallSource;
  sawBackground: boolean;
}

export interface StartPendingIosCallInput {
  callId?: number;
  leadId: string | number;
  leadName?: string | null;
  phoneNumber: string;
  callStartedAt?: string;
  startedAtMs?: number;
  source?: IosCallSource;
}

export type IosDispositionListener = (session: PendingIosCall) => void;

/**
 * Tracks the active iOS `tel:` click-to-call session across background/foreground
 * transitions so post-call disposition logging can resume when the user returns.
 */
class IosCallSessionService {
  private pendingCall: PendingIosCall | null = null;
  private dispositionListeners = new Set<IosDispositionListener>();

  startPendingCall(input: StartPendingIosCallInput): PendingIosCall {
    const callId =
      input.callId ?? Date.now() * 1000 + Math.floor(Math.random() * 1000);
    const callStartedAt = input.callStartedAt ?? getLocalDateTimeString();
    const startedAtMs = input.startedAtMs ?? Date.now();
    const trimmedName = input.leadName?.trim();

    this.pendingCall = {
      callId,
      leadId: String(input.leadId ?? ''),
      leadName: trimmedName || undefined,
      phoneNumber: input.phoneNumber,
      callStartedAt,
      startedAtMs,
      source: input.source ?? 'lead_action',
      sawBackground: false,
    };

    return { ...this.pendingCall };
  }

  markBackgrounded(): PendingIosCall | null {
    if (!this.pendingCall) {
      return null;
    }

    this.pendingCall.sawBackground = true;
    return { ...this.pendingCall };
  }

  getPendingCall(): PendingIosCall | null {
    return this.pendingCall ? { ...this.pendingCall } : null;
  }

  clearPendingCall(): PendingIosCall | null {
    const previous = this.pendingCall ? { ...this.pendingCall } : null;
    this.pendingCall = null;
    return previous;
  }

  clearPendingCallIfMatch(callId: number): PendingIosCall | null {
    if (!this.pendingCall || this.pendingCall.callId !== callId) {
      return null;
    }

    return this.clearPendingCall();
  }

  openManualDisposition(lead: ManualDispositionLeadInput | null | undefined): boolean {
    if (!lead || lead.id === undefined || lead.id === null || String(lead.id).trim() === '') {
      return false;
    }

    const callId = Date.now() * 1000 + Math.floor(Math.random() * 1000);
    const callStartedAt = getLocalDateTimeString();
    const startedAtMs = Date.now();
    const cleanedPhone = sanitizePhoneForTel(lead.studentMobile);
    const trimmedName = lead.studentName?.trim();

    const session: PendingIosCall = {
      callId,
      leadId: String(lead.id).trim(),
      leadName: trimmedName || undefined,
      phoneNumber: cleanedPhone || String(lead.studentMobile ?? '').trim(),
      callStartedAt,
      startedAtMs,
      source: 'manual',
      sawBackground: false,
    };

    return this.notifyDispositionTrigger(session);
  }

  subscribeDispositionTrigger(listener: IosDispositionListener): () => void {
    this.dispositionListeners.add(listener);
    return () => {
      this.dispositionListeners.delete(listener);
    };
  }

  notifyDispositionTrigger(session?: PendingIosCall | null): boolean {
    const target = session ?? this.pendingCall;
    if (!target) {
      return false;
    }

    for (const listener of [...this.dispositionListeners]) {
      try {
        listener({ ...target });
      } catch (error) {
        console.warn('[IosCallSession] Disposition listener failed:', error);
      }
    }

    return true;
  }
}

export const iosCallSession = new IosCallSessionService();
