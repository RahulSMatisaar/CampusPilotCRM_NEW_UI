import type {
  CallSyncRecord,
  CallSyncStatus,
} from '../types/callSync.types';

type Listener = (
  records: CallSyncRecord[],
) => void;

class CallSyncService {
  private records = new Map<
    string,
    CallSyncRecord
  >();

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
    id: string;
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

    this.notify();

    return record;
  }

  updateStatus(
    id: string,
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

    this.notify();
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