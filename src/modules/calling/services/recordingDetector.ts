import {
  dialerService,
} from './dialerService';

import {
  callSyncService,
} from './callSyncService';

import { searchLeadByPhone } from '../../../api/leadApi';

import type {
  CallSyncRecord,
} from '../types/callSync.types';

export interface MediaStoreRecording {
  id: string;
  displayName?: string;
  fileName?: string;
  dateAdded: number;
  dateModified: number;
  duration: number;
  mimeType?: string;
  size: number;
  filePath?: string;
  contentUri?: string;
}

function toEpochMs(val: any): number {
  if (!val) return Date.now();
  if (typeof val === 'number') {
    return val > 10_000_000_000 ? val : val * 1000;
  }
  const parsed = new Date(val).getTime();
  return isNaN(parsed) ? Date.now() : parsed;
}

class RecordingDetector {
  private running = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private checking = false;
  private readonly intervalMs = 5000;

  async start(): Promise<void> {
    if (this.running) return;
    this.running = true;

    // Check immediately on startup
    await this.check();

    this.timer = setInterval(() => {
      void this.check();
    }, this.intervalMs);
  }

  stop(): void {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  checkNow(): void {
    if (!this.running) {
      void this.start();
    } else {
      setTimeout(() => void this.check(), 300);
      setTimeout(() => void this.check(), 1500);
      setTimeout(() => void this.check(), 3500);
    }
  }

  /**
   * Fast probe for a specific completed call right after hangup.
   * Checks MediaStore up to 3 times (0s, 1.0s, 2.2s) without blocking the UI.
   * If found, attaches recording and triggers immediate sync.
   * If not found within the probe window, call log will sync immediately without recording!
   */
  async probeRecordingForCall(callId: number): Promise<MediaStoreRecording | null> {
    const call = callSyncService.getRecord(callId);
    if (!call || !call.callStartedAt) return null;

    // Already has recording attached
    if (call.recordingPath || call.hasRecording) {
      return null;
    }

    const delays = [500, 1500, 2500, 3500];
    for (const delay of delays) {
      if (delay > 0) {
        await new Promise(resolve => setTimeout(resolve, delay));
      }

      // Re-verify call record
      const currentCall = callSyncService.getRecord(callId);
      if (!currentCall || currentCall.hasRecording) {
        return null;
      }

      try {
        const callStart = currentCall.callStartedAtEpochMs ?? toEpochMs(currentCall.callStartedAt);
        const searchFrom = Math.max(0, callStart - 180 * 1000);
        const recordings = await dialerService.getRecentAudioRecordings(searchFrom);

        if (recordings && recordings.length > 0) {
          const matchedIds = callSyncService.getMatchedRecordingIds();
          const available = recordings.filter(r => !matchedIds.has(r.id));
          const match = this.findMatchingRecording(currentCall, available);

          if (match) {
            console.log('[RecordingDetector] probeRecordingForCall matched:', {
              callId,
              recordingId: match.id,
              name: match.displayName || match.fileName,
            });

            // Small 800ms safety delay to ensure OEM dialer has flushed and closed file handle
            await new Promise(resolve => setTimeout(resolve, 800));

            const oemName =
              match.fileName ||
              match.displayName ||
              (match.filePath ? match.filePath.split('/').pop() : undefined) ||
              `call-${callId}.m4a`;

            callSyncService.attachRecordingAndSync(callId, {
              id: match.id,
              name: oemName,
              path: match.contentUri ?? match.filePath,
              mimeType: match.mimeType,
              durationSeconds: Math.round(match.duration / 1000),
            });

            return match;
          }
        }
      } catch (err) {
        console.warn('[RecordingDetector] Probe attempt error:', err);
      }
    }

    return null;
  }

  /**
   * Background reconciliation check.
   * Scans recent calls from the last 15 minutes to:
   * 1) Sync any pending un-synced completed calls.
   * 2) Attach any late-flushed recordings to calls that were synced without audio.
   */
  private async check(): Promise<void> {
    if (!this.running || this.checking) return;
    this.checking = true;

    try {
      const fifteenMinutesAgo = Date.now() - 15 * 60 * 1000;
      const allRecords = callSyncService.getAllRecords();

      // Find candidate calls:
      // a) Answered calls from last 15 mins without recording (even if already synced!)
      // b) Pending calls that need sync
      const candidateCalls = allRecords.filter(call => {
        if (!call.callEndedAt) return false;
        const callEnd = call.callEndedAtEpochMs ?? toEpochMs(call.callEndedAt);
        if (callEnd < fifteenMinutesAgo) return false;

        const needsRecording =
          !call.hasRecording &&
          !call.recordingPath &&
          ((call.durationSeconds ?? 0) > 0 || call.callStatus === 'ended' || call.callStatus === 'answered');
        const needsSync = call.status === 'pending' && !!call.leadId;

        return needsRecording || needsSync;
      });

      if (!candidateCalls.length) return;

      const needsRecordingCalls = candidateCalls.filter(
        c => !c.hasRecording && !c.recordingPath && ((c.durationSeconds ?? 0) > 0 || c.callStatus === 'ended' || c.callStatus === 'answered'),
      );

      if (needsRecordingCalls.length > 0) {
        const earliestCallStart = Math.min(
          ...needsRecordingCalls.map(c => c.callStartedAtEpochMs ?? toEpochMs(c.callStartedAt)),
        );
        const searchFrom = Math.max(0, earliestCallStart - 180 * 1000);

        const recordings = await dialerService.getRecentAudioRecordings(searchFrom);
        if (recordings && recordings.length > 0) {
          const matchedRecordingIds = callSyncService.getMatchedRecordingIds();
          let availableRecordings = recordings.filter(
            r => !matchedRecordingIds.has(r.id),
          );

          for (const call of needsRecordingCalls) {
            const match = this.findMatchingRecording(call, availableRecordings);
            if (match) {
              matchedRecordingIds.add(match.id);
              availableRecordings = availableRecordings.filter(r => r.id !== match.id);

              const oemName =
                match.fileName ||
                match.displayName ||
                (match.filePath ? match.filePath.split('/').pop() : undefined) ||
                `call-${call.id}.m4a`;

              console.log('[RecordingDetector] Reconciliation matched late recording:', {
                callId: call.id,
                recordingId: match.id,
                path: match.contentUri ?? match.filePath,
              });

              callSyncService.attachRecordingAndSync(call.id, {
                id: match.id,
                name: oemName,
                path: match.contentUri ?? match.filePath,
                mimeType: match.mimeType,
                durationSeconds: Math.round(match.duration / 1000),
              });
            }
          }
        }
      }

      // Check for pending calls missing leadId and attempt lead resolution
      const unassignedPending = allRecords.filter(
        c => c.status === 'pending' && !c.leadId && !!c.phoneNumber && (c.retryCount || 0) <= 3,
      );
      for (const unassigned of unassignedPending) {
        try {
          const lead = await searchLeadByPhone(unassigned.phoneNumber);
          const leadId = lead?.id ?? lead?.leadId;
          if (leadId) {
            callSyncService.associateLead(unassigned.id, String(leadId));
          }
        } catch {
          // ignore lookup error
        }
      }

      // Sync any completed pending calls that now have leadId (max 3 retries)
      const currentRecords = callSyncService.getAllRecords();
      for (const call of currentRecords) {
        if (
          call.status === 'pending' &&
          !!call.callEndedAt &&
          call.leadId &&
          (call.retryCount || 0) <= 3
        ) {
          void callSyncService.syncRecord(call.id);
        }
      }
    } catch (error) {
      console.warn('[RecordingDetector] Background check error:', error);
    } finally {
      this.checking = false;
    }
  }

  private findMatchingRecording(
    call: CallSyncRecord,
    recordings: MediaStoreRecording[],
  ): MediaStoreRecording | null {
    // If call was not connected or explicitly unanswered/missed/rejected, DO NOT attach any recording
    const isUnconnected =
      call.callStatus === 'missed' ||
      call.callStatus === 'rejected' ||
      call.callStatus === 'unanswered' ||
      call.callStatus === 'not-connected' ||
      call.callStatus === 'failed';

    if (isUnconnected && (call.durationSeconds ?? 0) <= 0) {
      return null;
    }

    const callStart = call.callStartedAtEpochMs ?? toEpochMs(call.callStartedAt);
    const callEnd = call.callEndedAtEpochMs ?? (call.callEndedAt ? toEpochMs(call.callEndedAt) : Date.now());

    const expectedDuration = call.durationSeconds ?? 0;
    const normalizedPhone = this.normalizePhone(call.phoneNumber);
    const searchDigits =
      normalizedPhone.length >= 10
        ? normalizedPhone.slice(-10)
        : normalizedPhone;
    const last7Digits =
      searchDigits.length >= 7
        ? searchDigits.slice(-7)
        : searchDigits;

    const toMs = (val: number) =>
      val > 10_000_000_000 ? val : val * 1000;

    const candidates = recordings.filter(recording => {
      const mime = (recording.mimeType || '').toLowerCase();
      const ext = (recording.displayName || recording.fileName || recording.filePath || '').toLowerCase();

      const isAudio =
        mime.startsWith('audio/') ||
        mime === 'video/3gpp' ||
        mime === 'application/ogg' ||
        mime === 'application/octet-stream' ||
        ext.endsWith('.m4a') ||
        ext.endsWith('.mp3') ||
        ext.endsWith('.amr') ||
        ext.endsWith('.3gp') ||
        ext.endsWith('.wav') ||
        ext.endsWith('.aac') ||
        ext.endsWith('.ogg') ||
        ext.endsWith('.opus');

      if (!isAudio) {
        return false;
      }

      const modifiedAt = toMs(recording.dateModified);
      const addedAt = toMs(recording.dateAdded);
      const recordingTime = Math.max(modifiedAt, addedAt);

      // Must not be older than 2 minutes before call start
      if (recordingTime < callStart - 120 * 1000) {
        return false;
      }

      // Allow up to 5 minutes after call ends for delayed OEM flushing
      if (recordingTime > callEnd + 5 * 60 * 1000) {
        return false;
      }

      return true;
    });

    if (!candidates.length) return null;

    // Helper: Check if a candidate's metadata matches the phone number
    const matchesPhone = (rec: MediaStoreRecording) => {
      if (!searchDigits && !last7Digits) return false;
      const combined = `${rec.displayName || ''} ${rec.fileName || ''} ${rec.filePath || ''}`;
      if (searchDigits && combined.includes(searchDigits)) return true;
      if (normalizedPhone && combined.includes(normalizedPhone)) return true;
      if (last7Digits && combined.includes(last7Digits)) return true;

      const normalized = this.normalizePhone(combined);
      return (
        (searchDigits && normalized.includes(searchDigits)) ||
        (normalizedPhone && normalized.includes(normalizedPhone)) ||
        (last7Digits && normalized.includes(last7Digits))
      );
    };

    // Helper: Check if a candidate's metadata explicitly contains a DIFFERENT phone number
    const containsDifferentPhoneNumber = (rec: MediaStoreRecording) => {
      if (!searchDigits) return false;
      const combined = `${rec.displayName || ''} ${rec.fileName || ''} ${rec.filePath || ''}`;
      const digitSequences = combined.match(/\d{7,15}/g) || [];
      return digitSequences.some(seq => {
        // Exclude timestamp sequences like 20261106 or 20261106143022
        if (/^202[0-9]{5,11}$/.test(seq)) return false;
        // If not a timestamp and doesn't match our phone digits, it belongs to someone else
        return (
          !seq.includes(searchDigits) &&
          !searchDigits.includes(seq) &&
          (!last7Digits || (!seq.includes(last7Digits) && !last7Digits.includes(seq)))
        );
      });
    };

    // 1. Phone number contained in filename or path (Highest Confidence - 99.9%)
    const phoneMatchedCandidates = candidates.filter(matchesPhone);
    if (phoneMatchedCandidates.length > 0) {
      // If multiple recordings match the phone number, pick the closest one in time & duration
      phoneMatchedCandidates.sort((a, b) => {
        const timeA = Math.max(toMs(a.dateModified), toMs(a.dateAdded));
        const timeB = Math.max(toMs(b.dateModified), toMs(b.dateAdded));
        const timeDiffA = Math.abs(timeA - callEnd);
        const timeDiffB = Math.abs(timeB - callEnd);

        if (expectedDuration > 0 && a.duration > 0 && b.duration > 0) {
          const durDiffA = Math.abs(a.duration / 1000 - expectedDuration);
          const durDiffB = Math.abs(b.duration / 1000 - expectedDuration);
          if (Math.abs(durDiffA - durDiffB) > 2) {
            return durDiffA - durDiffB;
          }
        }
        return timeDiffA - timeDiffB;
      });

      return phoneMatchedCandidates[0];
    }

    // 2. Fallback: Generic recording without phone number in filename (e.g. Record_20261106_143022.m4a)
    // STRICT SAFETY REQUIREMENTS:
    // a) Call MUST have been connected/answered with substantial duration (>= 4s)
    // b) Recording must NOT contain any other phone number in its name
    // c) Recording duration must match call duration within ±3 seconds
    // d) Recording file timestamp must be within [-10s, +25s] of callEnd
    // e) Exactly one unambiguous matching candidate
    if (expectedDuration >= 4 && (call.callStatus === 'answered' || call.callStatus === 'ended')) {
      const strictCandidates = candidates.filter(c => {
        // Reject if it contains another phone number
        if (containsDifferentPhoneNumber(c)) return false;

        // Check timestamp: within -10s before callEnd to +25s after callEnd
        const recTime = Math.max(toMs(c.dateModified), toMs(c.dateAdded));
        if (recTime < callEnd - 10 * 1000 || recTime > callEnd + 25 * 1000) {
          return false;
        }

        // Check duration: within 3 seconds of call duration
        if (c.duration > 0) {
          const durDiff = Math.abs(c.duration / 1000 - expectedDuration);
          return durDiff <= 3;
        }

        return false;
      });

      if (strictCandidates.length === 1) {
        return strictCandidates[0];
      }
    }

    // Never use blind fallbacks without duration/phone checks
    return null;
  }

  private normalizePhone(value?: string): string {
    if (!value) return '';
    return value.replace(/\D/g, '');
  }
}

export const recordingDetector = new RecordingDetector();
