import {
  dialerService,
} from './dialerService';

import {
  callSyncService,
} from './callSyncService';

import type {
  CallSyncRecord,
} from '../types/callSync.types';

interface MediaStoreRecording {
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

class RecordingDetector {
  private running = false;

  private timer:
    ReturnType<typeof setInterval> | null =
    null;

  private checking = false;
  private readonly intervalMs = 3000;

  async start(): Promise<void> {
    if (this.running) {
      return;
    }

    this.running = true;

    /*
     * Check immediately.
     */
    await this.check();

    /*
     * Continue checking while the app is alive.
     */
    this.timer =
      setInterval(() => {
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
      setTimeout(() => void this.check(), 500);
      setTimeout(() => void this.check(), 2500);
      setTimeout(() => void this.check(), 5000);
    }
  }

  private async check(): Promise<void> {
    if (!this.running || this.checking) {
      return;
    }

    this.checking = true;
    callSyncService.expireWaitingCalls();

    try {
      const pendingCalls =
        callSyncService
          .getPendingCalls()
          .filter(
            record =>
              !!record.callEndedAt,
          );

      if (!pendingCalls.length) {
        return;
      }
      /*
       * Find the earliest completed call.
       * We use it as the starting point for
       * one MediaStore query with a 2-minute buffer.
       */
      const earliestCallStart =
        Math.min(
          ...pendingCalls.map(
            call =>
              new Date(
                call.callStartedAt,
              ).getTime(),
          ),
        );

      const searchFrom =
        Math.max(
          0,
          earliestCallStart -
          120 * 1000,
        );

      /*
       * Get recordings once for this scan.
       * Every completed pending call will be
       * matched independently against this list.
       */
      const recordings =
        await dialerService
          .getRecentAudioRecordings(
            searchFrom,
          );
      if (!recordings.length) {
        return;
      }
      const matchedRecordingIds =
        callSyncService.getMatchedRecordingIds();

      let availableRecordings =
        recordings.filter(
          recording =>
            !matchedRecordingIds.has(
              recording.id,
            ),
        );

      for (
        const pendingCall
        of pendingCalls
      ) {
        const match =
          this.findMatchingRecording(
            pendingCall,
            availableRecordings,
          );

        if (!match) {
          continue;
        }
        matchedRecordingIds.add(
          match.id,
        );
        availableRecordings =
          availableRecordings.filter(
            recording =>
              recording.id !== match.id,
          );
        const oemName =
          match.fileName ||
          match.displayName ||
          (match.filePath ? match.filePath.split('/').pop() : undefined);

        callSyncService.updateStatus(
          pendingCall.id,
          'pending',
          {
            recordingId: match.id,
            recordingName: oemName,
            recordingMimeType: match.mimeType,
            recordingPath: match.contentUri ?? match.filePath,
            recordingDurationSeconds: Math.round(
              match.duration / 1000,
            ),
          },
        );
        void callSyncService.syncRecord(
  pendingCall.id,
);
        console.log(
          '[RecordingDetector] Recording matched',
          {
            callId:
              pendingCall.id,

            leadId:
              pendingCall.leadId,

            recordingId:
              match.id,

            filePath:
              match.filePath,

            displayName:
              match.displayName,

            duration:
              match.duration,
          },
        );


      }

    } catch (error) {
      console.warn(
        '[RecordingDetector] Failed to check recordings:',
        error,
      );
    } finally {
      this.checking = false;
    }
  }

  private findMatchingRecording(
    call: CallSyncRecord,
    recordings: MediaStoreRecording[],
  ): MediaStoreRecording | null {
    const callStart =
      new Date(
        call.callStartedAt,
      ).getTime();

    const callEnd =
      call.callEndedAt
        ? new Date(
          call.callEndedAt,
        ).getTime()
        : Date.now();

    const expectedDuration =
      call.durationSeconds ?? 0;

    const normalizedPhone =
      this.normalizePhone(
        call.phoneNumber,
      );

    const searchDigits =
      normalizedPhone.length >= 10
        ? normalizedPhone.slice(-10)
        : normalizedPhone;

    const toMs = (val: number) =>
      val > 10_000_000_000 ? val : val * 1000;

    const candidates =
      recordings.filter(
        recording => {
          /*
           * Accept audio files only.
           */
          if (
            recording.mimeType &&
            !recording.mimeType
              .toLowerCase()
              .startsWith('audio/')
          ) {
            return false;
          }

          const modifiedAt =
            toMs(recording.dateModified);

          const addedAt =
            toMs(recording.dateAdded);

          const recordingTime =
            Math.max(
              modifiedAt,
              addedAt,
            );

          /*
           * Recording must not be older than 2 minutes before call start.
           */
          if (
            recordingTime <
            callStart - 120 * 1000
          ) {
            return false;
          }

          /*
           * Allow up to 10 minutes after call ends.
           */
          if (
            recordingTime >
            callEnd + 10 * 60 * 1000
          ) {
            return false;
          }

          return true;
        },
      );

    if (!candidates.length) {
      return null;
    }

    /*
     * Sort candidates by timestamp closest to callEnd.
     */
    candidates.sort((a, b) => {
      const timeA = Math.max(toMs(a.dateModified), toMs(a.dateAdded));
      const timeB = Math.max(toMs(b.dateModified), toMs(b.dateAdded));
      return Math.abs(timeA - callEnd) - Math.abs(timeB - callEnd);
    });

    /*
     * First choice:
     * phone number contained in the recording filename or path.
     * Matches 10-digit suffix (e.g. 9623620618) as well as full number.
     */
    if (searchDigits) {
      const phoneMatch =
        candidates.find(
          recording => {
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
          },
        );

      if (phoneMatch) {
        return phoneMatch;
      }
    }

    /*
     * Second choice:
     * duration similarity (within 15 seconds).
     */
    if (expectedDuration > 3) {
      const durationMatch =
        candidates
          .filter(c => c.duration > 0)
          .map(
            recording => ({
              recording,
              difference:
                Math.abs(
                  recording.duration /
                  1000 -
                  expectedDuration,
                ),
            }),
          )
          .sort(
            (a, b) =>
              a.difference -
              b.difference,
          )[0];

      if (
        durationMatch &&
        durationMatch.difference <= 15
      ) {
        return durationMatch.recording;
      }
    }

    /*
     * Third choice:
     * Single candidate within the call window, or candidate created within 60s of callEnd.
     */
    if (candidates.length === 1 && (candidates[0].duration > 0 || candidates[0].size > 0)) {
      return candidates[0];
    }

    if (candidates.length > 0) {
      const closest = candidates[0];
      const closestTime = Math.max(toMs(closest.dateModified), toMs(closest.dateAdded));
      if (Math.abs(closestTime - callEnd) <= 60 * 1000 && (closest.duration > 0 || closest.size > 0)) {
        return closest;
      }
    }

    return null;
  }
  private normalizePhone(
    value?: string,
  ): string {
    if (!value) {
      return '';
    }

    return value.replace(
      /\D/g,
      '',
    );
  }
}

export const recordingDetector =
  new RecordingDetector();