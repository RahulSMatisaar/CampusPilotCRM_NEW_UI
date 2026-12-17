import { createCallDetails } from '../../../api/callDetailsApi';
import { createLeadCommunicationNote } from '../../../api/leadApi';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';
import { CacheManager } from '../../../services/cache';
import { store } from '../../../store';
import {
  istSelectionToUtcIso,
  isUtcScheduleInFuture,
} from '../../../utils/istSchedulingTime';
import { createFollowUp } from '../../followup/services/followUpApi';
import { getLocalDateTimeString } from '../utils/callDateUtils';
import { sanitizePhoneForTel } from '../utils/iosPhoneUtils';
import { callSyncService } from './callSyncService';
import type { IosCallSource } from './iosCallSession.ios';

export type ManualCallOutcome = 'answered' | 'not_answered' | 'follow_up_required';

export interface SubmitManualCallDispositionParams {
  callId: number;
  leadId: string | number;
  phoneNumber?: string | null;
  callStartedAt?: string;
  source?: IosCallSource;
  outcome: ManualCallOutcome;
  notes?: string;
  followUpDateKey?: string;
  followUpTime?: string;
  callDetailsAlreadySaved?: boolean;
  noteAlreadySaved?: boolean;
  followUpAlreadySaved?: boolean;
}

export interface SubmitManualCallDispositionResult {
  callId: number;
  callDetailsSaved: boolean;
  noteSaved: boolean;
  followUpSaved: boolean;
}

export class ManualCallDispositionError extends Error {
  readonly callDetailsSaved: boolean;
  readonly noteSaved: boolean;
  readonly followUpSaved: boolean;

  constructor(
    message: string,
    state: {
      callDetailsSaved: boolean;
      noteSaved: boolean;
      followUpSaved: boolean;
    },
  ) {
    super(message);
    this.name = 'ManualCallDispositionError';
    this.callDetailsSaved = state.callDetailsSaved;
    this.noteSaved = state.noteSaved;
    this.followUpSaved = state.followUpSaved;
  }
}

const VALID_OUTCOMES: ReadonlySet<ManualCallOutcome> = new Set([
  'answered',
  'not_answered',
  'follow_up_required',
]);

function extractApiErrorMessage(error: unknown, fallback: string): string {
  const err = error as {
    response?: {
      data?: {
        message?: unknown;
        title?: unknown;
        error?: unknown;
      };
    };
    message?: unknown;
  };

  const candidates = [
    err?.response?.data?.message,
    err?.response?.data?.error,
    err?.response?.data?.title,
    err?.message,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }

  return fallback;
}

function mapOutcomeToCallStatus(outcome: ManualCallOutcome): 'answered' | 'unanswered' {
  switch (outcome) {
    case 'not_answered':
      return 'unanswered';
    case 'answered':
    case 'follow_up_required':
      return 'answered';
  }
}

/**
 * Persists an iOS manual or post-`tel:` call disposition to the CRM backend
 * (`CallDetails`, optional `LeadCommunicationNotes`, and optional `LeadFollowUps`)
 * with idempotent retry flags so retrying a failed note/follow-up never duplicates
 * the `/CallDetails/Create` call record.
 */
