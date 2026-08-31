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

  private async check(): Promise<void> {
    if (!this.running) {
      return;
    }

    const pendingCall =
      this.getPendingCall();

    if (!pendingCall) {
      return;
    }

    /*
     * Search recordings created/modified shortly
     * after the tracked call started.
     *
     * We use a small safety window because the OEM
     * recorder may finish writing a few seconds after
     * the phone reaches IDLE.
     */
    const startTime =
      new Date(
        pendingCall.callStartedAt,
      ).getTime();

    const searchFrom =
      Math.max(
        0,
        startTime - 30 * 1000,
      );

    try {
      const recordings =
        await dialerService
          .getRecentAudioRecordings(
            searchFrom,
          );

      if (!recordings.length) {
        return;
      }

      const match =
        this.findMatchingRecording(
          pendingCall,
          recordings,
        );

      if (!match) {
        return;
      }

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

      callSyncService.updateStatus(
        pendingCall.id,
        'pending',
        {
          recordingId:
            match.id,

          recordingPath:
            match.filePath ??
            match.contentUri,

          updatedAt:
            new Date().toISOString(),
        },
      );

    } catch (error) {
      console.warn(
        '[RecordingDetector] Failed to check recordings:',
        error,
      );
    }
  }

 private getPendingCall():
  CallSyncRecord | null {
  const records =
    callSyncService.getPendingCalls();

  const pending =
    records
      .filter(
        record =>
          record.status ===
            'waiting-for-recording' &&
          !!record.callEndedAt,
      )
      .sort(
        (a, b) =>
          b.callStartedAt.localeCompare(
            a.callStartedAt,
          ),
      );

  return pending[0] ?? null;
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

    const candidates =
      recordings.filter(
        recording => {
          if (
            recording.mimeType &&
            !recording.mimeType
              .toLowerCase()
              .startsWith('audio/')
          ) {
            return false;
          }

          /*
           * MediaStore timestamps are seconds,
           * JavaScript timestamps are milliseconds.
           */
          const modifiedAt =
            recording.dateModified *
            1000;

          const addedAt =
            recording.dateAdded *
            1000;

          const recordingTime =
            Math.max(
              modifiedAt,
              addedAt,
            );

          if (
            recordingTime <
            callStart - 60 * 1000
          ) {
            return false;
          }

          if (
            recordingTime >
            callEnd + 5 * 60 * 1000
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
     * First try phone-number matching because your
     * current OEM recorder puts the number in the
     * filename.
     */
    if (normalizedPhone) {
      const phoneMatch =
        candidates.find(
          recording =>
            this.normalizePhone(
              recording.displayName,
            ).includes(
              normalizedPhone,
            ),
        );

      if (phoneMatch) {
        return phoneMatch;
      }
    }

    /*
     * Second choice: duration similarity.
     */
    if (expectedDuration > 0) {
      const durationMatch =
        candidates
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
        durationMatch.difference <= 10
      ) {
        return durationMatch.recording;
      }
    }

    /*
     * Final fallback: newest candidate.
     */
    return (
      candidates.sort(
        (a, b) =>
          b.dateModified -
          a.dateModified,
      )[0] ?? null
    );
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