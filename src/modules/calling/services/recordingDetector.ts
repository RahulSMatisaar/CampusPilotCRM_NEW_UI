import {
  dialerService,
} from './dialerService';

import {
  callSyncService,
} from './callSyncService';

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

      // Sync any pending calls that still haven't synced (max 3 retries)
      for (const call of candidateCalls) {
        if (call.status === 'pending' && call.leadId && (call.retryCount || 0) <= 3) {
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
    const callStart = call.callStartedAtEpochMs ?? toEpochMs(call.callStartedAt);
    const callEnd = call.callEndedAtEpochMs ?? (call.callEndedAt ? toEpochMs(call.callEndedAt) : Date.now());

    const expectedDuration = call.durationSeconds ?? 0;
    const normalizedPhone = this.normalizePhone(call.phoneNumber);
    const searchDigits =
      normalizedPhone.length >= 10
        ? normalizedPhone.slice(-10)
        : normalizedPhone;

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

      // Must not be older than 3 minutes before call start
      if (recordingTime < callStart - 180 * 1000) {
        return false;
      }

      // Allow up to 15 minutes after call ends
      if (recordingTime > callEnd + 15 * 60 * 1000) {
        return false;
      }

      return true;
    });

    if (!candidates.length) return null;

    // Sort candidates by timestamp closest to callEnd
    candidates.sort((a, b) => {
      const timeA = Math.max(toMs(a.dateModified), toMs(a.dateAdded));
      const timeB = Math.max(toMs(b.dateModified), toMs(b.dateAdded));
      return Math.abs(timeA - callEnd) - Math.abs(timeB - callEnd);
    });

    // 1. Phone number contained in filename or path (highest confidence)
    if (searchDigits) {
      const phoneMatch = candidates.find(recording => {
        const combined = `${recording.displayName || ''} ${recording.fileName || ''} ${recording.filePath || ''}`;
        if (combined.includes(searchDigits)) {
          return true;
        }
        if (normalizedPhone && combined.includes(normalizedPhone)) {
          return true;
        }
        const normalized = this.normalizePhone(combined);
        return (
          normalized.includes(searchDigits) ||
          (normalizedPhone && normalized.includes(normalizedPhone))
        );
      });

      if (phoneMatch) return phoneMatch;
    }

    // 2. Duration similarity (within 10 seconds) if call was answered
    if (expectedDuration > 2) {
      const durationMatch = candidates
        .filter(c => c.duration > 0)
        .map(recording => ({
          recording,
          difference: Math.abs(recording.duration / 1000 - expectedDuration),
        }))
        .sort((a, b) => a.difference - b.difference)[0];

      if (durationMatch && durationMatch.difference <= 10) {
        return durationMatch.recording;
      }
    }

    // 3. Single candidate within call window
    if (candidates.length === 1 && (candidates[0].duration > 0 || candidates[0].size > 0)) {
      return candidates[0];
    }

    // 4. Candidate created within 45s of callEnd
    if (candidates.length > 0) {
      const closest = candidates[0];
      const closestTime = Math.max(toMs(closest.dateModified), toMs(closest.dateAdded));
      if (Math.abs(closestTime - callEnd) <= 45 * 1000 && (closest.duration > 0 || closest.size > 0)) {
        return closest;
      }
    }

    return null;
  }

  private normalizePhone(value?: string): string {
    if (!value) return '';
    return value.replace(/\D/g, '');
  }
}

export const recordingDetector = new RecordingDetector();