export async function submitManualCallDisposition(
  params: SubmitManualCallDispositionParams,
): Promise<SubmitManualCallDispositionResult> {
  const normalizedLeadId = String(params.leadId ?? '').trim();
  if (!normalizedLeadId) {
    throw new ManualCallDispositionError('Lead ID is required to log a call.', {
      callDetailsSaved: Boolean(params.callDetailsAlreadySaved),
      noteSaved: Boolean(params.noteAlreadySaved),
      followUpSaved: Boolean(params.followUpAlreadySaved),
    });
  }

  if (!VALID_OUTCOMES.has(params.outcome)) {
    throw new ManualCallDispositionError('Please select a valid call outcome.', {
      callDetailsSaved: Boolean(params.callDetailsAlreadySaved),
      noteSaved: Boolean(params.noteAlreadySaved),
      followUpSaved: Boolean(params.followUpAlreadySaved),
    });
  }

  let callDetailsSaved = Boolean(params.callDetailsAlreadySaved);
  let noteSaved = Boolean(params.noteAlreadySaved);
  let followUpSaved = Boolean(params.followUpAlreadySaved);

  const trimmedNotes = (params.notes ?? '').trim().slice(0, 500);
  const needsNote = trimmedNotes.length > 0;
  const needsFollowUp = params.outcome === 'follow_up_required';

  const followUpDateKey = (params.followUpDateKey ?? '').trim();
  const followUpTime = (params.followUpTime ?? '').trim();

  if (needsFollowUp && !followUpSaved) {
    try {
      const utcIso = istSelectionToUtcIso(followUpDateKey, followUpTime);
      if (!isUtcScheduleInFuture(utcIso)) {
        throw new ManualCallDispositionError(
          'Please choose a future IST date and time for the follow-up.',
          { callDetailsSaved, noteSaved, followUpSaved },
        );
      }
    } catch (error) {
      if (error instanceof ManualCallDispositionError) {
        throw error;
      }
      throw new ManualCallDispositionError(
        extractApiErrorMessage(error, 'Please choose a valid IST date and time.'),
        { callDetailsSaved, noteSaved, followUpSaved },
      );
    }
  }

  const callId =
    Number.isFinite(params.callId) && params.callId > 0
      ? params.callId
      : Date.now() * 1000 + Math.floor(Math.random() * 1000);

  const cleanPhone = sanitizePhoneForTel(params.phoneNumber);
  const displayPhone = cleanPhone || (params.phoneNumber ?? '').trim();
  const callStatus = mapOutcomeToCallStatus(params.outcome);
  const provider = params.source === 'manual' ? 'ios-manual' : 'ios-tel';
  const localCallStartedAt = getLocalDateTimeString(params.callStartedAt);
  const localCallEndedAt = getLocalDateTimeString();

  let anyNewSave = false;

  try {
    if (!callDetailsSaved) {
      const metadataPayload: Record<string, unknown> = {
        callId,
        leadId: normalizedLeadId,
        ...(displayPhone ? { number: displayPhone } : {}),
        callType: 'outgoing',
        callStatus,
        ...(params.outcome === 'follow_up_required'
          ? { disposition: 'follow_up_required' }
          : { disposition: params.outcome }),
        source: params.source ?? 'manual',
        provider,
        duration: 0,
        callDateTime: localCallStartedAt,
        callStartedAt: localCallStartedAt,
        callEndedAt: localCallEndedAt,
        hasRecording: false,
        ...(needsNote ? { notes: trimmedNotes } : {}),
      };

      try {
        await createCallDetails({
          callId,
          leadId: normalizedLeadId,
          callType: 'outgoing',
          callStatus,
          callStartedAt: localCallStartedAt,
          callEndedAt: localCallEndedAt,
          callDateTime: localCallStartedAt,
          durationSeconds: 0,
          provider,
          metadata: JSON.stringify(metadataPayload),
        });
        callDetailsSaved = true;
        anyNewSave = true;
      } catch (error) {
        throw new ManualCallDispositionError(
          extractApiErrorMessage(error, 'Could not save call log. Please try again.'),
          { callDetailsSaved, noteSaved, followUpSaved },
        );
      }
    }

    if (needsNote && !noteSaved) {
      const numericLeadId = Number(normalizedLeadId);
      if (!Number.isFinite(numericLeadId) || numericLeadId <= 0) {
        throw new ManualCallDispositionError(
          'Call logged, but notes could not be saved because the lead ID is invalid.',
          { callDetailsSaved, noteSaved, followUpSaved },
        );
      }

      const rawLoginId = store.getState().auth.user?.loginId;
      const numericLoginId = Number(rawLoginId);
      const createdBy =
        Number.isFinite(numericLoginId) && numericLoginId > 0
          ? numericLoginId
          : undefined;

      try {
        await createLeadCommunicationNote({
          leadId: numericLeadId,
          note: trimmedNotes,
          createdBy,
        });
        noteSaved = true;
        anyNewSave = true;
      } catch (error) {
        throw new ManualCallDispositionError(
          `Call logged, but note could not be saved: ${extractApiErrorMessage(
            error,
            'Please tap Retry to save your note.',
          )}`,
          { callDetailsSaved, noteSaved, followUpSaved },
        );
      }
    }

    if (needsFollowUp && !followUpSaved) {
      try {
        await createFollowUp({
          leadId: normalizedLeadId,
          communicationTypeId: 4,
          scheduledDate: followUpDateKey,
          scheduledTime: `${followUpTime}:00`,
          assignedTo: 0,
          remark: trimmedNotes || 'Follow-up required after call',
        });
        followUpSaved = true;
        anyNewSave = true;
      } catch (error) {
        throw new ManualCallDispositionError(
          `Call logged, but follow-up could not be scheduled: ${extractApiErrorMessage(
            error,
            'Please tap Retry to schedule the follow-up.',
          )}`,
          { callDetailsSaved, noteSaved, followUpSaved },
        );
      }
    }

    const syncRecord = callSyncService.createPendingCall({
      id: callId,
      leadId: normalizedLeadId,
      phoneNumber: displayPhone,
      callType: 'outgoing',
      callStartedAt: localCallStartedAt,
    });

    callSyncService.completeCall(
      syncRecord.id,
      localCallEndedAt,
      0,
      callStatus,
      'outgoing',
    );
    callSyncService.updateStatus(syncRecord.id, 'synced', {
      errorMessage: undefined,
      syncedAt: new Date().toISOString(),
      hasRecording: false,
    });

    void trackGoogleAnalyticsEvent('call_sync_completed', {
      call_type: 'outgoing',
      call_status: callStatus,
      has_recording: false,
    });

    return {
      callId,
      callDetailsSaved,
      noteSaved,
      followUpSaved,
    };
  } finally {
    if (anyNewSave) {
      CacheManager.invalidateTimeline(normalizedLeadId);
      CacheManager.invalidateLead(normalizedLeadId);
    }
  }
}
