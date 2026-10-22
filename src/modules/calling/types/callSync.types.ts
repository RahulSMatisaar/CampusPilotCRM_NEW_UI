export type CallSyncStatus =
  | 'active'
  | 'pending'
  | 'uploading'
  | 'synced'
  | 'failed'
  | 'not-connected'
  | 'waiting-for-recording'; // Kept for backward compatibility

export type CallDirection = 'incoming' | 'outgoing';

export type CallOutcomeStatus =
  | 'answered'
  | 'ended'
  | 'missed'
  | 'rejected'
  | 'unanswered'
  | 'cancelled'
  | 'not-connected'
  | 'failed'
  | 'active'
  | string;

export interface CallSyncRecord {
  id: number;

  leadId: string;

  phoneNumber: string;

  callType: CallDirection;

  callStatus: CallOutcomeStatus;

  callStartedAt: string;

  callStartedAtEpochMs?: number;

  callEndedAt?: string;

  callEndedAtEpochMs?: number;

  durationSeconds?: number;

  recordingDurationSeconds?: number;

  status: CallSyncStatus;

  recordingId?: string;

  recordingName?: string;

  recordingMimeType?: string;

  recordingPath?: string;

  hasRecording?: boolean;

  errorMessage?: string;

  retryCount?: number;

  syncedAt?: string;

  updatedAt: string;
}
