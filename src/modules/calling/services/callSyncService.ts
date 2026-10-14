import type {
  CallSyncRecord,
  CallSyncStatus,
} from '../types/callSync.types';

import {
  callSyncStorage,
} from './callSyncStorage';

import {
  createCallDetails,
} from '../../../api/callDetailsApi';

import {
  getLocalDateTimeString,
} from '../utils/callDateUtils';

import { CacheManager } from '../../../services/cache';

type Listener = (
  records: CallSyncRecord[],
) => void;

class CallSyncService {
  private readonly recordingWaitTimeoutMs =
    30 * 1000;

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
      Array.from(
        this.records.values(),
      ),
    );

    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const records =
      Array.from(
        this.records.values(),
      );

    this.listeners.forEach(
      listener =>
        listener(records),
    );
  }

  createPendingCall(params: {
    id: number;
    leadId: string;
    phoneNumber: string;
    callType:
      | 'incoming'
      | 'outgoing';
    callStartedAt: string;
  }): CallSyncRecord {
    const record: CallSyncRecord = {
      id: params.id,
      leadId: params.leadId,
      phoneNumber:
        params.phoneNumber,
      callType:
        params.callType,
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

  getActiveCall():
    CallSyncRecord | null {
    const records =
      Array.from(
        this.records.values(),
      );

    const active =
      records
        .filter(
          record =>
            !record.callEndedAt &&
            (
              record.status ===
                'waiting-for-recording' ||
              record.status ===
                'pending'
            ),
        )
        .sort(
          (a, b) =>
            b.callStartedAt.localeCompare(
              a.callStartedAt,
            ),
        );

    return active[0] ?? null;
  }

  getRecord(id: number): CallSyncRecord | undefined {
    return this.records.get(id);
  }

  getActiveOutgoingCall():
    CallSyncRecord | null {
    const records =
      Array.from(
        this.records.values(),
      );

    const active =
      records
        .filter(
          record =>
            record.callType ===
              'outgoing' &&
            !record.callEndedAt &&
            (
              record.status ===
                'waiting-for-recording' ||
              record.status ===
                'pending'
            ),
        )
        .sort(
          (a, b) =>
            b.callStartedAt.localeCompare(
              a.callStartedAt,
            ),
        );

    return active[0] ?? null;
  }

  getPendingCalls():
    CallSyncRecord[] {
    return Array.from(
      this.records.values(),
    ).filter(
      record =>
        record.status ===
        'waiting-for-recording' &&
        !!record.callEndedAt,
    );
  }

  getRecordingWaitRemainingSeconds(
    id: number,
  ): number | null {
    const record =
      this.records.get(id);

    if (
      !record ||
      record.status !==
        'waiting-for-recording'
    ) {
      return null;
    }

    const referenceTime =
      record.callEndedAt
        ? new Date(
            record.callEndedAt,
          ).getTime()
        : new Date(
            record.callStartedAt,
          ).getTime();

    const elapsed =
      Date.now() -
      referenceTime;

    const remaining =
      this.recordingWaitTimeoutMs -
      elapsed;

    return Math.max(
      0,
      Math.ceil(
        remaining / 1000,
      ),
    );
  }

  expireWaitingCalls(): void {
    const now = Date.now();
    let changed = false;

    for (
      const record
      of this.records.values()
    ) {
      if (
        record.status !==
        'waiting-for-recording'
      ) {
        continue;
      }

      const referenceTime =
        record.callEndedAt
          ? new Date(
              record.callEndedAt,
            ).getTime()
          : new Date(
              record.callStartedAt,
            ).getTime();

      if (
        now - referenceTime <
        this.recordingWaitTimeoutMs
      ) {
        continue;
      }

      if (record.callEndedAt) {
        this.records.set(
          record.id,
          {
            ...record,
            status: 'pending',
            errorMessage: 'Recording not available; call log synced.',
            updatedAt: new Date().toISOString(),
          },
        );
        changed = true;
        void this.syncRecord(record.id);
      } else {
        this.records.set(
          record.id,
          {
            ...record,
            status: 'not-connected',
            errorMessage: 'Call was not completed within 30 seconds.',
            updatedAt: new Date().toISOString(),
          },
        );
        changed = true;
      }

      console.log(
        '[CallSyncService] Call expired check',
        {
          callId:
            record.id,
          leadId:
            record.leadId,
          hasCallEndedAt:
            !!record.callEndedAt,
        },
      );
    }

    if (!changed) {
      return;
    }

    callSyncStorage.save(
      Array.from(
        this.records.values(),
      ),
    );

    this.notify();
  }

  getMatchedRecordingIds():
    Set<string> {
    return new Set(
      Array.from(
        this.records.values(),
      )
        .map(
          record =>
            record.recordingId,
        )
        .filter(
          (
            id,
          ): id is string =>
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

    this.records.set(
      id,
      {
        ...existing,
        callEndedAt,
        durationSeconds,
        status:
          'waiting-for-recording',
        updatedAt:
          new Date().toISOString(),
      },
    );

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

    this.records.set(
      id,
      {
        ...existing,
        ...updates,
        status,
        updatedAt:
          new Date().toISOString(),
      },
    );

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

    this.updateStatus(
      id,
      'uploading',
    );

    try {
      const oemFileName =
        existing.recordingName ||
        (existing.recordingPath && !existing.recordingPath.startsWith('content://')
          ? existing.recordingPath.split('/').pop()
          : undefined) ||
        `call-${existing.id}.m4a`;

      const localCallStartedAt = getLocalDateTimeString(existing.callStartedAt);
      const localCallEndedAt = existing.callEndedAt
        ? getLocalDateTimeString(existing.callEndedAt)
        : undefined;
      const localCallDateTime = localCallStartedAt;

      await createCallDetails({
        callId:
          existing.id,

        leadId:
          existing.leadId,

        callType:
          existing.callType,

        callStatus:
          existing.callEndedAt ? 'ended' : 'not-connected',

        callStartedAt:
          localCallStartedAt,

        callEndedAt:
          localCallEndedAt,

        callDateTime:
          localCallDateTime,

        durationSeconds:
          existing.recordingDurationSeconds ??
          existing.durationSeconds ??
          0,

        provider:
          'native-dialer',

        metadata: JSON.stringify({
          callId: existing.id,
          leadId: existing.leadId,
          number: existing.phoneNumber,
          callType: existing.callType,
          duration:
            existing.recordingDurationSeconds ??
            existing.durationSeconds ??
            0,
          callDateTime: localCallDateTime,
          callStartedAt: localCallStartedAt,
          callEndedAt: localCallEndedAt ?? null,
        }),

        fileName: existing.recordingPath ? oemFileName : undefined,

        recording: existing.recordingPath
          ? {
              uri: existing.recordingPath,
              name: oemFileName,
              type:
                existing.recordingMimeType ||
                (oemFileName.endsWith('.mp3')
                  ? 'audio/mpeg'
                  : oemFileName.endsWith('.m4a')
                  ? 'audio/mp4'
                  : oemFileName.endsWith('.aac')
                  ? 'audio/aac'
                  : oemFileName.endsWith('.wav')
                  ? 'audio/wav'
                  : oemFileName.endsWith('.amr')
                  ? 'audio/amr'
                  : 'application/octet-stream'),
            }
          : undefined,
      });

      this.updateStatus(
        id,
        'synced',
      );

      if (existing.leadId) {
        CacheManager.invalidateTimeline(existing.leadId);
      }

      console.log(
        '[CallSyncService] Call synced successfully',
        {
          callId:
            existing.id,

          leadId:
            existing.leadId,

          callType:
            existing.callType,

          hasRecording:
            !!existing.recordingPath,
        },
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Failed to sync call.';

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
            record.leadId ===
            leadId,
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