import type {CallSyncRecord,CallSyncStatus,} from '../types/callSync.types';
import {callSyncStorage,} from './callSyncStorage';
import {
  createCallDetails,
} from '../../../api/callDetailsApi';
type Listener = (
  records: CallSyncRecord[],
) => void;

class CallSyncService {
 private records = new Map<
  number,
  CallSyncRecord
>(
  callSyncStorage
    .load()
    .map(record => [
      record.id,
      record,
    ]),
);

  private listeners = new Set<Listener>();

  subscribe(
    listener: Listener,
  ): () => void {
    this.listeners.add(listener);

    listener(
      Array.from(this.records.values()),
    );

    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const records = Array.from(
      this.records.values(),
    );

    this.listeners.forEach(
      listener => listener(records),
    );
  }

  createPendingCall(params: {
    id: number;
    leadId: string;
    phoneNumber: string;
    callType: 'incoming' | 'outgoing';
    callStartedAt: string;
  }): CallSyncRecord {
    const record: CallSyncRecord = {
      id: params.id,
      leadId: params.leadId,
      phoneNumber: params.phoneNumber,
      callType: params.callType,
      callStartedAt:
        params.callStartedAt,
      status:
        'waiting-for-recording',
      updatedAt:
        new Date().toISOString(),
    };

    this.records.set(
      record.id,
      record,
    );
    callSyncStorage.save(
  Array.from(
    this.records.values(),
  ),
);
    this.notify();

    return record;
  }
  getActiveOutgoingCall(): CallSyncRecord | null {
  const records =
    Array.from(
      this.records.values(),
    );

  const active =
    records
      .filter(
        record =>
        record.callType === 'outgoing' &&
!record.callEndedAt &&
(
  record.status ===
    'waiting-for-recording' ||
  record.status ===
    'pending'
)
      )
      .sort(
        (a, b) =>
          b.callStartedAt.localeCompare(
            a.callStartedAt,
          ),
      );

  return active[0] ?? null;
}
getPendingCalls(): CallSyncRecord[] {
  return Array.from(
    this.records.values(),
  ).filter(
    record =>
      record.status ===
        'waiting-for-recording',
  );
}
getMatchedRecordingIds(): Set<string> {
  return new Set(
    Array.from(
      this.records.values(),
    )
      .map(record => record.recordingId)
      .filter(
        (id): id is string =>
          !!id,
      ),
  );
}

completeCall(
  id: number,
  callEndedAt: string,
  durationSeconds: number,
): void {
  const existing =
    this.records.get(id);

  if (!existing) {
    return;
  }

  this.records.set(id, {
    ...existing,

    callEndedAt,

    durationSeconds,

    status:
      'waiting-for-recording',

    updatedAt:
      new Date().toISOString(),
  });
  callSyncStorage.save(
  Array.from(
    this.records.values(),
  ),
);

  this.notify();
}

  updateStatus(
    id: number,
    status: CallSyncStatus,
    updates?: Partial<CallSyncRecord>,
  ): void {
    const existing =
      this.records.get(id);

    if (!existing) {
      return;
    }

    this.records.set(id, {
      ...existing,
      ...updates,
      status,
      updatedAt:
        new Date().toISOString(),
    });
    callSyncStorage.save(
  Array.from(
    this.records.values(),
  ),
);

    this.notify();
  }
  async syncRecord(
  id: number,
): Promise<void> {
  const existing =
    this.records.get(id);

  if (!existing) {
    return;
  }

  if (!existing.recordingPath) {
    console.warn(
      '[CallSyncService] Cannot sync: recording path is missing.',
      {
        callId: id,
      },
    );

    return;
  }

  this.updateStatus(
    id,
    'uploading',
  );

  try {
    await createCallDetails({
      callId:
        existing.id,

      leadId:
        existing.leadId,

      callType:
        existing.callType,

      callStatus:
        'ended',

      callStartedAt:
        existing.callStartedAt,

      callEndedAt:
        existing.callEndedAt,

     durationSeconds:
  existing.recordingDurationSeconds ??
  existing.durationSeconds,

      provider:
        'native-dialer',

      recording: {
        uri:
          existing.recordingPath,

        name:
          existing.recordingPath
            .split('/')
            .pop() ??
          `call-${existing.id}.mp3`,

        type:
          'audio/mpeg',
      },
    });

    this.updateStatus(
      id,
      'synced',
    );

    console.log(
      '[CallSyncService] Call synced successfully',
      {
        callId:
          existing.id,

        leadId:
          existing.leadId,
      },
    );
  } catch (error) {
    const errorMessage =
      error instanceof Error
        ? error.message
        : 'Failed to sync call recording.';

    this.updateStatus(
      id,
      'failed',
      {
        errorMessage,
      },
    );

    console.warn(
      '[CallSyncService] Failed to sync call',
      {
        callId:
          existing.id,

        error:
          errorMessage,
      },
    );
  }
}

  getByLeadId(
    leadId: string,
  ): CallSyncRecord | null {
    const records =
      Array.from(
        this.records.values(),
      );

    const matching =
      records
        .filter(
          record =>
            record.leadId === leadId,
        )
        .sort(
          (a, b) =>
            b.updatedAt.localeCompare(
              a.updatedAt,
            ),
        );

    return matching[0] ?? null;
  }
}

export const callSyncService =
  new CallSyncService();