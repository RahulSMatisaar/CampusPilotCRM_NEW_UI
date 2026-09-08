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

  callType: 'incoming' | 'outgoing';

  callStartedAt: string;

  callEndedAt?: string;

  durationSeconds?: number;
  recordingDurationSeconds?: number;

  recordingPath?: string;

  recordingId?: string;

  status: CallSyncStatus;

  errorMessage?: string;

  updatedAt: string;
}