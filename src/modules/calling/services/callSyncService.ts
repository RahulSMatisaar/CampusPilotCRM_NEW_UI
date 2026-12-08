import type {
  CallSyncRecord,
  CallSyncStatus,
  CallDirection,
  CallOutcomeStatus,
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
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';

type GlobalListener = (records: CallSyncRecord[]) => void;
type LeadListener = (record: CallSyncRecord | null) => void;

class CallSyncService {
  private static readonly MAX_STORED_RECORDS = 150;

  // In-memory records indexed by call ID
  private records = new Map<number, CallSyncRecord>();

  // Secondary indexes for O(1) lookups across 100,000 leads
  private leadIdToCallIds = new Map<string, number[]>();
  private phoneToCallIds = new Map<string, number[]>();

  // Concurrency lock to prevent duplicate concurrent syncs for the same call
  private activeSyncLocks = new Set<number>();

  // Retry timer handles
  private retryTimers = new Map<number, ReturnType<typeof setTimeout>>();

  // Subscriptions
  private globalListeners = new Set<GlobalListener>();
  private leadListeners = new Map<string, Set<LeadListener>>();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage(): void {
    const loaded = callSyncStorage.load();
    this.records.clear();
    this.leadIdToCallIds.clear();
    this.phoneToCallIds.clear();

    for (const record of loaded) {
      this.records.set(record.id, record);
      this.indexRecord(record);
    }
  }

  private indexRecord(record: CallSyncRecord): void {
    if (record.leadId) {
      const existing = this.leadIdToCallIds.get(record.leadId) || [];
      if (!existing.includes(record.id)) {
        existing.push(record.id);
        this.leadIdToCallIds.set(record.leadId, existing);
      }
    }

    const cleanPhone = this.cleanPhoneNumber(record.phoneNumber);
    if (cleanPhone) {
      const existing = this.phoneToCallIds.get(cleanPhone) || [];
      if (!existing.includes(record.id)) {
        existing.push(record.id);
        this.phoneToCallIds.set(cleanPhone, existing);
      }
    }
  }

  private unindexRecord(record: CallSyncRecord): void {
    if (record.leadId) {
      const existing = this.leadIdToCallIds.get(record.leadId);
      if (existing) {
        const filtered = existing.filter(id => id !== record.id);
        if (filtered.length > 0) {
          this.leadIdToCallIds.set(record.leadId, filtered);
        } else {
          this.leadIdToCallIds.delete(record.leadId);
        }
      }
    }

    const cleanPhone = this.cleanPhoneNumber(record.phoneNumber);
    if (cleanPhone) {
      const existing = this.phoneToCallIds.get(cleanPhone);
      if (existing) {
        const filtered = existing.filter(id => id !== record.id);
        if (filtered.length > 0) {
          this.phoneToCallIds.set(cleanPhone, filtered);
        } else {
          this.phoneToCallIds.delete(cleanPhone);
        }
      }
    }
  }

  private cleanPhoneNumber(phone?: string): string {
    if (!phone) return '';
    const digits = phone.replace(/\D/g, '');
    return digits.length >= 10 ? digits.slice(-10) : digits;
  }

  private persistAndPrune(): void {
    const allRecords = Array.from(this.records.values());

    // Prune old synced records if total exceeds MAX_STORED_RECORDS
    if (allRecords.length > CallSyncService.MAX_STORED_RECORDS) {
      allRecords.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      const toKeep = allRecords.slice(0, CallSyncService.MAX_STORED_RECORDS);
      const toRemove = allRecords.slice(CallSyncService.MAX_STORED_RECORDS);

      for (const rec of toRemove) {
        this.records.delete(rec.id);
        this.unindexRecord(rec);
      }

      callSyncStorage.save(toKeep);
    } else {
      callSyncStorage.save(allRecords);
    }
  }

  // ============================================================
  // SUBSCRIPTIONS (Targeted for 100,000 leads scalability)
  // ============================================================

  /**
   * Subscribe to global changes (used by call monitor).
   */
  subscribe(listener: GlobalListener): () => void {
    this.globalListeners.add(listener);
    listener(Array.from(this.records.values()));

    return () => {
      this.globalListeners.delete(listener);
    };
  }

  /**
   * Targeted subscription for a specific leadId.
   * Only fires when calls for this specific lead change, preventing UI re-render storms across 100k leads!
   */
  subscribeLead(
    leadId: string,
    listener: LeadListener,
  ): () => void {
    if (!leadId) return () => {};

    let set = this.leadListeners.get(leadId);
    if (!set) {
      set = new Set<LeadListener>();
      this.leadListeners.set(leadId, set);
    }
    set.add(listener);

    // Initial callback
    listener(this.getByLeadId(leadId));

    return () => {
      const currentSet = this.leadListeners.get(leadId);
      if (currentSet) {
        currentSet.delete(listener);
        if (currentSet.size === 0) {
          this.leadListeners.delete(leadId);
        }
      }
    };
  }

  private notify(updatedRecord?: CallSyncRecord): void {
    // 1. Notify targeted lead listeners first (O(1))
    if (updatedRecord?.leadId) {
      const set = this.leadListeners.get(updatedRecord.leadId);
      if (set && set.size > 0) {
        const latest = this.getByLeadId(updatedRecord.leadId);
        set.forEach(listener => {
          try {
            listener(latest);
          } catch (e) {
            console.warn('[CallSyncService] Lead listener error:', e);
          }
        });
      }
    }

    // 2. Notify global listeners
    if (this.globalListeners.size > 0) {
      const records = Array.from(this.records.values());
      this.globalListeners.forEach(listener => {
        try {
          listener(records);
        } catch (e) {
          console.warn('[CallSyncService] Global listener error:', e);
        }
      });
    }
  }

  // ============================================================
  // CALL LIFECYCLE MANAGEMENT
  // ============================================================

  createPendingCall(params: {
    id: number;
    leadId: string;
    phoneNumber: string;
    callType: CallDirection;
    callStartedAt: string;
    callStartedAtEpochMs?: number;
  }): CallSyncRecord {
    // Deduplication check: check if an active call already exists matching BOTH phone number AND call direction
    const cleanPhone = this.cleanPhoneNumber(params.phoneNumber);
    if (cleanPhone) {
      const existingActive = this.getActiveCallForPhone(cleanPhone, params.callType);
      if (existingActive && !existingActive.callEndedAt) {
        // Update leadId if previously missing
        if (!existingActive.leadId && params.leadId) {
          existingActive.leadId = params.leadId;
          this.indexRecord(existingActive);
          this.notify(existingActive);
        }
        return existingActive;
      }
    }

    const record: CallSyncRecord = {
      id: params.id,
      leadId: params.leadId,
      phoneNumber: params.phoneNumber,
      callType: params.callType,
      callStatus: 'active',
      callStartedAt: params.callStartedAt,
      callStartedAtEpochMs: params.callStartedAtEpochMs ?? Date.now(),
      status: 'pending',
      retryCount: 0,
      updatedAt: new Date().toISOString(),
    };

    this.records.set(record.id, record);
    this.indexRecord(record);
    this.persistAndPrune();
    this.notify(record);

    return record;
  }

  getActiveCall(callType?: CallDirection): CallSyncRecord | null {
    const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
    for (const record of this.records.values()) {
      if (!record.callEndedAt) {
        const started = record.callStartedAtEpochMs ?? 0;
        if (started > 0 && started < fiveMinutesAgo) {
          continue; // Ignore stale active calls older than 5 mins
        }
        if (!callType || record.callType === callType) {
          return record;
        }
      }
    }
    return null;
  }

  getActiveCallForPhone(phoneNumber: string, callType?: CallDirection): CallSyncRecord | null {
    const clean = this.cleanPhoneNumber(phoneNumber);
    if (!clean) return null;

    const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
    const callIds = this.phoneToCallIds.get(clean);
    if (callIds && callIds.length > 0) {
      for (const id of callIds) {
        const rec = this.records.get(id);
        if (rec && !rec.callEndedAt) {
          const started = rec.callStartedAtEpochMs ?? 0;
          if (started > 0 && started < fiveMinutesAgo) continue;
          if (!callType || rec.callType === callType) {
            return rec;
          }
        }
      }
    }

    for (const record of this.records.values()) {
      if (!record.callEndedAt) {
        const started = record.callStartedAtEpochMs ?? 0;
        if (started > 0 && started < fiveMinutesAgo) continue;
        const recClean = this.cleanPhoneNumber(record.phoneNumber);
        if (recClean && (recClean === clean || recClean.endsWith(clean) || clean.endsWith(recClean))) {
          if (!callType || record.callType === callType) {
            return record;
          }
        }
      }
    }

    return null;
  }

  getActiveOutgoingCall(): CallSyncRecord | null {
    return this.getActiveCall('outgoing');
  }

  getAllRecords(): CallSyncRecord[] {
    return Array.from(this.records.values());
  }

  getRecord(id: number): CallSyncRecord | undefined {
    return this.records.get(id);
  }

  getByLeadId(leadId: string): CallSyncRecord | null {
    if (!leadId) return null;
    const callIds = this.leadIdToCallIds.get(leadId);
    if (!callIds || callIds.length === 0) return null;

    let latest: CallSyncRecord | null = null;
    for (const id of callIds) {
      const rec = this.records.get(id);
      if (rec) {
        if (!latest || rec.updatedAt.localeCompare(latest.updatedAt) > 0) {
          latest = rec;
        }
      }
    }
    return latest;
  }

  getPendingCalls(): CallSyncRecord[] {
    return Array.from(this.records.values()).filter(
      record => record.status === 'pending' && !!record.callEndedAt,
    );
  }

  getMatchedRecordingIds(): Set<string> {
    const ids = new Set<string>();
    for (const record of this.records.values()) {
      if (record.recordingId) {
        ids.add(record.recordingId);
      }
    }
    return ids;
  }

  /**
   * Deprecated backward-compatible stub.
   * In the new architecture, calls never wait for recording countdowns!
   */
  getRecordingWaitRemainingSeconds(_id: number): number | null {
    return null;
  }

  /**
   * Deprecated backward-compatible stub.
   * Auto-sync handles synchronization immediately on call end.
   */
  expireWaitingCalls(): void {
    // If any legacy call records were left in 'waiting-for-recording', sync them immediately!
    for (const record of this.records.values()) {
      if (
        (record.status as string) === 'waiting-for-recording' ||
        (record.status === 'pending' && !!record.callEndedAt)
      ) {
        void this.syncRecord(record.id);
      }
    }
  }

  // ============================================================
  // CALL COMPLETION & AUTO-SYNC
  // ============================================================

  /**
   * Completes the call and immediately starts the automatic synchronization pipeline.
   * Updates both Call Direction and Call Outcome Status with verified values.
   */
  completeCall(
    id: number,
    callEndedAt: string,
    durationSeconds: number,
    callStatus: CallOutcomeStatus = 'ended',
    callDirection?: CallDirection,
    callEndedAtEpochMs?: number,
  ): void {
    const existing = this.records.get(id);
    if (!existing) return;

    const resolvedCallType: CallDirection = callDirection || existing.callType;

    const updated: CallSyncRecord = {
      ...existing,
      callType: resolvedCallType,
      callEndedAt,
      callEndedAtEpochMs: callEndedAtEpochMs ?? Date.now(),
      durationSeconds,
      callStatus,
      status: 'pending',
      updatedAt: new Date().toISOString(),
    };

    this.records.set(id, updated);
    this.indexRecord(updated);
    this.persistAndPrune();
    this.notify(updated);
  }

  updateStatus(
    id: number,
    status: CallSyncStatus,
    updates?: Partial<CallSyncRecord>,
  ): void {
    const existing = this.records.get(id);
    if (!existing) return;

    const updated: CallSyncRecord = {
      ...existing,
      ...updates,
      status,
      updatedAt: new Date().toISOString(),
    };

    this.records.set(id, updated);
    this.indexRecord(updated);
    this.persistAndPrune();
    this.notify(updated);
  }

  /**
   * Associates a lead ID with an existing call record (e.g. after lead lookup or Quick Save)
   */
  associateLead(callId: number, leadId: string): void {
    const existing = this.records.get(callId);
    if (!existing) return;

    if (existing.leadId !== leadId) {
      this.unindexRecord(existing);
      existing.leadId = leadId;
      existing.updatedAt = new Date().toISOString();
      this.indexRecord(existing);
      this.persistAndPrune();
      this.notify(existing);
    }

    // Auto-trigger sync if call already ended and is pending or failed
    if (
      existing.callEndedAt &&
      (existing.status === 'pending' ||
        existing.status === 'not-connected' ||
        existing.status === 'failed')
    ) {
      void this.syncRecord(callId);
    }
  }

  /**
   * Associates all pending / unassigned call records for a given phone number
   * with the newly created or discovered lead ID, and triggers immediate sync.
   * Returns count of records associated.
   */
  associateLeadByPhone(phoneNumber: string, leadId: string): number {
    const clean = this.cleanPhoneNumber(phoneNumber);
    if (!clean || !leadId) return 0;

    let updatedCount = 0;
    for (const record of this.records.values()) {
      if (!record.leadId || record.leadId === '') {
        const recClean = this.cleanPhoneNumber(record.phoneNumber);
        if (
          recClean &&
          (recClean === clean ||
            recClean.endsWith(clean) ||
            clean.endsWith(recClean))
        ) {
          this.associateLead(record.id, String(leadId));
          updatedCount++;
        }
      }
    }

    if (updatedCount > 0) {
      console.log(
        `[CallSyncService] associateLeadByPhone linked ${updatedCount} call(s) for phone=${clean} to leadId=${leadId}`,
      );
    }
    return updatedCount;
  }

  /**
   * Attach a newly detected recording to a call record and trigger immediate sync.
   */
  attachRecordingAndSync(
    callId: number,
    recording: {
      id: string;
      name?: string;
      path?: string;
      mimeType?: string;
      durationSeconds?: number;
    },
  ): void {
    const existing = this.records.get(callId);
    if (!existing) return;

    const updated: CallSyncRecord = {
      ...existing,
      recordingId: recording.id,
      recordingName: recording.name,
      recordingPath: recording.path,
      recordingMimeType: recording.mimeType,
      recordingDurationSeconds: recording.durationSeconds,
      hasRecording: true,
      status: 'pending',
      updatedAt: new Date().toISOString(),
    };

    this.records.set(callId, updated);
    this.persistAndPrune();
    this.notify(updated);

    void this.syncRecord(callId);
  }

  /**
   * Upload and sync the call record to the backend API.
   * Concurrency-controlled, idempotent, with automatic retry.
   */
  async syncRecord(id: number): Promise<void> {
    const existing = this.records.get(id);
    if (!existing) return;

    // Never synchronize an active/uncompleted call before handleIdle() completes it
    if (!existing.callEndedAt || existing.callStatus === 'active') {
      console.log(
        `[CallSyncService] Skipping sync for uncompleted call callId=${id} (callStatus=${existing.callStatus}, hasEndedAt=${Boolean(existing.callEndedAt)})`,
      );
      return;
    }

    // Concurrency Lock: Prevent duplicate in-flight sync requests for the same call
    if (this.activeSyncLocks.has(id)) {
      console.log(`[CallSyncService] Sync already in progress for callId=${id}; skipping.`);
      return;
    }

    // Idempotency: If already synced AND no new recording to upload, skip
    if (existing.status === 'synced' && (!existing.recordingPath || existing.hasRecording)) {
      return;
    }

    // If leadId is missing, attempt one live lookup by phone before giving up
    if (!existing.leadId) {
      try {
        const { dialerService } = await import('./dialerService');
        const lastReg = await dialerService.getLastRegisteredLead();
        if (lastReg?.leadId && lastReg?.phone) {
          const cleanReg = this.cleanPhoneNumber(lastReg.phone);
          const cleanCur = this.cleanPhoneNumber(existing.phoneNumber);
          if (cleanReg && cleanCur && (cleanReg === cleanCur || cleanCur.endsWith(cleanReg) || cleanReg.endsWith(cleanCur))) {
            this.associateLead(id, String(lastReg.leadId));
          }
        }
      } catch {}

      if (!existing.leadId && existing.phoneNumber) {
        try {
          const { searchLeadByPhone } = await import('../../../api/leadApi');
          const lead = await searchLeadByPhone(existing.phoneNumber);
          const foundLeadId = lead?.id ?? lead?.Id ?? lead?.leadId ?? lead?.LeadId;
          if (foundLeadId) {
            this.associateLead(id, String(foundLeadId));
          }
        } catch (searchErr) {
          console.warn('[CallSyncService] searchLeadByPhone failed in syncRecord:', searchErr);
        }
      }

      if (!existing.leadId) {
        console.log(`[CallSyncService] Call callId=${id} has no leadId yet; keeping in pending queue.`);
        return;
      }
    }

    this.activeSyncLocks.add(id);
    this.updateStatus(id, 'uploading');

    // Clear any pending retry timer for this call
    const timer = this.retryTimers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.retryTimers.delete(id);
    }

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

      const duration =
        existing.recordingDurationSeconds ??
        existing.durationSeconds ??
        0;

      // Differentiate call direction from call status:
      // Call Direction: strictly 'incoming' or 'outgoing'
      const resolvedCallType: CallDirection =
        existing.callType === 'incoming' ? 'incoming' : 'outgoing';

      // Call Status: outcome of the call ('answered', 'missed', 'rejected', 'unanswered', 'cancelled', 'failed')
      let resolvedCallStatus: string = existing.callStatus;
      if (!resolvedCallStatus || resolvedCallStatus === 'active') {
        if (resolvedCallType === 'incoming') {
          resolvedCallStatus = duration > 0 ? 'answered' : 'missed';
        } else {
          resolvedCallStatus = duration > 0 ? 'answered' : 'unanswered';
        }
      }

      // If call was unanswered, missed, cancelled, or rejected, actual conversation duration is 0
      const finalDuration = resolvedCallStatus === 'answered' ? duration : 0;

      await createCallDetails({
        callId: existing.id,
        leadId: existing.leadId,
        callType: resolvedCallType,
        callStatus: resolvedCallStatus,
        callStartedAt: localCallStartedAt,
        callEndedAt: localCallEndedAt,
        callDateTime: localCallDateTime,
        durationSeconds: finalDuration,
        provider: 'native-dialer',
        metadata: JSON.stringify({
          callId: existing.id,
          leadId: existing.leadId,
          number: existing.phoneNumber,
          callType: resolvedCallType,
          callStatus: resolvedCallStatus,
          duration: finalDuration,
          callDateTime: localCallDateTime,
          callStartedAt: localCallStartedAt,
          callEndedAt: localCallEndedAt ?? null,
          hasRecording: Boolean(existing.recordingPath),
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

      this.updateStatus(id, 'synced', {
        errorMessage: undefined,
        syncedAt: new Date().toISOString(),
        hasRecording: Boolean(existing.recordingPath),
      });
      void trackGoogleAnalyticsEvent('call_sync_completed', {
        call_type: resolvedCallType,
        call_status: resolvedCallStatus,
        has_recording: Boolean(existing.recordingPath),
      });

      if (existing.leadId) {
        CacheManager.invalidateTimeline(existing.leadId);
      }

      console.log('[CallSyncService] Call synced successfully:', {
        callId: existing.id,
        leadId: existing.leadId,
        callType: resolvedCallType,
        callStatus: resolvedCallStatus,
        hasRecording: !!existing.recordingPath,
      });
    } catch (error: any) {
      // Check if server rejected because the CallId already exists in database
      const serverMsg =
        error?.response?.data?.message ||
        error?.response?.data?.title ||
        (typeof error?.response?.data === 'string' ? error.response.data : '');

      const isAlreadyExists =
        error?.response?.status === 400 &&
        typeof serverMsg === 'string' &&
        serverMsg.toLowerCase().includes('already exists');

      if (isAlreadyExists) {
        console.log(`[CallSyncService] Call callId=${id} already exists on backend; marking as synced.`);
        this.updateStatus(id, 'synced', {
          errorMessage: undefined,
          syncedAt: new Date().toISOString(),
          hasRecording: Boolean(existing.recordingPath),
        });

        if (existing.leadId) {
          CacheManager.invalidateTimeline(existing.leadId);
        }
        return;
      }

      const errorMessage =
        error instanceof Error ? error.message : 'Failed to sync call.';

      const retryCount = (existing.retryCount || 0) + 1;
      const willRetry = retryCount <= 3;

      // Keep in 'uploading' state during automatic retries so UI doesn't flicker 'failed'
      this.updateStatus(id, willRetry ? 'uploading' : 'failed', {
        errorMessage,
        retryCount,
      });
      void trackGoogleAnalyticsEvent('call_sync_failed', {
        call_type: existing.callType === 'incoming' ? 'incoming' : 'outgoing',
        will_retry: willRetry,
      });

      console.warn('[CallSyncService] Call sync attempt failed:', {
        callId: existing.id,
        error: errorMessage,
        retryCount,
        willRetry,
      });

      // Automatic retry with exponential backoff (max 3 retries)
      if (willRetry) {
        const delayMs = Math.min(30000, 3000 * Math.pow(2, retryCount - 1));
        console.log(`[CallSyncService] Scheduling retry ${retryCount}/3 for callId=${id} in ${delayMs}ms`);
        const retryTimer = setTimeout(() => {
          void this.syncRecord(id);
        }, delayMs);
        this.retryTimers.set(id, retryTimer);
      }
    } finally {
      this.activeSyncLocks.delete(id);
    }
  }

  /**
   * Retries all pending or failed calls (e.g. called when network comes back online).
   */
  retryAllPendingOrFailed(): void {
    for (const record of this.records.values()) {
      if (
        (record.status === 'failed' || record.status === 'pending') &&
        record.callEndedAt &&
        record.leadId &&
        (record.retryCount || 0) <= 5 &&
        !this.activeSyncLocks.has(record.id)
      ) {
        void this.syncRecord(record.id);
      }
    }
  }
}

export const callSyncService = new CallSyncService();
