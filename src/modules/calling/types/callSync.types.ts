export type CallSyncStatus =
  | 'waiting-for-recording'
  | 'pending'
  | 'uploading'
  | 'synced'
  | 'failed'
  | 'not-connected';

export interface CallSyncRecord {
  id: number;

  leadId: string;

  phoneNumber: string;

  callType:
    | 'incoming'
    | 'outgoing';

  callStartedAt: string;

  callEndedAt?: string;

  durationSeconds?: number;

  recordingDurationSeconds?: number;

  status: CallSyncStatus;

  recordingId?: string;

  recordingName?: string;

  recordingMimeType?: string;

  recordingPath?: string;

  errorMessage?: string;

  updatedAt: string;
}